const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/test-game.cjs','utf8').split("check('sefer hedefleri")[0];
const {run,ctx}=new Function('require','__dirname',source+';return {run,ctx};')(require,__dirname);
let checks=0;function check(name,fn){fn();checks++;console.log('PASS '+name);}
const staffIds=['sprout','ember','frost','storm','bloom','astral','basic'];
const commands=[];
ctx.visualContext=new Proxy({createRadialGradient:()=>({addColorStop(){}})}, {get(o,k){return k in o?o[k]:(...args)=>commands.push([k,...args.map(v=>typeof v==='number'?Math.round(v*100)/100:v)]);},set(o,k,v){o[k]=v;return true;}});
ctx.visualTrail=[{x:10,y:30},{x:15,y:28},{x:20,y:24},{x:30,y:20},{x:45,y:15},{x:60,y:10}];
check('seven projectile and trail geometries remain distinct when every color is identical',()=>{
 const traces=new Set();for(const id of staffIds){ctx.staffId=id;commands.length=0;run("drawStaffProjectile(visualContext,{...activeStaff(staffId),color:'#ffffff',light:'#ffffff'},80,20,.4,visualTrail)");traces.add(JSON.stringify(commands));}assert.equal(traces.size,7);
});
check('seven impact geometries remain distinct when every color is identical',()=>{
 const traces=new Set();for(const id of staffIds){ctx.staffId=id;commands.length=0;run("drawStaffImpact(visualContext,{...activeStaff(staffId),color:'#ffffff',light:'#ffffff'},80,20,.4,45)");traces.add(JSON.stringify(commands));}assert.equal(traces.size,7);
});
for(const id of staffIds)check(id+' keeps the nearest matching rune target and hits exactly once',()=>{
 ctx.staffId=id;run("profile.staff=staffId;startRun('practice');obstacles=[];var closeRune=spawnEnemy('LINE');closeRune.z=180;var farRune=spawnEnemy('LINE');farRune.z=700;var otherRune=spawnEnemy('CIRCLE');otherRune.z=100;run.countdown=0;triggerSpellHit('LINE')");assert.equal(run('run.shots.length'),1);assert.equal(run('run.shots[0].target===closeRune'),true);assert.equal(run('run.shots[0].staffId'),id);run('updateProjectiles(.6);updateProjectiles(.6)');assert.equal(run('run.kills'),1);assert.equal(run('farRune.dead||otherRune.dead'),false);assert.equal(run("run.effects.filter(e=>e.kind==='staffHit').at(-1).staffId"),id);
});
for(const id of staffIds)check(id+' preserves a two-digit math answer, automatic cast and single target damage',()=>{
 ctx.staffId=id;run("profile.staff=staffId;startRun('math');run.countdown=0;obstacles=[];var mathRune=spawnEnemy();mathRune.mathAnswer=12;pressKeypad(1)");assert.equal(run('run.shots.length'),0);run('pressKeypad(2);submitMathAnswer()');assert.equal(run('run.shots.length'),1);assert.equal(run('run.shots[0].target===mathRune'),true);assert.equal(run('run.shots[0].staffId'),id);run('updateProjectiles(.6);updateProjectiles(.6)');assert.equal(run('run.kills'),1);assert.equal(run("run.effects.filter(e=>e.kind==='staffHit').at(-1).staffId"),id);
});
for(const id of staffIds)check(id+' preserves selected defense column and three damage without touching another column',()=>{
 ctx.staffId=id;run("profile.staff=staffId;startRun('tower');run.countdown=0;obstacles=[];run.tower.row=2;var defenseClose=spawnEnemy('LINE');defenseClose.row=2;defenseClose.x=.2;defenseClose.hp=9;defenseClose.armor=0;var defenseOther=spawnEnemy('LINE');defenseOther.row=1;defenseOther.x=.1;defenseOther.hp=9;defenseOther.armor=0;castDefenseRune('LINE')");assert.equal(run('run.shots.length'),1);assert.equal(run('run.shots[0].target===defenseClose'),true);assert.equal(run('run.shots[0].staffId'),id);run('updateProjectiles(.6);updateProjectiles(.6)');assert.equal(run('defenseClose.hp'),6);assert.equal(run('defenseOther.hp'),9);assert.equal(run("run.effects.filter(e=>e.kind==='staffHit').at(-1).staffId"),id);
});
check('an in-flight projectile keeps its launch-time staff after another staff is equipped',()=>{
 run("profile.staff='ember';startRun('practice');var snapshotRune=obstacles[0];launchShot(snapshotRune,'#fff');profile.staff='frost';updateProjectiles(.6)");assert.equal(run("run.effects.filter(e=>e.kind==='staffHit').at(-1).staffId"),'ember');
});
check('automatic defense fire retains unit effects rather than staff effects',()=>{
 run("startRun('tower');var autoTarget=spawnEnemy('LINE');autoTarget.hp=9;autoTarget.armor=0;impactVfx(autoTarget,'#fff',1,'tower')");assert.equal(run("run.effects.some(e=>e.kind==='staffHit')"),false);
});
for(const id of ['keeper','ember','moon','founder','aurora'])check(id+' uses rear atlas half and the rendered staff tip equals the spell muzzle',()=>{
 ctx.mageId=id;run("profile.skin=mageId;mageImages[mageId].naturalWidth=1536;mageImages[mageId].naturalHeight=1024;staffAtlas.naturalWidth=1774;staffAtlas.naturalHeight=887;profile.settings.reduced=false;startRun('practice');run.countdown=0;run.actor.walkClock=.2;run.actor.cast=.2;var magePose=wizardPose();var mageMuzzle=spellMuzzle()");assert.equal(run('magePose.source[0]'),768);assert.equal(run('magePose.source[2]'),768);assert.equal(run('magePose.image===mageImages[mageId]'),true);const pose=run('magePose'),muzzle=run('mageMuzzle');const tipX=pose.staffRect[0]+pose.staffRect[2]*.5,tipY=pose.staffRect[1]+pose.staffRect[3]*.12;assert.ok(Math.abs(tipX-pose.tipX)<1e-8&&Math.abs(tipY-pose.tipY)<1e-8);assert.ok(Math.abs(muzzle.x-(pose.x+pose.sway+tipX*Math.cos(pose.angle)-tipY*Math.sin(pose.angle)))<1e-8);assert.ok(Math.abs(muzzle.y-(pose.y+pose.lift+tipX*Math.sin(pose.angle)+tipY*Math.cos(pose.angle)))<1e-8);assert.equal(pose.walking,true);run('profile.settings.reduced=true');assert.equal(run('wizardPose().walking'),false);
});
check('staff impact bursts stay inside reduced-motion particle/effect budgets',()=>{
 run("profile.settings.reduced=true;startRun('practice');var budgetTarget=obstacles[0];for(var i=0;i<500;i++)impactVfx(budgetTarget,'#fff',1);renderSpellShots(visualContext)");assert.ok(run('run.particles.length')<=90);assert.ok(run('run.effects.length')<=48);run('updateCombatArt(5)');assert.equal(run('run.effects.length'),0);
});
check('fire and storm skills retain their existing projectile and queue behavior',()=>{
 run("profile.staff='astral';startRun('campaign',1);run.countdown=0;var skillTarget=spawnEnemy('LINE');run.fire=100;useSkill('fire')");assert.equal(run('run.shots[0].kind'),'fire');assert.equal(run('run.shots[0].staffId'),'astral');assert.equal(run('skillTarget.dead'),false);run('updateProjectiles(.9)');assert.equal(run('skillTarget.dead'),true);
 run("profile.staff='bloom';startRun('campaign',1);run.countdown=0;var stormTargets=Array.from({length:3},()=>spawnEnemy('LINE'));run.storm=100;useSkill('storm')");assert.equal(run('run.castQueue.length'),2);assert.equal(run('run.castQueue[0].staffId'),'bloom');assert.equal(run('stormTargets[0].dead'),false);run('updateCombatArt(.6)');assert.equal(run('run.kills'),2);assert.equal(run('stormTargets[2].dead'),false);
});
console.log('All '+checks+' loadout presentation and combat preservation checks passed.');
