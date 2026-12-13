// Stops retain time & lighting across all 3 material treatments.
const stops=[
 ['正面デッキ',[.24,1.42,18.43],[0,5.31,0],43.5],
 ['センサー',[4.24,10.85,6.02],[.27,10.4,.41],33],
 ['整備ブーム',[-9.63,5.91,5.92],[-4.83,6.19,-2.06],57],
 ['主脚の装甲',[5.09,1.43,4.81],[2.25,2.42,.05],54],
 ['軌道の窓',[-8.8,4.38,9.62],[3.8,5.75,-3.88],52],
 ['上部通路',[8.45,13.69,8.57],[.24,6.17,-.31],57],
 ['背面デッキ',[1.43,1.69,-16.23],[0,5.22,0],49],
 ['胸部と肩',[-2.21,8.93,6.72],[-.33,10.006,.3],39],
 ['腰の駆動部',[-2.13,7.37,4.05],[.24,7.77,.428],47],
 ['膝と外側装甲',[-5.17,2.56,5.966],[-1.79,2.82,.94],45],
 ['前腕と指先',[6.491,5.08,1.667],[3.757,5.281,-.998],52],
 ['肩の識別塗装',[4.68,10.57,3.03],[3.01,10.18,-.073],35],
 ['伸縮ロッド',[-2.56,7.81,3.27],[-.671,8.09,.922],34],
 ['白い外装',[-1.346,10.63,4.068],[-1.955,10.201,2.104],32],
 ['床面の反射',[-4.21,.62,10.97],[-.56,1.08,-.7],38],
 ['整備リフト',[-5.418,4.17,2.88],[-8.133,5.16,-3.88],48],
 ['天窓の逆光',[-6.89,2.05,13.66],[.35,6.64,-1.8],51],
 ['整備階段',[-7.93,1.62,5.55],[-7.93,2.84,-3.26],59],
 ['配管の立上り',[-7.846,1.66,5.93],[-10.36,1.97,2.677],47],
 ['可動ケーブル',[-3.74,3.48,.72],[-7.33,4.71,-3.72],53],
 ['天井クレーン',[5.54,11.71,1.36],[8.39,12.957,-7.25],47],
 ['整備区画',[5.86,1.62,6.431],[9.27,1.854,1.623],48],
 ['排気の流れ',[.48,.64,6.12],[-.46,1.38,-1.62],34],
 ['光のカーテン',[5.45,6.17,5.87],[-1.5,9.81,-4.25],48],
 ['浮遊塵',[-5.94,7.52,-7.35],[1.3,10.13,-2.17],35],
 ['バイザー',[-1.7,10.33,4.1],[.26,11.115,.32],32],
 ['甲板の誘導灯',[-5.48,.49,10.95],[-5.85,.22,8.61],39],
 ['軌道上の整備区画',[-7.68,5.2,11.8],[.4,5.68,.42],60]
];
let yaw=0,pitch=0,fov=43.5,view=0,clock=0,paused=false,tour=false,fly=false;
let dirty=true,mode=0;
function sizeFov(){
 cam.fov=2*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,.98/cam.aspect))*180/Math.PI;
}
function pose(p,q,f){
 cam.position.set(...p);let d=vec(q).sub(cam.position);
 uniforms.shotFocus.value=d.length();yaw=Math.atan2(-d.x,-d.z);pitch=Math.atan2(d.y,Math.hypot(d.x,d.z));fov=f;sizeFov();
 cam.rotation.set(pitch,yaw,0,'YXZ');dirty=true;
}
function stop(i){
 view=(i+stops.length)%stops.length;const [,p,q,f]=stops[view];pose(p,q,f);fly=cam.position.y>2.01;
}
function resize(w,h){
 renderer.setSize(w,h,false);capture.setSize(w,h);optics.resize(w,h);reflection.setSize(Math.round(w*.52),Math.round(h*.52));
 const scale=uniforms.quality.value>.5?.5:.34;
 airTarget.setSize(Math.ceil(w*scale),Math.ceil(h*scale));
 uniforms.airSize.value.set(airTarget.width,airTarget.height);
 uniforms.pixels.value.set(w,h);cam.aspect=w/h;sizeFov();sync();dirty=true;
}
function cruise(t){
 let a=t*.197;
 pose([Math.sin(a)*8.37,1.42+3.21*(1-Math.cos(a)),16.68+1.75*Math.cos(a)],[0,5.31+.61*(1-Math.cos(a)),0],43.5);
}
function shot(n,t,l){
 let [name,p,q,f]=stops[n];
 p=p.slice();q=q.slice();
 if(n===0){p[0]+=t*1.12;p[2]-=.52*t;f+=.29*t;}
 if(n===1){p[0]-=t*.8;p[1]+=.174*t;p[2]+=.36*t;}
 if(n===2){p[0]+=.46*t;p[1]+=.24*t;q[0]+=.48*t}
 if(n===4){p[0]+=t*1.1;p[1]-=.69*t;p[2]+=.34*t;}
 if(n===5){p[1]-=1.33*t;p[2]+=.99*t;q[1]+=.27*t;}
 if(n===7){p[0]+=t*.672;p[1]+=.141*t;q[0]+=.082*t;}
 if(n===8){p[0]+=t*.483;p[1]+=.153*t;}
 if(n===9){p[0]+=t*.676;q[1]+=.346*t;p[1]+=.234*t;}
 if(n===10){p[2]+=.31*t;p[0]+=.27*t;}
 if(n===11){p[0]+=.47*t;p[1]-=.21*t;p[2]-=.22*t;q[1]-=.057*t}
 if(n===12){p[0]+=.61*t;p[1]+=.18*t;p[2]+=.13*t;q[1]+=.092*t}
 if(n===13){p[0]-=.74*t;p[1]-=.15*t;p[2]+=.17*t;}
 if(n===14){p[0]+=.95*t;p[2]-=.46*t;q[1]+=.19*t}
 if(n===15){p[0]+=.57*t;p[1]+=.25*t}
 if(n===16){p[0]+=1.43*t;p[2]-=.41*t;p[1]+=.24*t}
 if(n===17){
  let u=T.MathUtils.clamp(t/2.2,0,1),ease=u*u*(3-2*u);
  p[2]=3.34-5.97*ease;p[1]=deckEye(p[0],p[2]);
  let turn=T.MathUtils.smoothstep(u,.55,1);
  q=[p[0]+8*Math.sin(1.58*turn),p[1]+.19+2.47*turn,p[2]-8*Math.cos(1.58*turn)];
  f=65;
 }
 if(n===18){p[0]-=t*.91;p[1]+=t*.16;q[1]+=.47*t}
 if(n===19){p[0]-=t*.77;p[1]+=.195*t;q[1]-=.181*t}
 if(n===20){p[0]+=1.36*t;p[1]-=.27*t;q[0]+=.454*t}
 if(n===21){p[0]+=.94*t;p[2]-=.27*t}
 pose(p,q,f);uniforms.look.value=l;render(t+3.9,true);
}
