// The animation clock, the mechanical response and the dimensions of the rig
// are independent. Positive lateral travel is towards the machine's left.
// Time, lateral transfer, compression, gaze, readiness, hand trim.
const weightScores=[
 {name:'臨戦待機',code:'READY',duration:10,marks:[0,.85,2.4,3.8,5.1,6.4,8,10],
  phases:['索敵','右へ旋回','構え直し','左へ移動','沈み込み','制動','復帰'],keys:[
   [0,-.09,.07,-.14,.25,-.09],[.3,-.07,.06,-.15,.23,-.11],
   [.86,-.12,.06,-.92,.27,.04],[1.54,-.53,.27,-.85,.5,.27],
   [2.22,-.56,.21,-.7,.45,.17],[2.78,-.38,.17,.01,.39,.06],
   [3.23,-.06,.11,.06,.26,-.05],[3.58,-.08,.07,.12,.28,-.13],
   [3.98,-.04,.06,.96,.52,.42],[4.68,.71,.46,.9,.81,.51],
   [5.13,.66,.35,.76,.75,.44],[5.38,.55,.21,.54,.6,.32],
   [5.91,.38,.94,.2,1,.98],[6.43,.31,.71,.12,.93,.72],
   [6.93,.17,.3,-.28,.73,.02],[7.48,.13,.25,-.35,.57,-.28],
   [8.09,.16,.22,.05,.49,-.2],[8.91,-.17,.13,-.09,.38,-.1],
   [9.61,-.11,.07,-.14,.26,-.08],[10,-.09,.07,-.14,.25,-.09]]},
 {name:'左右の荷重',code:'WEIGHT SHIFT',duration:8,marks:[0,.5,1.8,3.2,4.2,5.9,7.3,8],
  phases:['構え','左へ移動','左脚支持','切り返し','右へ移動','右脚支持','復帰'],keys:[
   [0,0,.12,0,.43,0],[.51,-.12,.04,.42,.35,.09],
   [1.52,.97,.62,.72,.72,.4],[1.88,.98,.39,.67,.68,.34],
   [2.7,.91,.35,.46,.66,.18],[3.28,.86,.29,-.13,.58,.03],
   [3.91,-.05,.65,-.85,.85,-.35],[4.72,-.99,.54,-.74,.72,-.4],
   [5.14,-.98,.32,-.64,.58,-.31],[5.91,-.92,.34,-.65,.49,-.21],
   [6.27,-.95,.31,.07,.51,-.13],[7.21,.07,.23,.13,.63,.09],
   [7.72,0,.12,0,.43,0],[8,0,.12,0,.43,0]]},
 {name:'沈み込みと制動',code:'BRACE',duration:6,marks:[0,.55,1.08,1.8,2.85,3.55,4.6,6],
  phases:['予備動作','沈み込み','制動','保持','押し戻し','再制動','復帰'],keys:[
   [0,0,.09,.12,.29,.02],[.32,-.04,.13,.07,.3,-.08],
   [.6,-.07,0,-.07,.09,-.16],[1.05,.18,1,-.18,1,.86],
   [1.47,.19,.73,-.19,.89,.66],[1.84,.17,.78,-.15,.85,.48],
   [2.47,.16,.74,.21,.78,.39],[2.93,.14,.81,.33,.86,.53],
   [3.39,-.09,.06,.35,.57,.02],[3.85,-.19,.27,.21,.53,-.21],
   [4.48,-.11,.21,-.07,.38,-.24],[5.55,0,.09,.12,.29,.02],[6,0,.09,.12,.29,.02]]}
];
const responseNames=['同期','標準','重量'];
// Integrate a periodic, damped second-order system once per score and setting.
// Four warm cycles put even the slowest channel in steady state. Random seeks
// interpolate a cached period, never the pose from the last rendered frame.
const weightCache=new Map();
function makeResponse(score,mode){
 const hz=120,n=hz*score.duration,keys=score.keys;
 const drives=[];
 let j=1;
 for(let k=0;k<n;k++){
  const t=k/hz;
  while(t>keys[j][0])j++;
  const a=keys[j-1],b=keys[j],x=(t-a[0])/(b[0]-a[0]);
  const u=x*x*x*(10+x*(-15+6*x));
  drives.push(a.slice(1).map((v,i)=>v+(b[i+1]-v)*u));
 }
 // Each row carries the same five inputs with its own latency, frequency
 // (radians/sec) and damping ratio. A critically fast eye leads a slower hand.
 const channels=[[0,34,.91],[.018,17,.76],[.046,14,.68],[.086,13,.63],[.108,12,.59],[.144,11,.64]];
 const rows=channels.map(([lag,rate,damping])=>{
  if(!mode)return drives;
  const delay=Math.round(lag*hz*(mode===1?.48:1));
  const w=rate*(mode===1?1.58:1),z=damping+(mode===1?.1:0);
  const pos=drives[0].slice(),vel=pos.map(()=>0),out=[];
  for(let k=-4*n;k<n;k++){
   const target=drives[(k-delay+5*n)%n];
   for(let i=0;i<5;i++){
    vel[i]+=(w*w*(target[i]-pos[i])-2*z*w*vel[i])/hz;
    pos[i]+=vel[i]/hz;
   }
   if(k>=0)out.push(pos.slice());
  }
  return out;
 });
 return t=>{
  const f=(Math.max(0,t)*hz)%n,k=Math.floor(f),a=f-k;
  return rows.map(row=>row[k].map((x,i)=>x+a*(row[(k+1)%n][i]-x)));
 };
}
function weightDrive(index,t,mode=2){
 const score=weightScores[index-4],id=index*3+mode;
 if(!weightCache.has(id))weightCache.set(id,makeResponse(score,mode));
 const [eye,base,chest,arm,fore,hand]=weightCache.get(id)(t);
 const [load,sink,turn,ready]=base,abs=Math.abs;
 const phi=t*2*Math.PI/score.duration;
 const idle=.5*Math.sin(3*phi+.42)+.34*Math.sin(5*phi-.7)+.16*Math.sin(8*phi);
 const counter=base[0]-chest[0],shock=base[1]-chest[1];
 const amplitude=index===5?.217:.167;
 const x=amplitude*load;
 const down=.026+.121*sink+.09*load*load+.004*idle;
 const pelvisYaw=7.4*turn+3.7*load,pelvisRoll=-3.1*load;
 const heading=20*chest[2]+4.2*chest[0]+4*counter;
 const pitch=1.4+10.3*chest[1]+3.1*chest[3]-4.5*shock+.55*idle;
 const commands={
  waist:heading-pelvisYaw,pitch,lean:-4.2*chest[0]-6.6*counter,
  neck:43*eye[2]-heading,nod:-.55*pitch+4.4*eye[1]+2.5*eye[3]+.66*Math.sin(phi*4)
 };
 const targets={};
 for(const s of [-1,1]){
  const drag=arm[2]-chest[2],weight=s*arm[0];
  commands['shoulder'+s]=-7+arm[3]*15+arm[1]*10+s*(16*arm[2]+11*drag)-5*weight+13*(arm[1]-chest[1]);
  commands['spread'+s]=3+8*arm[3]+2.2*abs(arm[2])-3.2*weight+6*abs(arm[1]-base[1]);
  commands['elbow'+s]=12+40*fore[3]+9*fore[1]-s*(12*fore[2]+5*fore[4])+18*(fore[1]-arm[1]);
  commands['twist'+s]=-3-11*fore[3]+s*6*fore[4];
  commands['wrist'+s]=-4-10*hand[3]+10*(hand[3]-fore[3])+s*5*hand[4];
  commands['roll'+s]=-5*hand[2]+s*3*hand[4];
  commands['grip'+s]=Math.min(100,Math.max(3,18+67*hand[3]+s*18*hand[4]+8*hand[1]));
  targets[s]={lift:0,step:0,pitch:0};
 }
 return {commands,targets,offset:[x,-down,-.026-.089*sink-.018*ready],pelvisAngles:[0,pelvisYaw,pelvisRoll]};
}
