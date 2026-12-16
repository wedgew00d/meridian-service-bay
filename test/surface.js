// Run from the project root with node test/surface.js. No renderer required.
const assert=require('node:assert/strict'), fs=require('node:fs');
const {makeWaterField,makeSurfaceWake}=new Function(fs.readFileSync('src/surface.js','utf8')+
 '\nreturn {makeWaterField,makeSurfaceWake}')();
const peak=buffer=>buffer.reduce((a,b)=>Math.max(a,Math.abs(b)),0);
const sum=buffer=>buffer.reduce((a,b)=>a+b,0);
function pilot(){return {time:0,x:0,z:0,y:0,air:false,vx:0,vz:0,yaw:Math.PI,vy:0,landings:0,stepCount:0,quickCount:0,boostAge:6,hit:0,stepDir:[1,0],quickDir:[1,0],boostDir:[0,-1]}}
for(const n of [128,176]){
 const f=makeWaterField(n),mid=n>>1;
 f.reset(0,0);
 const sample=(x,z,channel)=>channel[(mid+z-Math.round(f.z/.625))*n+mid+x-Math.round(f.x/.625)];
 f.impulse(1.5625,1.5625,2.2,2,1,0,0,-.32,.55);
 const peak0=sample(2,2,f.f);
 assert.ok(peak0>.5);
 for(const [x,z] of [[2.5,0],[-3.8,4.1],[7,-10],[-12,-15],[0,0]]){
  f.follow(x,z);
  assert.equal(sample(2,2,f.f),peak0,'world-space foam must not slide');
 }
 f.follow(250,0);assert.equal(peak(f.f)+peak(f.u)+peak(f.v)+peak(f.h),0);
 f.reset(0,0);f.impulse(.3125,.3125,4.2,0,0,0,0,-.46,.55);
 for(let j=0;j<24;j++)f.integrate();
 assert.ok(Math.abs(sample(11,0,f.h))>1e-4,'wave propagates outside initial footprint');
 assert.ok(Math.abs(sample(11,0,f.h)-sample(-11,0,f.h))<.001);
 const max=peak(f.h),foam=peak(f.f);
 for(let j=0;j<300;j++)f.integrate();
 assert.ok(peak(f.h)<.005&&peak(f.f)<.005&&peak(f.h)<max&&peak(f.f)<foam);
 f.pack();assert.ok(f.rgba[4*(mid+mid*n)+1]===128);
 console.log('Grid',n,'world-space, propagation and decay OK');
}
const h=makeSurfaceWake(128),p=pilot();h.log(p);
function step(player,wake){
 player.time+=1/120;player.boostAge+=1/120;
 player.x+=player.vx/120;player.z+=player.vz/120;wake.log(player);
}
p.vz=-42;
for(let i=0;i<66;i++)step(p,h);
const total=sum(h.field.f);assert.ok(total>12);
p.vz=0;p.vx=50;p.stepCount++;
step(p,h);assert.equal(h.stats.dash,1);
p.air=true;p.vy=23;p.y=.02;
step(p,h);p.y=15;
for(let i=0;i<20;i++)step(p,h);
assert.equal(h.stats.launch,1);
assert.ok(sum(h.field.f)>total*.33,'old wake persists after launch');
p.hit=1.2;p.landings++;p.air=false;p.vy=p.y=0;
step(p,h);
const event={x:p.x,z:p.z,y:1,kind:'deck',birth:p.time};
p.arena={events:[event]};h.wreck(p.x,p.z,p.time+.04,.6);
for(let i=0;i<15;i++){step(p,h);h.log(p)}
assert.equal(h.stats.landing,1);assert.equal(h.stats.impact,2);
assert.equal(h.stats.steps,Math.floor(p.time*30+.0001));
const q=pilot();h.log(q);
assert.equal(h.history.length,0);assert.equal(peak(h.field.u)+peak(h.field.f),0);
const trace=frames=>{
 const w=makeSurfaceWake(128),p=pilot();w.log(p);
 for(let i=0;i<720;i++){
  p.vx=31*Math.sin(.022*i);p.vz=52*Math.cos(.018*i);
  step(p,w);
  if(i%frames===0){w.log(p);w.field.pack()}
 }
 assert.ok(w.history.length<165);
 return w.field.pack();
};
assert.deepEqual(trace(2),trace(5));
const f=makeWaterField(176);
f.reset(0,0);const start=performance.now();
for(let i=0;i<600;i++){
 f.follow(i*.65,0);f.impulse(i*.65,0,7,10,1,0,0,-.8,.7);f.integrate();f.pack();
}
for(const channel of [f.h,f.u,f.v,f.f])assert.ok(channel.every(Number.isFinite));
console.log('Triggers, subframe contacts, resets, 24/60Hz identity, sustained pressure OK.');
console.log('176x176 rolling field and packing / 600 ticks, mean ms:',((performance.now()-start)/600).toFixed(3));
