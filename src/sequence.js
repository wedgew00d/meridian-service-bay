// Inspection 01. The cuts share one uninterrupted service clock (cycle phase 16 at in).
// Each shot carries a world-space cubic rail, a separate aim rail and a vertical lens.
const baySequence=[
 {at:0,name:'白煙を抜けて',code:'REVEAL',f:[47,53],iris:1.28,
  p:[[-4.76,1.19,-.91],[-4.96,1.05,.32],[-7.79,.66,6.94],[-3.11,1.66,14.18]],
  q:[[-2.4,1.06,.45],[-1.68,1.52,.22],[-.28,6.12,.08],[.08,6.01,.1]]},
 {at:4.15,name:'接合点',code:'CONTACT',f:[31,25],iris:1.32,
  p:[[8.47,6.08,1.86],[8.16,6.33,1.01],[7.76,7.28,.43],[7.62,7.85,.15]],
  q:[[4.48,6.5,-1.33],[4.53,6.69,-1.49],[4.61,7.31,-1.57],[4.62,7.54,-1.64]]},
 {at:7.25,name:'排熱弁',code:'VENT',f:[30,35],iris:1.65,
  p:[[9.01,9.33,3.29],[8.33,9.12,4.87],[7.11,8.75,6.18],[6.31,8.68,6.8]],
  q:[[3.79,9.84,-.82],[3.62,9.88,-.82],[2.84,9.93,-.63],[2.06,9.92,-.61]]},
 {at:9.65,name:'指の作動',code:'ACTUATION',f:[32,30],iris:1.45,
  p:[[6.75,3.6,4.31],[6.12,3.83,4.68],[4.86,4.37,4.58],[4.25,4.73,4.52]],
  q:[[3.98,5.18,-.27],[4.03,5.16,-.31],[3.98,5.04,-.17],[3.88,4.98,-.19]]},
 {at:12.25,name:'外装走査',code:'SCAN',f:[30,25],iris:1.68,
  p:[[-7.3,7.92,5.52],[-6.99,7.76,5.99],[-6.11,6.82,6.68],[-5.54,6.34,6.72]],
  q:[[-4.36,6.64,2.19],[-4.35,6.75,2.07],[-4.32,7.48,2.25],[-4.17,7.7,2.16]]},
 {at:14.45,name:'センサー',code:'OPTICS',f:[30,26],iris:1.22,
  p:[[-2.57,10.36,4.09],[-2.06,10.56,3.97],[-1.35,10.71,3.94],[-.64,10.75,4.02]],
  q:[[.09,11.06,.25],[.1,11.04,.26],[.14,11.06,.3],[.17,11.17,.32]]},
 {at:15.95,name:'待機姿勢',code:'MERIDIAN',f:[47,42.5],iris:.75,
  p:[[2.7,2.52,16.15],[1.72,2.1,17.82],[.83,1.68,18.71],[.24,1.47,19.03]],
  q:[[.1,5.87,.12],[0,5.7,.07],[0,5.57,0],[0,5.49,0]]}
];
const reelLength=18,reelIn=13;
function rail(curve,u){
 const [a,b,c,d]=curve,v=1-u;
 return a.map((n,i)=>n*v*v*v+3*u*v*(v*b[i]+u*c[i])+u*u*u*d[i]);
}
function reelPose(seconds,lock=false,rack=true,power=false){
 const shots=power?startShots:baySequence;
 const t=Math.max(0,Math.min(reelLength,seconds));
 let i=0;
 while(i+1<shots.length&&shots[i+1].at<=t)i++;
 const c=shots[i],end=shots[i+1]?.at??reelLength,x=(t-c.at)/(end-c.at);
 // Carry momentum through cuts. Only the last dolly comes to rest.
 const u=lock?.5:i===6?1-(1-x)**2:x*(.7+.3*x*(3-2*x));
 const pos=rail(c.p,u),aim=rail(c.q,u),field=c.f[0]+(c.f[1]-c.f[0])*u;
 const distance=Math.hypot(...aim.map((e,j)=>e-pos[j]));
 let focus=distance;
 if(rack){
  // A focus pull is linear in optical power, easing at the two marks.
  const pull=(a,b,from,to)=>1/((1-duty(x,a,b))/from+duty(x,a,b)/to);
  if(power){
   if(i===0)focus=pull(.12,.72,1.97+u*4.4,distance);
   if(i===1)focus=pull(0,.19,distance-.34,distance-.067);
   if(i===2)focus=distance-.17;
   if(i===3)focus=pull(.12,.93,distance-.42,distance+.76);
   if(i===4)focus=pull(.02,.26,distance-.34,distance-.091);
   if(i===5)focus=pull(.16,.9,distance-.62,distance+.22);
  }else{
  if(i===0)focus=pull(.12,.57,.96+u*4.3,distance);
  if(i===1)focus=pull(0,.21,distance-.96,distance);
  if(i===2)focus=pull(.35,.97,distance-.48,distance+1.66);
  if(i===4)focus=pull(.02,.38,distance-.96,distance-.15);
  if(i===5)focus=pull(.01,.32,distance-1.54,distance-.57);
  }
 }
 const fade=duty(t,0,.38)*(1-duty(t,17.56,18));
 return {i,t,x,pos,aim,field,focus,fade,iris:rack?c.iris:0};
}
function placeReel(t,lock=false,rack=true,power=false,lit=true){
 const shot=reelPose(t,lock,rack,power);
 syncPower(power?shot.t:-1,lit);
 pose(shot.pos,shot.aim,shot.field);
 // Keep lateral breathing room when the viewer is held vertically.
 cam.fov=2*Math.atan(Math.tan(shot.field*Math.PI/360)*Math.max(1,1.38/cam.aspect))*180/Math.PI;
 uniforms.shotFocus.value=shot.focus;
 uniforms.reelFade.value=shot.fade;
 uniforms.reelIris.value=shot.iris;
 if(shot.i!==placeReel.last)lastShadow=-1000;
 placeReel.last=shot.i;
 return shot;
}

// Cold start uses the same editor and service clock but a different set of rails.
const startShots=[
 {at:0,name:'給電ライン',code:'RELAY',f:[43,53],iris:1.04,
  p:[[-5.72,.39,14.7],[-5.46,.42,13.75],[-4.85,1.1,13.54],[-3.12,1.72,14.68]],
  q:[[-5.98,.24,10.3],[-5.1,.04,6.96],[-1.84,5.48,1.17],[.24,6.21,.22]]},
 {at:3.05,name:'同期リング',code:'CORE',f:[31,29],iris:1.25,
  p:[[.28,9.13,3.47],[.71,9.31,3.22],[1.34,9.57,3.01],[1.84,9.68,3.19]],
  q:[[.64,9.307,1.56],[.651,9.31,1.49],[.649,9.31,1.49],[.631,9.31,1.48]]},
 {at:5.51,name:'駆動テスト',code:'GRIP',f:[25,27],iris:1.35,
  p:[[5.63,4.05,4.63],[5.49,4.18,4.83],[4.63,4.24,4.59],[4.19,4.75,4.36]],
  q:[[4.03,5.23,-.54],[4.43,5.63,-.44],[4.67,5.88,-.21],[4.15,5.27,-.33]]},
 {at:7.76,name:'圧力解放',code:'PURGE',f:[31,36],iris:1.3,
  p:[[8.7,8.49,3.61],[8.23,8.45,4.61],[7.29,8.99,5.09],[6.92,9.51,6.19]],
  q:[[3.92,9.72,-.64],[3.68,9.7,-.62],[3.01,9.87,-.72],[2.56,10.05,-.64]]},
 {at:10.04,name:'光学系の点火',code:'OPTICS',f:[29,28],iris:1.06,
  p:[[1.98,10.4,3.18],[1.07,10.7,3.2],[-.34,11,3.27],[-.62,11.14,3.21]],
  q:[[.35,11.12,.77],[.27,11.15,.65],[.05,11.23,.8],[-.07,11.3,.66]]},
 {at:12.88,name:'姿勢復帰',code:'UPRIGHT',f:[35,37],iris:1.1,
  p:[[-4.94,7.35,6.19],[-4.62,7.07,6.52],[-3.72,6.97,7.34],[-2.68,7.29,8.4]],
  q:[[.26,9.89,.4],[.24,9.98,.32],[.2,10.13,.3],[.25,10.14,.27]]},
 {at:15.1,name:'起動完了',code:'ONLINE',f:[49,44],iris:.7,
  p:[[-1.78,1.33,15.91],[-1.04,1.61,16.94],[-.11,1.62,17.75],[.22,1.63,18.41]],
  q:[[.07,5.79,.23],[.09,5.81,.16],[.12,5.74,.13],[.1,5.62,.12]]}
];
