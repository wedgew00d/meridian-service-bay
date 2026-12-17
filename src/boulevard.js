// CITY FRONT / local space is in metres. The avenues pass through the grid
// every 160 m. The pier, the nav targets and the lots share this survey.
const frontAxis=500;
const frontStations=[{x:frontAxis,z:315},{x:352,z:32},{x:436,z:-307}];
let streetSurvey;
function surveyFront(){
 if(streetSurvey)return streetSurvey;
 let state=18441;
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const blocks=[],lots=[],cells=new Map(),spans=[],trees=[],cars=[];
 function solid(x,z,w,d,h,kind="pier",lot=-1){
  const rect={x,z,w:w*.5,d:d*.5,h,kind,lot};
  for(let i=Math.floor((x-rect.w-6)/50);i<=Math.floor((x+rect.w+6)/50);i++)
   for(let j=Math.floor((z-rect.d-6)/50);j<=Math.floor((z+rect.d+6)/50);j++){
    const key=i*100+j;
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(rect);
   }
  blocks.push(rect);
 }
 function lot(x,z,w,d,h,style){
  lots.push({x,z,w,d,h,style});
  if(x+w/2>-621&&x-w/2<621&&Math.abs(z)-d/2<621)solid(x,z,w+1.2,d+1.2,h+.945,"roof",lots.length-1);
 }
 // Break the office grid at the civic square and along the turning viaduct.
 // Keep a wide east-west view through the two battle plazas.
 for(let i=0;i<8;i++)for(let j=-5;j<5;j++){
  const x=420-160*i,z=80+160*j;
  if((Math.abs(x)<145&&Math.abs(z)<170)||(x>=260&&Math.abs(z)<=240))continue;
  if(x===420&&z===400){
   lot(431,373,54,43,19.8,0);lot(428,426,61,51,103,1);
   lot(387,399,21,96,127,3);
   continue;
  }
  if(x===420&&z===-400)continue;
  const w=84+rand()*14,d=83+rand()*14;
  const h=52+rand()*89+(i>2?rand()*91:0);
  if(rand()<.53)lot(x,z,w,d,h,Math.floor(rand()*5));
  else{
   const east=rand()<.5;
   for(const s of [-1,1])lot(x+(east?s*26:0),z+(east?0:s*26),
    east?42:w,east?d:42,h*(s===1?1:.5+rand()*.83),Math.floor(rand()*5));
  }
 }
 lot(403,270,61,46,40.6,1);lot(389,219,39,40,132,0);
 lot(261,232,75,73,20.2,4);
 lot(246,-226,61,74,22,1);lot(245,-380,75,65,41,4);
 lot(147,41,48,67,18.7,2);
 lot(145,-83,56,73,124,0);
 lot(254,119,54,29,39.6,2);
 // The elevated coast road curves over the boulevard, then passes the
 // north end of the park. Piers are inset from the crossings.
 function motorway(path,step){
  for(let j=0;j<path.length-1;j++){
   const a=path[j],b=path[j+1];
   spans.push({a,b,pier:j%step===0});
   if(j%step===0&&Math.max(Math.abs(a[0]),Math.abs(a[1]))<614)solid(a[0],a[1],4.2,4.2,a[2]);
  }
 }
 const ramp=[];
 for(let z=925;z>225;z-=17.5)ramp.push([541,z,23]);
 for(let i=0;i<10;i++){
  const a=i*Math.PI/20;
  ramp.push([457+84*Math.cos(a),225-84*Math.sin(a),23+2*i/10]);
 }
 for(let x=457;x>-1290;x-=16){
  const u=Math.max(0,Math.min(1,(408-x)/220));
  ramp.push([x,141+19*u*u*(3-2*u),25]);
 }
 motorway(ramp,3);
 const port=[];
 // Northbound continuation. Fork gently at the same height as the
 // principal carriageway, rising where the expressway turns west.
 for(let i=0;i<49;i++){
  const u=Math.min(1,i/8),blend=u*u*(3-2*u);
  port.push([541+(28+Math.sin(i*.16)*8)*blend,330-i*25,23+4*blend]);
 }
 motorway(port,2);
 // One short row of plane trees on each curb, with clear sight triangles
 // at the crossings. The same positions feed detail and the sun pass.
 for(const x of [500,340,180,20,-140,-300,-460]){
  for(let j=-4;j<=3;j++){
   const z=80+160*j;
   for(const side of [-1,1]){
    const xx=x+side*29.7;
    for(let k=-2;k<=2;k++){
     const zz=z+k*19+rand()*2;
     if(Math.abs(xx)<128&&Math.abs(zz)<126)continue;
     if(x>=300&&z<100&&Math.abs(k)<2)continue;
     if(rand()<.86)trees.push([xx,zz,7.8+rand()*5.7,rand()]);
    }
    if((side===-1||rand()<.32)&&Math.abs(xx)>125){
     for(let k=0;k<3;k++)if(rand()<.74||z>370)
      cars.push([xx-side*3.83,z-37+8.3*k,rand(),side]);
    }
   }
  }
 }
 for(let i=-30;i<33;i++){
  const z=i*18.2;
  if(z< -415)continue;
  trees.push([586,z,9.7+rand()*6,rand()]);
  if(z>80&&z<466)trees.push([553,z,8+rand()*4,rand()]);
 }
 // Flank the first two crossings with continuous shopfront planting.
 for(const z of [354,371,387,406,427,443,253,274,292])
  if(trees.every(([x,y])=>Math.abs(x-469)>7||Math.abs(z-y)>10))trees.push([469,z,12.8+rand()*3.6,rand()]);
 // The same fixture index is used by fixed-step physics and the renderer.
 const fittings=new Map(),addresses=new Map();
 function place(x,z,h,r,kind){
  const id=addresses.size,key=Math.floor(x/40)*100+Math.floor(z/40);
  const data={id,x,z,h,r,fixture:kind};
  addresses.set(kind+'/'+x+'/'+z,data);
  if(!fittings.has(key))fittings.set(key,[]);
  fittings.get(key).push(data);
 }
 for(const x of [500,340,180,20,-140,-300,-460])for(let j=-3;j<=3;j++){
  const z=160*j;
  for(const s of [-1,1]){
   if(x===20&&Math.abs(z)<240)continue;
   const side=x+26*s;
   place(side,z-24*s,7.7,1.55,'signal');
   for(const u of [-28,13,47])place(side,z+80+u,11.5,.76,'lamp');
   for(let k=-5;k<5;k++)place(side,z+85+k*10,1.32,3.15,'rail');
  }
 }
 for(const [x,z] of cars)place(x,z,1.7,1.9,'car');
 return streetSurvey={blocks,lots,cells,spans,trees,cars,fittings,addresses};
}
// Formation spawn and emergency depenetration use the same footprint atlas.
function streetBlock(x,z,y,radius,city){
 const list=surveyFront().cells.get(Math.floor(x/50)*100+Math.floor(z/50));
 if(list)for(const r of list){
  if(y<(city?.facades[r.lot]?.h??r.h)&&Math.abs(x-r.x)<r.w+radius&&Math.abs(z-r.z)<r.d+radius)return r;
 }
 return null;
}
function frontClear(body,radius=2.52,limit=body.bound??600,city=body.district){
 const x=body.x,z=body.z,y=body.y??0;
 const first=streetBlock(x,z,y,radius,city);
 if(!first)return;
 // At the play-area edge the nearest side may be outside the boundary.
 // A new formation can also overlap two adjoining podiums. Follow their
 // union in each direction until we find the closest legal side.
 let best=Infinity,axis,delta=0;
 for(const dx of [false,true]){
  const key=dx?'x':'z',half=dx?'w':'d',start=dx?x:z;
  for(const sign of [-1,1]){
   let r=first;
   do{
    const end=r[key]+sign*(r[half]+radius+.0001);
    if(Math.abs(end)>limit||Math.abs(end-start)>=best)break;
    r=streetBlock(dx?end:x,dx?z:end,y,radius,city);
    if(!r){axis=key;delta=end-start;best=Math.abs(delta)}
   }while(r);
  }
 }
 if(!axis)return;
 body[axis]+=delta;
 if(body['v'+axis]*delta<0)body['v'+axis]=0;
}
