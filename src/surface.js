// MERIDIAN 1.32  |  Local free surface, independent of Three and the flight model.
// Metres, seconds, +Z south. H is a displacement about the ambient swell.
// U and V sit on the east and south faces of each cell respectively.
function makeWaterField(n=176,dx=.625){
 const cells=n*n,dt=1/30,span=n*dx,half=n>>1;
 const plane=()=>new Float32Array(cells);
 const h=plane(),u=plane(),v=plane(),f=plane(),back=plane(),sink=plane();
 const rgba=new Uint8Array(cells*4);
 const bound=(x,a,b)=>Math.min(b,Math.max(a,x));
 let ox=0,oz=0;
 // A moving integer window keeps the footprint fixed in world space.
 // Copy once within each plane, then clear only the newly entered edges.
 function scroll(a,b){
  for(const p of [h,u,v,f]){
   if(Math.abs(a)>=n-1||Math.abs(b)>=n-1){p.fill(0);continue}
   const i=a+b*n;
   if(i>0)p.copyWithin(0,i);else if(i<0)p.copyWithin(-i,0,cells+i);
   if(b>=0)p.fill(0,cells-(b+1)*n);else p.fill(0,0,(1-b)*n);
   p.fill(0,0,n);p.fill(0,cells-n);
   for(let k=0;k<cells;k+=n){
    p.fill(0,k,k+1-Math.min(0,a));
    p.fill(0,k+n-1-Math.max(0,a),k+n);
   }
  }
 }
 function follow(x,z){
  const a=Math.round(x/dx)-half,b=Math.round(z/dx)-half;
  if(a!==ox||b!==oz)scroll(a-ox,b-oz);
  ox=a;oz=b;
 }
 function reset(x,z){
  for(const p of [h,u,v,f])p.fill(0);
  ox=Math.round(x/dx)-half;oz=Math.round(z/dx)-half;
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const edge=1-Math.min(1,Math.min(i,j,n-1-i,n-1-j)/10);
  sink[i+j*n]=1-.45*edge*edge;
 }
 // Radial pressure and tangential shear, injected over a compact disk.
 // Negative lift makes a trough under a pad. Opposite curls form a pair.
 function impulse(x,z,radius,spread,swirl,dragX,dragZ,lift,foam){
  const cx=x/dx-ox-.5,cz=z/dx-oz-.5,r=radius/dx;
  const x0=Math.max(1,Math.ceil(cx-r)),x1=Math.min(n-2,Math.floor(cx+r));
  const z0=Math.max(1,Math.ceil(cz-r)),z1=Math.min(n-2,Math.floor(cz+r));
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
   const a=(i-cx)/r,b=(j-cz)/r,t=1-a*a-b*b;
   if(t<=0)continue;
   const k=i+j*n,w=t*t,wx=a+.5/r,wz=b+.5/r;
   u[k]=bound(u[k]+w*(spread*wx-swirl*b+dragX),-4.8,4.8);
   v[k]=bound(v[k]+w*(spread*wz+swirl*a+dragZ),-4.8,4.8);
   h[k]=bound(h[k]+lift*w,-.95,.95);
   f[k]=Math.min(1,f[k]+foam*t*(.6+.4*t));
  }
 }
 function integrate(){
  const g=dt*9.81/dx,depth=dt*6.3/dx;
  // Forward pressure gradient, then backward divergence. With this grid
  // sqrt(g*d)*dt/dx = .42. Dissipate high frequencies and absorb edges.
  for(let j=1;j<n-1;j++){
   const end=(j+1)*n-1;
   for(let k=j*n+1;k<end;k++){
    const r=.947*sink[k],a=h[k];
    u[k]=r*(u[k]+g*(a-h[k+1]));
    v[k]=r*(v[k]+g*(a-h[k+n]));
   }
  }
  back.set(f);
  for(let j=1;j<n-1;j++){
   const end=(j+1)*n-1;
   for(let k=j*n+1;k<end;k++){
    const d=(u[k]-u[k-1])+(v[k]-v[k-n]);
    const a=(h[k]-depth*d)*.975*sink[k];
    h[k]=a>1?1:a< -1?-1:a;
    // Trace each bubble backwards through the velocity field. Long-lived
    // streaks drift with the vortices, independent of the wave phase.
    const x=.096*(u[k]+u[k-1]),z=.096*(v[k]+v[k-n]);
    const ax=Math.min(.99,Math.abs(x)),az=Math.min(.99,Math.abs(z));
    const left=x<0?1:-1,up=z<0?n:-n;
    const a0=back[k]+(back[k+left]-back[k])*ax;
    const a1=back[k+up]+(back[k+up+left]-back[k+up])*ax;
    const aeration=Math.max(0,-d-.115)*.049;
    f[k]=Math.min(1,(a0+(a1-a0)*az)*.981+aeration)*sink[k];
   }
  }
 }
 // R whitewater, G displacement, BA slopes for shading. Keep 128 neutral.
 function pack(){
  for(let k=n;k<cells-n;k++){
   const b=k*4;
   rgba[b]=Math.min(255,Math.sqrt(f[k])*256);
   rgba[b+1]=Math.round(h[k]*125)+128;
   rgba[b+2]=Math.round(bound((h[k+1]-h[k-1])*(96/dx),-127,127))+128;
   rgba[b+3]=Math.round(bound((h[k+n]-h[k-n])*(96/dx),-127,127))+128;
  }
  return rgba;
 }
 return {reset,follow,impulse,integrate,pack,rgba,n,span,h,u,v,f,
  get x(){return (ox+half)*dx},get z(){return (oz+half)*dx}};
}

// Flight calls log at 120 Hz, exactly once per simulated tick. The field runs
// at 30 Hz, and the view consumes it without advancing it (also in reflections).
function makeSurfaceWake(n){
 const field=makeWaterField(n);
 let boat=null,frame=0,t=-1,px=0,pz=0,ux=0,uz=0,near=0,air=false,step=0,quick=0,landing=0;
 let lastBoost=0,lastTurn=-1,seed=0,revision=0,history=[],seen=new WeakSet(),splashAt=[];
 let stats={};
 function init(p){
  boat=p;frame=Math.floor(30*p.time+.0001);t=p.time;
  px=p.x;pz=p.z;ux=p.vx;uz=p.vz;air=p.air;near=0;
  step=p.stepCount;quick=p.quickCount;landing=p.landings;lastBoost=p.boostAge;
  lastTurn=-1;history=[];splashAt=[];seen=new WeakSet();seed=0;
  stats={launch:0,landing:0,dash:0,turn:0,impact:0,steps:0};
  field.reset(p.x,p.z);revision++;
 }
 function emit(x,z,start,sx,sz,power,kind,life,scale=1){
  history.push({x,z,start,sx,sz,power,kind,life,scale,travelX:kind===0?boat.x-px:0,travelZ:kind===0?boat.z-pz:0,seed:++seed});
  if(history.length>164)history.shift();
 }
 function pulse(type,x,z,start,power,radius,sx,sz){
  if(power<.06)return;
  stats[type]++;
  const scale=radius/4;
  const spread=power*(type==='landing'?8:5.6);
  field.impulse(x,z,radius,spread,.32*power,sx*.36,sz*.36,-.36*power,.83*power);
  // A travelling crown and higher separate droplets, anchored to the hit.
  emit(x,z,start,sx,sz,power,type==='dash'||type==='turn'?2:1,
   (.69+.48*power)*Math.min(1.65,.73+.29*scale),scale);
 }
 function log(p){
  if(boat!==p||p.time<t-1e-5){init(p);return}
  if(p.time<=t+1e-6)return;
  t=p.time;
  const speed=Math.hypot(p.vx,p.vz),dx=p.vx/(speed||1),dz=p.vz/(speed||1);
  const a=Math.max(0,1-p.y/4.7),w=a*a*(3-2*a);
  if(p.landings>landing)pulse('landing',p.x,p.z,t,.6+.94*p.hit,5.25+2.42*p.hit,dx,dz);
  if(!air&&p.air&&p.vy>0&&p.y<1.4)pulse('launch',p.x,p.z,t,.86,5.2,dx,dz);
  if(quick<p.quickCount||step<p.stepCount||p.boostAge<lastBoost){
   const dir=quick<p.quickCount?p.quickDir:step<p.stepCount?p.stepDir:p.boostDir;
   pulse('dash',p.x,p.z,t,(quick<p.quickCount?1.15:.79)*w,4.74,-dir[0],-dir[1]);
   lastTurn=t;
  }
  step=p.stepCount;quick=p.quickCount;landing=p.landings;lastBoost=p.boostAge;air=p.air;
  // All pressure impulses use already-resolved visual contacts. No callback
  // changes a target, a movement vector or the timing of combat.
  const actions=p.arena?.events;
  if(actions)for(let i=actions.length-1;i>=0;i--){
   const e=actions[i];if(t-e.birth>.14)break;
   if(seen.has(e)||!(e.kind==='deck'||e.kind==='blast'))continue;
   seen.add(e);
   const dist=Math.hypot(e.x-p.x,e.z-p.z);
   if(dist>215)continue;
   const size=e.size||0;
   if(e.kind==='deck'||e.y<6.3||size>4&&e.y<10){
    const strength=size>4?Math.min(2,.77+size*.078):e.kind==='deck'?.94:.62;
    pulse('impact',e.x,e.z,t,strength,3.1+size*.66,0,0);
   }
  }
  const now=Math.floor(t*30+.0001);
  if(now<=frame)return;
  frame=now;
  field.follow(p.x,p.z);
  // Track two representative pieces per wreck, using their actual
  // ballistic contact times from wreck.js, including off-axis entries.
  for(let i=splashAt.length-1;i>=0;i--){
   const e=splashAt[i];
   if(e.at>t)continue;
   splashAt.splice(i,1);
   if(t-e.at<.1&&Math.hypot(p.x-e.x,p.z-e.z)<110)
    pulse('impact',e.x,e.z,e.at,e.force,2.55,0,0);
  }
  const ax=p.vx-ux,az=p.vz-uz,brake=Math.hypot(ax,az);
  const yaw=p.yaw+(p.faceOffset||0);
  const sideX=Math.cos(yaw),sideZ=-Math.sin(yaw);
  const travel=Math.hypot(p.x-px,p.z-pz);
  const samples=Math.min(6,Math.max(1,Math.ceil(travel/.85)));
  const drive=Math.min(1.4,speed/47);
  const turning=Math.min(1,brake/14);
  if(w>.22&&brake>7.4&&Math.hypot(ux,uz)>24&&t-lastTurn>.22){
   pulse('turn',p.x,p.z,t,w*(.33+.4*turning),3.55,-ax/brake,-az/brake);
   lastTurn=t;
  }
  if(travel<12&&(w>.001||near>.001)){
   for(let i=1;i<=samples;i++){
    const q=i/samples,x=px+(p.x-px)*q,z=pz+(p.z-pz)*q;
    const force=near+(w-near)*q;
    const span=1.29+.25*drive;
    for(let side=-1;side<=1;side+=2){
     // Keep the two trails distinct during strafing. Outboard spray gets
     // the velocity shed on the turn, in the direction opposite acceleration.
     const cross=dx*sideZ-dz*sideX,dir=cross<0?-1:1;
     const mix=Math.min(1,speed*.062);
     const bx=side*((1-mix)*sideX-mix*dir*dz),bz=side*((1-mix)*sideZ+mix*dir*dx);
     const cx=x+span*bx,cz=z+span*bz;
     const out=Math.max(0,Math.min(1,-(ax*bx+az*bz)/9));
     const pulse=1+.20*Math.sin(t*15.7+side*1.8);
     const strength=force*(.22*pulse+drive+.74*out);
     field.impulse(cx,cz,1.86+.22*drive,strength*1.78/samples,side*.31*strength/samples,
      (1.89*bx-.55*dx)*strength/samples,(1.89*bz-.55*dz)*strength/samples,
      -.044*strength/samples,(.037+.24*drive+.13*out)*force*pulse/samples);
     if(i===samples&&force>.04){
      const lift=(.29+.82*drive+.38*out)*force;
      emit(cx,cz,t,bx-.39*dx,bz-.39*dz,lift,0,.45+.25*lift,.78+.62*drive);
     }
    }
   }
  }
  px=p.x;pz=p.z;ux=p.vx;uz=p.vz;near=w;
  field.integrate();
  stats.steps++;revision++;
  while(history.length&&t-history[0].start>history[0].life)history.shift();
 }
 function wreck(x,z,at,force){
  if(splashAt.length>=96)return;
  splashAt.push({x,z,at,force});
 }
 return {log,field,wreck,tracking:p=>boat===p,get history(){return history},get revision(){return revision},get stats(){return stats}};
}
