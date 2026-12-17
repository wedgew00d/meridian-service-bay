// The time-of-day envelope never takes ownership of the pilot clock.
const assert=require('node:assert/strict'),fs=require('node:fs');
const code=fs.readFileSync('src/weather.js','utf8').split('const weatherBlock=')[0];
const {marineClimate,maritimePresets}=new Function(code+'\nreturn {marineClimate,maritimePresets}')();
const modes=['clear','sunset','night','rain'];
const test=marineClimate('bogus');
assert.equal(test.preset.id,'clear');
assert.deepEqual(maritimePresets.map(p=>p.id),modes);
const check=c=>{
 assert(Math.abs(c.mix.reduce((a,b)=>a+b)-1)<1e-12);
 assert(c.mix.every(x=>x>=0&&x<=1));
 assert(Object.values(c.colors).flat().every(Number.isFinite));
 assert(Math.abs(Math.hypot(...c.colors.light)-1)<1e-12);
};
assert(!test.set('storm'));
for(const slot of modes){
 const c=marineClimate(slot);check(c);
 const a=[...c.mix];c.set();c.advance(0);
 assert.deepEqual(c.mix,a);
 c.advance(.22);check(c);
 assert.notDeepEqual(c.mix,a);
 const b=[...c.mix];c.set();assert.deepEqual(c.mix,b);
 c.advance(2);assert.equal(c.moving,false);check(c);
 c.set(slot,0);assert.deepEqual(c.mix,a);check(c);
}
for(let i=0;i<1500;i++){
 if(!(i%7))test.set();
 for(const k of ['light','horizon','key','ambient','bounce','foam']){
  assert.equal(test.colors[k].length,3);
 }
 test.advance(i%4===0?1/20:1/60);check(test);
}
function track(hz){
 const c=marineClimate('clear');
 const trace=[];
 for(let i=0;i<hz*5;i++){
  if(i%(hz/2)===0)c.set();
  c.advance(1/hz);check(c);
  if((i+1)%(hz/2)===0)trace.push(...c.mix);
 }
 return trace;
}
const a=track(24),b=track(60);
assert(a.every((v,i)=>Math.abs(v-b[i])<1e-12));
console.log('Four skies, retained phase, fast reversals, no time advance, 24/60 Hz OK');
