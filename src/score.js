// Small diegetic score, mixed through the same bay impulse as the workshop.
// Sample envelopes from the absolute film clock so speed, cue and hold agree.
function inspectionSound(ctx,master,reverb,noise){
 function voice(hz,pan,send){
  const osc=ctx.createOscillator(),level=ctx.createGain(),space=ctx.createStereoPanner();
  osc.frequency.value=hz;level.gain.value=0;space.pan.value=pan;
  osc.connect(level);level.connect(space);space.connect(master);
  const tail=ctx.createGain();tail.gain.value=send;space.connect(tail);tail.connect(reverb);
  osc.start();
  return {hz,f:osc.frequency,a:level.gain}
 }
 const tones=[[55,0,.4],[110.08,-.28,.44],[164.8,.35,.64],[220.1,-.53,.54],
  [261.63,.48,.52],[329.63,-.34,.72],[440.2,.22,.71],[658.9,.48,.48],[987.7,-.27,.47]];
 const group=tones.map(t=>voice(...t));
 const mist=ctx.createBiquadFilter(),air=ctx.createGain(),pan=ctx.createStereoPanner();
 mist.type='bandpass';mist.Q.value=.66;air.gain.value=0;
 noise.connect(mist);mist.connect(air);air.connect(pan);pan.connect(master);pan.connect(reverb);
 const pulse=(t,start,decay)=>t<start?0:(1-Math.exp(-85*(t-start)))*Math.exp(-decay*(t-start));
 let hot=false;
 return (time,now,running)=>{
  if(time<0&&!hot)return;
  const t=Math.max(0,time);
  hot=time>=0;
  const amount=hot&&running?duty(t,0,.26)*(1-duty(t,17.56,18)):0;
  const open=windowAt(t,.14,2.66,4.01,6.05);
  const end=windowAt(t,12.1,15.98,17.38,18);
  const hit=pulse(t,4.15,4.9)+pulse(t,15.95,2.9);
  const lock=pulse(t,9.78,8)+.64*pulse(t,11.6,8);
  const chime=pulse(t,14.66,2.65),scan=windowAt(t,12.29,12.94,13.71,14.44);
  const weights=[.033*(open+end)+.048*hit,.013+.013*end,.012*open+.019*end,
    .012*open+.012*end+.019*lock,.009*end,.008*open+.014*end,.011*chime+.004*scan,
    .013*chime+.005*scan,.009*pulse(t,14.85,3.12)];
  for(let i=0;i<group.length;i++){
   const a=group[i],detune=i===0?6*hit:i>5?scan*9:.12*Math.sin(t*.61+i);
   a.f.setTargetAtTime(a.hz+detune,now,.055);
   a.a.setTargetAtTime(weights[i]*amount,now,.032)
  }
  const blast=windowAt(t,0,.41,1.11,2.41);
  mist.frequency.setTargetAtTime(420+1020*blast+1400*scan,now,.083);
  pan.pan.setTargetAtTime(-.57*blast+.25*scan,now,.14);
  air.gain.setTargetAtTime(amount*(.116*blast+.022*scan+.061*lock),now,.072)
 };
}

// Four audible steps: individual relays, spin-up, optics lock and a settled chord.
// Derive envelopes from the playhead, including when the timeline runs at 1/4 speed.
function ignitionSound(ctx,master,reverb,noise){
 const bank=[];
 for(const [freq,pan,kind] of [[48,0],[98,-.33],[146.83,.32],[196,.45],[293.66,-.59],
      [369.99,.21],[493.88,-.23],[739.99,.42],[1174.66,.28],[184,-.38,'triangle']]){
  const o=ctx.createOscillator(),g=ctx.createGain(),p=ctx.createStereoPanner();
  o.frequency.value=freq;o.type=kind||'sine';g.gain.value=0;p.pan.value=pan;
  o.connect(g);g.connect(p);p.connect(master);p.connect(reverb);o.start();
  bank.push([o.frequency,g.gain,freq]);
 }
 const relay=ctx.createBiquadFilter(),clack=ctx.createGain(),stage=ctx.createStereoPanner();
 relay.type='bandpass';relay.frequency.value=2450;relay.Q.value=.83;clack.gain.value=0;
 noise.connect(relay);relay.connect(clack);clack.connect(stage);stage.connect(master);stage.connect(reverb);
 const hit=(t,a,k)=>t<a?0:(1-Math.exp(-116*(t-a)))*Math.exp(-k*(t-a));
 let last=false;
 return (time,now,on)=>{
  if(time<0&&!last)return;
  last=time>=0;
  const t=Math.max(0,time),s=powerAt(t);
  const f=last&&on?duty(t,0,.29)*(1-duty(t,17.24,18)):0;
  const click=[.33,.71,1.1,1.5,1.91,2.36,2.78].reduce((v,n)=>v+hit(t,n,21),0);
  const latch=hit(t,5.03,10)+hit(t,6.42,13)+hit(t,7.36,9);
  const coil=windowAt(t,3.05,3.58,4.91,5.52),focus=windowAt(t,10.28,10.94,11.11,11.32);
  const flash=hit(t,11.22,3.2),bell=hit(t,11.36,1.58),answer=hit(t,11.67,2.03);
  const bass=hit(t,3.05,4)+hit(t,5.02,4)+hit(t,7.89,3.1)+flash+hit(t,15.1,2.67);
  const bed=duty(t,11.35,14.73),lift=duty(t,13.63,15.18);
  clack.gain.setTargetAtTime(f*(.17*click+.31*latch+.088*flash),now,.015);
  stage.pan.setTargetAtTime(-.58+.96*duty(t,0,5.77),now,.09);
  const gains=[.13*bass+.047*click+.028*lift,.014+.022*bed,.018*s.charge+.011*lift,
   .009+.017*coil+.013*bed,.024*bed+.013*bell,.012*lift+.008*answer,
   .012*bed+.017*bell,.018*answer+.004*lift,.006*answer+.008*flash,.038*coil+.019*focus+.021*latch];
  for(let i=0;i<bank.length;i++){
   const [hz,gain,h]=bank[i];
   let pitch=i===0?49+52*bass+44*click:i===9?(t<8?85+400*s.charge:412+565*s.eye):h+.17*Math.sin(i+t);
   hz.setTargetAtTime(pitch,now,.031);gain.setTargetAtTime(gains[i]*f,now,i===0?.015:.032);
  }
 };
}

// Servo envelopes are sampled in animation time. A jump on the timeline
// never turns the distance from the previous pose into a spurious impact.
function driveSignature(index,t,mode,stride=1,scale){
 const sec=labClips[index].duration;
 const sample=u=>driveClip(index,(u+sec)%sec,mode,stride,scale);
 const now=sample(t),a=sample(t-.04),b=sample(t+.04);
 const sat=x=>Math.max(0,Math.min(1,x));
 const speed=k=>Math.abs(b.commands[k]-a.commands[k])/.08;
 const fall=(b.offset[1]-a.offset[1])/.08;
 const travel=(b.offset[0]-a.offset[0])/.08;
 const weight=sat(2.4*Math.hypot(fall,travel));
 const down=sat((-now.offset[1]-.05)*10);
 const stop=sat(((a.offset[1]+b.offset[1]-2*now.offset[1])/.0016-.7)*.34)*down;
 const neck=sat((speed('neck')+speed('waist'))/210);
 return {weight,neck,stop,pressure:sat(Math.abs(fall)*3.2),
   arm:[-1,1].map(s=>sat((speed('shoulder'+s)+speed('elbow'+s))/165))};
}
function motionSound(ctx,master,reverb,noise){
 function voice(type,hz,q,pan,send){
  const source=type==='air'?noise:ctx.createOscillator();
  if(source!==noise){source.type=type;source.frequency.value=hz;source.start()}
  const tone=ctx.createBiquadFilter(),stereo=ctx.createStereoPanner(),gain=ctx.createGain(),wet=ctx.createGain();
  tone.type='bandpass';tone.Q.value=q;tone.frequency.value=hz;
  stereo.pan.value=pan;gain.gain.value=0;wet.gain.value=send;
  source.connect(tone);tone.connect(gain);gain.connect(stereo);stereo.connect(master);stereo.connect(wet);wet.connect(reverb);
  return {volume:gain.gain,freq:source===noise?tone.frequency:source.frequency};
 }
 // Separate the first edge contact from the delayed weight on the whole pad.
 const deck=voice('sine',61,.85,0,.47);
 // Reuse a small bank of voices. Envelope edges are scheduled on the
 // audio clock so a longer render frame does not stretch a transient.
 const pulse=voice('triangle',290,.56,.08,.14),snap=voice('air',2450,1.04,.12,.13);
 const drive=voice('sawtooth',150,1.61,.14,.23),ratchet=voice('air',1130,1.9,.05,.11);
 const thud=voice('sine',123,.66,.08,.18),bell=voice('sine',2830,1.32,.28,.34);
 const coil=voice('sine',620,1.1,-.12,.31),liftTone=voice('sine',430,1.21,.11,.28);
 const confirm=voice('sine',1580,1.23,.16,.43),bass=voice('sine',86,.66,0,.40);
 const flux=voice('triangle',193,.68,-.13,.32),burstAir=voice('air',1380,1.12,.1,.64);
 const stream=voice('air',865,.92,-.16,.46),drone=voice('triangle',119,.69,.13,.29);
 const sweepAir=voice('air',1300,.72,-.29,.38),edgeTone=voice('triangle',650,.8,.18,.3);
 const cutBass=voice('sine',84,.72,0,.42),cutPop=voice('air',2230,1.13,.25,.51);
 const breach=voice('triangle',903,1.8,-.14,.42),fracture=voice('air',3120,.57,.1,.5);
 const cascade=voice('sine',890,1.1,.14,.42);
 const boom=voice('sine',82,.78,0,.74),debris=voice('air',530,.53,.1,.84);
 const radar=voice('sine',770,1.1,0,.44),splitTone=voice('triangle',1320,.8,.06,.45);
 const hullTone=voice('air',820,.9,.04,.42),screenTone=voice('sine',460,.72,-.06,.51);
 const clang=voice('triangle',339,1,.07,.56),rattle=voice('air',2640,.83,-.13,.43);
 const thump=voice('sine',101,.79,0,.42);
 let notice={};
 let lastFracture=-10,lastDetonation=-10,lastDeck=-10;
 let lastCut=null,cutAt=-10;
 let firing=null,lastShot=0,lastHit=0,previousBeam=null,readyTone=-10;
 function edge(v,at,start,end,peak,life){
  v.freq.cancelScheduledValues(at);v.volume.cancelScheduledValues(at);
  v.freq.setValueAtTime(start,at);
  v.freq.exponentialRampToValueAtTime(end,at+life*.76);
  v.volume.setValueAtTime(.0001,at);
  v.volume.linearRampToValueAtTime(peak,at+.002);
  v.volume.exponentialRampToValueAtTime(.0001,at+life);
 }
 // Reuse a small stereo pair for the delayed hull breakup and falling metal.
 const split=[-.59,.59].map(pan=>voice('air',480,.72,pan,.87));
 const rumble=voice('sine',68,.92,0,.51);
 const punch=voice('sine',91,1,0,.18),shear=voice('air',1360,.84,-.23,.58);
 const shard=voice('triangle',1950,.79,.32,.69);
 const chime=voice('sine',1370,1,.27,.4),crack=voice('air',760,.64,.25,.6);
 const jet=voice('air',810,.86,0,.61),damper=voice('air',460,1.8,0,1.1);
 // Separate the low spool, broadband thrust and brief reverse hiss.
 const spool=voice('triangle',112,.56,0,.31),core=voice('sine',51,.62,0,.36);
 // Near-field wash has little room return. A low rolling band lingers
 // after contact and two short, decorrelated hiss bands follow the spray.
 const rainfall=voice('air',3280,.54,.19,.12);
 const gust=voice('air',430,1.12,-.32,.26);
 const surf=voice('air',222,.82,.04,.082);
 const spume=[-.73,.73].map(pan=>voice('air',1250,.82,pan,.074));
 const wash=[-.62,.62].map(p=>voice('air',285,.54,p,.69));
 const pads=[-.38,.38].map(pan=>[voice('air',356,1.36,pan,.86),voice('air',1830,2.4,pan,.64)]);
 const servo=[voice('triangle',177,.56,-.42,.77),voice('triangle',182,.56,.42,.77)];
 const lower=voice('triangle',97,.68,0,.4),hydraulics=voice('air',610,.79,0,.82);
 const stop=voice('sine',59,1,0,.54),clamp=voice('air',338,2.2,0,.9),scanner=voice('air',1680,4.1,0,.44);
 const wingChirp=voice('sine',930,.8,.16,.24),wingRush=voice('air',1700,1.1,-.18,.46);
 // The metal return and the bright chirp can overlap. Playing both on
 // the same envelope used to swallow the return during a staggered salvo.
 const shuttle=[-.45,.45].map(p=>voice('air',1350,3,p,.56));
 let lastAux=-10;
 let active=false;
 return (lab,now,run)=>{
  const live=lab.active&&run;
  if(!live&&!active)return;
  active=live;
  const flight=live&&lab.pilot;
  const volley=flight&&flight.combat;
  if(firing!==volley){
   firing=volley;lastShot=lastHit=0;readyTone=cutAt=-10;lastCut=null;lastAux=-10;
   lastFracture=lastDetonation=lastDeck=-10;
   notice={};
   for(const v of [clang,rattle,thump,rumble,...split,punch,shear,shard,radar,splitTone,hullTone,screenTone,breach,fracture,boom,debris,...shuttle,wingRush,wingChirp,pulse,snap,thud,ratchet,chime,crack,bell,confirm,bass,flux,burstAir,sweepAir,edgeTone,cutBass,cutPop]){
    v.volume.cancelScheduledValues(now);v.volume.setTargetAtTime(0,now,.006);
   }
  }
  if(flight?.duel){
   const d=flight.duel;
   const fresh=k=>{
    const prev=notice[k];notice[k]=d[k];
    return d[k]!==prev&&flight.time-d[k]<.12;
   };
   const m=flight.mission;
   if(m&&notice.phase!==m.phase&&!m.brief){
    notice.phase=m.phase;
    if(m.phase==='alarm'){
     for(const shift of [0,.42,.84])edge(radar,now+shift,870,425,.20,.27);
     edge(hullTone,now,122,40,.85,.31);
    }else if(m.phase==='inbound'){
     edge(screenTone,now,545,770,.116,.19);
     edge(screenTone,now+.145,770,1080,.129,.2);
    }else if(m.phase==='transit'){
     edge(screenTone,now,615,837,.13,.14);
     edge(screenTone,now+.135,837,1248,.16,.24);
    }else if(m.phase==='boss'){
     edge(breach,now,285,62,.42,.31);
    }
   }
   if(m?.phase==='alarm'&&m.approach){
    const h=m.approach;
    if(notice.swoop!==h){
     notice.swoop=h;
     edge(wingRush,now,3250,280,.32,1.37);
     edge(wingChirp,now,318,1050,.11,1.13);
    }
    if(h.touch&&notice.stop!==h){
     notice.stop=h;
     edge(hullTone,now,1200,94,.46,.73);
     edge(boom,now,172,37,.6,.64);
     edge(fracture,now,2110,585,.29,.28);
    }
   }
   if(fresh('lastHot')){
    edge(screenTone,now,114,542,.20,.41);edge(hullTone,now+.13,1760,231,.26,.43);
   }
   if(fresh('lastCue')){
    // Warn by ear as well as colour. The rising charge and short
    // descending slash have different contours from the paired bolts.
    if(d.warning?.kind==='quake'){
     edge(screenTone,now,100,361,.34,1.14);
     for(let i=0;i<3;i++)edge(radar,now+i*.39,333,665,.164,.173);
    }else if(d.warning?.role===3||d.warning?.kind==='flare'){
     edge(screenTone,now,76,278,.31,.89);edge(splitTone,now,258,914,.12,.78);
    }else if(d.warning?.role===2){
     edge(splitTone,now,764,2820,.13,1.01);edge(hullTone,now+.38,1080,3700,.16,.63);
    }else if(d.warning?.role===1){
     edge(screenTone,now,149,868,.21,.69);
    }else if(d.warning?.kind==='ray'){
     edge(radar,now,382,935,.132,.37);edge(radar,now+.38,819,1580,.12,.49);
    }else if(d.warning?.kind==='slash'){
     edge(radar,now,1160,654,.142,.137);edge(radar,now+.132,921,474,.143,.176);
    }else if(d.warning?.echo){
     for(const n of [0,.11,.22])edge(radar,now+n,942,1360,.112,.086);
    }else{
     edge(radar,now,625,880,.132,.148);edge(radar,now+.157,810,1130,.125,.159);
    }
   }
   if(fresh('lastLaunch')){
    if(flight.titan?.lastWave===d.lastLaunch){
     edge(screenTone,now,204,43,.77,.88);edge(fracture,now,1071,281,.54,.73);
    }else if(flight.titan?.lastRay===d.lastLaunch||flight.mission?.flight?.rays.at(-1)?.birth===d.lastLaunch){
     edge(hullTone,now,3490,138,.59,.48);edge(splitTone,now,1590,520,.25,.36);
    }else if(flight.ace?.beam?.birth===d.lastLaunch){
     edge(hullTone,now,2870,246,.67,.75);edge(screenTone,now,255,60,.29,.61);
    }else if(flight.ace?.slash?.birth===d.lastLaunch){
     edge(hullTone,now,295,2340,.53,.32);edge(hullTone,now+.29,2650,373,.43,.36);
    }else edge(hullTone,now,1240,490,.32,.33);
   }
   if(fresh('lastCut')){
    edge(splitTone,now,1440,370,.18,.18);
    edge(hullTone,now,5300,840,.2,.24);
   }
   if(fresh('lastHit')){
    if(d.lastHull===d.lastHit){
     edge(hullTone,now,1630,146,.76,.35);edge(screenTone,now,166,51,.59,.32);
    }else{
     edge(hullTone,now,4310,920,.45,.22);edge(screenTone,now,710,179,.34,.26);
    }
   }
   if(fresh('lastOff'))edge(splitTone,now,690,86,.28,.57);
   if(fresh('lastFull'))edge(screenTone,now,540,1110,.14,.38);
  }
  if(flight?.impact?.enabled)for(const rig of [flight,flight.ace.unit]){
   const h=rig.impact.hit,key=rig===flight?'home':'away';
   if(!h?.major||notice[key]===h||flight.time-h.birth>.12)continue;
   notice[key]=h;
   if(h.broken){
    edge(shard,now,2920,1450,.124,.29);
    edge(shard,now+.116,1980,952,.083,.42);
   }
   if(h.hull||h.broken){
    edge(punch,now+.013,132,h.fall?35:49,.33*h.energy,h.fall?.73:.39);
    edge(shear,now+.051,2740,324,.42*h.energy,.31);
   }
  }
  if(flight?.district?.active){
   const district=flight.district,t=flight.time;
   const h=district.impacts.at(-1),b=district.drops.at(-1);
   if(h&&h!==notice.chip&&t-h.birth<.105){
    notice.chip=h;
    const g=Math.min(.84,25/(Math.hypot(h.x-flight.x,h.z-flight.z)+1));
    if(h.kind==='slab'){
     edge(thump,now,104,31,g*.84,.92);
     edge(rattle,now,1380,68,g*.84,1.65);
    }else if(h.kind==='prop'){
     edge(clang,now,542,89,.28*g,.32);
     edge(rattle,now+.054,2284,367,.59*g,.33);
    }else edge(fracture,now,4270,724,.37*g,.17);
   }
   if(b&&b!==notice.slab&&t-b.fall.birth<.2){
    notice.slab=b;
    const k=Math.min(1,63/(Math.hypot(b.x-flight.x,b.z-flight.z)+1));
    edge(breach,now,1170,157,k*.25,.54);
    edge(thump,now+.08,107,32,.57*k,.89);
    edge(rattle,now+.17,1590,146,.72*k,b.fall.duration);
   }
  }
  if(flight?.site){
   const h=flight.site.events.at(-1);
   if(h&&h!==notice.yard&&flight.time-h.birth<.13){
    notice.yard=h;
    const distance=Math.hypot(h.x-flight.x,h.z-flight.z);
    const g=(h.broken?1:.36)*Math.min(1,24/(distance+1));
    edge(clang,now,h.tower?436:701,h.tower?76:223,g*.19,.25);
    edge(rattle,now+.018,3610,h.tower?104:523,g*.69,h.broken?.47:.19);
    if(h.broken)edge(thump,now,153,39,g*.57,h.tower?.52:.28);
   }
  }
  if(flight?.arena){
   const a=flight.arena;
   if(a.lastBreak!==lastFracture&&flight.time-a.lastBreak<.12){
    lastFracture=a.lastBreak;
    edge(breach,now,2010,493,.33,.19);edge(fracture,now,4070,730,.4,.18);
   }
   if(a.lastCrash!==lastDeck&&flight.time-a.lastCrash<.12){
    lastDeck=a.lastCrash;
    edge(fracture,now,1940,349,.68,.36);
   }
   if(a.lastBlast!==lastDetonation&&flight.time-a.lastBlast<.12){
    lastDetonation=a.lastBlast;
    const collapse=flight.titan?.fracture&&flight.titan.finish>=0;
    if(collapse){
     // Reserve the low register for the keel. Pan the individual rim
     // fractures before it lands, then let loose metal tick over the tail.
     const stage=flight.titan.stage;
     if(stage===0){
      edge(breach,now,1660,149,.43,.73);
      edge(screenTone,now+.03,153,41,.62,.84);
      edge(fracture,now+.085,4180,820,.37,.61);
     }else if(stage<8){
      edge(split[stage%2],now,1840-157*stage,119,.56,.75);
      edge(shard,now+.053,1280-118*stage,372,.061,.33);
     }else if(stage===8){
      edge(screenTone,now,165,39,.73,1.19);
      edge(rumble,now+.062,92,29,.95,2.55);
      edge(split[0],now+.09,1320,61,.96,1.89);
      edge(split[1],now+.16,2175,93,.78,1.76);
      edge(fracture,now+.32,3950,830,.38,.58);
     }else{
      edge(split[1],now,860,120,.58,1.84);
      edge(split[0],now+.29,1310,93,.66,1.5);
      edge(shard,now+.16,1290,683,.083,.51);
      edge(clang,now+.55,613,157,.12,.71);
      edge(fracture,now+.92,2930,433,.22,.72);
     }
    }else if(flight.titan){
     edge(screenTone,now,143,37,.49,.85);edge(breach,now,1820,125,.43,.71);
    }
    const wing=flight.mission?.flight;
    if(wing&&flight.time-wing.burst<.12){
     edge(screenTone,now,172,38,.59,.81);edge(breach,now,1660,117,.59,.86);
     edge(splitTone,now+.1,375,1590,.21,.36);
    }
    const rush=flight.mission?.rush&&!flight.ace;
    if(rush){
     // One pooled, short pentatonic accent per explosion. Detonation,
     // rather than the simultaneous hit tick, supplies the cadence.
     const note=740*2**([0,3,5,7,10,12][((a.beat||1)-1)%6]/12);
     edge(cascade,now+.025,note,note*1.004,.17,.185);
    }
    if(collapse){
     const major=flight.titan.stage===8;
     edge(boom,now,major?146:115,37,major?1.24:.78,major?.97:.68);
     edge(debris,now,major?1530:957,99,major?1.14:.65,major?1.49:.82);
    }else{
     edge(boom,now,134,37,rush?.84:1.1,rush?.42:.79);edge(debris,now,1270,107,rush?.68:.91,rush?.58:1.22);
     edge(breach,now+.015,1090,103,.27,.31);
    }
    if(flight.ace&&fullBurst(flight)){
     edge(rumble,now+.109,94,32,.67,1.18);
     edge(split[0],now+.071,1870,147,.69,.81);
     edge(split[1],now+.215,927,73,.92,1.49);
     edge(split[0],now+.558,297,89,.57,1.39);
     edge(fracture,now+.809,3960,860,.34,.51);
     edge(shard,now+.917,1360,589,.046,.44);
    }
   }
  }
  if(volley&&volley.auxBeat!==lastAux){
   lastAux=volley.auxBeat;
   if(flight.time-lastAux<.08){
    const k=volley.auxTone;
    if(k===12)edge(wingChirp,now+.001,2050,540,.205,.28);
    else if(k>=9)edge(wingChirp,now+.002,705+155*(k-9),2110+190*(k-9),.15,.19);
    else if(k>=5)edge(wingChirp,now+.002,1280-64*(k-5),465+56*(k-5),.132,.18);
    else if(k)edge(wingChirp,now+.002,790+86*k,1870+102*k,.096,.21);
    else{
     const side=volley.auxSide>0?0:1;
     edge(wingChirp,now+.001,1620,395,.058,.19);
     edge(shuttle[side],now+.022,2240+side*195,486,.192,.071);
    }
    edge(wingRush,now+.001,k?3200:4100,k?460:2100,k?.28:.078,k?.31:.22);
   }
  }
  const cut=volley?.blade;
  if(cut&&lastCut!==cut&&cut.tick>=cut.hit-15){
   lastCut=cut;
   edge(sweepAir,now+.001,cut.heavy?680:1100,4200,.64,.36);
   edge(edgeTone,now+.001,cut.heavy?310:490,cut.stage===2?1350:890,cut.heavy?.22:.14,.32);
  }
  if(volley&&volley.cutAt!==cutAt){
   cutAt=volley.cutAt;
   if(flight.time-cutAt<.16){
    const k=volley.cutPower===32?1:.74;
    edge(cutBass,now+.001,167,42,.45*k,.56);
    edge(cutPop,now+.001,4670,420,.88*k,.4);
    edge(bell,now+.014,2450,1130,.106*k,.52);
   }
  }
  const charge=volley?volley.chargeTicks/chargeLimit:0;
  const level=gaitEase((charge-.08)/.92);
  coil.freq.setTargetAtTime(328+487*level,now,.045);
  coil.volume.setTargetAtTime(.049*level,now,.024);
  liftTone.freq.setTargetAtTime(202+207*level,now,.051);
  liftTone.volume.setTargetAtTime(.052*level,now,.023);
  if(charge===1&&readyTone!==volley.readyAt){
   readyTone=volley.readyAt;
   edge(confirm,now+.001,1190,2330,.16,.37);
  }
  if(volley?.beam?.start&&previousBeam!==volley.beam){
   const ray=previousBeam=volley.beam;
   if(ray.tick-beamDelay<10){
    edge(bass,now+.001,144,46,.40,.62);
    edge(flux,now+.001,408,79,.355,.79);
    edge(burstAir,now+.001,3920,622,.78,.64);
    if(ray.target>=0)edge(bell,now+.057,3040,2240,.088,.49);
   }
  }
  // Use simulation time for sustain, so pause and replay release the sound.
  const age=volley?.beam?.start?(volley.beam.tick-beamDelay)*rangeStep:-1;
  const sustain=beamLevel(age),wave=.5+.5*Math.cos(32*age);
  stream.freq.setTargetAtTime(730+520*wave,now,.027);
  stream.volume.setTargetAtTime(sustain*(.29+.095*wave),now,.024);
  drone.freq.setTargetAtTime(103+19*wave,now,.035);
  drone.volume.setTargetAtTime(.12*sustain,now,.025);
  const spin=volley?Math.min(1,volley.run/5)*Math.exp(-Math.max(0,flight.time-volley.report-.09)*14):0;
  drive.freq.setTargetAtTime(83+116*spin,now,.064);
  drive.volume.setTargetAtTime(spin*.075,now,spin>.1?.043:.086);
  if(volley&&lastShot!==volley.shots){
   lastShot=volley.shots;
   if(flight.time-volley.report<.115){
    const t=now+.001,accent=volley.run===1?1.08:volley.run%4===1?1:.85;
    const pitch=1+.046*Math.sin(lastShot*3.66);
    edge(pulse,t,641*pitch,98,.40*accent,.099);
    edge(snap,t,3480*pitch,1310,.80*accent,.062);
    edge(thud,t,184,65,.285*accent,.096);
    edge(ratchet,t+.016,1571*pitch,727,.42*accent,.047);
   }
  }
  if(volley&&lastHit!==volley.hits){
   lastHit=volley.hits;
   if(flight.time-volley.contact<.12){
    const t=now+.001,heavy=volley.contact===volley.accent;
    const hz=1230+109*Math.sin(lastHit*2.62);
    edge(crack,t,1880,519,heavy?.69:.36,.09);
    edge(chime,t,hz*1.46,hz,heavy?.099:.046,.103);
    if(heavy)edge(bell,t,3010,2490,.047,.192);
   }
  }
  const speed=flight?Math.min(1,Math.abs(flight.v)/(flight.field?22:5.8)):0;
  const s=flight?{arm:[speed*.79,speed*.79],pressure:Math.min(1,speed*.62+flight.pose.walk.boost.impact),
   weight:speed,stop:(flight.field?flight.braking:flight.brake)*.46,neck:speed*.21}:live?driveSignature(lab.index,lab.t,lab.response,lab.stride,lab.rig?.profile.scale):{pressure:0,weight:0,neck:0,arm:[0,0],stop:0};
  const rpm=live?Math.sqrt(lab.rate):1;
  const apply=(v,hz,amt,tau=.047)=>{
   v.freq.setTargetAtTime(hz,now,tau);
   v.volume.setTargetAtTime(amt*rpm,now,tau);
  };
  for(let i=0;i<2;i++)apply(servo[i],132+9*i+rpm*(99*s.arm[i]+46*s.weight),.032*s.arm[i]);
  apply(lower,68+56*s.weight*rpm,.08*s.weight,.055);
  apply(hydraulics,415+628*s.pressure,.124*s.pressure+.075*s.weight);
  apply(scanner,1140+740*s.neck,.051*s.neck,.023);
  apply(stop,47+16*s.stop,.146*s.stop,.036);
  apply(clamp,235+79*s.stop,.19*s.stop,.025);
  let impact=0,rush=0,braking=0;
  const feet=[0,0];
  const boosted=live&&lab.index>=13;
  let thrust=0,heat=0,reverse=0;
  if(boosted){
   const jumping=lab.index>=16;
   const b=lab.frame?.gait?.boost||(jumping?jumpDrive:boostDrive)(lab.index,lab.t,lab.response,lab.stride).walk.boost;
   heat=b.heat;
   reverse=b.brake;
   thrust=b.drive+.39*b.glide;
   rush=.55*b.wake+.68*reverse;
   braking=b.brake*.86;
   if(flight){
    if(flight.field){
     const impulse=flight.impulse*Math.exp(-flight.impulseAge*13);
     rush+=.37*speed+.55*flight.streak+.39*impulse;
     impact+=.38*impulse+.34*flight.brace;
     braking+=.33*flight.brace;
     heat+=.31*impulse+.12*flight.floatPose;
     thrust+=.14*Math.exp(-12*flight.boostAge);
    }
    const tap=Math.exp(-flight.footAge*18)*(.27+.58*speed);
    feet[flight.last===1?1:0]=tap;
    const hit=flight.hit*Math.exp(-flight.land*7);
    feet[0]+=hit;feet[1]+=.74*hit;
    impact+=.73*tap+1.52*hit;braking+=hit*.42;
   }else if(lab.lock!==false){
    for(let j=0;j<2;j++){
     const dt=lab.t-labClips[lab.index].ground-(jumping?.095:.18)*j;
     if(dt<0||dt>.85)continue;
     const volume=jumping?(j?.92:1.28)*Math.sqrt(lab.stride||1):j?.57:1.12;
     if(jumping){
      impact+=.38*volume*Math.exp(-dt*4.4);
      braking+=.72*volume*dt*14*Math.exp(-dt*9);
     }
     feet[j]=volume*Math.exp(-dt*17);
     impact+=volume*Math.exp(-dt*7.4);
    }
   }
  }
  apply(spool,89+64*heat+51*thrust,.068*heat+.032*thrust,.081);
  apply(core,35+16*thrust+24*reverse,.113*thrust+.123*reverse,.027);
  for(let j=0;j<2;j++)apply(wash[j],184+161*thrust+72*j+405*reverse,.63*thrust+.68*reverse,.037);
  if(live&&lab.index>=7&&lab.index<13&&lab.lock!==false){
   const clip=labClips[lab.index],back=clip.reverse&&lab.t>=7.2;
   const t=lab.t-(back?7.2:0);
   for(let k=0;k<clip.count;k++){
    const hit=clip.hits?.[k],dt=t-(hit?.at??(firstSwing+k*gaitPeriod+halfSwing*.77));
    if(hit&&!hit.close){
     const u=gaitSat((dt+clip.air)/clip.air);
     rush+=Math.sin(u*Math.PI)**2;
    }
    if(dt<0||dt>.87)continue;
    const weight=(k===clip.count-1?.74:hit?.plant&&clip.hard?1.44:hit?1.17:1)*(.78+.11*lab.response)*(lab.stride||1);
    const tail=(delay,lambda)=>dt>=delay?Math.exp(-lambda*(dt-delay)):0;
    if(hit?.plant)braking=weight*tail(.08,4.8);
    feet[(k+Number(back))%2]=weight*(tail(0,19)+.51*tail(.105,36));
    impact+=weight*(tail(0,10)*.61+tail(.084,6.6)*.85);
   }
  }
  const sea=flight&&flight.sea,sky=flight&&flight.sky,street=flight&&flight.front,seaTime=sea||sky||street?flight.time:0;
  const depth=sea?Math.max(0,1-flight.y/5):0;
  const runSpeed=sea?Math.min(1.25,flight.v/56):0;
  const landing=sea?flight.hit*Math.exp(-flight.land*3.9):0;
  const kick=sea?Math.exp(-8*Math.min(flight.stepAge,flight.quickAge,flight.boostAge))*depth:0;
  const coast=depth*runSpeed;
  const squall=sea||sky||street?(flight.seaRain||0):0;
  const wind=.71+.2*Math.sin(seaTime*1.27)+.09*Math.cos(seaTime*3.26);
  apply(rainfall,2890+420*wind,.128*squall*(.81+.32*wind),.2);
  const slip=sky?Math.min(1.4,Math.hypot(flight.v,flight.vy)/62):0;
  const flare=sky?flight.hit*Math.exp(-flight.land*5.4):0;
  apply(gust,320+197*wind+365*slip+470*flare,.153*squall*(wind+.14*runSpeed)+(sky?.045*wind+.23*slip+.29*flare:0),sky?.11:.27);
  const surfLevel=(sea?.038:0)+.30*coast+.49*landing+.17*kick;
  apply(surf,204+91*coast+101*landing,surfLevel,sea?.12:.05);
  for(let j=0;j<2;j++){
   const chop=1+.22*Math.cos(seaTime*(j?11:7)+3*j)+.18*Math.sin(seaTime*23+3.7*j);
   const road=street&&!flight.air?squall*(.072*Math.min(1,flight.v/52)+.19*flight.hit*Math.exp(-flight.land*6.2)):0;
   const spray=(depth*.02+.104*coast+.25*landing+.058*kick+road)*chop;
   apply(spume[j],1040+791*j+810*coast+135*chop,spray,.075);
  }
  if(sky){feet[0]=feet[1]=0;impact*=.19}
  if(sea){feet[0]*=.18;feet[1]*=.18;impact*=.73}
  apply(jet,630+570*rush,.17*rush,.033);
  apply(damper,310+416*braking,.38*braking,.041);
  apply(deck,39+32*impact,.31*impact,.016);
  for(let i=0;i<2;i++){
   apply(pads[i][0],245+182*feet[i],.96*feet[i],.011);
   apply(pads[i][1],1580+i*270,.42*feet[i],.008);
  }
 };
}
