// v0.10.0. Three local, pressure-projected volumes; only the current pair of
// density fields for each outlet lives on the GPU. No network or video decoder.
function plumeCache(){
 const W=56,H=84,D=48,frame=W*H*D,period=72;
 const data=new Uint8Array(frame*period),raw=unpackBake('PLUME_RLE');
 let used=0;
 for(let i=0;i<raw.length;){
  const v=raw[i++];
  if(v<64){data[used++]=Math.round(255*v/63);continue}
  let count=0,shift=0,b=v;
  while(b>=128){count+=(b&127)<<shift;shift+=7;b=raw[i++]}
  used+=count+((b-64)<<shift);
 }
 if(used!==data.length)throw Error('Bad density cache');
 const pixels=new Uint8Array(frame*6);
 const tex=new T.Data3DTexture(pixels,W*3,H*2,D);
 tex.format=T.RedFormat;tex.minFilter=tex.magFilter=T.LinearFilter;tex.unpackAlignment=1;
 const offsets=[33,5,44],mixTime={value:0};
 let previous=-1;
 function sample(t){
  const f=((t*12)%period+period)%period,n=Math.floor(f);
  mixTime.value=f-n;
  if(n===previous)return;
  previous=n;
  for(let j=0;j<3;j++)for(let next=0;next<2;next++){
   let source=((n+offsets[j]+next)%period)*frame;
   for(let z=0;z<D;z++){
    let dest=(2*z+next)*W*H*3+j*W;
    for(let y=0;y<H;y++,source+=W,dest+=W*3)for(let col=0;col<W;col++)pixels[dest+col]=data[source+col];
   }
  }
  tex.needsUpdate=true;
 }
 sample(0);
 return {tex,mixTime,sample};
}
const vapourFS=`
uniform highp sampler3D field;
uniform sampler2D windField;
uniform float draft;
uniform float phaseMix,volumeOn,jetPower,rollPower,flowShade;
float rho(vec3 uv){
 vec3 a=uv;
 float cur=textureLod(field,a,0.).r;
 float nxt=textureLod(field,a+vec3(0.,.5,0.),0.).r;
 return mix(cur*cur,nxt*nxt,phaseMix);
}
void fieldMarch(inout vec3 L,inout float through,vec3 d,float id,float hit,float jitter){
 vec2 vent=outlet(id);
 float side=abs(id),size=mix(1.,.831,side);
 vec3 C=vec3(vent.x,2.07*size,vent.y);
 vec2 span=bounds(eye-C,d,vec3(1.92,2.07,1.87)*size,hit);
 if(span.y<=span.x)return;
 int n=quality>.5?47:24;
 float inc=(span.y-span.x)/float(n);
 float t=tm+id*3.31;
 float ct=cos(id*1.83),st=sin(id*1.83);
 for(int i=0;i<47;i++){
  if(i>=n||through<.025)break;
  vec3 pos=eye+d*(span.x+(float(i)+.285+.43*jitter)*inc);
  vec3 q=vec3(pos.x-vent.x,pos.y,pos.z-vent.y)/size;
  float h=q.y;
  if(boostFlux.z>0.){
   vec3 r=nearRunner(pos);
   float push=boostFlux.z*exp(-.119*r.x*r.x-.097*(r.z+1.8)*(r.z+1.8))*smoothstep(.03,.73,h);
   if(jumpFx.w>.5){
    float delta=length(r.xz)-jumpFx.y;
    q.xz-=(pos.xz-boostZone.xy)*(.38*boostFlux.z*exp(-.32*delta*delta)*smoothstep(.02,.58,h));
   }else q.xz+=push*(boostZone.zw*(1.08-1.9*boostFlux.y)-vec2(boostZone.w,-boostZone.z)*.49*sign(r.x));
   q.y+=push*.34;
  }
  if(draft>0.){
   vec2 uvWind=vec2(q.x/4.14+.5,h/4.59);
   vec2 shift=(texture2D(windField,uvWind).rg*255.-128.)/126.;
   q.xy-=shift*vec2(1.035,.681)*smoothstep(.035,.41,h)*draft;
  }
  q.x-=h*(.075*id+.051*sin(t*.97-h*2.13));
  q.z-=h*.056*cos(t*.69+id-.78*h);
  q.xz=mat2(ct,st,-st,ct)*q.xz;
  float r=.53+.32*h+draft*.8;
  if(dot(q.xz,q.xz)>r*r)continue;
  vec3 u=.475*q+vec3(.038*t,-.39*t,.34*id);
  vec3 twist=vec3(fb(u),fb(u.yzx+.32),fb(u.zxy+.74))-.5;
  vec3 p=q+twist*rollPower*(.259+.348*h);
  p.xz*=1./(1.+.123*h);
  if(finalPass>.5){
   // Stagger the tops of the three billows. Deflect the expanded upper
   // stream into the crosswind while the mouth stays on its grate.
   float release=smoothstep(.06,1.87,h);
   p.y*=1.+release*(.148*side-.093+.27*twist.x+.12*sin(t*.72+q.x*3.));
   p.y+=release*.36*twist.z;
   p.x+=release*(.195*id+.34*twist.y);
   p.xz/=1.+.213*h;
   p.x-=.148*h*sin(.88*t+.95*h);
  }
  vec3 f=vec3(.5+p.x/3.12,.024+p.y/4.26,.5+p.z/2.76);
  if(any(greaterThan(abs(f-.5),vec3(.488))))continue;
  vec3 uv=vec3((f.x+id+1.)/3.,f.y*.5,f.z);
  float mass=rho(uv);
  if(mass<.0006)continue;
  float detail=fb(2.24*u+twist*.56);
  float fade=(1.-smoothstep(2.08,3.96,h))*smoothstep(.005,.112,h);
  float dens=mass*fade*clamp(1.+(detail-.5)*rollPower*6.36,.09,2.1);
  if(finalPass>.5){
    float cycle=.5+.5*sin(.943*t-.99*h+3.1*id);
    float decay=mix(1.,.32+.61*cycle,side);
    dens*=decay*(1.-.53*side)*(.54+.28*cycle);
    dens*=smoothstep(.24,.56,detail)*1.28+.094;
  }
  float tr=exp(-dens*inc*steamPower*jetPower*5.94);
  float block=rho(uv+vec3(-.011,.029,-.044));
  float key=mix(.8,.137+1.29*exp(-5.9*block-1.09*mass),flowShade);
  float back=.55+.45*pow(max(0.,dot(normalize(vec3(.32,-1.,.3)),d)),3.);
  vec3 lit=vec3(.109,.144,.208)+vec3(.58,.764,.963)*key*(.47+.57*openSky(pos))*(.79+.42*back);
  if(finalPass>.5)lit+=vec3(.19,.181,.17)*key*(1.-side*.77);
  lit+=vec3(1.,.404,.097)*taskPower*exp(-h*2.06)*(.105+.31*side);
  if(look>1.5&&inkOn>.5)lit=mix(lit,vec3(.17,.234,.322)+vec3(.4,.506,.592)*smoothstep(.46,.6,key),.6);
  L+=through*(1.-tr)*lit;
  through*=tr;
 }
}
`;
// Physical outlets stay visible under the moving smoke and in the reflected deck.
function ventHardware(){
 begin();
 for(const s of [-1,0,1]){
  local(s?4.45*s:-.39,.0,s?-1.16-.63*s:-2.14,0,0,0,()=>{
   tube(0,.012,0,.456,.023,iron,1,32);
   tube(0,.028,0,.421,.021,steel,2,32);
   tube(0,.039,0,.39,.011,ink,1,32);
   for(let j=-5;j<=5;j++){
    const z=j*.066;
    box(0,.047,z,2*Math.sqrt(.371**2-z*z),.025,.026,iron,1);
   }
   for(let k=0;k<12;k++){
    const a=k*tau/12;
    local(.42*Math.sin(a),.045,.42*Math.cos(a),0,a,0,()=>{
      if(k%3===0){
       box(0,.001,0,.138,.026,.053,black,1);
       box(0,.016,0,.099,.008,.021,lamp,4);
      }else tube(0,.004,0,.017,.018,ink,1,6);
    });
   }
  });
 }
 return finish('vent grilles',scene);
}

// Live cross-draught. Solve in a vertical plane in metres, fixed at the three outlets.
// The transported rest-coordinate offset bends a 3D density field, not the final image.
function crossDraft(){
 const W=52,H=58,N=W*H,F=()=>new Float32Array(N);
 let x=F(),y=F(),sx=F(),sy=F(),a=F(),b=F(),ax=F(),by=F(),p=F(),p2=F();
 const curl=F(),div=F(),out=new Uint8Array(N*2);
 const texture=new T.DataTexture(out,W,H,T.RGFormat);
 texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
 let start=-100,step=0,amount=0;
 function take(grid,u,v){
  u=Math.min(W-1.01,Math.max(0,u));v=Math.min(H-1.01,Math.max(0,v));
  const i=(u|0)+W*(v|0);
  u-=u|0;v-=v|0;
  return (1-v)*(grid[i]*(1-u)+grid[i+1]*u)+v*(grid[i+W]*(1-u)+grid[i+1+W]*u);
 }
 function reset(){
  for(let m of [x,y,sx,sy,a,b,ax,by,p,p2])m.fill(0);
  step=0;
 }
 function advance(){
  const time=step/30,blast=time<1.26?Math.sin(time*2.49)**2:0;
  for(let j=1;j<H-1;j++)for(let i=1,k=j*W+1;i<W-1;i++,k++){
   const u=i-x[k],v=j-y[k];
   sx[k]=take(x,u,v)*.976;sy[k]=take(y,u,v)*.976;
   const r=i-17,s=j-13-3.4*Math.sin(time*6.71);
   const force=blast*Math.exp(-r*r*.019-s*s*.053);
   sx[k]+=.466*force;sy[k]+=.143*force*Math.sin(time*8.14);
  }
  for(let i=W+1;i<N-W-1;i++)curl[i]=.5*(sy[i+1]-sy[i-1]-sx[i+W]+sx[i-W]);
  for(let j=1;j<H-1;j++)for(let i=j*W+1;i<(j+1)*W-1;i++){
   const dx=Math.abs(curl[i+1])-Math.abs(curl[i-1]),dy=Math.abs(curl[i+W])-Math.abs(curl[i-W]);
   const scale=.139*curl[i]/Math.sqrt(.00001+dx*dx+dy*dy);
   sx[i]+=dy*scale;sy[i]-=dx*scale;
  }
  for(let i=W+1;i<N-W-1;i++){div[i]=sx[i]-sx[i-1]+sy[i]-sy[i-W];p[i]*=.78}
  for(let s=0;s<10;s++){
   for(let j=1;j<H-1;j++)for(let i=j*W+1;i<(j+1)*W-1;i++)p2[i]=(p[i+1]+p[i-1]+p[i+W]+p[i-W]-div[i])*.25;
   [p,p2]=[p2,p];
  }
  for(let j=1;j<H-1;j++)for(let i=1,k=j*W+1;i<W-1;i++,k++){
   x[k]=sx[k]-p[k+1]+p[k];y[k]=sy[k]-p[k+W]+p[k];
   const u=i-x[k],v=j-y[k]-.32;
   ax[k]=.946*take(a,u,v)+x[k];by[k]=.946*take(b,u,v)+y[k];
  }
  [a,ax]=[ax,a];[b,by]=[by,b];step++;
 }
 function update(t){
   let at=Math.floor((t-start)*30+.00001);
   amount=at<0||at>=132?0:Math.min(1,(132-at)/38);
   if(!amount)return 0;
   if(at<step)reset();
   if(at===step&&at>0)return amount;
   while(step<at)advance();
   for(let k=0;k<N;k++){
    out[k*2]=128+Math.round(126*Math.tanh(a[k]*.076));
    out[k*2+1]=128+Math.round(126*Math.tanh(b[k]*.076));
   }
   texture.needsUpdate=true;
   return amount;
 }
 return {texture,update,trigger:t=>{start=t;reset()},stop:()=>{start=-100;amount=0},status:()=>({start,step,amount})};
}
