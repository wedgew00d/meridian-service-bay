// All impact tracks start at the contact in field space. No retargeting or
// per-render random values. The shell shader uses the bind-space track instead.
function scarUniforms(){
 return {breachAge:{value:-1},scarCount:{value:0},
  scarField:{value:Array.from({length:3},()=>new T.Vector4())}};
}
function syncScars(p,u,fx){
 const k=p.impact;
 u.breachAge.value=k?.enabled&&p.time-p.duel.lastOff<.55?p.time-p.duel.lastOff:-1;
 u.scarCount.value=k?.enabled?k.scars.length:0;
 if(!u.scarCount.value)return;
 for(const [i,s] of k.scars.entries())
  u.scarField.value[i].set(s.x,s.y,s.tilt,Math.max(fx?0:.41,p.time-s.birth));
}
function drawContacts(p,add,fx){
 if(!p.impact?.enabled)return;
 const gold=[4.9,1.22,.112],hot=[4.4,3.25,1.22],ash=[2.75,.32,.024];
 for(const body of [p,p.ace.unit]){
  const guard=body===p?[.066,2.41,5.13]:[4.4,.052,.36];
  for(const h of body.impact.events){
   const age=p.time-h.birth,seed=h.id*67+(body===p?31:0);
   if(age<0||age>1.15)continue;
   const level=h.energy*(fx?1:.48),a=h.dz,b=-h.dx,wall=h.shield||h.broken;
   const at=(side,up,dist)=>({x:h.x+a*side+h.dx*dist,y:h.y+up,z:h.z+b*side+h.dz*dist});
   if(h.broken||h.shield&&h.major){
    // A few edge-on cells travel with the incident wave, then detach and
    // tumble outward. Every facet has its own tangent and death time.
    const n=h.broken?(fx?42:12):(fx?11:5);
    for(let i=0;i<n;i++){
     const j=seed+23*i,angle=i*2.39996+seed,r=.57+.52*Math.sqrt(i),v=age-.017*r;
     const life=(h.broken?.37:.14)+wreckHash(j)*.31;
     if(v<0||v>life)continue;
     const u=v/life,fall=8.1*v*v,step=1-Math.exp(-v*4.4);
     const wide=(h.broken?4.5:1.5)*step*(.59+wreckHash(j+4));
     const side=Math.cos(angle)*(r+wide),height=Math.sin(angle)*(r+wide)+1.21*step-fall;
     const o=at(side,height,-.18-step*(1.14+2.65*wreckHash(j+7)));
     const twist=(.62+wreckHash(j+11)*1.9)*v*5*h.side;
     const tip={x:o.x+h.dx*Math.cos(twist)+a*Math.sin(twist),y:o.y+.61*Math.sin(j+v*8),z:o.z+h.dz*Math.cos(twist)+b*Math.sin(twist)};
     const size=(h.broken?.42:.275)*(.74+.61*wreckHash(j+13))*(1-.57*u);
     add(o,tip,size,32+u,guard,(h.broken?1.35:.85)*(1-u)**1.32*(fx?1:.47));
    }
    if(age<.38&&h.broken){
     const t=age/.38;
     add(h,h,4.4+4*t,1,guard,1.02*(1-t)**3);
     for(let i=0;i<8;i++){
      const j=i*.785+seed;
      const r=(1-(1-t)**3)*8;
      add(at(Math.sin(j)*r*.67,Math.cos(j)*r*.67,0),at(Math.sin(j)*r,Math.cos(j)*r,-.89),.122*(1-t),0,guard,(1-t)**2);
     }
    }
   }
   if(!h.major||age>.82)continue;
   const blade=h.sword,amp=h.fall?1.35:h.broken?1:.81;
   const hue=wall?guard:hot;
   const burn=Math.exp(-age*18);
   add(h,h,4.45*amp,1,hue,burn*level);
   if(blade){
    // Long, thin lines accent the stroke; avoid covering the entire target.
    const width=6.75*amp*(.5+.5*gaitEase(age/.11)),slope=h.kind==='smash'?-1.44:h.side*.8;
    const y=width*slope;
    const c=at(-width,-y,-.22),d=at(width,y,-.22);
    add(c,d,.52*amp,-.5,hue,burn*level*.75);
    add(c,d,.09*amp,-.5,hot,burn*level*2.51);
   }
   if(h.shield)continue;
   const n=fx?(h.fall?68:blade?46:25):9;
   for(let i=0;i<n;i++){
    const j=seed+19*i,life=.18+.59*wreckHash(j),u=age-.072*wreckHash(j+14);
    if(u<0||u>life)continue;
    const head=u/life,angle=2.4*i+seed;
    const speed=(10+27*wreckHash(j+1))*amp;
    const velocity=Math.cos(angle)*speed;
    const lift=(Math.sin(angle)+.28)*speed+(blade?velocity*h.side*.51:0);
    const forward=(wreckHash(j+2)-.56)*speed*1.54;
    const point=t=>{
     const drag=(1-Math.exp(-3.5*t))/3.5;
     return at(velocity*drag,lift*drag-16*t*t,forward*drag);
    };
    const e=point(u+.006);
    if(e.y<.07)continue;
    const s=point(Math.max(0,u-.062*(1-head))),l=(1-head)**1.25*level;
    add(s,e,(.066+.078*wreckHash(j+3))*(1-.49*head),0,head<.27?hot:head<.64?gold:ash,l*1.7);
    if(i%3===0)add(e,e,.329,1,ash,l);
   }
  }
 }
}
// Roll follows the slash. A short lateral shove decays into a softer return.
// Use the bigger of the two opposing hits so an exchange never doubles it.
function impactCamera(p,cam){
 if(!p.impact?.enabled)return;
 let peak=0,tilt=0,nod=0,shove=0;
 for(const suit of [p,p.ace.unit]){
  const h=suit.impact.hit;
  if(!h?.major)continue;
  const t=p.time-h.birth,gain=h.energy*(suit===p?1:.83);
  const k=gain*Math.exp(-9.2*t);
  if(k<=peak||t>.56)continue;
  peak=k;
  const side=(suit===p?-1:1)*h.side;
  tilt=side*.021*k*Math.sin(t*39);
  nod=.012*k*Math.sin(t*52);
  shove=.21*side*k*Math.sin(t*34);
 }
 cam.rotateZ(tilt);cam.rotateX(nod);cam.translateX(shove);
}

// Cut enamel plates with a sloping lip and an incandescent torn edge. The
// world-space trajectories and the first bounce are closed form for seeking.
function makeSpall(parent){
 const rim=[[-.65,-.27],[.19,-.4],[.68,.21],[.52,.34],[-.34,.43]],verts=[];
 for(let i=0;i<rim.length;i++){
  const a=rim[i],b=rim[(i+1)%rim.length],top=([x,y])=>[x*.84,y*.84,.083],base=([x,y])=>[x,y,-.083];
  verts.push(0,0,.083,...top(a),...top(b),0,0,-.083,...base(b),...base(a),
   ...base(a),...base(b),...top(a),...top(a),...base(b),...top(b));
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();
 const m=new T.ShaderMaterial({
  vertexShader:`
   varying vec3 paint;
   void main(){
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    float lit=.16+1.48*max(0.,dot(n,vec3(-.46,.80,-.38)));
    float lip=step(abs(normal.z),.96);
    vec3 enamel=mix(vec3(.61,.72,.82),vec3(.46,.018,.042),instanceColor.r);
    vec3 face=mix(vec3(.036,.052,.071),enamel,step(0.,normal.z));
    paint=mix(face*lit,vec3(.31,.39,.54)*lit+vec3(3.1,.61,.022)*instanceColor.g,lip);
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec3 paint;
   void main(){gl_FragColor=vec4(paint,1.);}`
 });
 const chips=new T.InstancedMesh(g,m,144),o=new T.Object3D(),tint=new T.Color();
 // Declare the instance colour stream before the first visible impact.
 chips.setColorAt(0,tint);
 chips.frustumCulled=false;chips.name='Duel / torn plates';parent.add(chips);
 return p=>{
  let n=0;
  function toss(h,rival,blast=false){
   const age=p.time-h.birth;
   if(age<0||age>1.68)return;
   const big=blast&&fullBurst(p);
   const count=big?87:blast?29:h.fall?14:h.sword?7:3;
   for(let i=0;i<count&&n<chips.instanceMatrix.count;i++){
    const j=(h.id+1)*199+i*37,rand=s=>wreckHash(j+s),a=j*2.4;
    const t=age-rand(7)*(big&&i>34?.255:.045),life=(big?1.59:1.21)+.44*rand(8);
    if(t<=0||t>=life)continue;
    const wide=big?2.67:blast?1.68:h.fall?1.4:1,speed=(5+13*rand(1))*wide;
    const vy=(18*rand(2)-4)*wide,y=h.y+(blast?rand(3)*3-1.5:0);
    const hit=(vy+Math.sqrt(vy*vy+86*Math.max(0,y-.18)))/43;
    const rebound=.2+.18*rand(10),u=Math.max(0,t-hit);
    const drift=(1-Math.exp(-1.9*(Math.min(hit,t)+.48*u)))/1.9;
    const size=(big?1.21+.85*rand(9):blast?1.55:h.fall?1.02:.72)*(.53+.62*rand(4))*(1-gaitEase((t-life+.31)/.31));
    const spin=Math.min(t,hit+rebound),settle=gaitEase((u-rebound*.41)/(.59*rebound));
    const skew=blast?0:(rand(6)-.63)*17;
    o.position.set(h.x+drift*(Math.cos(a)*speed+(h.dx||0)*skew),
     t<hit?y+vy*t-21.5*t*t:.18+Math.max(0,21.5*u*(rebound-u)),
     h.z+drift*(Math.sin(a)*speed+(h.dz||0)*skew));
    o.rotation.set((a%5+spin*16)*(1-settle)+1.57*settle,(i+spin*13)*(1-settle),a+spin*10);
    o.scale.set(size,size*(.38+.78*rand(5)),size);
    o.updateMatrix();chips.setMatrixAt(n,o.matrix);
    chips.setColorAt(n++,tint.setRGB(rival?1:0,Math.exp(-3.2*t),0));
   }
  }
  if(p.impact?.enabled&&cockpit.motion){
   for(const rig of [p,p.ace.unit])for(const h of rig.impact.events)
    if(h.hull&&h.major)toss(h,rig!==p);
   for(const h of p.arena.events)if(h.kind==='blast')toss(fullBurst(p)?p.ace.burst:h,true,true);
  }
  chips.count=n;chips.visible=n>0;
  if(n)chips.instanceColor.needsUpdate=chips.instanceMatrix.needsUpdate=true;
 };
}
