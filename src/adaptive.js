// Change one cost at a time. Keep the camera sampling grid intact on the
// first drop and avoid giving up coverage AA on modest frame-rate dips.
function budget(tier,msCapable){
 const scales=msCapable?[1,1,.9,.8,.8,.7,.62]:[1,1,.9,.8,.7,.62];
 const i=Math.max(0,Math.min(tier,scales.length-1));
 return {scale:scales[i],ms:msCapable&&i<4,aux:i===0?1:.8,last:scales.length-1};
}
function qualityTracker(){
 let slow=0,fast=0,skip=true;
 function reset(){slow=fast=0;skip=true}
 function step(tier,last,fps,running){
  if(!running||fps<=0){reset();return tier}
  // Ignore the first window after shader warm-up, pause or buffer allocation.
  if(skip){skip=false;return tier}
  slow=fps<30?slow+1:0;
  fast=fps>=49?fast+1:0;
  if(slow>=2&&tier<last){reset();return tier+1}
  if(fast>=4&&tier>0){reset();return tier-1}
  return tier;
 }
 return {step,reset};
}
