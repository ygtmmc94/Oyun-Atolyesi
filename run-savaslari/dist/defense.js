'use strict';
// Internal row = selected vertical column; col = depth from the sanctuary.
const DEFENSE_ROWS=5, DEFENSE_COLS=5, DEFENSE_WAVES=6;
const towerDefs={
 ember:{name:'Ateşçi',cost:50,color:'#ffb26e',hp:5,recharge:3,damage:1,cooldown:1.6,range:.65,description:'Otomatik ateş eder'},
 sun:{name:'Üretici',cost:50,color:'#ffe399',hp:5,recharge:3,description:'Her 9 sn +25 altın'},
 frost:{name:'Buzcu',cost:75,color:'#94efff',hp:5,recharge:5,damage:.7,cooldown:1.8,range:.6,description:'Düşmanı yavaşlatır'},
 wall:{name:'Duvar',cost:50,color:'#bdd8aa',hp:22,recharge:8,description:'Düşmanı durdurur'},
 storm:{name:'Fırtına',cost:125,color:'#d0bcff',hp:5,recharge:7,damage:.8,cooldown:2.5,range:.7,description:'İki hedefe vurur'},
};
function defenseGrid(){return {x:W*.05,y:42,width:W*.9,height:Math.max(80,H-108)};}
function defenseCell(row,col){
 const g=defenseGrid();
 return {x:g.x+(row+.5)*g.width/DEFENSE_ROWS,y:g.y+(1-(col+.5)/DEFENSE_COLS)*g.height};
}
function defenseEnemyPosition(enemy){
 const g=defenseGrid();
 return {x:g.x+(enemy.row+.5)*g.width/DEFENSE_ROWS,y:g.y+(1-enemy.x)*g.height,scale:.8};
}
function defenseCardIcon(type){
 const shapes={
  ember:'<path d="M21 52L25 32H39L43 52Z" fill="#506894"/><path d="M29 39V19H35V39" fill="#efd39a"/><path d="M32 3L44 19L32 33L20 19Z" fill="#ffae66"/><path d="M32 9L37 19L32 25L27 19Z" fill="#fff0bd"/>',
  sun:'<path d="M32 54V25M32 44L17 37M32 39L46 30" stroke="#80c88d" stroke-width="5"/><g fill="#ffd783"><ellipse cx="32" cy="13" rx="8" ry="11"/><ellipse cx="20" cy="22" rx="11" ry="8"/><ellipse cx="44" cy="22" rx="11" ry="8"/><ellipse cx="25" cy="33" rx="8" ry="9"/><ellipse cx="39" cy="33" rx="8" ry="9"/></g><circle cx="32" cy="24" r="10" fill="#815d52"/><circle cx="29" cy="22" r="2" fill="#fff1bd"/><circle cx="36" cy="22" r="2" fill="#fff1bd"/>',
  frost:'<path d="M18 53L25 32H39L46 53Z" fill="#547b96"/><path d="M32 4L44 24L32 38L20 24Z" fill="#8ee9fc"/><path d="M32 10V31M24 18L40 28M40 18L24 28" stroke="#f4ffff" stroke-width="3"/>',
  wall:'<rect x="10" y="10" width="44" height="44" rx="12" fill="#647e76"/><rect x="16" y="14" width="32" height="31" rx="8" fill="#a4bd9a"/><path d="M21 25H27M37 25H43" stroke="#efffc7" stroke-width="4"/><path d="M25 36H39" stroke="#566e5b" stroke-width="3"/>',
  storm:'<path d="M19 53L25 34H39L45 53Z" fill="#59608f"/><circle cx="32" cy="22" r="17" fill="#9e86e4"/><ellipse cx="32" cy="22" rx="26" ry="8" fill="none" stroke="#ddd0ff" stroke-width="3" transform="rotate(-20 32 22)"/><path d="M35 8L25 24H34L29 36L42 19H33Z" fill="#fff3bf"/>',
 };
 return '<svg viewBox="0 0 64 60" aria-hidden="true">'+shapes[type]+'</svg>';
}
function initDefense(){
 document.body.classList.add('defense-playing');
 run.hp=run.maxHp=1;run.countdown=0;
 run.tower={wave:1,spawned:0,killed:0,essence:150,clock:0,break:2,time:0,
  towers:[],bolts:[],orbs:[],orbClock:7,row:2,remove:false,soundClock:0,
  shields:Array(DEFENSE_ROWS).fill(true),sweeps:[],cooldowns:{},enemySerial:0,
  started:false,firstLane:2,feedback:'',incomeFlash:0};
 selectedTower='ember';
 $('defenseDeck').innerHTML=Object.entries(towerDefs).map(([key,def])=>
  '<button data-tower="'+key+'" aria-label="'+def.name+' · '+def.cost+' altın · '+def.description+'">'+defenseCardIcon(key)+'<strong>'+def.name+'</strong><small>● '+def.cost+'</small><span class="deck-status">'+def.description+'</span></button>'
 ).join('');
 $('defenseColumns').innerHTML=Array.from({length:DEFENSE_ROWS},(_,row)=>'<button data-defense-column="'+row+'" aria-label="'+(row+1)+'. sütunu seç">'+(row+1)+'</button>').join('');
 $('stageLabel').textContent='Sütun seç · işareti çiz';
 $('drawNote').textContent='Seçtiğin sütundaki düşmanın işaretini çiz. Savunucular kendi ateş eder.';
 updateTowerUI();
}
function updateTowerUI(force=true){
 if(run?.mode!=='tower')return;
 const td=run.tower;
 if(!force&&td.uiUpdated!==undefined&&td.time-td.uiUpdated<.1)return;
 td.uiUpdated=td.time;
 $('essenceText').textContent='● '+Math.floor(td.essence);
 $('defenseIncome').textContent=!td.started?'Yerleştirince gelir başlar':td.incomeFlash>0?'+'+(td.lastIncome||25)+' altın eklendi':Math.ceil(Math.max(0,td.orbClock))+' sn sonra +25';
 document.querySelectorAll('#defenseDeck [data-tower]').forEach(button=>{
  const key=button.dataset.tower,def=towerDefs[key],remaining=td.cooldowns[key]||0;
  button.classList.toggle('selected',selectedTower===key);
  button.classList.toggle('unaffordable',td.essence<def.cost||remaining>0);
  button.setAttribute('aria-pressed',String(selectedTower===key));
  const status=button.querySelector('.deck-status');
  if(status)status.textContent=remaining>0?Math.ceil(remaining)+' sn':td.essence<def.cost?'Altın biriktir':def.description;
 });
 document.querySelectorAll('[data-defense-column]').forEach(button=>{
  const active=Number(button.dataset.defenseColumn)===td.row;
  button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));
 });
 const building=selectedTower&&towerDefs[selectedTower];
 $('defenseHint').textContent=td.remove?'Kaldıracağın birime dokun · %50 geri al':building
  ?building.name+' seçili · boş kareye dokun ('+building.cost+' altın)'
  :!td.started?'Bir savunucu seç ve boş kareye koy':'Savunucular otomatik ateş eder · yenisini karttan seç';
 $('defenseWave').textContent='DALGA '+td.wave+'/'+DEFENSE_WAVES;
 $('defenseRow').textContent=(td.row+1)+'. SÜTUN SEÇİLİ';
 $('defenseCancel').hidden=!selectedTower&&!td.remove;
 document.querySelector('[data-action="defenseremove"]').setAttribute('aria-pressed',String(td.remove));
 updateDefenseTarget();
}
function selectDefenseColumn(row){
 if(!Number.isInteger(row)||row<0||row>=DEFENSE_ROWS||run?.mode!=='tower')return;
 run.tower.row=row;run.tower.remove=false;clearDrawPad();$('recognizedBadge').textContent=(row+1)+'. sütun seçildi';updateTowerUI();
}
function selectDefenseCard(key){
 if(!towerDefs[key]||run?.mode!=='tower'||paused||run.finished)return false;
 const td=run.tower,def=towerDefs[key];
 if(td.essence<def.cost){toast(def.name+' için '+def.cost+' altın gerekiyor. Altın kendiliğinden birikir.');return false;}
 if(td.cooldowns[key]>0){toast('Bu kart '+Math.ceil(td.cooldowns[key])+' saniye sonra hazır.');return false;}
 selectedTower=key;
 td.remove=false;updateTowerUI();return true;
}
function cancelDefensePlacement(){selectedTower=null;run.tower.remove=false;updateTowerUI();}
function addDefenseOrb(x,y,amount=25){
 const td=run.tower;
 td.essence+=amount;td.lastIncome=amount;td.incomeFlash=1.4;
 if(td.orbs.length>=12)td.orbs.shift();
 td.orbs.push({x,y,amount,life:.9,age:0});sound('reward');
}
function placeDefenseTower(row,col){
 const td=run.tower,type=selectedTower,def=towerDefs[type];
 if(!def||td.towers.some(t=>t.row===row&&t.col===col))return false;
 if(td.essence<def.cost){toast(def.cost+' altın gerekiyor.');return false;}
 if(td.cooldowns[type]>0){toast('Kartın hazırlanmasını bekle.');return false;}
 td.essence-=def.cost;td.cooldowns[type]=def.recharge;
 td.towers.push({row,col,type,hp:def.hp,maxHp:def.hp,cd:.3,production:9,pulse:.3});
 if(!td.started){td.started=true;td.firstLane=row;td.break=2;td.clock=0;}
 selectedTower=null;td.remove=false;
 sound('place');combat(def.name+' yerleştirildi');updateTowerUI();return true;
}
function towerClick(event){
 if(run?.mode!=='tower'||paused||run.finished||run.countdown>0)return;
 const rect=gameCanvas.getBoundingClientRect();
 const x=(event.clientX-rect.left)*W/rect.width,y=(event.clientY-rect.top)*H/rect.height,g=defenseGrid(),td=run.tower;
 const row=Math.floor((x-g.x)/(g.width/DEFENSE_ROWS));
 const depth=(y-g.y)/g.height;
 if(row<0||row>=DEFENSE_ROWS||depth<0||depth>=1)return;
 const col=Math.min(DEFENSE_COLS-1,Math.floor((1-depth)*DEFENSE_COLS));
 td.row=row;
 const occupant=td.towers.find(t=>t.row===row&&t.col===col);
 if(td.remove){
  if(occupant){td.towers.splice(td.towers.indexOf(occupant),1);td.essence+=Math.floor(towerDefs[occupant.type].cost*.5);combat('Birim kaldırıldı · %50 altın geri alındı');}
  td.remove=false;
 }else if(selectedTower){
  if(occupant){toast('Bu kare dolu. Boş bir kareye dokun.');}else placeDefenseTower(row,col);
 }
 updateTowerUI();
}
gameCanvas.addEventListener('pointerdown',towerClick);
function castDefenseRune(key){
 const td=run.tower;
 const target=obstacles.filter(o=>!o.dead&&!o.targeted&&o.row===td.row&&o.rune===key).sort((a,b)=>a.x-b.x)[0];
 if(!target){td.feedback=(td.row+1)+'. sütunda '+RUNES[key].glyph+' hedefi yok';combat(td.feedback,false);return false;}
 if(!launchShot(target,RUNES[key].color))return false;
 td.feedback='✓ '+(td.row+1)+'. sütuna büyü';recordCast();return true;
}
function spawnDefenseEnemy(forced){
 const td=run.tower,serial=td.enemySerial++;
 const giant=td.wave===DEFENSE_WAVES&&td.spawned===defenseQuota()-1;
 const kind=giant?'titan':td.wave>=3&&serial%4===2?'armored':td.wave>=2&&serial%5===3?'swift':'raider';
 const stats={raider:{hp:3,speed:.025},swift:{hp:2,speed:.045},armored:{hp:5,speed:.019},titan:{hp:24,speed:.013}}[kind];
 const rune=forced||['LINE','TRIANGLE','CIRCLE','SQUARE','V_SHAPE'][serial%5];
 const enemy={id:++enemyId,rune,row:(serial+td.firstLane)%DEFENSE_ROWS,kind,x:1.03,t:0,z:960,hp:stats.hp,maxHp:stats.hp,
  speed:stats.speed*(1+(td.wave-1)*.06),armor:kind==='armored'?2:0,slow:0,attack:0,dead:false,targeted:false};
 stampScoreTarget(enemy);obstacles.push(enemy);return enemy;
}
function defenseQuota(){return 4+run.tower.wave*2;}
function defenseHit(target,damage,color,source){
 if(!liveTarget(target)||run.finished)return;
 const matching=source==='spell';
 if(target.armor>0){const absorbed=Math.min(target.armor,matching?2:damage);target.armor-=absorbed;damage=matching?damage:Math.max(0,damage-absorbed);}
 impactVfx(target,color,damage,source);target.hp-=damage;
 sound(source==='tower'?'defenseImpact':source==='fire'?'fireImpact':source==='storm'?'stormImpact':source==='sweep'?'hurt':'impact',target.defenseAudioElement||(target.slow>0?'frost':'fire'),{staffId:target.staffVisualId});
 if(target.hp>0){awardCombatScore(target,source,{defense:true,defeated:false});return;}
 target.dead=true;run.kills++;run.combo++;run.bestCombo=Math.max(run.combo,run.bestCombo);awardCombatScore(target,source,{defense:true});run.tower.killed++;
 run.fire=Math.min(100,run.fire+14);run.storm=Math.min(100,run.storm+12);shatterDebris(target,color);
 if(run.tower.killed%3===0){const p=position(target);addDefenseOrb(p.x/W,p.y/H,15);}
 updateTowerUI();
}
function fireDefenseBolt(tower,target,damage,color,slow=false){
 run.tower.bolts.push({distance:(tower.col+.5)/DEFENSE_COLS,row:tower.row,target,damage,color,slow,element:tower.type==='frost'?'frost':tower.type==='storm'?'storm':'fire'});tower.pulse=.22;
 if(run.tower.soundClock<=0){sound('defenseCast',tower.type==='ember'?'fire':tower.type==='frost'?'frost':'storm');run.tower.soundClock=.15;}
}
function updateTowers(dt){
 const td=run.tower;
 if(!td.started){updateTowerUI(false);return;}
 td.time+=dt;td.soundClock=Math.max(0,td.soundClock-dt);td.incomeFlash=Math.max(0,td.incomeFlash-dt);
 for(const key in td.cooldowns)td.cooldowns[key]=Math.max(0,td.cooldowns[key]-dt);
 td.orbClock-=dt;
 if(td.orbClock<=0){td.orbClock+=7;addDefenseOrb(.5,.12);}
 for(const orb of td.orbs){orb.life-=dt;orb.age+=dt;}td.orbs=td.orbs.filter(o=>o.life>0);
 for(const tower of td.towers){
  const def=towerDefs[tower.type];tower.pulse=Math.max(0,tower.pulse-dt);
  if(tower.type==='sun'){
   tower.production-=dt;
   if(tower.production<=0){tower.production+=9;const p=defenseCell(tower.row,tower.col);addDefenseOrb(p.x/W,p.y/H);}
   continue;
  }
  if(!def.damage)continue;
  tower.cd=Math.max(0,tower.cd-dt);
  const front=(tower.col+.5)/DEFENSE_COLS;
  const targets=obstacles.filter(o=>!o.dead&&o.row===tower.row&&o.x>front-.02&&o.x-front<def.range).sort((a,b)=>a.x-b.x);
  if(tower.cd>0||!targets.length)continue;
  tower.cd=def.cooldown;
  for(const target of targets.slice(0,tower.type==='storm'?2:1))fireDefenseBolt(tower,target,def.damage,def.color,tower.type==='frost');
 }
 for(const bolt of td.bolts){
  if(!liveTarget(bolt.target)){bolt.done=true;continue;}
  bolt.distance+=dt*.65;
  if(bolt.distance<bolt.target.x)continue;
  bolt.done=true;bolt.target.defenseAudioElement=bolt.element;if(bolt.slow)bolt.target.slow=3;
  applyHit(bolt.target,bolt.damage,bolt.color,'tower');
 }
 td.bolts=td.bolts.filter(b=>!b.done);
 for(const enemy of obstacles){
  if(enemy.dead)continue;
  enemy.t=1-enemy.x;enemy.slow=Math.max(0,enemy.slow-dt);
  const blocker=td.towers.filter(t=>t.row===enemy.row&&(t.col+.5)/DEFENSE_COLS<=enemy.x+.04).sort((a,b)=>b.col-a.col)[0];
  if(blocker&&enemy.x-(blocker.col+.5)/DEFENSE_COLS<.105){
   enemy.attack-=dt;
   if(enemy.attack<=0){enemy.attack=1;blocker.hp-=enemy.kind==='titan'?4:1;blocker.pulse=.16;if(blocker.hp<=0)td.towers.splice(td.towers.indexOf(blocker),1);}
  }else enemy.x-=dt*enemy.speed*(enemy.slow>0?.55:1);
  if(enemy.x>.015)continue;
  if(td.shields[enemy.row]){
   td.shields[enemy.row]=false;run.hits++;run.combo=0;td.sweeps.push({row:enemy.row,x:0});
   for(const other of obstacles)if(!other.dead&&other.row===enemy.row)applyHit(other,other.hp+other.armor+1,'#ffdf9b','sweep');
   combat((enemy.row+1)+'. sütunun koruma mührü kırıldı');
  }else{run.hp=0;run.hits++;finishRun(false);return;}
 }
 for(const sweep of td.sweeps)sweep.x+=dt*1.3;td.sweeps=td.sweeps.filter(s=>s.x<1.1);
 if(!td.started){updateTowerUI(false);return;}
 if(td.break>0){td.break=Math.max(0,td.break-dt);}
 else if(td.spawned<defenseQuota()){
  td.clock+=dt;
  const gap=td.wave===1&&td.spawned===0?.6:Math.max(1.8,4.2-td.wave*.35);
  if(td.clock>=gap){td.clock-=gap;spawnDefenseEnemy();td.spawned++;}
 }else if(!obstacles.some(o=>!o.dead)&&!td.bolts.length){
  if(td.wave>=DEFENSE_WAVES){finishRun(true);return;}
  td.wave++;td.spawned=0;td.clock=0;td.break=7;td.essence+=25;sound('wave');combat('Dalga '+td.wave+' · +25 altın');
 }
 updateTowerUI(false);
}
function updateDefenseTarget(){
 const td=run.tower,target=obstacles.filter(o=>!o.dead&&!o.targeted&&o.row===td.row).sort((a,b)=>a.x-b.x)[0];
 $('targetGlyph').textContent=target?RUNES[target.rune].glyph:'✧';
 $('targetName').textContent=target?RUNES[target.rune].name:'Düşman bekleniyor';
 $('targetContext').textContent=(td.row+1)+'. SÜTUN';
 $('guideGlyph').textContent=target?RUNES[target.rune].glyph:'✧';
 $('inputHint').textContent=!td.started?(selectedTower?towerDefs[selectedTower].name+' seçili · ışıklı kareye dokun':'Yukarıdan bir savunucu kartı seç'):target?(td.row+1)+'. sütun: '+RUNES[target.rune].glyph+' çiz, büyü gönder':(td.row+1)+'. sütunda hedef yok · başka sütun seç';
 $('defenseTarget').textContent=target?RUNES[target.rune].glyph+' ÇİZ':!td.started?'BİRİMİ YERLEŞTİR':'HEDEF YOK';
}
function updateDefenseHUD(){
 updateSoundState();
 const td=run.tower;
 updateScoreHUD();$('bridgeHint').hidden=true;$('scoreText').textContent=run.score.toLocaleString('tr-TR');
 $('hearts').textContent='◈ '+td.shields.filter(Boolean).length+'/5';
 $('timeText').textContent=String(Math.floor(run.time/60)).padStart(2,'0')+':'+String(Math.floor(run.time%60)).padStart(2,'0');
 const phase=!td.started?'Savunucunu boş kareye koy':td.break>0?'Hazırlık '+Math.ceil(td.break)+' sn':td.spawned<defenseQuota()?'Gelen '+td.spawned+'/'+defenseQuota():'Sütunları temizle';
 $('progressLabel').textContent=phase;
 $('progressFill').style.width=((td.wave-1+td.spawned/defenseQuota())/DEFENSE_WAVES*100)+'%';
 updateDefenseTarget();
 for(const type of ['fire','storm']){$(type+'Value').textContent=Math.floor(run[type])+' / 100 mana';$(type+'Fill').style.width=run[type]+'%';$(type+'Btn').style.borderColor=run[type]>=100?'#b99b63':'';}
}
function renderTowerScene(c){
 const td=run.tower,g=defenseGrid(),cw=g.width/DEFENSE_ROWS,ch=g.height/DEFENSE_COLS;
 const bg=c.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#25464d');bg.addColorStop(1,'#152e3c');c.fillStyle=bg;c.fillRect(0,0,W,H);
 c.fillStyle='#0c252d';c.beginPath();c.roundRect(g.x-5,g.y-5,g.width+10,g.height+10,12);c.fill();
 for(let lane=0;lane<DEFENSE_ROWS;lane++){
  const x=g.x+lane*cw;
  for(let depth=0;depth<DEFENSE_COLS;depth++){
   const p=defenseCell(lane,depth),y=p.y-ch/2;
   c.fillStyle=(lane+depth)%2?'#3d745e':'#478365';c.beginPath();c.roundRect(x+2,y+2,cw-4,ch-4,5);c.fill();
   c.fillStyle='#afd28a29';c.fillRect(x+cw*.18,y+ch*.8,cw*.15,2);
  }
  if(lane===td.row){c.fillStyle='#71dce72c';c.fillRect(x,g.y,cw,g.height);c.strokeStyle='#a2f4ef';c.lineWidth=2;c.strokeRect(x+1,g.y+1,cw-2,g.height-2);}
  if(selectedTower){
   c.strokeStyle=towerDefs[selectedTower].color+'55';c.lineWidth=1;c.setLineDash([4,4]);
   for(let depth=0;depth<DEFENSE_COLS;depth++)if(!td.towers.some(t=>t.row===lane&&t.col===depth)){const p=defenseCell(lane,depth);c.strokeRect(p.x-cw/2+5,p.y-ch/2+5,cw-10,ch-10);}
   c.setLineDash([]);
  }
  c.fillStyle=td.shields[lane]?'#eed29a':'#546e70';c.beginPath();c.arc(x+cw/2,g.y+g.height+10,5,0,Math.PI*2);c.fill();
 }
 if(!td.started&&selectedTower){
  const p=defenseCell(td.row,0),pulse=profile.settings.reduced?1:.7+Math.sin(animationClock*4)*.2;
  c.save();c.globalAlpha=pulse;c.strokeStyle='#ffe3a4';c.lineWidth=3;c.strokeRect(p.x-cw/2+5,p.y-ch/2+5,cw-10,ch-10);
  c.fillStyle='#fff4c2';c.font='bold '+Math.min(14,cw*.20)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('BURAYA',p.x,p.y-8);c.fillText('KOY',p.x,p.y+8);c.restore();
 }
 for(const tower of td.towers)renderDefenseTower(tower,cw,ch);
 for(const bolt of td.bolts){
  const x=g.x+(bolt.row+.5)*cw,y=g.y+(1-bolt.distance)*g.height;
  c.save();c.strokeStyle=bolt.color;c.shadowColor=bolt.color;c.shadowBlur=8;c.lineWidth=4;c.lineCap='round';c.beginPath();c.moveTo(x,y+10);c.lineTo(x,y);c.stroke();c.restore();
 }
 for(const sweep of td.sweeps){
  const x=g.x+sweep.row*cw,y=g.y+(1-sweep.x)*g.height;c.save();c.strokeStyle='#fff1b8';c.lineWidth=4;c.shadowColor='#ffd978';c.shadowBlur=12;c.beginPath();c.moveTo(x+4,y);c.lineTo(x+cw-4,y);c.stroke();c.restore();
 }
 for(const orb of td.orbs){
  c.save();c.globalAlpha=Math.max(0,orb.life/.9);c.fillStyle='#ffe09c';c.font='bold 17px system-ui';c.textAlign='center';c.fillText('+'+orb.amount,orb.x*W,orb.y*H-orb.age*38);c.restore();
 }
}
function renderDefenseTower(tower,cw,ch){
 const c=gameCtx,p=defenseCell(tower.row,tower.col),def=towerDefs[tower.type],s=Math.min(cw*.72,ch*.67,54);
 c.save();c.translate(p.x,p.y);c.scale(s/44,s/44);
 c.fillStyle='#081d2c77';c.beginPath();c.ellipse(1,16,19,7,0,0,Math.PI*2);c.fill();
 if(tower.pulse>0)c.scale(1.08,.96);
 c.lineWidth=2;c.strokeStyle='#658d8b';
 if(tower.type==='sun'){
  c.strokeStyle='#80ad8a';c.lineWidth=4;c.beginPath();c.moveTo(0,13);c.quadraticCurveTo(-3,0,0,-12);c.stroke();
  c.fillStyle='#69a181';c.beginPath();c.ellipse(-8,6,9,4,-.4,0,Math.PI*2);c.fill();c.beginPath();c.ellipse(7,1,8,4,.4,0,Math.PI*2);c.fill();
  c.fillStyle='#efd083';for(let i=0;i<6;i++){const a=i*Math.PI/3;c.beginPath();c.ellipse(Math.cos(a)*10,-12+Math.sin(a)*10,7,5,a,0,Math.PI*2);c.fill();}
  c.fillStyle='#514956';c.beginPath();c.arc(0,-12,8,0,Math.PI*2);c.fill();
  c.fillStyle='#fff0ae';c.fillRect(-4,-14,2,3);c.fillRect(3,-14,2,3);
 }else if(tower.type==='wall'){
  c.fillStyle='#5a716d';c.beginPath();c.roundRect(-18,-21,36,36,9);c.fill();c.stroke();
  c.fillStyle='#94a79a';c.beginPath();c.roundRect(-12,-16,24,24,6);c.fill();
  c.fillStyle='#d1e9b5';c.fillRect(-8,-10,5,3);c.fillRect(4,-10,5,3);
  c.strokeStyle='#4a625b';c.beginPath();c.moveTo(-6,0);c.lineTo(6,0);c.stroke();
 }else{
  c.fillStyle='#4a6678';c.beginPath();c.moveTo(-13,15);c.lineTo(-9,-1);c.lineTo(9,-1);c.lineTo(13,15);c.closePath();c.fill();c.stroke();
  c.fillStyle='#dac18c';c.fillRect(-3,-19,6,22);
  c.shadowColor=def.color;c.shadowBlur=10;c.fillStyle=def.color;
  c.beginPath();c.moveTo(0,-32);c.lineTo(11,-18);c.lineTo(0,-6);c.lineTo(-11,-18);c.closePath();c.fill();c.shadowBlur=0;
  drawGlyph({ember:'TRIANGLE',frost:'V_SHAPE',storm:'LINE'}[tower.type],0,-18,13,'#28434b');
  if(tower.type==='storm'){c.strokeStyle=def.color;c.lineWidth=2;c.beginPath();c.ellipse(0,-18,18,8,-.3,0,Math.PI*2);c.stroke();}
  if(tower.type==='frost'){c.fillStyle='#d6fbff';c.fillRect(-12,-1,5,7);c.fillRect(9,3,4,7);}
 }
 c.fillStyle='#112b33';c.fillRect(-17,22,34,3);c.fillStyle=def.color;c.fillRect(-17,22,34*Math.max(0,tower.hp/tower.maxHp),3);
 c.restore();
}
function renderDefenseEnemy(enemy){
 const c=gameCtx,p=defenseEnemyPosition(enemy),g=defenseGrid();
 const size=Math.min(g.width/DEFENSE_COLS*.72,g.height/DEFENSE_COLS*.8,52),color=RUNES[enemy.rune].color;
 c.save();c.translate(p.x,p.y-(enemy.kick||0)*.25);c.scale(size/38,size/38);
 if(enemy.targeted)c.globalAlpha=.7;
 const gait=profile.settings.reduced?0:Math.sin(animationClock*8+enemy.id)*2;
 c.fillStyle='#08152588';c.beginPath();c.ellipse(1,18,17,6,0,0,Math.PI*2);c.fill();
 c.strokeStyle=enemy.slow>0?'#9bedf6':enemy.armor>0?'#c8c2ab':'#6c7195';c.lineWidth=2;
 c.fillStyle=enemy.kind==='titan'?'#725b67':enemy.kind==='armored'?'#757a8e':enemy.kind==='swift'?'#72577e':'#46536c';
 c.beginPath();c.moveTo(-11,-13);c.lineTo(-17,10);c.lineTo(-9,14);c.lineTo(-5,20+gait);c.lineTo(0,19);c.lineTo(5,20-gait);c.lineTo(10,13);c.lineTo(15,7);c.lineTo(10,-14);c.closePath();c.fill();c.stroke();
 c.fillStyle='#b2b3c2';c.beginPath();c.roundRect(-10,-26,20,17,5);c.fill();
 c.fillStyle='#faab9f';c.fillRect(-7,-20,4,3);c.fillRect(3,-20,4,3);
 if(enemy.kind==='titan'){c.fillStyle='#dfbf7c';c.beginPath();c.moveTo(-13,-24);c.lineTo(-17,-36);c.lineTo(-3,-28);c.lineTo(0,-37);c.lineTo(5,-28);c.lineTo(17,-33);c.lineTo(12,-22);c.closePath();c.fill();}
 c.fillStyle='#122936';c.strokeStyle=enemy.row===run.tower.row?'#b0f6fa':'#9ca9ba';c.lineWidth=1.5;c.beginPath();c.roundRect(-14,-8,28,25,5);c.fill();c.stroke();
 drawGlyph(enemy.rune,0,4,24,color);
 c.fillStyle='#112332';c.fillRect(-15,25,30,3);c.fillStyle='#e8a594';c.fillRect(-15,25,30*Math.max(0,enemy.hp/enemy.maxHp),3);
 if(enemy.armor>0){c.fillStyle='#d5c8a6';c.fillRect(-15,22,30*enemy.armor/2,2);}
 c.restore();
}
