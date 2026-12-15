// Two independent chassis. The shared hit stop locks a contact pose, never the
// input queue, charge clock, in-flight rounds, or an unrelated third actor.
function chassisImpact(){
 return {enabled:true,hold:null,hit:null,events:[],lastLight:-10,
  stops:0,throws:0,off:0,clock:0,rate:1,serial:0,scars:[],travel:0};
}
function braceContact(p,ticks){
 const k=p.impact;
 k.hold={until:p.time+ticks*rangeStep,pose:p.pose,x:p.x,z:p.z};
 k.stops++;
}
// Contact is classified once on the tick damage was actually received.
// Small hits can interrupt recharge but cannot stack camera or recoil impulses.
function impactContact(target,source,kind,was,side){
 const k=target.impact,d=target.duel,t=target.time;
 if(!k?.enabled||!source)return;
 const fall=d.hp<=0,broken=was>0&&!d.shield,shield=was>0&&!broken;
 const sword=kind==='heavy'||kind==='smash'||kind==='cut',beam=kind==='beam';
 const major=fall||broken||beam||sword||kind==='volley';
 if(!major&&t-k.lastLight<.145)return;
 if(!major)k.lastLight=t;
 const x=target.x-source.x,z=target.z-source.z,len=Math.hypot(x,z)||1;
 const dx=x/len,dz=z/len;
 const power=fall?1.62:broken?1.19:kind==='heavy'?1.08:kind==='smash'?.93:beam?.79:sword?.57:kind==='volley'?.38:.115;
 const energy=power*(shield?.64:1);
 const id=++k.serial,lean=side<0?-1:1;
 const body=cockpitCenter(target);
 const h={birth:t,kind,id,hull:d.lastHull===t,shield,broken,fall,sword,beam,major,energy,side:lean,dx,dz,
  x:body.x-dx*1.78+dz*lean*.54,y:body.y+.77,z:body.z-dz*1.78-dx*lean*.54};
 if(broken)k.off++;
 k.events.push(h);
 if(!major&&k.hit&&t-k.hit.birth<.39)return;
 // Use the existing contact frames of the three manual slashes. The pilot
 // can cancel on the very next tick, even while the other rig is recoiling.
 const frames=sword?(kind==='heavy'?9:kind==='smash'?7:4):0;
 if(frames){
  braceContact(target,frames);braceContact(source,frames);
  if(source.combat.blade)source.combat.blade.hold=frames;
 }
 h.release=t+frames*rangeStep;
 h.span=fall?.52:kind==='heavy'||kind==='smash'?.335:broken?.31:.215;
 h.travel=fall?9.6:(kind==='heavy'?3.65:kind==='smash'?3.18:broken?1.15:beam?.98:sword?.45:0)*(shield?.48:1);
 // Exact guard depletion lands on the field, without displacing a pilot
 // behind it. A little pose recoil is enough for a blocked ranged attack.
 if(!sword&&!fall&&d.lastHull!==t)h.travel=0;
 h.lift=fall?2.72:kind==='heavy'?1.06:kind==='smash'?.79:broken?.37:0;
 if(shield)h.lift*=.33;
 if(h.travel>=2)k.throws++;
 k.hit=h;
 // Marks are stored in the bind space of the enamel. Only an actual hull
 // hit leaves a mark. Shield hits, including an exact depletion, leave none.
 if(d.lastHull===t&&(major||!k.scars.length||t-k.scars[0].birth>.72)){
  const facing=bodyYaw(target),nx=-dx*Math.cos(facing)+dz*Math.sin(facing);
  const lateral=Math.max(-1,Math.min(1,nx*.8+.34*lean));
  const high=id%3?8.32:7.77;
  k.scars.unshift({x:1.74*lateral,y:high+sword*.28,tilt:(sword?.74:.26)*lean,birth:t});
  if(k.scars.length>3)k.scars.length=3;
 }
}
function advanceImpact(p,i,dt){
 const k=p.impact,t=p.time;
 while(k.events.length&&t-k.events[0].birth>1.72)k.events.shift();
 if(!k.enabled)return;
 if(k.hold&&(t>k.hold.until+1e-7||i.jump||p.stepAge===0||p.quickAge===0||p.boostAge===0)){
  k.hold=null;
 }
 // Don't erase vertical momentum. Pin the contact on the deck until release.
 if(k.hold&&!p.air){p.x=k.hold.x;p.z=k.hold.z}
 const h=k.hit;
 if(!h||!h.travel||t<=h.release)return;
 const a=(t-h.release)/h.span,b=a-dt/h.span;
 if(b>=1)return;
 const slide=u=>1-(1-gaitSat(u))**2.4;
 const travel=h.travel*(slide(a)-slide(b));
 const sx=p.x,sz=p.z;
 p.x=Math.max(-p.bound,Math.min(p.bound,sx+h.dx*travel));
 p.z=Math.max(-(p.depth??p.bound),Math.min(p.depth??p.bound,sz+h.dz*travel));
 k.travel+=Math.hypot(p.x-sx,p.z-sz);
}
// Add a torsional recoil to the pelvis first, let the upper chassis and
// free leg lag behind, then settle back onto the leg facing the impulse.
function impactPose(p,pose){
 const k=p.impact,h=k.hit;
 if(!k.enabled)return pose;
 if(k.hold)return k.hold.pose;
 if(!h)return pose;
 const a=p.time-h.release;
 if(h.fall&&a>.32){
  const sink=gaitEase((a-.32)/.36);
  pose.offset[1]-=.133*sink;
  pose.pelvisAngles[0]-=14*sink;
  pose.commands.pitch-=18*sink;
  pose.commands.nod+=16*sink;
  pose.commands.lean+=9*h.side*sink;
 }
 if(a<=0||a>.71)return pose;
 const v=gaitSat(a/h.span),inAir=4*v*(1-v),rise=h.lift*inAir;
 const yaw=bodyYaw(p),forward=h.dx*Math.sin(yaw)+h.dz*Math.cos(yaw),cross=h.dx*Math.cos(yaw)-h.dz*Math.sin(yaw);
 const hand=h.side,sign=Math.abs(cross)>.52?Math.sign(cross):hand;
 const gain=h.energy*(p.stepAge<.15&&!h.fall?.36:1);
 const arc=gain*Math.sin(16*a)*Math.exp(-7.6*a)*1.83;
 const delayed=gain*Math.sin(14*a)*Math.exp(-6.7*a)*1.88;
 const body=pose.commands;
 pose.pelvisAngles[0]+=forward*(9*arc+6.2*rise);
 pose.pelvisAngles[1]+=hand*(13*arc+4*rise);
 pose.pelvisAngles[2]-=(9*cross+4*sign)*arc;
 pose.offset[1]+=rise/p.scale;
 body.pitch+=forward*15*delayed;
 body.waist+=hand*(17*delayed+4*rise);
 body.lean-=sign*10*arc;body.nod-=11*delayed;
 for(const s of [-1,1]){
  const near=s===sign,leg=pose.targets[s];
  const w=Math.max(0,delayed);
  leg.lift+=rise/p.scale+Math.min(.21,(near?.096:.02)*w+.039*rise);
  leg.step+=Math.min(.31,.066*rise+.075*w)*(near?-1:.74);
  leg.pitch+=(near?18:8)*w;
  body['spread'+s]+=(near?22:8)*delayed;
  body['elbow'+s]+=(near?-13:18)*arc;
 }
 return pose;
}
// Slow only the resolved finish. Playback credits are accumulated on the
// fixed clock, so 30/60/120 Hz and offline capture share the same timing.
function finishTick(p){
 const k=p.impact;
 if(!k?.enabled||!p.ace?.result)return true;
 if(p.ace.slow===false){k.rate=1;k.clock=0;return true}
 const age=p.time-p.ace.finish;
 k.rate=.31+.69*gaitEase((age-.20)/.29);
 k.clock+=k.rate;
 if(k.clock<1-1e-9)return false;
 k.clock-=1;
 return true;
}
function impactInfo(p){
 if(!p.ace)return null;
 const info=k=>({stops:k.stops,throws:k.throws,breaks:k.off,scars:k.scars.length,
  travel:k.travel,contact:k.hit?.kind,held:!!k.hold,events:k.events.length});
 return {enabled:p.impact.enabled,rate:p.impact.rate,pilot:info(p.impact),rival:info(p.ace.unit.impact)};
}
