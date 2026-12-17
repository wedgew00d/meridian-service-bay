// Fixed-step queries are all in metres, independent of the floating origin.
// The deck is a finite sloped prism. Its headroom, road surface and sides
// must agree for a missile, an ascending AT-12 and a trailing camera.
const frontHeight=14.5,frontRadius=2.52;
let streetVolumes;
function frontSpace(city){
 if(city?.space)return city.space;
 if(!city&&streetVolumes)return streetVolumes;
 const list=[],cells=new Map(),plan=surveyFront();
 function insert(b){
  const a=Math.abs(b.cos)*b.w+Math.abs(b.sin)*b.d+6;
  const c=Math.abs(b.cos)*b.d+Math.abs(b.sin)*b.w+6;
  for(let i=Math.floor((b.x-a)/50);i<=Math.floor((b.x+a)/50);i++)
   for(let j=Math.floor((b.z-c)/50);j<=Math.floor((b.z+c)/50);j++){
    const key=i*100+j;
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(b);
   }
  list.push(b);
 }
 for(const b of plan.blocks){
  const vol={...b,cos:1,sin:0,low:-2,slope:0};
  if(city&&b.kind==='roof'){
   vol.top=b.h;vol.max=vol.hp=Math.round(27+b.h*.57);
   vol.marks=[];city.facades[b.lot]=vol;
  }
  insert(vol);
 }
 for(const {a,b} of plan.spans){
  const x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5,y=(a[2]+b[2])*.5;
  if(Math.max(Math.abs(x),Math.abs(z))>666)continue;
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  insert({x,z,h:y+.705,low:y-2.82,w:8.37,d:l*.5+.74,
    cos:dz/l,sin:dx/l,slope:(b[2]-a[2])/l,kind:'road'});
 }
 if(city)return city.space={list,cells};
 return streetVolumes={list,cells};
}
const emptyStreet=[];
function nearStreet(x,z,city){
 return frontSpace(city).cells.get(Math.floor(x/50)*100+Math.floor(z/50))||emptyStreet;
}
// Inflate the slab by the moving radius. Positive height means a sweep
// from the feet, while a camera or projectile has a symmetric radius.
function frontTrace(a,b,r=.12,limit=1,height=0,city){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 const local=Math.floor(a.x/50)===Math.floor(b.x/50)&&Math.floor(a.z/50)===Math.floor(b.z/50);
 let result=null;
 const items=local?nearStreet(a.x,a.z,city):frontSpace(city).list;
 const ymin=Math.min(a.y,b.y),ymax=Math.max(a.y,b.y)+height;
 const xmax=Math.max(a.x,b.x)+r,xmin=Math.min(a.x,b.x)-r,zmax=Math.max(a.z,b.z)+r,zmin=Math.min(a.z,b.z)-r;
 for(const box of items){
  if(box.h<=0)continue;
  const c=box.cos,s=box.sin,pad=Math.abs(box.slope)*box.d;
  if(ymin>=box.h+pad+r||ymax<box.low-pad-r)continue;
  let w=box.w+r,d=box.d+r;
  const ex=Math.abs(c)*w+Math.abs(s)*d,ez=Math.abs(c)*d+Math.abs(s)*w;
  if(box.x-ex>xmax||box.x+ex<xmin||box.z-ez>zmax||box.z+ez<zmin)continue;
  const x=(a.x-box.x)*c-(a.z-box.z)*s,z=(a.x-box.x)*s+(a.z-box.z)*c;
  const vx=dx*c-dz*s,vz=dx*s+dz*c;
  const y=a.y-box.slope*z,vy=dy-box.slope*vz;
  const lo=box.low-(height||r),hi=box.h+(height?-.0001:r);
  if(height&&box.kind==='road'&&y>=hi-.11)continue;
  if(height&&Math.abs(x)<w&&Math.abs(z)<d&&y>=lo&&y<hi){
   // On leaving a roof the toes can clear the lip before the full
   // avoidance radius does. Allow travel out, but never back into the wall.
   if(Math.abs(x)-box.w>Math.abs(z)-box.d)w=Math.abs(x);
   else d=Math.abs(z);
  }
  if(!vx&&Math.abs(x)>w||!vz&&Math.abs(z)>d||!vy&&(y<lo||y>hi))continue;
  const tx=vx?((vx>0?-w:w)-x)/vx:-Infinity;
  const tz=vz?((vz>0?-d:d)-z)/vz:-Infinity;
  const ty=vy?((vy>0?lo:hi)-y)/vy:-Infinity;
  const t=Math.max(tx,ty,tz);
  const far=Math.min(vx?((vx>0?w:-w)-x)/vx:Infinity,
    vz?((vz>0?d:-d)-z)/vz:Infinity,vy?((vy>0?hi:lo)-y)/vy:Infinity);
  if(t>limit||far<0||t>far||height&&t<-.00001)continue;
  // The underside of a slope is handled by the headroom query.
  if(height&&t===ty)continue;
  const nx=t===tx?-Math.sign(vx):0,nz=t===tz?-Math.sign(vz):0;
  limit=Math.max(0,t);
  result={box,t:limit,nx:nx*c+nz*s,nz:nz*c-nx*s,
   x:a.x+dx*limit,y:a.y+dy*limit,z:a.z+dz*limit};
 }
 return result;
}
function streetLevel(p){
 const x=p.x,z=p.z,y=p.y;
 let floor=0,ceiling=Infinity,kind='street';
 for(const b of nearStreet(x,z,p.district)){
  if(b.h<=0||b.kind==='pier')continue;
  const u=(x-b.x)*b.cos-(z-b.z)*b.sin,v=(x-b.x)*b.sin+(z-b.z)*b.cos;
  const edge=Math.max(Math.abs(u)-b.w,Math.abs(v)-b.d);
  const top=b.h+b.slope*v;
  if(edge<=(b.kind==='road'?.64:.35)&&top<=y+(p.air?.0002:.2)&&top>floor){
   floor=top;kind=b.kind;
  }else if(b.kind==='road'&&edge<=frontRadius&&y<b.low+b.slope*v){
   const room=b.low+b.slope*v-frontHeight;
   if(y<=room+.12)ceiling=Math.min(ceiling,room);
  }
 }
 return {floor,kind,ceiling:Math.min(ceiling,Math.min(76,(p.baseY||0)+flightCeiling))};
}
function streetLanding(p,level){
 p.ground=level.kind;p.baseY=level.floor;
 p.streetLandings=(p.streetLandings||0)+Number(level.floor>0);
}
// Solve the descending arc at scatter time. The horizontal drag matches
// wreck.js, so a skipped frame cannot lose a piece through a landing pad.
function streetScrap(at,vel,ground,city){
 const fall=(height)=>vel.y*vel.y+86*(at.y-height-.36);
 let floor=0,bounce=ground,support=-1;
 const drag=t=>(1-Math.exp(-1.36*t))/1.36;
 for(const b of frontSpace(city).list){
  if(b.h<=0)continue;
  if(b.kind==='pier'||at.y<b.low-Math.abs(b.slope)*b.d)continue;
  if(Math.abs(at.x-b.x)>b.w+b.d+Math.abs(vel.x)/1.36||
     Math.abs(at.z-b.z)>b.w+b.d+Math.abs(vel.z)/1.36)continue;
  const x=at.x-b.x,z=at.z-b.z;
  const along=x*b.sin+z*b.cos,speed=vel.x*b.sin+vel.z*b.cos;
  const y=b.h+b.slope*along;
  if(at.y<y-.15||fall(y)<0)continue;
  let t=(vel.y+Math.sqrt(fall(y)))/43;
  const deck=y+b.slope*speed*drag(t);
  if(t<=0||fall(deck)<0)continue;
  t=(vel.y+Math.sqrt(fall(deck)))/43;
  if(t<=0||t>=bounce)continue;
  const s=drag(t),v=along+speed*s;
  const u=(x+vel.x*s)*b.cos-(z+vel.z*s)*b.sin;
  if(Math.abs(u)>b.w||Math.abs(v)>b.d)continue;
  floor=b.h+b.slope*v;bounce=t;support=b.lot??-1;
 }
 return {floor,bounce,support};
}
function frontMove(p,x,z){
 const start={x,z,y:p.y},goal={x:p.x,z:p.z,y:p.y};
 for(let i=0;i<3;i++){
  const hit=frontTrace(start,goal,frontRadius,1,frontHeight,p.district);
  if(!hit)break;
  p.wallTime=p.time;
  const {nx,nz}=hit;
  const approach=(goal.x-hit.x)*nx+(goal.z-hit.z)*nz;
  const speed=p.vx*nx+p.vz*nz;
  if(speed< -23&&p.district&&p.time-(hit.box.rammed??-1)>.32){
   hit.box.rammed=p.time;
   frontageHit(p,hit.box,{...hit,y:p.y+6.2},Math.min(24,-speed*.245),'ram');
  }
  start.x=hit.x+nx*.001;start.z=hit.z+nz*.001;
  goal.x+=nx*(.001-approach);goal.z+=nz*(.001-approach);
  if(speed<0){p.vx-=speed*nx;p.vz-=speed*nz}
 }
 p.x=goal.x;p.z=goal.z;
 if(streetBlock(p.x,p.z,p.y,.09,p.district))frontClear(p,frontRadius);
 const level=streetLevel(p);
 if(!p.air){
  if(p.y-level.floor>.32){
   p.air=true;p.arc='coast';p.vy=0;p.jumpAge=1;p.ground='air';
  }else{
   p.y=level.floor;p.baseY=level.floor;p.ground=level.kind;
  }
 }
}
function frontDrone(d,limit,city){
 frontClear(d,4,limit,city);
 // Pick the nearest side of the slab, then stay there while crossing it.
 for(const b of nearStreet(d.x,d.z,city)){
  if(b.kind!=='road')continue;
  const u=(d.x-b.x)*b.cos-(d.z-b.z)*b.sin,v=(d.x-b.x)*b.sin+(d.z-b.z)*b.cos;
  if(Math.abs(u)>b.w+2.6||Math.abs(v)>b.d+2.6)continue;
  const lo=b.low+b.slope*v-2.42,hi=b.h+b.slope*v+2.42;
  if(d.y<=lo||d.y>=hi)continue;
  if(d.y<(lo+hi)*.5){d.y=lo;d.vy=Math.min(0,d.vy)}
  else{d.y=hi;d.vy=Math.max(0,d.vy)}
 }
}
function streetSight(p,q){
 return frontTrace({x:p.x,y:p.y+7.6,z:p.z},q,.13,1,0,p.district);
}
function frontRound(p,a,b,kind,limit=1,r=.13){
 const city=streetDistrict(p),h=frontTrace(a,b,r,Math.min(1,limit),0,city);
 if(h){
  const power=kind==='pulse'?1:kind==='beam'?62:kind==='link'?3:r>.5?16:4;
  frontageHit(p,h.box,h,power,kind);
  if(power>=3)streetImpulse(p,h.x,h.y,h.z,power>20?19:power>6?13:6);
 }
 if(!h)return null;
 if(kind==='cover')p.coverCount=(p.coverCount||0)+1;
 else p.wallShots=(p.wallShots||0)+1;
 return h;
}
// A strike can light up the visible wall but cannot give a hit to an
// unseen victim. Resolve this before updating the relay / chain counters.
function frontBeam(p,b,hits){
 const o={x:p.x,y:p.y+7.6,z:p.z};
 const stop=frontRound(p,o,b.start,'beam',1,.31)||frontRound(p,b.start,b.exit||b.end,'beam',1,.52);
 if(stop){
  b.wall=true;b.exit={x:stop.x,y:stop.y,z:stop.z};
  const length=Math.hypot(stop.x-b.start.x,stop.y-b.start.y,stop.z-b.start.z);
  hits=hits.filter(k=>(k.depth??Infinity)<length);
 }
 hits=hits.filter(k=>!streetSight(p,k.q)&&!frontTrace(b.start,k.q,.18,1,0,p.district));
 b.contacts=hits.map(k=>k.q);
 b.target=hits.length?hits[0].id:-1;
 if(hits.length)b.end=hits[0].q;
 else if(stop)b.end=b.exit;
 return hits;
}
function streetCamera(p,camera){
 const dest=camera.position;
 const core={x:p.x,y:p.y+7.95,z:p.z};
 const eye={x:dest.x+p.x,y:dest.y,z:dest.z+p.z};
 const dx=eye.x-core.x,dy=eye.y-core.y,dz=eye.z-core.z;
 const dist=Math.hypot(dx,dy,dz);
 if(dist<1)return;
 const a=frontTrace(core,eye,.83,1,0,p.district);
 const safe=a?Math.max(.02,a.t-.58/dist):1;
 // Shorten immediately on impact. Restore the full boom gradually on
 // exit. Never rotate the player's facing or replace the lock target.
 const dt=Math.max(0,p.time-(p.boomAt??p.time));
 const old=p.boom??1;
 p.boom=Math.min(safe,1-(1-old)*Math.exp(-dt*7.55));p.boomAt=p.time;
 if(p.boom>.999)return;
 const k=p.boom;
 dest.set(dx*k,core.y+dy*k,dz*k);
 // If the wall reaches the backpack, climb above the shoulders rather
 // than looking through the rig. A second sweep respects low bridges.
 const tight=gaitEase((.425-k)/.24);
 if(tight>0){
  const rise=Math.max(0,p.y+17.8-dest.y)*tight;
  const above={x:p.x+dest.x,y:dest.y+rise,z:p.z+dest.z};
  const beam=frontTrace(core,above,.58,1,0,p.district);
  const f=beam?Math.max(0,beam.t-.012):1;
  dest.set(dest.x*f,core.y+(above.y-core.y)*f,dest.z*f);
 }
 const pull=Math.min(1,(1-k)*1.6);
 const scale=Math.min(1.43,1/Math.max(.55,k));
 camera.fov=Math.min(94,2*Math.atan(Math.tan(camera.fov*Math.PI/360)*scale)*180/Math.PI);
 camera.rotateX(.073*pull-.435*tight);
}

// CITY FRONT. Every sortie owns its collision volumes. Geometry and the
// address grid are shared, damage and fixed-clock event history never are.
function streetDistrict(p){
 if(p.district)return p.district;
 const d=p.district={active:p.cityDamage!==false,facades:[],props:new Map(),impacts:[],
  drops:[],bent:[],seq:0,revision:0,last:-1,crashes:0};
 frontSpace(d);
 return d;
}
function cityShot(d,h){
 d.impacts.push(h);
 if(d.impacts.length>72)d.impacts.shift();
}
function streetImpulse(p,x,y,z,radius,force=1){
 const d=p.district;
 if(!d?.active)return;
 const fixtures=surveyFront().fittings;
 const u=Math.floor((x-radius-5)/40),v=Math.floor((x+radius+5)/40);
 for(let i=u;i<=v;i++)for(let j=Math.floor((z-radius-5)/40);j<=Math.floor((z+radius+5)/40);j++){
  const items=fixtures.get(i*100+j);
  if(!items)continue;
  for(const f of items){
   if(d.props.has(f.id))continue;
   const dx=f.x-x,dz=f.z-z;
   const dist=Math.hypot(dx,dz,Math.max(0,y-f.h));
   if(dist>radius+f.r)continue;
   const speed=Math.hypot(p.vx,p.vz)||1;
   const ax=dx/(dist||1)+(force<1?.87*p.vx/speed:0);
   const az=dz/(dist||1)+(force<1?.87*p.vz/speed:0);
   const angle=Math.atan2(az,ax);
   const seed=(f.id*79+17)%97;
   const h={...f,dx:Math.cos(angle),dz:Math.sin(angle),birth:p.time,seed,
    force:(.74+.51*force)*(.8+seed*.004),kind:'prop'};
   d.props.set(f.id,h);d.bent.push(h);
   if(d.bent.length<4||p.time-(d.lastProp??-10)>.055){cityShot(d,{...h,y:1.1});d.lastProp=p.time}
  }
 }
}
function frontageHit(p,b,h,power,kind){
 const d=p.district;
 if(!d?.active||b.fall||b.h<=0)return;
 const t=p.time;
 if(b.kind==='roof')b.hp=Math.max(0,b.hp-power);
 if(t-(b.contact??-1)<.074&&b.hp!==0&&power<5)return;
 b.contact=t;
 const x=Math.max(b.x-b.w,Math.min(b.x+b.w,h.x)),z=Math.max(b.z-b.d,Math.min(b.z+b.d,h.z));
 const shot={kind,x:b.kind==='roof'?x:h.x,y:Math.max(.3,Math.min(h.y,b.h)),z:b.kind==='roof'?z:h.z,
  dx:h.nx||0,dz:h.nz||0,power,birth:t,seed:++d.seq*109,id:b.lot};
 cityShot(d,shot);
 if(b.kind!=='roof')return;
 // Merge hits on the same window bay, retaining several distinct scars.
 const marks=b.marks;
 let scar=marks.find(a=>Math.hypot(a.x-x,a.y-shot.y,a.z-z)<4.8);
 if(!scar){
  scar={x,y:shot.y,z,r:2.65};marks.unshift(scar);
  if(marks.length>5)marks.pop();
 }
 scar.r=Math.min(20,Math.sqrt(scar.r*scar.r+power*7.6));
 d.revision++;
 if(b.hp>0)return;
 const duration=.43+Math.sqrt(2*b.top/40);
 b.fall={...shot,duration,story:b.top,kind:'collapse'};
 d.drops.push(b);d.crashes++;
 streetImpulse(p,shot.x,shot.y,shot.z,17,1.42);
}
function districtBlast(p,q,radius,power,kind){
 const d=p.district;
 if(!d?.active)return;
 streetImpulse(p,q.x,q.y,q.z,radius,1.25);
 for(const b of d.facades){
  if(!b||b.fall)continue;
  const dx=q.x-b.x,dz=q.z-b.z;
  const x=Math.max(0,Math.abs(dx)-b.w),z=Math.max(0,Math.abs(dz)-b.d);
  const l=Math.hypot(x,z,Math.max(0,q.y-b.h));
  if(l>=radius)continue;
  frontageHit(p,b,{...q,nx:x>=z?Math.sign(dx):0,nz:x<z?Math.sign(dz):0},
   Math.max(1,Math.round(power*(1-.75*l/radius))),kind);
 }
}
function advanceDistrict(p){
 const d=streetDistrict(p);
 if(!d.active||p.cpu||d.last===p.time)return;
 d.last=p.time;
 if(d.impacts.length&&p.time-d.impacts[0].birth>4.6)d.impacts=d.impacts.filter(h=>p.time-h.birth<4.6);
 if(p.y<11&&(p.v>14||p.boost>0||p.quickAge<.26||p.stepOpen))streetImpulse(p,p.x,p.y,p.z,3.5,.65);
 for(const b of d.drops){
  if(b.h<=0)continue;
  const {birth,duration}=b.fall,age=p.time-birth;
  const f=gaitSat((age-.43)/(duration-.43));
  b.h=b.top*(1-f*f);
  if(f>=1){
   // Release cover, roof support and the camera in the same tick.
   b.h=0;d.revision++;
   cityShot(d,{...b.fall,kind:'slab',y:.65,birth:p.time});
   for(const s of [-1,1])for(const k of [-1,0,1]){
    streetImpulse(p,b.x+b.w*s,0,b.z+b.d*k,14,1.6);
    streetImpulse(p,b.x+b.w*k,0,b.z+b.d*s,14,1.6);
   }
  }
 }
}
