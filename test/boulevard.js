// Verify broad-phase coverage independently of the collision index.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=()=>vm.runInNewContext(fs.readFileSync('src/boulevard.js','utf8')+
 '\n;({plan:surveyFront(),frontClear,frontStations})');
const {plan,frontClear,frontStations}=read();
assert.equal(JSON.stringify(plan),JSON.stringify(read().plan));
function blocked({x,z,y},margin){
 return plan.blocks.some(r=>r.h>y&&Math.abs(x-r.x)<r.w+margin&&Math.abs(z-r.z)<r.d+margin);
}
for(const q of frontStations)assert.ok(!blocked({...q,y:0},4));
let tested=0,resolved=0;
for(const [limit,radius,y] of [[600,2.52,0],[595,4,17],[160,2.52,0],[155,4,7],[104,2.52,0]]){
 for(let x=-limit;x<=limit;x+=5)for(let z=-limit;z<=limit;z+=5){
  const agent={x,z,y,vx:58,vz:-26};
  const contact=blocked(agent,radius);
  frontClear(agent,radius,limit);
  assert.ok(Math.abs(agent.x)<=limit&&Math.abs(agent.z)<=limit);
  assert.ok(!blocked(agent,radius),JSON.stringify([x,z,limit,agent]));
  if(contact)resolved++;
  else assert.ok(agent.x===x&&agent.z===z);
  tested++;
 }
}
// Tangential drift survives a lateral hit. A second correction is a no-op.
const side={x:460,y:0,z:386,bound:600,vx:-58,vz:12};
frontClear(side);
assert.equal(side.vx,0);assert.equal(side.vz,12);
const stopped={...side};
frontClear(side);
assert.deepEqual(side,stopped);
for(let z=386;z>0;z-=.5)assert.ok(!blocked({x:500,z,y:0},2.52));
console.log('City lots / spans / static colliders',plan.lots.length,plan.spans.length,plan.blocks.length);
console.log('Grid samples / contacts',tested,resolved);
