// Collision and destruction tests run on the game's own movement and combat code.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const files='geometry arms legs weight gait run boost jump pilot lock range encounter sparring impact rival obstacles mission kinematics rig-at12 kit';
const code=files.split(' ').map(name=>fs.readFileSync('src/'+name+'.js','utf8')).join('\n');
const api=vm.runInNewContext(code+`
;({rangeState,openMission,rangeAdvance,serviceYard,siteList,siteMove,siteTrace,siteFloor,siteShock,
  moveInField,advanceFlight,advanceFlares,resolvePulses,cutThroughSite,siteRound,rigRadius,flyPastSite})`,{T:require('three')});
function spawn(){
 const p=api.rangeState(6.4,-1,true);
 api.openMission(p,false,true,true,true);
 p.autoFocus=false;p.focus=-1;
 return p;
}
const at=(p,x,z)=>p.site.blocks.find(q=>q.x===x&&q.z===z);
const almost=(x,y)=>assert.ok(Math.abs(x-y)<.001,x+' vs '+y);
const dt=1/120;
{
 const p=spawn(),s=p.site;
 assert.equal(s.blocks.length,63);
 for(const b of s.blocks)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  // Approach each face from beyond the pilot radius.
  const x=b.x+dx*(b.w+3.6),z=b.z+dz*(b.d+3.6);
  const h=api.siteTrace(s,x,0,z,b.x,0,b.z,api.rigRadius,true);
  assert.equal(h?.b,b,'missed '+b.id);assert(h.t>0&&h.t<1);
  const air=api.siteTrace(s,x,b.h+.1,z,b.x,b.h+.1,b.z,api.rigRadius,true);
  assert.notEqual(air?.b,b);
 }
 const tower=at(p,38,378);
 const x=38-5.75-api.rigRadius;
 Object.assign(p,{x:29.8,z:378,vx:71,vz:21});
 api.moveInField(p,null,dt);
 almost(p.x,x);almost(p.z,378+21*dt);assert.equal(p.vx,0);assert.equal(p.vz,21);
 assert.equal(tower.hp,tower.max);assert.equal(s.wallHits,1);
 p.vx=-44;api.moveInField(p,null,dt);assert(p.x<x-.33);
 // A single unusually long sweep must stop, even if it ends beyond the far face.
 Object.assign(p,{x:57,z:378,vx:89,vz:0});
 api.siteMove(p,22,378);almost(p.x,x);assert.equal(p.vx,0);
 Object.assign(p,{x:38,z:378,air:true,y:12.48,vy:-19,arc:'coast'});
 api.advanceFlight(p,dt,false);almost(p.y,12.4);assert(!p.air);
 p.x=47;api.siteMove(p,38,378);assert(p.air&&p.arc==='coast');
 for(let i=0;i<120&&p.air;i++)api.advanceFlight(p,dt,false);
 assert(!p.air&&p.y===0);
 const robot={x:38,y:8,z:378,vy:-4};api.flyPastSite(p,robot);assert(robot.y>tower.h);
}
{
 const p=spawn(),s=p.site,b=at(p,-10,363);
 Object.assign(p,{x:-10,y:0,z:366.64,vz:-89,vx:0});
 api.moveInField(p,null,dt);
 assert.equal(s.rams,1);assert(!b.hp&&b.fall);almost(p.v,89);
 p.z=335;api.siteMove(p,-10,370);assert.equal(s.broken,1);
 const q=spawn();assert(!q.site.broken&&at(q,-10,363).hp);
 api.siteShock(q,{x:5,y:4.6,z:347},1.8,'wreck');
 assert(!at(q,5,347).hp&&at(q,20,347).hp);
 const count=q.site.broken;
 for(let i=0;i<100;i++)api.siteShock(q,{x:5,y:4.6,z:347},1.8,'wreck');
 assert.equal(q.site.broken,count);
 // Re-entering a course or disabling structures must discard the entire yard.
 api.openMission(q,false,true,true,true,false);assert(!q.site);
 api.openMission(q,false,true,false,false);assert(!q.site);
}
{
 const p=spawn(),s=p.site,tower=at(p,38,378);
 const head={x:38,y:7,z:392},tail={x:38,y:7,z:360};
 assert(!api.siteRound(p,head,tail,1,'pulse',.1));
 api.siteRound(p,head,tail,1,'pulse');assert.equal(tower.hp,14);
 // The blue tower must intercept an incoming segment before the pilot.
 Object.assign(p,{x:38,z:363,time:.6});
 const bolt=()=>({x:38,y:6.34,z:391,guided:false,birth:0,duration:1,
   vx:0,vy:0,vz:-3720,side:1,path:[]});
 const prior={x:p.x,y:6.34,z:p.z};
 p.duel.bolts=[bolt()];api.advanceFlares(p,dt,prior);
 assert.equal(p.duel.shield,60);assert.equal(s.blocked,1);assert(tower.hp===12);
 api.cutThroughSite(p,head,tail,2.5,'beam');
 assert(!tower.hp);assert.equal(s.towers,1);
 p.duel.bolts=[bolt()];api.advanceFlares(p,dt,prior);
 assert(p.duel.shield<60);
 const prev=s.broken;
 api.cutThroughSite(p,{x:-40,y:3,z:347},{x:37,y:3,z:347},.4,'blade');
 assert(s.broken>=prev+2);assert(!at(p,5,347).hp&&!at(p,20,347).hp);
}
{
 const p=spawn();
 // Physical slide against the right-hand plant while holding boost.
 for(let i=0;i<99;i++)api.rangeAdvance(p,{side:1,forward:.18,boost:i===0,boostHeld:true},dt);
 assert(p.site.wallHits>0);almost(p.x,38-5.75-api.rigRadius);
 for(let i=0;i<110;i++)api.rangeAdvance(p,{forward:1,side:.6,boostHeld:true},dt);
 assert(p.z<365&&p.x>32);
}
console.log('63 structures, 252 faces, high-speed sweep, slide, roof, clearance, cover, breakup and reset OK');
