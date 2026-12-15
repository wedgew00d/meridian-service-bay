// SKYWAY. Physical coordinates are independent of the floating render origin.
// A cooling plant is tall enough for cover. Its cap is also a landing surface.
// Low orange catch fences fold under a powered pass. All dates use pilot time.
const siteCell=40,rigRadius=2.16;
function serviceYard(){
 const site={blocks:[],cells:new Map(),events:[],broken:0,rams:0,towers:0,blocked:0,wallHits:0,seq:0};
 function install(x,z,tower=false,across=false){
  const w=tower?5.75:across?1.34:6.24,d=tower?5.75:across?6.24:1.34;
  const hp=tower?15:3;
  const b={x,z,w,d,tower,across,h:tower?12.4:3.85,hp,max:hp,id:site.blocks.length,
   fall:null,hit:-100,touch:-100};
  site.blocks.push(b);
  // 5 m padding covers the pilot and projectile radii even at cell boundaries.
  for(let i=Math.floor((x-w-5)/siteCell);i<=Math.floor((x+w+5)/siteCell);i++)
   for(let j=Math.floor((z-d-5)/siteCell);j<=Math.floor((z+d+5)/siteCell);j++){
    const key=i*128+j;
    if(!site.cells.has(key))site.cells.set(key,[]);
    site.cells.get(key).push(b);
   }
 }
 // Leave gaps between the hydraulic stops. Each station has several ways through.
 for(const [x,z] of [[-10,363],[5,347],[20,347],[-24,313],[-39,313],[39,324],
  [-53,272],[12,257],[-48,183],[-63,183],[-96,128],[-32,132],
  [-63,78],[-78,78],[-21,52],[-6,52],[-98,12],[-2,-4],[13,-4],
  [22,-108],[37,-108],[43,-190],[58,-190],[-11,-155],
  [53,-276],[68,-276],[30,-292],[0,-307],[96,-347],[111,-347],[19,-376],
  [151,-322],[89,-405],[-21,-242]])install(x,z);
 for(const [x,z] of [[-38,343],[57,355],[-104,68],[-90,-25],[-2,84],[82,-252],[112,-290],[12,-335],[132,-390]])install(x,z,false,true);
 for(const [x,z] of [[-36,403],[38,378],[-81,327],[87,309],[-73,242],[16,202],
   [-114,110],[-5,141],[-142,31],[38,23],[-71,-66],[79,-90],[-24,-183],[113,-185],
   [-10,-258],[145,-263],[-51,-318],[161,-352],[38,-410],[105,-428]])install(x,z,true);
 return site;
}
// Short segments normally consult one cell. Very long rays visit each structure
// once so one charge cannot apply its impulse several times to the same panel.
const vacantSite=[];
function siteList(site,x,z,X=x,Z=z){
 const i=Math.floor(x/siteCell),j=Math.floor(z/siteCell);
 if(Math.floor(X/siteCell)!==i||Math.floor(Z/siteCell)!==j)return site.blocks;
 return site.cells.get(i*128+j)||vacantSite;
}
// Return the first face crossed by a swept hull. Projectiles include the roof.
// Standing on a roof never blocks sideways motion away from it.
function siteTrace(site,x,y,z,X,Y,Z,r=0,body=false,limit=1){
 const dx=X-x,dy=Y-y,dz=Z-z;
 let hit=null;
 for(const b of siteList(site,x,z,X,Z)){
  if(!b.hp||Math.min(y,Y)>=b.h+(body?-.0001:r))continue;
  const a=b.w+r,c=b.d+r,l=x-b.x,h=z-b.z;
  if(Math.min(l,l+dx)>a||Math.max(l,l+dx)<-a||Math.min(h,h+dz)>c||Math.max(h,h+dz)<-c)continue;
  const sx=dx<0?1:-1,sz=dz<0?1:-1;
  const tx=dx?(sx*a-l)/dx:-Infinity,tz=dz?(sz*c-h)/dz:-Infinity;
  const ty=dy<0&&!body?(b.h+r-y)/dy:-Infinity;
  let near=Math.max(tx,tz,ty);
  const far=Math.min(dx?(-sx*a-l)/dx:Infinity,dz?(-sz*c-h)/dz:Infinity,
     dy>0&&!body?(b.h+r-y)/dy:Infinity);
  if(far<0||near>far||near>limit)continue;
  if(body&&near< -1e-6)continue; // grazing or moving off a face
  const nx=near===tx?sx:0,nz=near===tz?sz:0;
  near=Math.max(0,near);
  hit={b,t:near,nx,nz,x:x+dx*near,y:y+dy*near,z:z+dz*near};
  limit=near;
 }
 return hit;
}
function strikeSite(p,b,at,power,dx,dz,kind){
 if(!b.hp)return;
 const s=p.site,t=p.time;
 b.hp=Math.max(0,b.hp-power);
 if(b.hp&&t-b.hit<.069)return;
 b.hit=t;
 const k=1/(Math.hypot(dx,dz)||1),broken=b.hp===0;
 const h={x:Math.max(b.x-b.w,Math.min(b.x+b.w,at.x)),z:Math.max(b.z-b.d,Math.min(b.z+b.d,at.z)),
    y:Math.max(.48,Math.min(b.h,at.y)),dx:dx*k,dz:dz*k,birth:t,seed:1+b.id*97+6*s.seq++,
    kind,broken,tower:b.tower,id:b.id,speed:kind==='ram'?Math.min(95,Math.hypot(p.vx,p.vz)):0};
 if(broken){
  b.fall=h;s.broken++;s.towers+=+b.tower;
  if(kind==='ram')s.rams++;
 }
 s.events.push(h);
 if(s.events.length>48)s.events.shift();
}
function siteFloor(p){
 if(!p.site||p.y<3.84)return 0;
 for(const b of siteList(p.site,p.x,p.z)){
  if(b.hp&&p.y>=b.h-.0001&&Math.abs(p.x-b.x)<=b.w+rigRadius&&Math.abs(p.z-b.z)<=b.d+rigRadius)return b.h;
 }
 return 0;
}
function siteMove(p,x,z){
 const s=p.site;
 let X=p.x,Z=p.z;
 for(let pass=0;pass<4;pass++){
  const h=siteTrace(s,x,p.y,z,X,p.y,Z,rigRadius,true);
  if(!h)break;
  const b=h.b,dx=X-x,dz=Z-z;
  const fast=p.stepOpen||p.boost>0||p.sustain||p.quickAge<quickWindow||p.combat.blade||
    Math.hypot(p.vx,p.vz)>17||p.mission?.cruise>.1;
  const speed=-p.vx*h.nx-p.vz*h.nz;
  h.y=p.y+1.9;
  if(!b.tower&&fast){
   strikeSite(p,b,h,b.hp,dx,dz,'ram');
   continue;
  }
  if((speed>6||!b.tower)&&p.time-b.touch>.155){
   b.touch=p.time;s.wallHits++;
   strikeSite(p,b,h,b.tower?0:1,dx,dz,'graze');
   if(!b.hp)continue;
  }
  // Stop only the axis normal to the wall. The rest of this tick slides along it.
  x=h.x+h.nx*.0002;z=h.z+h.nz*.0002;
  if(h.nx){X=x;if(p.vx*h.nx<0)p.vx=0}
  if(h.nz){Z=z;if(p.vz*h.nz<0)p.vz=0}
 }
 p.x=X;p.z=Z;
 if(!p.air&&p.y>.01&&!siteFloor(p)){
  p.air=true;p.jumpAge=1;p.vy=0;p.arc='coast';
 }
}
function siteRound(p,o,q,power,kind,limit=1,r=.13){
 const h=siteTrace(p.site,o.x,o.y,o.z,q.x,q.y,q.z,r,false,Math.min(1,limit));
 if(h){
  strikeSite(p,h.b,h,power,q.x-o.x,q.z-o.z,kind);
  if(kind==='cover')p.site.blocked++;
 }
 return h;
}
function cutThroughSite(p,o,q,width,kind){
 const dx=q.x-o.x,dz=q.z-o.z;
 // A charged shot parts a whole row. Only objects intersected by the ray break.
 let h;
 while((h=siteTrace(p.site,o.x,o.y,o.z,q.x,q.y,q.z,width))){
  strikeSite(p,h.b,h,h.b.hp,dx,dz,kind);
 }
}
function siteShock(p,q,reach,kind){
 for(const b of p.site.blocks){
  if(!b.hp)continue;
  const dx=b.x-q.x,dz=b.z-q.z;
  const x=Math.max(0,Math.abs(dx)-b.w),y=Math.max(0,q.y-b.h),z=Math.max(0,Math.abs(dz)-b.d);
  if(x*x+y*y+z*z>reach*reach)continue;
  strikeSite(p,b,q,b.tower?(kind==='arrival'?15:4):3,dx,dz,kind);
 }
}
function flyPastSite(p,r){
 // A banked drone clears the cap before its centre crosses the silhouette.
 for(const b of siteList(p.site,r.x,r.z)){
  if(!b.hp||!b.tower||r.y>b.h+3)continue;
  const edge=Math.max(Math.abs(r.x-b.x)-b.w,Math.abs(r.z-b.z)-b.d);
  if(edge>=5)continue;
  const floor=(b.h+2.55)*gaitEase((5-edge)/3.4);
  if(r.y<floor){r.y=floor;r.vy=Math.max(0,r.vy)}
 }
}
