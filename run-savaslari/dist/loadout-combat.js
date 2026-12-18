'use strict';
// Distinct character atlases and modular staffs. These functions change presentation only.
function wizardSkinArt(image){return image;}
// Basic shop staff is levitated outside the open palm; these coordinates use the front frame.
const PORTRAIT_LEVITATION={
 keeper:{hand:[216,552],staff:[104,520],angle:2},
 ember:{hand:[190,524],staff:[80,493],angle:2},
 moon:{hand:[567,393],staff:[730,365],angle:-8,bodyX:-90,height:740},
 founder:{hand:[255,531],staff:[145,501],angle:1},
 aurora:{hand:[199,611],staff:[88,579],angle:2}
};
function renderCharacterPortrait(id=profile.skin,includeStaff=true,staffStyle='equipped'){
 const mage=MAGES[id]||MAGES.keeper,staff=activeStaff(),grip=mage.frontGrip||[.27,.55],basic=staffStyle==='basic'||staff.id==='basic',float=PORTRAIT_LEVITATION[mage.id];
 const staffH=780,staffW=staffH/3,staffX=grip[0]*768-staffW/2,staffY=grip[1]*1024-staffH*(mage.staffGrip||.52),cell=1774/6;
 const basicScale=(float.height||780)/PORTRAIT_BASIC_STAFF.height;
 const staffView=basic?`<g class="portrait-levitation${profile.settings.reduced?' motion-still':''}" data-staff-floating="${mage.id}"><g transform="translate(${float.staff[0]} ${float.staff[1]}) rotate(${float.angle}) scale(${basicScale}) translate(${-PORTRAIT_BASIC_STAFF.grip[0]} ${-PORTRAIT_BASIC_STAFF.grip[1]})"><image href="${PORTRAIT_BASIC_STAFF.asset}" width="${PORTRAIT_BASIC_STAFF.width}" height="${PORTRAIT_BASIC_STAFF.height}"/></g><ellipse class="levitation-orbit" cx="${float.staff[0]}" cy="${float.staff[1]}" rx="35" ry="12"/><circle class="levitation-spark" cx="${float.staff[0]+22}" cy="${float.staff[1]-20}" r="4"/></g>`:`<svg x="${staffX}" y="${staffY}" width="${staffW}" height="${staffH}" viewBox="${staff.index*cell} 0 ${cell} 887" overflow="hidden" preserveAspectRatio="xMidYMid meet"><image href="${staffAtlas.src}" width="1774" height="887"/></svg>`;
 const magic=basic&&includeStaff?`<g class="portrait-magic" data-staff-magic="${mage.id}"><ellipse class="levitation-palm-glow" cx="${float.hand[0]}" cy="${float.hand[1]-8}" rx="32" ry="15"/><path class="levitation-link" d="M${float.hand[0]} ${float.hand[1]-8} Q${(float.hand[0]+float.staff[0])/2} ${float.hand[1]-66} ${float.staff[0]} ${float.staff[1]}"/><circle class="levitation-spark" cx="${float.hand[0]}" cy="${float.hand[1]-14}" r="5"/></g>`:'';
 return `<span class="mage-portrait" role="img" aria-label="${mage.name}" data-portrait-staff="${includeStaff?(basic?'basic':'equipped'):'none'}"><svg class="portrait-frame" viewBox="0 0 768 1024" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><svg x="${basic?(float.bodyX||0):0}" y="0" width="768" height="1024" viewBox="0 0 768 1024" overflow="hidden"><image href="${mage.asset}" x="0" y="0" width="1536" height="1024" preserveAspectRatio="none"/></svg>${magic}${includeStaff?staffView:''}</svg></span>`;
}
function wizardPose(){
 const {x,y,h}=actorGeometry(),actor=run.actor,reduced=profile.settings.reduced;
 const mage=MAGES[profile.skin]||MAGES.keeper,image=mageImages[profile.skin]||mageImages.keeper;
 const iw=image.naturalWidth||1536,ih=image.naturalHeight||1024;
 const width=h*(iw/2/ih),left=-width*.5,top=-h*.985;
 const walking=!reduced&&run.mode!=='tower'&&run.countdown<=0;
 const stride=actor.walkClock*8.9,cast=actor.cast>0?Math.sin(Math.min(1,actor.cast/.48)*Math.PI):0;
 const hit=actor.hurt>0?Math.sin(actor.hurt*38)*3:0;
 const staff=activeStaff(),staffH=h*.85,staffW=staff.id==='basic'?staffH*(PORTRAIT_BASIC_STAFF.width/PORTRAIT_BASIC_STAFF.height):staffH*((staffAtlas.naturalWidth||1774)/6/(staffAtlas.naturalHeight||887));
 // Both casting muzzle and staff render use this single grip/tip transform.
 const hand=mage.backGrip||[.84,.55],gripX=left+width*hand[0],gripY=top+h*hand[1],staffTop=gripY-staffH*(mage.staffGrip||.57);
 return {x,y,w:width,h,image,source:[iw/2,0,iw/2,ih],rect:[left,top,width,h],
  tipX:gripX,tipY:staffTop+staffH*.12,
  staffRect:[gripX-staffW*.5,staffTop,staffW,staffH],
  cast,walking,stride,angle:cast*-.045+hit*.009+(walking?Math.sin(stride)*.012:0),
  sway:hit+(walking?Math.sin(stride)*h*.012:0),
  lift:actor.recoil+(walking?-Math.abs(Math.sin(stride))*h*.018:reduced?0:Math.sin(animationClock*2.3)*h*.004)};
}
function renderWizardActor(){
 const c=gameCtx,p=wizardPose(),actor=run.actor,staff=activeStaff();
 if(!p.image.naturalWidth)return;
 const [sx,sy,sw,sh]=p.source,[dx,dy,dw,dh]=p.rect;
 c.save();c.translate(p.x,p.y);c.fillStyle='#07132266';c.beginPath();c.ellipse(0,1,dw*.34,p.h*.035,0,0,Math.PI*2);c.fill();
 c.translate(p.sway,p.lift);c.rotate(p.angle);
 // Joint-like opposing foot movement is cut from the same back-view atlas, never a front portrait.
 const split=.80;
 c.drawImage(p.image,sx,sy,sw,sh*split,dx,dy,dw,dh*split);
 for(let leg=0;leg<2;leg++){
  const swing=p.walking?Math.sin(p.stride+leg*Math.PI):0;
  const px=dx+dw*(leg*.5+.25),py=dy+dh*split;
  c.save();c.translate(px,py);c.rotate(swing*.065);c.translate(0,-Math.max(0,swing)*p.h*.012);
  c.drawImage(p.image,sx+sw*.5*leg,sy+sh*split,sw*.5,sh*(1-split),-dw*.25,0,dw*.5,dh*(1-split)+.5);c.restore();
 }
 if(staff.id==='basic'&&basicStaffImage.naturalWidth){
  c.drawImage(basicStaffImage,...p.staffRect);
 }else if(staffAtlas.naturalWidth&&staff.index>=0){
  const cell=staffAtlas.naturalWidth/6;
  c.drawImage(staffAtlas,staff.index*cell,0,cell,staffAtlas.naturalHeight,...p.staffRect);
 }
 glow(c,p.tipX,p.tipY,actor.cast>0?19+actor.power*15:10,staff.color,.45);
 if(actor.cast>0){c.strokeStyle=staff.light||'#fff6dd';c.lineWidth=1.4;c.beginPath();c.arc(p.tipX,p.tipY,12+actor.power*13,-animationClock*4,Math.PI*1.5-animationClock*4);c.stroke();}
 c.restore();
}
function staffStar(c,x,y,r,rotation=0,points=5){c.beginPath();for(let i=0;i<points*2;i++){const a=rotation-Math.PI/2+i*Math.PI/points,q=i%2?r*.44:r;if(i)c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q);else c.moveTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}c.closePath();}
function staffLeaf(c,x,y,r,rotation=0){c.save();c.translate(x,y);c.rotate(rotation);c.beginPath();c.moveTo(-r,0);c.quadraticCurveTo(0,-r*.8,r,0);c.quadraticCurveTo(0,r*.8,-r,0);c.fill();c.restore();}
function staffDiamond(c,x,y,r,rotation=0){c.save();c.translate(x,y);c.rotate(rotation);c.beginPath();c.moveTo(0,-r);c.lineTo(r*.58,0);c.lineTo(0,r);c.lineTo(-r*.58,0);c.closePath();c.fill();c.restore();}
function staffPetals(c,x,y,r,t=0){for(let i=0;i<5;i++){const a=t+i*Math.PI*.4;c.save();c.translate(x+Math.cos(a)*r*.63,y+Math.sin(a)*r*.63);c.rotate(a);c.beginPath();c.ellipse(0,0,r*.68,r*.36,0,0,Math.PI*2);c.fill();c.restore();}}
function staffLightning(c,x,y,r){c.beginPath();c.moveTo(x+r*.28,y-r);c.lineTo(x-r*.6,y+r*.12);c.lineTo(x-r*.06,y+r*.04);c.lineTo(x-r*.3,y+r);c.lineTo(x+r*.64,y-r*.15);c.lineTo(x+r*.08,y-r*.06);c.closePath();c.fill();}
function drawStaffProjectile(c,staff,x,y,time=0,trail=[],scale=1){
 staff=typeof staff==='string'?activeStaff(staff):staff||activeStaff();
 const color=staff.color,light=staff.light||'#fff6e0',id=staff.id;
 const thin=profile.settings.reduced,points=trail.slice(-14);
 c.save();c.translate(x,y);c.scale(scale,scale);c.translate(-x,-y);c.lineCap='round';c.lineJoin='round';c.shadowColor=color;c.shadowBlur=thin?0:12;
 if(id==='storm'){
  c.strokeStyle=color;c.lineWidth=5;c.beginPath();points.forEach((p,i)=>{const jitter=i%2?5:-5;i?c.lineTo(p.x+jitter,p.y):c.moveTo(p.x,p.y);});c.lineTo(x,y);c.stroke();c.strokeStyle=light;c.lineWidth=1.4;c.stroke();
 }else if(id==='ember'){
  for(let layer=0;layer<2;layer++){c.strokeStyle=layer?light:color;c.lineWidth=layer?3:11;c.globalAlpha=layer?.8:.4;c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.lineTo(x,y);c.stroke();}c.globalAlpha=1;
 }else if(id==='astral'){
  c.strokeStyle=color;c.lineWidth=3;c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x+Math.sin(i+time*9)*3,p.y):c.moveTo(p.x,p.y));c.lineTo(x,y);c.stroke();
  c.fillStyle='#ffe19b';for(let i=2;i<points.length;i+=4){c.globalAlpha=.35+i/points.length*.55;staffStar(c,points[i].x,points[i].y,2+i/points.length*3,time+i);c.fill();}c.globalAlpha=1;
 }else{
  c.strokeStyle=color;c.lineWidth=id==='frost'?3:5;c.globalAlpha=.6;c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.lineTo(x,y);c.stroke();c.globalAlpha=1;
  for(let i=2;i<points.length;i+=4){const p=points[i];c.globalAlpha=.25+i/points.length*.65;c.fillStyle=color;if(id==='frost')staffDiamond(c,p.x,p.y,3+i/points.length*3,time+i);else if(id==='bloom')staffPetals(c,p.x,p.y,2.5+i/points.length*2,time+i);else staffLeaf(c,p.x,p.y,3+i/points.length*3,time+i);}c.globalAlpha=1;
 }
 glow(c,x,y,id==='ember'?27:22,color,.65);c.fillStyle=color;
 if(id==='basic'){c.beginPath();c.arc(x,y,9,0,Math.PI*2);c.fill();c.strokeStyle=light;c.lineWidth=2;c.beginPath();c.arc(x,y,14,0,Math.PI*2);c.stroke();c.fillStyle=light;c.beginPath();c.arc(x-2,y-2,3,0,Math.PI*2);c.fill();}
 if(id==='sprout'){c.beginPath();c.arc(x,y,9,0,Math.PI*2);c.fill();c.fillStyle=light;c.beginPath();c.arc(x-2,y-2,4,0,Math.PI*2);c.fill();c.fillStyle=color;staffLeaf(c,x+10,y+3,7,time);}
 if(id==='ember'){c.save();c.translate(x,y);c.rotate(Math.sin(time*9)*.09);c.beginPath();c.moveTo(0,-17);c.bezierCurveTo(17,-3,12,13,0,14);c.bezierCurveTo(-12,13,-14,0,0,-17);c.fill();c.fillStyle=light;c.beginPath();c.ellipse(0,5,4,7,0,0,Math.PI*2);c.fill();c.restore();}
 if(id==='frost'){staffDiamond(c,x,y,16,time*.8);c.strokeStyle=light;c.lineWidth=1.8;for(let i=0;i<3;i++){const a=i*Math.PI/3;c.beginPath();c.moveTo(x-Math.cos(a)*9,y-Math.sin(a)*9);c.lineTo(x+Math.cos(a)*9,y+Math.sin(a)*9);c.stroke();}}
 if(id==='storm'){staffLightning(c,x,y,16);c.fillStyle=light;staffLightning(c,x,y,8);}
 if(id==='bloom'){staffPetals(c,x,y,11,time);c.fillStyle='#fff2ae';c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill();}
 if(id==='astral'){c.fillStyle='#ffe6a2';staffStar(c,x,y,14,time*1.1);c.fill();c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.ellipse(x,y,20,8,time,0,Math.PI*2);c.stroke();}
 c.restore();
}
function drawStaffImpact(c,staff,x,y,progress,radius=45){
 staff=typeof staff==='string'?activeStaff(staff):staff||activeStaff();const id=staff.id,f=Math.max(0,Math.min(1,progress)),r=radius*(.2+f*.9),alpha=1-f;
 c.save();c.globalAlpha=alpha;c.lineWidth=2.2*(1-f)+.5;c.strokeStyle=staff.color;c.fillStyle=staff.color;c.shadowColor=staff.color;c.shadowBlur=profile.settings.reduced?0:10;
 if(id==='basic'){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();c.strokeStyle=staff.light;c.beginPath();c.arc(x,y,r*.6,0,Math.PI*2);c.stroke();
  for(let i=0;i<4;i++){const a=i*Math.PI*.5;staffDiamond(c,x+Math.cos(a)*r,y+Math.sin(a)*r,4*(1-f)+1,a);}
 }else if(id==='storm'){
  for(let i=0;i<5;i++){const a=i*Math.PI*.4,ex=x+Math.cos(a)*r,ey=y+Math.sin(a)*r;c.beginPath();c.moveTo(x,y);c.lineTo((x+ex)*.5-Math.sin(a)*8,(y+ey)*.5+Math.cos(a)*8);c.lineTo(ex,ey);c.stroke();}
 }else if(id==='frost'){
  for(let i=0;i<6;i++){const a=i*Math.PI/3;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);c.stroke();staffDiamond(c,x+Math.cos(a)*r,y+Math.sin(a)*r,6*(1-f)+2,a);}
 }else if(id==='ember'){
  for(let i=0;i<7;i++){const a=i*Math.PI*2/7;c.beginPath();c.ellipse(x+Math.cos(a)*r*.6,y+Math.sin(a)*r*.6,7*(1-f)+2,15*(1-f)+3,a+Math.PI/2,0,Math.PI*2);c.fill();}c.strokeStyle='#ffe1a1';c.beginPath();c.arc(x,y,r*.75,0,Math.PI*2);c.stroke();
 }else if(id==='bloom'){
  staffPetals(c,x,y,r*.58,f*.45);for(let i=0;i<5;i++){const a=i*Math.PI*.4;c.beginPath();c.ellipse(x+Math.cos(a)*r,y+Math.sin(a)*r,7*(1-f)+1,3*(1-f)+1,a+f*2,0,Math.PI*2);c.fill();}
 }else if(id==='astral'){
  c.strokeStyle='#ffe5a6';c.beginPath();c.ellipse(x,y,r,r*.4,f*2,0,Math.PI*2);c.stroke();for(let i=0;i<5;i++){const a=i*Math.PI*.4+f;staffStar(c,x+Math.cos(a)*r,y+Math.sin(a)*r,9*(1-f)+2,a);c.fill();}
 }else{
  c.beginPath();c.ellipse(x,y,r,r*.6,0,0,Math.PI*2);c.stroke();for(let i=0;i<6;i++){const a=i*Math.PI/3+f*.3;staffLeaf(c,x+Math.cos(a)*r,y+Math.sin(a)*r*.75,8*(1-f)+2,a);}
 }
 c.restore();
}
// Keep all timing, damage, targeting and trajectory decisions in the original combat functions.
const loadoutLaunchShot=launchShot;
launchShot=function(target,color,kind='rune'){
 const staff=activeStaff(),ok=loadoutLaunchShot(target,color,kind);
 if(ok){const shot=run.shots[run.shots.length-1];shot.staffId=staff.id;shot.color=staff.color;target.staffVisualId=staff.id;}
 return ok;
};
const loadoutCastSkill=castSkill;
castSkill=function(type){const shots=run?.shots.length||0,casts=run?.castQueue.length||0,staff=activeStaff();const result=loadoutCastSkill(type);if(run){for(const s of run.shots.slice(shots)){s.staffId=staff.id;s.target.staffVisualId=staff.id;}for(const cast of run.castQueue.slice(casts))cast.staffId=staff.id;}return result;};
const loadoutResolveStorm=resolveStorm;
resolveStorm=function(cast){if(cast.target)cast.target.staffVisualId=cast.staffId||activeStaff().id;return loadoutResolveStorm(cast);};
const loadoutImpactVfx=impactVfx;
impactVfx=function(target,color,damage,source='spell'){
 loadoutImpactVfx(target,color,damage,source);if(!run||source==='tower'||source==='bridge')return;
 const staff=activeStaff(target.staffVisualId||profile.staff),p=position(target),large=source==='fire'||source==='storm'||target===activeBoss;
 effect({kind:'staffHit',staffId:staff.id,x:p.x,y:p.y,life:large?.72:.58,r:large?58:40,color:staff.color});
 const count=profile.settings.reduced?3:10;
 for(let i=0;i<count;i++){const a=i*Math.PI*2/count,speed=45+Math.random()*85,life=.4+Math.random()*.35;fxParticle({x:p.x,y:p.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-20,life,maxLife:life,r:3+Math.random()*3,color:staff.color,kind:'staff-'+staff.id,gravity:staff.id==='ember'?-40:55,drag:1.3,rotation:a});}
};
renderSpellShots=function(c){for(const s of run.shots){if(s.age<(s.delay||0))continue;const staff=activeStaff(s.staffId||profile.staff);drawStaffProjectile(c,staff,s.x,s.y,run.fxClock,s.trail||[],s.kind==='fire'?1.45:1);if(s.kind==='fire'){c.save();c.strokeStyle='#ffcf8c';c.lineWidth=1.4;c.beginPath();c.ellipse(s.x,s.y,23,12,-run.fxClock*4,0,Math.PI*2);c.stroke();c.restore();}}};
const loadoutRenderEffects=renderEffects;
renderEffects=function(c,layer){loadoutRenderEffects(c,layer);if(layer!=='air')return;for(const e of run.effects)if(e.kind==='staffHit')drawStaffImpact(c,activeStaff(e.staffId),e.x,e.y,e.age/e.life,e.r);};
renderParticles=function(c){
 c.save();c.globalCompositeOperation='lighter';
 for(const p of run.particles){const alpha=Math.max(0,Math.min(1,p.life/(p.maxLife||.8)));c.globalAlpha=alpha;c.fillStyle=p.color;
  if(p.kind?.startsWith('staff-')){const id=p.kind.slice(6),r=p.r*alpha+1,rotation=(p.rotation||0)+(1-alpha)*3;if(id==='sprout')staffLeaf(c,p.x,p.y,r,rotation);else if(id==='frost')staffDiamond(c,p.x,p.y,r,rotation);else if(id==='bloom')staffPetals(c,p.x,p.y,r*.6,rotation);else if(id==='astral'){staffStar(c,p.x,p.y,r,rotation);c.fill();}else if(id==='storm')staffLightning(c,p.x,p.y,r);else{c.beginPath();c.ellipse(p.x,p.y,r*.5,r*1.3,rotation,0,Math.PI*2);c.fill();}}
  else if(p.kind==='spark'){c.strokeStyle=p.color;c.lineWidth=p.r*.7;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-(p.vx||0)*.024,p.y-(p.vy||0)*.024);c.stroke();}
  else{c.beginPath();c.arc(p.x,p.y,p.r*alpha,0,Math.PI*2);c.fill();}
 }
 c.restore();
};
