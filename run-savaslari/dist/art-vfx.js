'use strict';
// Original character artwork plus bounded Canvas VFX. All coordinates are CSS pixels.
const wizardPortraitSource=MAGES.keeper.asset;
const wizardArt=mageImages.keeper;
const wizardWalkArt=wizardArt;
const wizardSkins = new WeakMap();
const wizardFilters = {
 ember:'sepia(.9) saturate(1.8) hue-rotate(335deg)', moon:'hue-rotate(325deg) saturate(.8)', founder:'sepia(.5) saturate(1.2)',aurora:'hue-rotate(290deg) saturate(1.2)'
};
function wizardSkinArt(image){
 const skin=profile.skin;
 const filter=wizardFilters[skin];
 if(!filter)return image;
 const cached=wizardSkins.get(image);
 if(cached?.skin===skin)return cached.canvas;
 const canvas=document.createElement('canvas');
 canvas.width=image.naturalWidth;
 canvas.height=image.naturalHeight;
 const c=canvas.getContext('2d');
 c.filter=filter;
 c.drawImage(image,0,0);
 wizardSkins.set(image,{skin,canvas});
 return canvas;
}
const FX_LIMITS={particles:profile.settings.reduced?90:360,effects:48,debris:70,trail:22};
const spellPalette={arcane:['#86f4df','#f1fbdc','#1f829a'],fire:['#ff933b','#fff0ac','#ce402b'],storm:['#b1caff','#f8fbff','#626ce6'],frost:['#a2f7f2','#f2ffff','#438dbb'],earth:['#bae5ad','#f0f4cb','#577c66']};
function fxPalette(rune){return rune==='TRIANGLE'?'fire':rune==='V_SHAPE'||rune==='Z_SHAPE'?'storm':rune==='SQUARE'?'earth':rune==='CRESCENT'?'frost':'arcane';}
function resetCombatArt(){FX_LIMITS.particles=profile.settings.reduced?90:360;run.effects=[];run.debris=[];run.castQueue=[];run.hitStop=0;run.victoryWait=0;run.actor={cast:0,power:0,hurt:0,recoil:0,velocity:0,walkClock:0,element:'arcane'};run.fxClock=0;run.fxSeed=0;}
function effect(effect){if(!run)return;if(run.effects.length>=FX_LIMITS.effects)run.effects.shift();run.effects.push({age:0,...effect});}
function fxParticle(p){if(run.particles.length>=FX_LIMITS.particles)run.particles.shift();run.particles.push({life:.6,maxLife:.6,gravity:0,drag:1,r:2,kind:'spark',...p});}
function glow(c,x,y,r,color,alpha=1){if(r<.1)return;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(.22,color+'aa');g.addColorStop(.62,color+'22');g.addColorStop(1,color+'00');c.save();c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();}
function actorGeometry(){const tower=run?.mode==='tower';const h=Math.max(tower?105:145,Math.min(tower?170:260,H*(tower?.35:.43)));return {x:W*(tower?.66:.5),y:H*(tower?.87:.93),h,w:h*2/3};}
// Walk cells share a canvas size. The sole and crystal anchors are measured within each cell.
const wizardWalkFrames = [
 [425,292,45], [414,292,45], [416,292,45], [416,292,45],
 [414,292,45], [411,292,45], [413,292,45], [423,292,45]
];
function wizardPose(){
 const {x,y,h,w}=actorGeometry();
 const actor=run.actor;
 const reduced=profile.settings.reduced;
 const walking=!reduced&&run.mode!=='tower'&&run.countdown<=0&&wizardWalkArt.naturalWidth>0;
 const cast=actor.cast>0?Math.sin(Math.min(1,actor.cast/.48)*Math.PI)*3:0;
 const hit=actor.hurt>0?Math.sin(actor.hurt*38)*4:0;
 const phase=actor.walkClock*1.42;
 const stride=phase*Math.PI*2;
 const scale=h/400;
 const pose={
  x,y,w,h,cast,angle:(cast+hit)*.012+(walking?Math.sin(stride)*.016:0),
  sway:hit+(walking?Math.sin(stride)*h*.016:0),
  lift:actor.recoil+(walking?(-.5+.5*Math.cos(stride*2))*h*.012:reduced?0:Math.sin(animationClock*2.3)*1.2)
 };
 if(walking){
  const frame=Math.floor(phase*wizardWalkFrames.length)%wizardWalkFrames.length;
  const [sole,tipX,tipY]=wizardWalkFrames[frame];
  return {...pose,image:wizardWalkArt,source:[frame%4*332,Math.floor(frame/4)*435,332,435],
   rect:[-162*scale,-sole*scale,332*scale,435*scale],tipX:(tipX-162)*scale,tipY:(tipY-sole)*scale};
 }
 const left=-h*.34;
 const top=-h;
 const width=h*(wizardArt.naturalWidth/wizardArt.naturalHeight||.72);
 return {...pose,image:wizardArt,rect:[left,top,width,h*1.009],tipX:left+width*.88,tipY:top+h*.11};
}
function spellMuzzle(target=null){
 if(run?.mode==='tower'){const grid=defenseGrid();return {x:grid.x+((target?.row??run.tower.row)+.5)*grid.width/DEFENSE_ROWS,y:grid.y+grid.height+16};}
 const {x,y,sway,lift,angle,tipX,tipY}=wizardPose();
 const cos=Math.cos(angle),sin=Math.sin(angle);
 return {x:x+sway+tipX*cos-tipY*sin,y:y+lift+tipX*sin+tipY*cos};
}
function animateCast(element='arcane',power=false){const a=run.actor;a.cast=power?.85:.48;a.power=power?1:0;a.element=element;a.velocity+=power?115:65;const p=spellMuzzle();const pal=spellPalette[element];effect({kind:'cast',x:p.x,y:p.y,life:power?.68:.35,r:power?44:30,color:pal[0],power});for(let i=0;i<(profile.settings.reduced?4:power?22:10);i++){const angle=Math.random()*Math.PI*2,s=20+Math.random()*85;fxParticle({x:p.x,y:p.y,vx:Math.cos(angle)*s,vy:Math.sin(angle)*s-30,color:pal[0],life:.25+Math.random()*.3,maxLife:.55,r:Math.random()*2+1,drag:3});}}
function impactVfx(target,color,damage,source='spell'){if(!run)return;const p=position(target),boss=target===activeBoss;const family=source==='fire'?'fire':source==='storm'?'storm':source==='bridge'?'earth':fxPalette(target.rune||target.currentSeal);const pal=spellPalette[family];const large=source==='fire'||source==='storm'||boss;const broken=!boss&&target.hp<=damage+run.perks.power*.5+(run.mode==='tower'?0:profile.upgrades.power*.2);const radius=large?Math.min(W*.25,source==='fire'?110:80):38+(p.scale||1)*18;
 effect({kind:source==='fire'?'explosion':'impact',x:p.x,y:p.y,life:source==='fire'?.85:.5,r:radius,color:source==='fire'?pal[0]:color,element:family});effect({kind:'ring',x:p.x,y:p.y,life:.7,r:radius*1.2,color:pal[0]});
 target.impact=.3;target.kick=(source==='fire'?18:8);if(!profile.settings.reduced){run.hitStop=Math.max(run.hitStop,large?.055:.022);run.shake=Math.max(run.shake,large?8:3);}
 const count=profile.settings.reduced?6:large?42:18;
 for(let i=0;i<count;i++){const angle=Math.random()*Math.PI*2,s=(large?60:30)+Math.random()*(large?220:125),life=.28+Math.random()*.6;fxParticle({x:p.x,y:p.y,vx:Math.cos(angle)*s,vy:Math.sin(angle)*s-(family==='fire'?55:20),color:i%3?pal[0]:pal[1],life,maxLife:life,r:1+Math.random()*(large?3.2:2),kind:family==='fire'&&i%4===0?'ember':'spark',gravity:family==='fire'?-15:90,drag:1.4});}
 if(source!=='tower')effect({kind:'number',x:p.x,y:p.y-15,life:.8,r:damage,color:pal[1],text:boss?`−${damage} mühür`:source==='fire'?'KOR PATLAMASI':source==='storm'?'ŞİMŞEK':source==='echo'?'YANKI':broken?'MÜHÜR KIRILDI':'İSABET'});
}
function shatterDebris(target,color){const p=position(target),n=profile.settings.reduced?4:target===activeBoss?20:9;const floor=Math.min(H*.9,p.y+Math.max(28,H*.1));for(let i=0;i<n;i++){if(run.debris.length>=FX_LIMITS.debris)run.debris.shift();const angle=Math.random()*Math.PI*2;run.debris.push({x:p.x,y:p.y,vx:Math.cos(angle)*(35+Math.random()*140),vy:-50-Math.random()*160,g:440,ground:floor,r:2+Math.random()*6,rotation:Math.random()*6,spin:(Math.random()-.5)*12,life:1.35+Math.random()*.45,maxLife:1.8,color,bounces:0});}}
function makeBolt(from,to,seed=0){const pts=[{...from}];const dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy),steps=Math.max(5,Math.min(12,Math.ceil(len/35)));for(let i=1;i<steps;i++){const f=i/steps,w=(Math.sin(i*29.1+seed*17)*.5+Math.sin(i*13+seed)*.5)*Math.min(30,len*.08);pts.push({x:from.x+dx*f-dy/(len||1)*w,y:from.y+dy*f+dx/(len||1)*w});}pts.push({...to});return pts;}
function castSkill(type){const targets=targetsByThreat().filter(o=>run.mode!=='tower'||o.row===run.tower.row).slice(0,2);if(!targets.length){toast('Önce bir hedef yaklaşmasını bekle. Mana korunuyor.');return false;}run[type]=0;const element=type==='fire'?'fire':'storm';animateCast(element,true);sound(type==='fire'?'fire':'thunder');
 if(type==='fire'){const target=targets[0],from=spellMuzzle();target.targeted=true;scoreIntent(target,'fire');run.shots.push({...from,from,target,progress:0,age:0,delay:.18,duration:.65,color:'#ffac54',skill:true,kind:'fire',element:'fire',trail:[]});effect({kind:'groundSigil',x:actorGeometry().x,y:actorGeometry().y-7,life:1.05,r:Math.min(W*.23,90),color:'#ffb36b'});}
 else{effect({kind:'stormSky',life:1.15,x:W*.5,y:0,r:W*.7,color:'#adbbff'});effect({kind:'groundSigil',x:actorGeometry().x,y:actorGeometry().y-7,life:1,r:Math.min(W*.23,90),color:'#b9c9ff'});targets.forEach((target,i)=>{target.targeted=true;scoreIntent(target,'storm');run.castQueue.push({target,delay:.23+i*.14});});}
 updateHUD();return true;
}
function resolveStorm(cast){const target=cast.target;target.targeted=false;if(!liveTarget(target))return;const p=position(target),from={x:p.x+Math.sin(target.id||1)*Math.min(110,W*.2),y:-30};effect({kind:'bolt',life:.52,points:makeBolt(from,p,++run.fxSeed),color:'#bfd9ff',power:true});const muzzle=spellMuzzle(target);effect({kind:'bolt',life:.34,points:makeBolt(muzzle,p,run.fxSeed+4),color:'#bbbdff',power:false});for(let i=0;i<3;i++){const to={x:p.x+(i-1)*35,y:p.y+15+Math.random()*25};effect({kind:'bolt',life:.35,points:makeBolt(p,to,run.fxSeed+i),color:'#8eaaff',power:false});}applyHit(target,elementalDamage(target,3),'#bcd6ff','storm');run.flash=profile.settings.reduced?0:.1;}
function updateCombatArt(dt){if(!run)return;run.fxClock+=dt;const a=run.actor;a.cast=Math.max(0,a.cast-dt);a.hurt=Math.max(0,a.hurt-dt);a.power=Math.max(0,a.power-dt*1.6);a.velocity+=(-a.recoil*120-a.velocity*15)*dt;a.recoil+=a.velocity*dt;run.hitStop=Math.max(0,run.hitStop-dt);
 for(const cast of run.castQueue){cast.delay-=dt;if(cast.delay<=0&&!cast.done){cast.done=true;resolveStorm(cast);}}run.castQueue=run.castQueue.filter(c=>!c.done);
 for(const e of run.effects)e.age+=dt;run.effects=run.effects.filter(e=>e.age<e.life);
 for(const o of obstacles){o.impact=Math.max(0,(o.impact||0)-dt);o.kick=(o.kick||0)*Math.exp(-12*dt);}if(activeBoss){activeBoss.impact=Math.max(0,(activeBoss.impact||0)-dt);activeBoss.kick=(activeBoss.kick||0)*Math.exp(-12*dt);}
 for(const d of run.debris){d.vy+=d.g*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.rotation+=d.spin*dt;d.vx*=Math.exp(-.8*dt);d.life-=dt;if(d.y>d.ground){d.y=d.ground;if(Math.abs(d.vy)>25&&d.bounces<3){d.vy=-d.vy*.37;d.vx*=.67;d.spin*=.5;d.bounces++;}else{d.vy=0;d.vx*=Math.exp(-8*dt);d.spin*=Math.exp(-8*dt);}}}run.debris=run.debris.filter(d=>d.life>0);
}
function elementalDamage(target,damage){
 return target===activeBoss?(target.vulnerable>0?2:1):damage;
}
function fireSplash(target){
 const neighbor=targetsByThreat().find(o=>o!==target&&(
  run.mode==='tower'?o.row===target.row&&Math.abs(o.x-target.x)<.16:o.lane===target.lane&&Math.abs(o.z-target.z)<185
 ));
 if(neighbor)applyHit(neighbor,1.5,'#ffae66','fire');
}
function updateProjectiles(dt){
 for(let i=0,count=run.shots.length;i<count;i++){
  const shot=run.shots[i],target=shot.target;
  if(!liveTarget(target)){shot.done=true;target.targeted=false;continue;}
  shot.age+=dt;
  if(shot.age<shot.delay)continue;
  if(shot.progress===0)shot.from=spellMuzzle(target);
  shot.progress=(shot.age-shot.delay)/shot.duration;
  const to=position(target),fire=shot.kind==='fire';
  const f=Math.min(1,shot.progress),ease=f*f*(3-2*f);
  const arc=Math.sin(f*Math.PI);
  shot.x=shot.from.x+(to.x-shot.from.x)*ease+arc*Math.sin(shot.from.x)*8;
  shot.y=shot.from.y+(to.y-shot.from.y)*ease-(fire?20:38)*arc;
  shot.trail.push({x:shot.x,y:shot.y});
  if(shot.trail.length>FX_LIMITS.trail)shot.trail.shift();
  if(!profile.settings.reduced&&fire&&Math.floor(shot.age*24)!==Math.floor((shot.age-dt)*24)){
   fxParticle({x:shot.x+(Math.random()-.5)*14,y:shot.y,vx:(Math.random()-.5)*35,vy:30+Math.random()*40,r:2+Math.random()*3,life:.35,maxLife:.35,color:'#ffae57',gravity:-30,drag:2,kind:'ember'});
  }
  if(f<1)continue;
  shot.done=true;
  target.targeted=false;
  applyHit(target,fire?elementalDamage(target,4):run.mode==='tower'?3:1,shot.color,fire?'fire':shot.kind==='echo'?'echo':'spell');
  if(fire&&target!==activeBoss)fireSplash(target);
  if(fire&&!profile.settings.reduced)run.flash=.13;
 }
 run.shots=run.shots.filter(s=>!s.done);
}
function renderBridge(c,bridge){
 const p=position(bridge);
 const span=Math.min(W*.57,H*.62);
 const unit=span/10;
 const left=p.x-span*.84;
 const height=unit*1.6;
 c.save();
 c.fillStyle='#5a4037';
 c.fillRect(left,p.y-height,unit,height*1.7);
 c.fillRect(left+span-unit,p.y-height,unit,height*1.7);
 if(!bridge.dead){
  for(let i=0;i<10;i++){
   const top=p.y-height-Math.sin(i/9*Math.PI)*unit*.7;
   c.fillStyle=i%2?'#b58966':'#cc9f78';
   c.fillRect(left+i*unit,top,unit-.7,unit*.7);
   c.fillStyle='#edc39b';
   c.fillRect(left+i*unit,top,unit-.7,unit*.12);
  }
  glow(c,p.x,p.y,unit*1.15,'#ffbe7f',.63);
  c.fillStyle='#40293c';
  c.beginPath();
  c.roundRect(p.x-unit*.57,p.y-unit*.55,unit*1.14,unit*1.1,4);
  c.fill();
  drawGlyph('TRIANGLE',p.x,p.y,unit,'#ffd8a3');
 }else if(bridge.collapse>0){
  const to=position(bridge.boss);
  const progress=1-bridge.collapse/.52;
  for(let i=0;i<5;i++){
   const x=left+span*(i+.5)/5;
   const y=p.y-height-unit*.55;
   c.save();
   c.translate(x+(to.x-x)*progress,to.y*progress+y*(1-progress)-Math.sin(progress*Math.PI)*unit*.6);
   c.rotate(progress*(i-2)*.9);
   c.fillStyle='#c29a77';
   c.fillRect(-unit*.5,-unit*.29,unit,unit*.58);
   c.fillStyle='#edc39b';
   c.fillRect(-unit*.5,-unit*.29,unit,unit*.12);
   c.restore();
  }
 }
 c.restore();
}
function renderWizardActor(){
 const c=gameCtx,actor=run.actor,t=animationClock;
 const {x,y,w,h,sway,lift,angle,image,source,rect,tipX,tipY}=wizardPose();
 if(!image.naturalWidth)return;
 const pal=spellPalette[actor.element];
 const aura={ember:'#e7a066',moon:'#b0bdff',founder:'#f6ce79',aurora:'#82efc6'}[profile.skin]||'#7cdcd1';
 c.save();
 c.translate(x,y);
 c.fillStyle='#101a2859';
 c.beginPath();
 c.ellipse(sway*.6,0,w*.30,h*.037,0,0,Math.PI*2);
 c.fill();
 c.translate(sway,lift);
 c.rotate(angle);
 c.drawImage(wizardSkinArt(image),...(source||[]),...rect);
 c.globalCompositeOperation='lighter';
 glow(c,tipX,tipY,12+actor.power*20,aura,.6+Math.sin(t*4)*.12);
 if(actor.cast>0){
  c.strokeStyle=pal[0]+'bb';
  c.lineWidth=1.2;
  c.beginPath();
  c.arc(tipX,tipY,12+actor.power*16,-t*4,Math.PI*1.5-t*4);
  c.stroke();
  for(let i=0;i<5;i++){
   const orbit=t*3+i*Math.PI*.4;
   c.fillStyle=pal[1];
   c.beginPath();
   c.arc(tipX+Math.cos(orbit)*18,tipY+Math.sin(orbit)*10,1.1,0,Math.PI*2);
   c.fill();
  }
 }
 c.restore();
}
function renderEffects(c,layer){for(const e of run.effects){const f=e.age/e.life,alpha=Math.max(0,1-f),radius=(e.r||30);if((e.kind==='groundSigil')!==(layer==='ground'))continue;c.save();c.globalAlpha=alpha;c.globalCompositeOperation=e.kind==='number'?'source-over':'lighter';
 if(e.kind==='groundSigil'){c.translate(e.x,e.y);c.scale(1,.28);c.rotate(profile.settings.reduced?0:run.fxClock*.7);c.strokeStyle=e.color;c.lineWidth=2;for(const r of [radius*.6,radius]){c.beginPath();c.arc(0,0,r*(.7+f*.4),0,Math.PI*2);c.stroke();}for(let i=0;i<8;i++){c.rotate(Math.PI/4);c.strokeRect(radius*.72,-3,7,7);}}
 else if(e.kind==='cast'){glow(c,e.x,e.y,radius*(.5+Math.sin(f*Math.PI)),e.color,alpha*.7);c.strokeStyle=e.color;c.lineWidth=1.6;c.beginPath();c.arc(e.x,e.y,radius*(.3+f),0,Math.PI*2);c.stroke();}
 else if(e.kind==='ring'){c.translate(e.x,e.y+8);c.scale(1,.38);c.strokeStyle=e.color;c.lineWidth=(1-f)*3+.5;c.beginPath();c.arc(0,0,radius*(.18+f*1.3),0,Math.PI*2);c.stroke();}
 else if(e.kind==='impact'){glow(c,e.x,e.y,radius*(.4+f),e.color,alpha*.75);c.strokeStyle='#fff8db';c.lineWidth=2*(1-f);for(let i=0;i<6;i++){const angle=i*Math.PI/3+f*.4;c.beginPath();c.moveTo(e.x+Math.cos(angle)*radius*f*.4,e.y+Math.sin(angle)*radius*f*.4);c.lineTo(e.x+Math.cos(angle)*radius*(.4+f),e.y+Math.sin(angle)*radius*(.4+f));c.stroke();}}
 else if(e.kind==='explosion'){glow(c,e.x,e.y,radius*(.6+f), '#ff5628',alpha*.6);glow(c,e.x,e.y,radius*.55*(1-f),'#ffdf8a',alpha);for(let i=0;i<7;i++){const angle=i*Math.PI*2/7+f*.2;const rr=radius*(.17+f*.55);glow(c,e.x+Math.cos(angle)*rr,e.y+Math.sin(angle)*rr*.7,radius*.33*(1-f)+3,i%2?'#ffbd53':'#ff7639',alpha*.65);}c.strokeStyle='#ffe6ae';c.lineWidth=3*(1-f);c.beginPath();c.arc(e.x,e.y,radius*(.3+f),0,Math.PI*2);c.stroke();}
 else if(e.kind==='bolt'){const flicker=profile.settings.reduced?.55:(.7+.3*Math.sin(e.age*60));c.globalAlpha=alpha*flicker;const pts=e.points;for(const [width,color,blur]of [[e.power?12:6,'#6879e9',18],[e.power?4:2,e.color,7],[e.power?1.6:.8,'#f4fcff',0]]){c.lineWidth=width;c.strokeStyle=color;c.shadowBlur=profile.settings.reduced?0:blur;c.shadowColor=e.color;c.lineJoin='round';c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();}c.shadowBlur=0;}
 else if(e.kind==='stormSky'){const g=c.createLinearGradient(0,0,0,H*.8);g.addColorStop(0,'#a3b4ef'+Math.floor(alpha*36).toString(16).padStart(2,'0'));g.addColorStop(1,'#8194ef00');c.fillStyle=g;c.fillRect(0,0,W,H*.8);for(let i=0;i<3;i++){c.strokeStyle='#b7c8ef22';c.lineWidth=1;c.beginPath();c.ellipse(W*.5,15+i*8,W*(.25+i*.08),12+i*4,0,0,Math.PI*2);c.stroke();}}
 else if(e.kind==='number'){c.globalAlpha=Math.min(1,alpha*2);c.fillStyle=e.color;c.textAlign='center';c.font=`600 ${W<500?9:11}px system-ui`;c.fillText(e.text,e.x,e.y-f*35);}
 c.restore();}}
function renderSpellShots(c){
 for(const s of run.shots){
  if(s.age<(s.delay||0))continue;
  const pal=spellPalette[s.element||'arcane'],fire=s.kind==='fire',trail=s.trail||[];
  const width=fire?18:10,core=fire?9:6.5;
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
  // Broad elemental ribbon with a bright inner spine makes the projectile read as mass.
  for(const [thickness,color,opacity] of [[width,pal[0],.62],[width*.4,pal[1],.8]]){
   for(let i=1;i<trail.length;i++){
    const f=i/trail.length;c.globalAlpha=f*opacity;c.strokeStyle=color;c.lineWidth=thickness*f;
    c.beginPath();c.moveTo(trail[i-1].x,trail[i-1].y);c.lineTo(trail[i].x,trail[i].y);c.stroke();
   }
  }
  c.globalAlpha=1;glow(c,s.x,s.y,fire?40:24,pal[0],fire?.9:.8);
  glow(c,s.x,s.y,fire?19:11,pal[1],1);
  c.fillStyle=pal[1];c.beginPath();c.arc(s.x,s.y,core,0,Math.PI*2);c.fill();
  c.fillStyle='#fffef0';c.beginPath();c.arc(s.x,s.y,core*.48,0,Math.PI*2);c.fill();
  if(fire){c.strokeStyle='#ffd28a';c.lineWidth=1.6;c.beginPath();c.ellipse(s.x,s.y,21,12,-run.fxClock*4,0,Math.PI*2);c.stroke();}
  c.restore();
 }
}
function renderPhysicalDebris(c){for(const d of run.debris){c.save();c.globalAlpha=Math.min(1,d.life*2);c.fillStyle='#101a20';c.beginPath();c.ellipse(d.x,d.ground+2,d.r*1.2,d.r*.3,0,0,Math.PI*2);c.fill();c.translate(d.x,d.y);c.rotate(d.rotation);c.fillStyle=d.color;c.strokeStyle='#eff6e988';c.lineWidth=.6;c.beginPath();c.moveTo(-d.r,-d.r*.5);c.lineTo(d.r*.4,-d.r);c.lineTo(d.r,d.r*.6);c.lineTo(-d.r*.5,d.r);c.closePath();c.fill();c.stroke();c.restore();}}
function renderParticles(c){c.save();c.globalCompositeOperation='lighter';for(const p of run.particles){const alpha=Math.max(0,Math.min(1,p.life/(p.maxLife||.8)));c.globalAlpha=alpha;c.fillStyle=p.color;if(p.kind==='spark'){c.strokeStyle=p.color;c.lineWidth=p.r*.7;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-(p.vx||0)*.024,p.y-(p.vy||0)*.024);c.stroke();}else{c.beginPath();c.arc(p.x,p.y,p.r*alpha,0,Math.PI*2);c.fill();}}c.restore();}
function renderCharacterPortrait(){return `<img src="${wizardPortraitSource}" alt="Uzun gümüş saçlı, mavi yıldız işlemeli cübbeli, beyaz pelerinli ve ay biçimli asalı büyücü" loading="lazy">`;}
