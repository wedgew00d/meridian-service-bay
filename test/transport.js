// Exercise the actual volume decoder, GPU atlas packing and fixed-step gust without a GL driver.
// Run with node test/transport.js from the project directory.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const program=fs.readFileSync('src/packed.js','utf8')+fs.readFileSync('src/plume.js','utf8')
  .replace('PLUME_RLE',require('node:zlib').deflateSync(fs.readFileSync('lighting/plume.rle')).toString('base64'));
const {cache,wind}=vm.runInNewContext(program+'\n;({cache:plumeCache(),wind:crossDraft()})',
 {T:require('three'),atob,unzlibSync:require('node:zlib').inflateSync});
const {width:W,height:H,depth:D,data}=cache.tex.image;
const frame=W*H*D/6;
assert.equal(frame,56*84*48);
const copy=(a)=>Buffer.from(a);
const previous=copy(data);
cache.sample(6);
assert.deepEqual(copy(data),previous);
cache.sample(-1/24);
assert.equal(cache.mixTime.value,.5);
for(let i=0;i<72;i++){
 const last=copy(data);
 cache.sample(i/12);
 assert.equal(cache.mixTime.value,0);
 for(let z=0;z<D;z++){
  const offset=z*W*H;
  assert(last.subarray(offset+W*H/2,offset+W*H)
    .equals(data.subarray(offset,offset+W*H/2)), 'frame boundary '+i);
 }
}
cache.sample(0);
assert(previous.equals(data));
console.log('PASS three outlets, 72 atlas boundaries, wrap and negative seek');
const state=()=>copy(wind.texture.image.data);
wind.trigger(0);
assert.equal(wind.update(-.1),0);
wind.update(0);
assert(state().every(v=>v===128));
for(let j=1;j<=42;j++)wind.update(j/30);
const reference=state();
assert(reference.some(v=>v>180));
for(const fps of [12,30,60,144]){
 wind.trigger(5);
 for(let t=0;t<1.4;t+=1/fps)wind.update(5+t);
 wind.update(6.4);
 assert(reference.equals(state()),'rate '+fps);
 assert.equal(wind.update(9.4),0);
 wind.update(6.4);
 assert(reference.equals(state()),'rewind');
}
wind.stop();
assert.equal(wind.update(1.4),0);
console.log('PASS identical flow at 12, 30, 60 and 144 Hz sampling, fade, reset and rewind');
