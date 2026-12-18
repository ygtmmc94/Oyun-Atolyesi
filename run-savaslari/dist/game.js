'use strict';
const $ = id => document.getElementById(id);
function setText(id,value){const element=$(id),text=String(value);if(element.textContent!==text)element.textContent=text;}
const RUNES={
 CIRCLE:{name:'Güneş mührü',glyph:'○',color:'#f2d08c',minStage:1},SQUARE:{name:'Toprak rünü',glyph:'□',color:'#88d6ac',minStage:1},TRIANGLE:{name:'Ateş rünü',glyph:'△',color:'#edaa84',minStage:1},LINE:{name:'Rüzgâr kesisi',glyph:'―',color:'#a1e7e5',minStage:1},V_SHAPE:{name:'Yıldırım pençesi',glyph:'V',color:'#c6b6ef',minStage:1},Z_SHAPE:{name:'Zaman rünü',glyph:'Z',color:'#dca4c7',minStage:2},L_SHAPE:{name:'Köşe kalkanı',glyph:'L',color:'#95c5e2',minStage:2},SLASH:{name:'Astral kılıç',glyph:'╱',color:'#edb6cc',minStage:2},CRESCENT:{name:'Hilal ayı',glyph:'☾',color:'#ebdb9c',minStage:3},PLUS:{name:'Kutsal ışık',glyph:'+',color:'#b3e0b3',minStage:3},SERPENT:{name:'Yılan laneti',glyph:'S',color:'#b7d693',minStage:3}
};
const BIOMES=[{name:'Kadim Tapınak',tag:'Unutulmuş taşların fısıltısı',color:'#7ad6c4',floor:'#15373b',boss:'Kadim Taş Titan'},{name:'Köz Vadisi',tag:'Küllerin içindeki yemin',color:'#f1aa79',floor:'#482d2c',boss:'Külün Muhafızı'},{name:'Fırtına Zirvesi',tag:'Göğün son mührü',color:'#a7b7f4',floor:'#252c50',boss:'Göksel Şimşek Lordu'}];
const LEVELS=Array.from({length:9},(_,i)=>({id:i+1,biome:Math.floor(i/3),boss:i%3===2,goal:6+i*2,speed:70+i*6,name:['İlk Kıvılcım','Yankı Koridoru','Taşın Kalbi','Kül Yolu','Kor Köprüsü','Alevin Yemini','Sis Merdiveni','Gök Yarığı','Son Ayin'][i]}));
const SAVE_KEY=document.body.dataset.app==='math'?'run-math-kids-v1':'mistik-run-v02';
const defaultProfile=()=>({version:2,gold:180,stars:{},high:0,towerHigh:0,level:1,upgrades:{power:0,vitality:0,focus:0},skin:'keeper',owned:['keeper'],entitlements:[],transactions:[],daily:{date:'',casts:0,claimed:false},settings:{sound:true,soundVolume:.7,assist:true,haptic:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches},tutorial:false});
let storageAvailable=true;
function loadProfile(){const p=defaultProfile();try{const s=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');if(!s||s.version!==2)return p;p.gold=Math.max(0,Number(s.gold)||0);p.level=Math.max(1,Math.min(10,Number(s.level)||1));p.stars=s.stars&&typeof s.stars==='object'?s.stars:{};p.high=Number(s.high)||0;p.towerHigh=Number(s.towerHigh)||0;p.upgrades={...p.upgrades,...s.upgrades};for(const k in p.upgrades)p.upgrades[k]=Math.max(0,Math.min(3,Number(p.upgrades[k])||0));p.settings={...p.settings,...s.settings};p.owned=Array.isArray(s.owned)?s.owned:['keeper'];if(!p.owned.includes('keeper'))p.owned.push('keeper');p.skin=p.owned.includes(s.skin)?s.skin:'keeper';p.entitlements=Array.isArray(s.entitlements)?s.entitlements:[];p.transactions=Array.isArray(s.transactions)?s.transactions:[];p.daily={...p.daily,...s.daily};p.tutorial=!!s.tutorial;p.sanctuary=s.sanctuary;p.scoring=s.scoring;p.commerce=s.commerce;p.staff=s.staff;p.staffOwned=s.staffOwned;return p;}catch{storageAvailable=false;return p;}}
let profile=loadProfile();
function persist(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(profile));}catch{storageAvailable=false;}if($('gold'))$('gold').textContent=profile.gold.toLocaleString('tr-TR');}
function dateKey(){const d=new Date();return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;}
function refreshDaily(){if(profile.daily.date!==dateKey())profile.daily={date:dateKey(),casts:0,claimed:false};}
refreshDaily();persist();
let currentStage=1,currentMode='RUNE',obstacles=[],activeBoss=null;
let run=null,playing=false,paused=false,lastFrame=0,animationClock=0,selectedTower='ember',pendingStart=null;
let isDrawing=false,strokePoints=[],allStrokes=[],currentStroke=[],drawDebounceTimer=null,clearTimer=null;
let padParticles=[],padVisible=[],drawingPointerId=null,drawingRect=null,mathInputBuffer='';
const CHECKPOINT_SEALS=8;
const BRIDGE_DAMAGE=2;
const gameCanvas=$('gameCanvas'),gameCtx=gameCanvas.getContext('2d'),drawCanvas=$('drawCanvas'),drawCtx=drawCanvas.getContext('2d');
let W=1,H=1,PW=1,PH=1;
function getActiveRuneKeys(){if(run?.mode==='tower')return ['LINE','TRIANGLE','CIRCLE','SQUARE','V_SHAPE'];if(run?.mode==='practice')return Object.keys(RUNES);if(run?.mode==='math')return ['LINE','CIRCLE','TRIANGLE'];const n=run?.level||1;return (n===1?['LINE','CIRCLE','TRIANGLE']:n<=3?['LINE','CIRCLE','TRIANGLE','SQUARE','V_SHAPE']:Object.keys(RUNES).filter(k=>RUNES[k].minStage<=currentStage));}
function resize(){
 const dpr=Math.min(devicePixelRatio||1,2),r=gameCanvas.getBoundingClientRect();
 W=Math.max(1,r.width);H=Math.max(1,r.height);
 const gw=Math.round(W*dpr),gh=Math.round(H*dpr);
 if(gameCanvas.width!==gw||gameCanvas.height!==gh){gameCanvas.width=gw;gameCanvas.height=gh;gameCtx.setTransform(dpr,0,0,dpr,0,0);}
 const p=drawCanvas.getBoundingClientRect(),oldW=PW,oldH=PH;
 PW=Math.max(1,p.width);PH=Math.max(1,p.height);
 if(run?.mode==='math'&&oldW>1&&oldH>1&&(PW!==oldW||PH!==oldH)){
  const sx=PW/oldW,sy=PH/oldH;
  for(const stroke of [...(run.mathInk||[]),currentStroke])for(const point of stroke){point.x*=sx;point.y*=sy;}
  run.mathInkRevision=(run.mathInkRevision||0)+1;
  if(drawingPointerId!==null)drawingRect=p;
 }
 const dw=Math.round(PW*dpr),dh=Math.round(PH*dpr);
 if(drawCanvas.width!==dw||drawCanvas.height!==dh){drawCanvas.width=dw;drawCanvas.height=dh;drawCtx.setTransform(dpr,0,0,dpr,0,0);}
}
addEventListener('resize',resize);
new ResizeObserver(()=>{if(playing)resize();}).observe($('playScreen'));
let audioCtx=null;
function haptic(){if(profile.settings.haptic&&navigator.vibrate)navigator.vibrate(16);}
function startRun(mode,level=1){closeMathKeyboard();stopAllSfx();hideModal();clearDrawPad();clearTimeout(combatTimer);$('combatText').textContent='';$('combatText').style.opacity='0';playing=true;paused=false;currentMode=mode==='math'?'MATH':'RUNE';currentStage=1+Math.floor((level-1)/3);obstacles=[];activeBoss=null;mathInputBuffer='';run={mode,level,mathDifficulty:selectedMathDifficulty,time:0,score:0,kills:0,combo:0,bestCombo:0,hp:mode==='tower'?10:3+profile.upgrades.vitality,maxHp:mode==='tower'?10:3+profile.upgrades.vitality,fire:0,storm:0,checkpoints:0,bridge:null,spawn:mode==='tower'||mode==='practice'?0:1.7,spawned:0,goal:mode==='campaign'?LEVELS[level-1].goal:Infinity,particles:[],shots:[],loot:[],fractures:[],flash:0,shake:0,hits:0,castCount:0,perks:{power:0,slow:0,chain:0},nextBoon:6,biome:Math.floor((level-1)/3),countdown:mode==='practice'?0:3,finished:false,tower:{wave:1,spawned:0,killed:0,essence:100,clock:0,break:2,towers:[],slots:[{x:.17,y:.28},{x:.78,y:.45},{x:.28,y:.69}],spawns:0},practiceTarget:'LINE'};resetCombatArt();initRunScoring();selectedTower='ember';document.body.classList.add('playing');setPhonePlayMode(true);$('playScreen').hidden=false;$('modeLabel').textContent={campaign:'HİKÂYE SEFERİ',endless:'SONSUZ AYİN',tower:'MÜHÜR SAVUNMASI',math:'MATEMATİK KOŞUSU',practice:'BÜYÜ LABORATUVARI'}[mode];$('stageLabel').textContent=mode==='campaign'?`${String(level).padStart(2,'0')} · ${LEVELS[level-1].name}`:mode==='tower'?'Son sığınağı koru':mode==='practice'?'Rün ve yetenek çalışması':mode==='math'?'Sayıların büyüsü':'Her dalgada daha güçlü';document.body.classList.toggle('math-playing',mode==='math');$('mathKeypad').hidden=true;$('mathConsole').hidden=mode!=='math';$('runeShortcuts').hidden=mode==='math';$('padGuide').hidden=mode==='math';$('towerPanel').hidden=mode!=='tower';$('bossbar').hidden=true;$('inputHint').textContent=mode==='math'?'Rakamları yan yana yaz · cevap bitince otomatik atılır':'Rünü çiz. Büyüyü serbest bırak.';$('drawNote').textContent='İpucu: Rünü parmağınla veya fareyle çiz.';$('recognizedBadge').textContent='BEKLENİYOR';$('assistBtn').textContent=profile.settings.assist?'Çizim yardımı açık':'Çizim yardımı kapalı';document.body.classList.toggle('defense-playing',mode==='tower');if(mode==='tower')initDefense();renderShortcuts();updateTowerUI();resize();if(mode==='practice'){run.fire=100;run.storm=100;spawnEnemy('LINE');$('drawNote').textContent='Büyü laboratuvarı: yetenekler sınırsız. Rün seçerek hedef değiştir, büyülerini dene.';}if(mode==='math'){resetMathAnswer();run.spawn=0;spawnEnemy();$('inputHint').textContent='Rakamları yan yana yaz · cevap bitince otomatik atılır';$('drawNote').textContent='Doğru cevabı yazınca büyün atılır.';}updateHUD();sound('ready');}
function requestStart(mode,level=1){if(typeof KIDS_APP!=='undefined'&&KIDS_APP&&mode!=='math')return;if(mode==='tower'){startRun(mode,level);return;}pendingStart={mode,level};showModal(`<span class="eyebrow">${mode==='tower'?'6 DALGALIK SAVUNMA':mode==='endless'?'YENİ BİR KOŞU':mode==='practice'?'BÜYÜ LABORATUVARI':'BİR SONRAKİ AYİN'}</span><h2 id="modalTitle">${mode==='tower'?'Mührü birlikte koruyalım':mode==='math'?'Sayıların gücünü uyandır':mode==='practice'?'Önce elini alıştır':'Her çizgi bir büyü'}</h2><div class="rune-demo"><span>―</span><span>○</span><span>△</span></div><p>${mode==='tower'?'Bir savunucu kartı seçip boş kareye koy. Altın otomatik birikir. Alttan sütununu seç ve düşmanın işaretini çiz: büyü yalnızca o sütuna gider. Savunucular kendiliğinden ateş eder.':mode==='math'?'Dört işlemi çöz. Cevabı tek alana yaz. Doğru cevabı bitirince büyü kendiliğinden atılır. Kolay düzeyde bol düşünme zamanın var. İstersen silip tekrar deneyebilirsin.':mode==='practice'?'Sağdaki veya alttaki tablete hedef rünü çiz. Bu alanda can ve süre baskısı yok. Rün düğmeleri hedefini değiştirir. Alev topu ve şimşek için mana sınırsızdır.':mode==='endless'?'Her sekiz mühürde bir muhafız gelir. Karşılaşmada üçgen çizerek köprüyü çökert ve muhafıza hasar ver. Muhafızı yenince bir can yenilenir.':'Yaklaşan taşın üzerindeki rünü çizim tabletine çiz. Parmağını kaldırdığında büyü atılır. Her çizim bir mühre gider. Mana dolunca Alev topu veya Şimşek kullan.'}</p><p>${mode==='math'?'Cevabı tek alana, soldan sağa yaz. Doğru cevap otomatik büyü atar.':profile.settings.assist?'Çizim yardımı açık: rün düğmeleri dokunarak büyü yapmanı da sağlar. Ayarlardan kapatabilirsin.':'Çizim yardımı kapalı. Rünleri çizerek büyü yapacaksın.'}</p>${mode==='math'?'<div class="difficulty-options">'+MATH_TIERS.map((tier,index)=>'<button class="difficulty-option '+(index===selectedMathDifficulty?'selected':'')+'" data-math-difficulty="'+index+'" aria-pressed="'+(index===selectedMathDifficulty)+'"><strong>'+tier.name+'</strong><small>'+tier.description+'</small></button>').join('')+'</div>':''}${scoreStartHTML(mode,level)}<div class="modalactions"><button class="secondary" data-action="close">Vazgeç</button><button class="primary" data-action="begin">Ayine başla →</button></div>`);}
function renderShortcuts(){const keys=getActiveRuneKeys();$('runeShortcuts').innerHTML=keys.map(k=>`<button data-rune="${k}" aria-label="${RUNES[k].name}${run?.mode==='practice'?' hedefini çalış':''}" title="${RUNES[k].name}">${RUNES[k].glyph}</button>`).join('');$('runeShortcuts').style.flexWrap='';}
function spawnEnemy(forced){if(run.mode==='tower')return spawnDefenseEnemy(forced);const keys=getActiveRuneKeys();let rune=forced||keys[(run.spawned++)%keys.length];const lane=(run.spawned%3)-1;const e={id:++enemyId,rune,dead:false,targeted:false,x:lane,z:960,t:0,hp:1,maxHp:1,hit:0,lane};if(run.mode==='math')Object.assign(e,generateMath());stampScoreTarget(e);obstacles.push(e);return e;}
let enemyId=0;
function spawnBoss(){
 const checkpoint=run.mode==='endless';
 const seals=getActiveRuneKeys().filter(key=>key!=='TRIANGLE');
 const hp=4+Math.floor(run.level/3)+(checkpoint?Math.min(3,run.checkpoints):0);
 obstacles=[];
 activeBoss={hp,maxHp:hp,z:690,biome:checkpoint?run.checkpoints%BIOMES.length:run.biome,seals,currentSeal:seals[0],vulnerable:0,dying:0,phase:0};
 run.bridge={rune:'TRIANGLE',boss:activeBoss,dead:false,targeted:false,collapse:0};stampScoreTarget(activeBoss);stampScoreTarget(run.bridge);
 $('bossbar').hidden=false;
 $('bossTitle').textContent=BIOMES[activeBoss.biome].boss;
 combat(checkpoint?`Kontrol noktası ${run.checkpoints+1} · Muhafız geldi`:'Muhafız uyandı');
 sound('boss');
}
function liveTarget(target){
 if(target.dead)return false;
 if(target===activeBoss)return !target.dying;
 if(target===run.bridge)return target.boss===activeBoss&&!activeBoss.dying;
 return obstacles.includes(target);
}
function collapseBridge(bridge){
 bridge.dead=true;
 if(bridge.scoreIntent)bridge.scoreBridgeIntent={age:bridge.scoreIntent.age,source:'bridge'};
 bridge.collapse=.52;
 const p=position(bridge);
 effect({kind:'ring',x:p.x,y:p.y,life:.55,r:48,color:'#ffd598'});
 shatterDebris(bridge,'#c8a27a');
 sound('bridge');
 combat('Köprü çöküyor!');
}
function updateBoss(dt,worldDt){
 const boss=activeBoss;
 if(!boss)return;
 const bridge=run.bridge;
 if(bridge?.collapse>0){
  bridge.collapse=Math.max(0,bridge.collapse-dt);
  if(bridge.collapse===0&&liveTarget(boss)){
   const pending=boss.scoreIntent;boss.scoreIntent=bridge.scoreBridgeIntent||null;
   applyHit(boss,BRIDGE_DAMAGE,'#ffc98a','bridge');
   boss.scoreIntent=pending;bridge.scoreBridgeIntent=null;
  }
 }
 if(boss.dying>0){
  boss.dying-=dt;
  if(boss.dying>0)return;
  if(run.mode!=='endless'){finishRun(true);return;}
  run.checkpoints++;
  run.hp=Math.min(run.maxHp,run.hp+1);
  run.spawn=1.7;
  run.bridge=null;
  activeBoss=null;
  $('bossbar').hidden=true;
  combat(`Kontrol noktası ${run.checkpoints} geçildi`);
  return;
 }
 boss.vulnerable=Math.max(0,boss.vulnerable-dt);
 const speed=run.mode==='endless'?50+Math.min(30,run.checkpoints*5):40+run.level;
 boss.z-=worldDt*speed;
 if(boss.z<80){hurt();boss.z=650;}
}
function targetsByThreat(){
 if(activeBoss&&!activeBoss.dying)return activeBoss.targeted?[]:[activeBoss];
 return obstacles.filter(o=>!o.dead&&!o.targeted).sort((a,b)=>run.mode==='tower'?b.t-a.t:a.z-b.z);
}
function triggerSpellHit(key){
 if(!run||!playing||paused||run.finished||run.countdown>0)return false;
 if(run.mode==='tower')return castDefenseRune(key);
 const bridge=run.bridge;
 const match=targetsByThreat().find(o=>(o===activeBoss?o.currentSeal:o.rune)===key)
  ||(bridge?.rune===key&&liveTarget(bridge)&&!bridge.targeted?bridge:null);
 if(!match){run.combo=0;combat('Bu rün için uygun hedef yok',false);return false;}
 if(!launchShot(match,profile.skin==='founder'?'#f5d487':RUNES[key].color))return false;
 recordCast();
 return true;
}
function launchShot(target,color,kind='rune'){
 if(!liveTarget(target)||target.targeted)return false;
 target.targeted=true;if(kind!=='echo')scoreIntent(target,kind);
 const from=spellMuzzle(target),element=kind==='echo'?'arcane':fxPalette(target.rune||target.currentSeal);
 animateCast(element);
 run.shots.push({...from,from,target,progress:0,age:0,delay:.07,duration:.43,color,kind,element,trail:[]});
 sound('cast',element);
 return true;
}
function recordCast(){run.castCount++;refreshDaily();profile.daily.casts++;if(profile.daily.casts<=10)persist();}
function applyHit(target,damage=1,color='#8cddd0',source='spell'){if(!target||!liveTarget(target)||run.finished)return;if(run.mode==='tower'){defenseHit(target,damage,color,source);return;}if(target===run.bridge){collapseBridge(target);return;}const p=position(target);sound(source==='fire'?'fireImpact':source==='storm'?'stormImpact':source==='tower'?'defenseImpact':'impact','arcane',{staffId:target.staffVisualId});impactVfx(target,color,damage,source);if(target===activeBoss){awardCombatScore(target,source,{boss:true,defeated:false});target.hp=Math.max(0,target.hp-damage);target.z=Math.min(700,target.z+60);target.vulnerable=3.2;run.fire=Math.min(100,run.fire+22);run.storm=Math.min(100,run.storm+24);if(target.hp===0){shatterDebris(target,color);target.dying=2.4;addRunPoints({base:1500},'Muhafız yenildi');if(run.mode==='campaign')run.scoreClearTime=run.time;sound('bossDefeat');combat(source==='bridge'?'Köprü muhafızı yere serdi':'Muhafız düştü');for(let i=0;i<28;i++){const a=Math.random()*Math.PI*2;run.fractures.push({x:p.x,y:p.y,vx:Math.cos(a)*(60+Math.random()*120),vy:-70-Math.random()*190,r:3+Math.random()*7,life:2.4});}for(let i=0;i<4;i++)run.loot.push({x:p.x,y:p.y,vx:(i-1.5)*75,vy:-170-i*13,t:0,type:i});}else{if(source!=='bridge'){target.phase++;target.currentSeal=target.seals[target.phase%target.seals.length];}combat(source==='bridge'?`Köprü isabeti · −${damage} mühür`:damage>1?'Kritik darbe · −2 mühür':'Mühür kırıldı · 3 sn kırılgan');}updateHUD();return;}
 target.hp-=damage+run.perks.power*.5+(run.mode==='tower'?0:profile.upgrades.power*.2);target.hit=.2;
 if(target.hp<=0){shatterDebris(target,color);target.dead=true;run.kills++;run.combo++;run.bestCombo=Math.max(run.bestCombo,run.combo);if(run.mode==='math')sound('mathCorrect');const points=awardCombatScore(target,source);if(run.mode==='campaign'&&run.kills>=run.goal&&!LEVELS[run.level-1].boss)run.scoreClearTime=run.time;run.fire=Math.min(100,run.fire+18+profile.upgrades.focus*2);run.storm=Math.min(100,run.storm+14+profile.upgrades.focus*2);if(run.mode==='tower'){run.tower.essence+=12;run.tower.killed++;if(source!=='tower')for(const t of run.tower.towers)t.charge=Math.min(8,t.charge+2);}if(run.mode==='practice'){run.spawn=0;combat(source==='fire'?'Kor patlaması':source==='storm'?'Gök yarıldı':'Güzel çizim · '+RUNES[target.rune].name);}else combat(run.combo>=3?`${run.combo}× kombo · +${points}`:`+${points} · mühür kırıldı`);haptic();if(source==='spell'&&run.perks.chain&&run.mode!=='tower'){const next=targetsByThreat().find(o=>o.rune===target.rune&&Math.abs(o.z-target.z)<=225);if(next)launchShot(next,'#b9b0ed','echo');}}updateHUD();}
function useSkill(type){if(run?.mode==='math')return;if(!run||paused||run.finished||run.countdown>0||!['fire','storm'].includes(type))return;if(run[type]<100){toast('Bu yetenek için 100 mana gerekiyor. Rünleri kırarak doldur.');return;}castSkill(type);}
function hurt(){run.actor.hurt=.5;run.actor.velocity+=140;effect({kind:'ring',x:actorGeometry().x,y:actorGeometry().y-10,life:.55,r:65,color:'#ed9b88'});run.hp--;run.hits++;run.combo=0;run.shake=profile.settings.reduced?0:9;run.flash=.18;sound('hurt');haptic();combat('Mühür zayıfladı · −1 can');if(run.hp<=0)finishRun(false);updateHUD();}
function showBoon(){if(run.finished)return;paused=true;stopAllSfx();isDrawing=false;clearDrawPad();const choices=[{key:'power',icon:'△',title:'Kor yemini',desc:'Bu koşuda rün hasarı +0,5. Kule savunmasında zırhları daha hızlı kır.'},{key:'slow',icon:'☾',title:'Zamanın nefesi',desc:'Düşmanların hareketi bu koşuda %12 yavaşlar.'},{key:'chain',icon:'ϟ',title:'Yankı bağı',desc:run.mode==='tower'?'Tüm kulelere 4 enerji. Mühre 1 can ekler.':'Çizdiğin rün, yakındaki aynı işaretli bir mühre bir kez yankılanır.'}];showModal(`<span class="eyebrow">KOŞU İÇİ GÜÇLENDİRME</span><h2 id="modalTitle">Bir kutsama seç</h2><p>Bir sonraki dalga bekliyor. Seçtiğin güç yalnızca bu ayin boyunca seninle.</p><div class="boons">${choices.map(c=>`<button data-boon="${c.key}"><span>${c.icon}</span><div><strong>${c.title}</strong><small>${c.desc}</small></div></button>`).join('')}</div>`);}
function chooseBoon(key){if(!run)return;if(key==='chain'&&run.mode==='tower'){run.hp=Math.min(run.maxHp,run.hp+1);run.tower.towers.forEach(t=>t.charge=Math.min(8,t.charge+4));}else run.perks[key]++;hideModal();paused=false;updateHUD();}
function position(e){if(e===run?.bridge)return {x:W*.72,y:H*.36,scale:.8};if(run?.mode==='tower'&&e!==activeBoss)return defenseEnemyPosition(e);const t=1-Math.max(0,e.z)/1050;if(e===activeBoss)return {x:W*.5,y:H*(.30+Math.pow(t,1.5)*.22),scale:.45+t*.9};return {x:W*.5+(e.x||0)*W*(run.mode==='math'?.3:.26*(.3+t*.7)),y:H*.27+Math.pow(t,1.5)*H*.55,scale:.45+t*.9};}
function update(dt){
 if(!run||paused||run.finished||mathKeyboardTarget)return;
 const stopped=run.hitStop>0;
 updateCombatArt(dt);
 if(run.countdown>0){run.countdown-=dt;if(run.countdown<=0&&run.mode==='math')$('mathKeyboardOpen').disabled=!currentMathTarget();return;}
 if(run.mode==='tower'&&!run.tower.started){updateTowerUI(false);return;}
 const worldDt=stopped?0:dt*Math.max(.45,1-run.perks.slow*.12);
 run.time+=dt;
 run.spawn+=worldDt;
 if(!profile.settings.reduced&&run.mode!=='tower')run.actor.walkClock+=worldDt*(run.actor.cast>0?.6:1);
 run.flash=Math.max(0,run.flash-dt);
 run.shake=Math.max(0,run.shake-dt*30);
 updateProjectiles(dt);
 updateBoss(dt,worldDt);
 if(run.finished)return;
 if(run.mode==='practice'){run.fire=100;run.storm=100;if(!obstacles.some(o=>!o.dead)&&run.spawn>.7)spawnEnemy(run.practiceTarget);}
 else if(run.mode==='tower')updateTowers(worldDt);
 else{
 const math=run.mode==='math',endless=run.mode==='endless';
 const cap=math?1:3;
 const interval=math?1.1:Math.max(1.45,2.8-run.level*.11-(endless?run.time*.006:0));
 const speed=math?MATH_TIERS[mathTier()].speed:LEVELS[run.level-1].speed+(endless?Math.min(32,run.time*.22):0);
 if(endless&&!activeBoss&&run.kills>=(run.checkpoints+1)*CHECKPOINT_SEALS)spawnBoss();
 if(!activeBoss&&run.kills<run.goal){
  if(run.spawn>=interval&&obstacles.filter(o=>!o.dead).length<cap){run.spawn=0;spawnEnemy();}
  for(const o of obstacles){
   if(o.dead)continue;
   o.z-=worldDt*speed;
   if(o.z<50){if(math&&(mathTier()===0||run.mathInk?.length||isDrawing)){o.z=850;$('recognizedBadge').textContent='Acele etme, bir daha deneyebilirsin';}else{o.dead=true;hurt();if(math){clearDrawPad();resetMathAnswer();}if(run.finished)break;}}
  }
 }
 if(!activeBoss&&run.mode==='campaign'&&run.kills>=run.goal){if(LEVELS[run.level-1].boss)spawnBoss();else{run.victoryWait+=dt;if(run.victoryWait>.65)finishRun(true);}}
 if(endless){const next=Math.min(9,1+Math.floor(run.kills/10));if(next!==run.level){run.level=next;run.biome=Math.floor((next-1)/3);currentStage=run.biome+1;renderShortcuts();}}
 }
 obstacles=obstacles.filter(o=>!o.dead);for(const p of run.particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.gravity??100)*dt;const drag=Math.exp(-(p.drag??.5)*dt);p.vx*=drag;p.vy*=drag;p.life-=dt;}run.particles=run.particles.filter(p=>p.life>0);for(const f of run.fractures){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=200*dt;f.life-=dt;}for(const l of run.loot){l.t+=dt;if(l.t<.85){l.x+=l.vx*dt;l.y+=l.vy*dt;l.vy+=400*dt;}else{l.x+=(W*.5-l.x)*dt*4;l.y+=(H*.86-l.y)*dt*4;}}
 if(!run.finished&&run.mode!=='practice'&&run.mode!=='tower'&&run.mode!=='math'&&run.kills>=run.nextBoon&&run.kills<run.goal&&!activeBoss){run.nextBoon+=8;showBoon();}run.hudClock=(run.hudClock||0)+dt;if(run.hudClock>=.1){run.hudClock%=.1;updateHUD();}}
function burst(x,y,color,n){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=40+Math.random()*150;run.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.4+Math.random()*.4,maxLife:.8,color,r:1+Math.random()*3});}}
function combat(text,good=true){$('combatText').textContent=text;$('combatText').style.color=good?'#f1d9a1':'#a4b8b9';$('combatText').style.opacity='1';clearTimeout(combatTimer);combatTimer=setTimeout(()=>$('combatText').style.opacity='0',1100);}
let combatTimer=0;
function updateHUD(){if(!run)return;if(run.mode==='math')$('mathKeyboardOpen').disabled=run.countdown>0||!currentMathTarget();updateSoundState();updateScoreHUD();if(run.mode==='tower'){updateDefenseHUD();return;}if(run.mode==='math')updateMathAnswer();$('bridgeHint').hidden=!run.bridge||run.bridge.dead||!activeBoss||activeBoss.dying>0;$('scoreText').textContent=run.score.toLocaleString('tr-TR');$('hearts').textContent=run.mode==='tower'?`◈ ${run.hp}/10`:'♥ '.repeat(Math.max(0,run.hp))+'♡ '.repeat(Math.max(0,run.maxHp-run.hp));$('timeText').textContent=`${String(Math.floor(run.time/60)).padStart(2,'0')}:${String(Math.floor(run.time%60)).padStart(2,'0')}`;const target=targetsByThreat()[0];const rune=target===activeBoss?activeBoss?.currentSeal:target?.rune;$('targetContext').textContent=activeBoss?'MUHAFIZIN MÜHRÜ':run.mode==='math'?'SIRADAKİ İŞLEM':'YAKLAŞAN MÜHÜR';$('targetGlyph').textContent=target?(run.mode==='math'?'=':RUNES[rune].glyph):'✧';$('targetName').textContent=target?(run.mode==='math'?target.mathText:RUNES[rune].name):run.mode==='tower'?'Kulelerini hazırla':activeBoss?.targeted?'Büyü yolda':'Yeni mühür bekleniyor';$('guideGlyph').textContent=target&&run.mode!=='math'?RUNES[rune].glyph:'✧';$('progressLabel').textContent=run.mode==='tower'?`DALGA ${run.tower.wave} / 6 · MÜHÜR SAVUNMASI`:run.mode==='math'?'DERECE '+(mathTier()+1)+' · '+run.kills+' DOĞRU':run.mode==='practice'?'SINIRSIZ ALIŞTIRMA':run.mode==='endless'?`KONTROL NOKTASI ${run.checkpoints+1} · ${Math.min(run.kills,(run.checkpoints+1)*CHECKPOINT_SEALS)} / ${(run.checkpoints+1)*CHECKPOINT_SEALS}`:`MÜHÜRLER ${Math.min(run.kills,run.goal)} / ${run.goal}${activeBoss?' · MUHAFIZ':''}`;$('progressFill').style.width=`${run.mode==='tower'?((run.tower.wave-1)/6*100):run.mode==='endless'?Math.min(100,100*(run.kills-run.checkpoints*CHECKPOINT_SEALS)/CHECKPOINT_SEALS):run.mode==='practice'?0:run.mode==='math'?run.kills%6/6*100:Math.min(100,run.kills/run.goal*100)}%`;if(activeBoss)$('bossFill').style.width=activeBoss.hp/activeBoss.maxHp*100+'%';for(const [p,id]of [['fire','fire'],['storm','storm']]){$(id+'Value').textContent=`${Math.floor(run[p])} / 100 mana`;$(id+'Fill').style.width=run[p]+'%';$(id+'Btn').style.borderColor=run[p]>=100?'#b99b63':'';}}
function finishRun(win){if(run.finished)return;closeMathKeyboard();run.finished=true;stopAllSfx();settleRunScore(win);updateScoreHUD();isDrawing=false;clearDrawPad();const mode=run.mode;let stars=win?(run.hits===0?3:run.hits<=1?2:1):0;let reward=mode==='practice'||(typeof KIDS_APP!=='undefined'&&KIDS_APP)?0:win?(mode==='campaign'?(profile.stars[run.level]?60:120+run.level*15):mode==='tower'?180:100):Math.min(60,run.kills*4);profile.gold+=reward;if(mode==='campaign'&&win){profile.stars[run.level]=Math.max(profile.stars[run.level]||0,stars);profile.level=Math.min(10,Math.max(profile.level,run.level+1));}if(mode==='endless')profile.high=Math.max(profile.high,run.score);if(mode==='tower')profile.towerHigh=Math.max(profile.towerHigh,run.tower.wave);if(typeof recordRunEconomy==='function')recordRunEconomy(win,reward);if(typeof sanctuaryRecordRun==='function')sanctuaryRecordRun(win,reward);persist();sound(win||run.scoreEnded?'victory':'defeat');renderRunResult(win,stars,reward);}
function renderRunResult(win=run.resultWin,stars=run.resultStars,reward=run.resultReward){run.resultWin=win;run.resultStars=stars;run.resultReward=reward;const mode=run.mode;if(typeof KIDS_APP!=='undefined'&&KIDS_APP){renderKidsResult();return;}showModal(`<span class="modalicon">${win?'✧':'◇'}</span><span class="eyebrow">${run.scoreEnded?'TUR TAMAMLANDI':win?'AYİN TAMAMLANDI':'YENİ BİR DENEME'}</span><h2 id="modalTitle">${run.scoreEnded?'Ayin puanın hazır':win?'Mühür yeniden ışıldıyor':'Sığınak seni bekliyor'}</h2><p>${run.scoreEnded?'İsabetlerin ve hız bonusların toplandı. Yeni bir turda kendi rekorunu geliştirebilirsin.':win?(mode==='campaign'&&LEVELS[run.level-1].boss?'Muhafız dağıldı. Tacı, yaşam cevheri, fırtına çekirdeği ve arkan kristalinin izi sığınağa taşındı.':'Topladığın altınla atölyede gelişebilir veya yeni bir görünüm açabilirsin.'):'Kırdığın mühürlerin ödülünü korudun. Rün çalışmasında pratik yapıp yeniden deneyebilirsin.'}</p>${stars?`<div class="rune-demo" style="font-size:35px;color:var(--gold)">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</div>`:''}${scoreResultHTML()}<div class="rewardline"><span>En iyi kombo <strong>${run.bestCombo}×</strong></span><span>Altın <strong>+${reward}</strong></span></div>${typeof rewardOfferHTML==='function'?rewardOfferHTML():''}${typeof sanctuaryRewardHTML==='function'?sanctuaryRewardHTML():''}<div class="modalactions"><button class="secondary" data-action="finishhome">${typeof KIDS_APP!=='undefined'&&KIDS_APP?'Ana ekrana dön':'Ana ekrana dön'}</button><button class="primary" data-action="${win&&mode==='campaign'&&run.level<9?'next':'retry'}">${win&&mode==='campaign'&&run.level<9?'Sonraki bölüm →':'Tekrar oyna'}</button></div>`);}
function leaveRun(){closeMathKeyboard();stopAllSfx();if(playing&&run&&!run.scoreFinalized)settleRunScore(false);if(typeof sanctuarySettleExit==='function')sanctuarySettleExit();playing=false;paused=false;isDrawing=false;clearDrawPad();hideModal();$('playScreen').hidden=true;document.body.classList.remove('playing','math-playing','defense-playing');setPhonePlayMode(false);obstacles=[];activeBoss=null;persist();renderPage('home');}
function pauseGame(){if(!playing||run.finished)return;closeMathKeyboard();paused=true;stopAllSfx();clearDrawPad();showModal(`<span class="eyebrow">KISA BİR NEFES</span><h2 id="modalTitle">Ayin duraklatıldı</h2><p>Hazır olduğunda kaldığın yerden devam edebilirsin.</p><div class="modalactions"><button class="secondary" data-action="endscore">Bitir ve puanını gör</button><button class="primary" data-action="resume">Devam et</button></div>`);}
function clearDrawPad(){cancelMathRecognition();clearTimeout(drawDebounceTimer);clearTimeout(clearTimer);drawingPointerId=null;drawingRect=null;isDrawing=false;strokePoints=[];allStrokes=[];currentStroke=[];padVisible=[];$('padGuide').style.opacity='1';}
function scheduleDrawClear(){strokePoints=[];allStrokes=[];currentStroke=[];clearTimeout(clearTimer);clearTimer=setTimeout(clearDrawPad,260);}
function flashDrawPad(color){$('recognizedBadge').style.color=color;}
function drawPoint(event){
 return {x:event.clientX-drawingRect.left,y:event.clientY-drawingRect.top};
}
function appendDrawPoint(event){
 const point=drawPoint(event);
 const previous=currentStroke.at(-1);
 if(previous&&Math.hypot(previous.x-point.x,previous.y-point.y)<.7)return;
 if(currentStroke.length>=512){
  currentStroke=currentStroke.filter((_,index)=>index%2===0);
  strokePoints=allStrokes.flatMap(stroke=>[{...stroke[0],breakStart:true},...stroke.slice(1)]);
  strokePoints.push({...currentStroke[0],breakStart:true},...currentStroke.slice(1));
 }
 currentStroke.push(point);
 strokePoints.push(point);
 padVisible=strokePoints;
 if(!profile.settings.reduced&&padParticles.length<120){
  padParticles.push({...point,vx:(Math.random()-.5)*30,vy:-15-Math.random()*25,life:.5});
 }
}
function finishDrawStroke(){
 if(run.mode==='math'){finishMathStroke();return;}
 const stroke=currentStroke;
 if(stroke.length<2||pathLength(stroke)<12)return;
 if(allStrokes.length&&!crossesForPlus(allStrokes[0],stroke)&&!joinRuneStrokes([...allStrokes,stroke])){
  processDrawing();clearTimeout(clearTimer);allStrokes=[];strokePoints=[...stroke];padVisible=strokePoints;
 }
 allStrokes.push(stroke);currentStroke=[];
 const keys=getActiveRuneKeys(),detected=recognizeRune(allStrokes,keys);
 if(detected&&detected!=='SLASH'&&(detected!=='LINE'||!keys.includes('PLUS'))){processDrawing();return;}
 clearTimeout(drawDebounceTimer);
 drawDebounceTimer=setTimeout(()=>{
  if(playing&&!paused&&!run.finished)processDrawing();
 },detected?420:1100);
}
drawCanvas.addEventListener('pointerdown',event=>{
 if(!playing||paused||run.finished||run.countdown>0||drawingPointerId!==null
   ||event.isPrimary===false||(event.pointerType==='mouse'&&event.button!==0))return;
 event.preventDefault();
 clearTimeout(clearTimer);
 clearTimeout(drawDebounceTimer);
 drawingPointerId=event.pointerId;
 drawingRect=drawCanvas.getBoundingClientRect();
 isDrawing=true;
 if(run.mode==='math')cancelMathRecognition();
 currentStroke=[drawPoint(event)];
 strokePoints.push({...currentStroke[0],breakStart:true});
 padVisible=strokePoints;
 $('padGuide').style.opacity='.15';
 // Window listeners also complete the stroke when capture is unavailable.
 try{drawCanvas.setPointerCapture(event.pointerId);}catch{}
});
addEventListener('pointermove',event=>{
 if(drawingPointerId!==event.pointerId)return;
 event.preventDefault();
 for(const sample of event.getCoalescedEvents?.()||[])appendDrawPoint(sample);
 appendDrawPoint(event);
},{passive:false});
addEventListener('pointerup',event=>{
 if(drawingPointerId!==event.pointerId)return;
 appendDrawPoint(event);
 drawingPointerId=null;
 drawingRect=null;
 isDrawing=false;
 finishDrawStroke();
});
function cancelDrawPointer(event){
 if(drawingPointerId!==event.pointerId)return;
 if(run?.mode==='math'){drawingPointerId=null;drawingRect=null;isDrawing=false;finishMathStroke();}else clearDrawPad();
}
addEventListener('pointercancel',cancelDrawPointer);
drawCanvas.addEventListener('lostpointercapture',cancelDrawPointer);
addEventListener('keydown',e=>{if(!playing||e.target.matches('input,textarea,select'))return;if(mathKeyboardTarget){if(e.key==='Escape'){e.preventDefault();closeMathKeyboard();}else if(e.key==='Backspace'||/^[0-9]$/.test(e.key)){e.preventDefault();enterMathKey(e.key);}return;}if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(paused&&$('modalBody').querySelector('[data-action="resume"]')){hideModal();paused=false;}else if(!paused)pauseGame();return;}if(paused||run.finished)return;if(e.code==='Space'){e.preventDefault();if(!e.repeat)useSkill('storm');}if(e.code==='KeyF'&&!e.repeat)useSkill('fire');if(run.mode==='math'&&/^\d$/.test(e.key))pressKeypad(Number(e.key));if(run.mode==='math'&&e.key==='Backspace')clearMathDigit();if(run.mode==='math'&&e.key==='Enter')submitMathAnswer();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing&&!paused&&!run.finished)pauseGame();});
function drawGlyph(key,x,y,size,color){gameCtx.save();gameCtx.strokeStyle=color;gameCtx.lineWidth=Math.max(2,size*.055);gameCtx.lineCap='round';gameCtx.lineJoin='round';gameCtx.translate(x,y);const r=size*.4;gameCtx.beginPath();if(key==='CIRCLE')gameCtx.arc(0,0,r,0,Math.PI*2);else if(key==='SQUARE')gameCtx.rect(-r,-r,2*r,2*r);else if(key==='TRIANGLE'){gameCtx.moveTo(0,-r);gameCtx.lineTo(r,r);gameCtx.lineTo(-r,r);gameCtx.closePath();}else if(key==='LINE'){gameCtx.moveTo(-r,0);gameCtx.lineTo(r,0);}else if(key==='V_SHAPE'){gameCtx.moveTo(-r,-r);gameCtx.lineTo(0,r);gameCtx.lineTo(r,-r);}else if(key==='Z_SHAPE'){gameCtx.moveTo(-r,-r);gameCtx.lineTo(r,-r);gameCtx.lineTo(-r,r);gameCtx.lineTo(r,r);}else if(key==='L_SHAPE'){gameCtx.moveTo(-r,-r);gameCtx.lineTo(-r,r);gameCtx.lineTo(r,r);}else if(key==='SLASH'){gameCtx.moveTo(-r,r);gameCtx.lineTo(r,-r);}else if(key==='PLUS'){gameCtx.moveTo(-r,0);gameCtx.lineTo(r,0);gameCtx.moveTo(0,-r);gameCtx.lineTo(0,r);}else if(key==='CRESCENT')gameCtx.arc(r*.3,0,r,Math.PI*.3,Math.PI*1.7);else{gameCtx.moveTo(r,-r);gameCtx.bezierCurveTo(-r,-r,-r,0,0,0);gameCtx.bezierCurveTo(r,0,r,r,-r,r);}gameCtx.stroke();gameCtx.restore();}
function renderScene(){const c=gameCtx;c.clearRect(0,0,W,H);if(!run)return;const theme=BIOMES[run.biome%3],t=animationClock;c.save();if(run.shake>0&&!profile.settings.reduced)c.translate(Math.sin(t*95)*run.shake,Math.cos(t*87)*run.shake*.5);if(run.mode==='tower'){renderTowerScene(c,theme);}else renderCorridor(c,theme,t);renderEffects(c,'ground');for(const o of [...obstacles].sort((a,b)=>run.mode==='tower'?a.t-b.t:b.z-a.z))renderEnemy(o);if(run.bridge)renderBridge(c,run.bridge);if(activeBoss)renderBoss();renderSpellShots(c);renderPhysicalDebris(c);renderParticles(c);for(const f of run.fractures){c.save();c.globalAlpha=Math.max(0,f.life/2.4);c.fillStyle=theme.color;c.translate(f.x,f.y);c.rotate(f.life*3);c.fillRect(-f.r,-f.r,f.r*2,f.r*2);c.restore();}for(const l of run.loot){c.save();c.translate(l.x,l.y);c.rotate(l.t*2);c.fillStyle=['#ecd090','#d99491','#accaf6','#a3ded0'][l.type];c.shadowBlur=12;c.shadowColor=c.fillStyle;c.fillRect(-5,-5,10,10);c.restore();}renderEffects(c,'air');if(run.flash>0&&!profile.settings.reduced){c.fillStyle=`rgba(180,220,230,${run.flash*.3})`;c.fillRect(0,0,W,H);}if(run.countdown>0){c.fillStyle='#07131788';c.fillRect(0,0,W,H);c.textAlign='center';c.fillStyle='#dfc68f';c.font='50px Georgia';c.fillText(Math.ceil(run.countdown),W/2,H*.5);c.font='12px system-ui';c.fillStyle='#a7bfbc';c.fillText('Mührünü hazırla',W/2,H*.5+30);}c.restore();}
function renderCorridor(c,theme,t){
 const shade=c.createLinearGradient(0,H*.24,0,H);
 shade.addColorStop(0,'#182b4400');
 shade.addColorStop(1,theme.floor+'44');
 c.fillStyle=shade;
 c.fillRect(0,0,W,H);
 c.save();
 c.translate(W*.5,H*.26);
 c.rotate(profile.settings.reduced?0:t*.17);
 c.strokeStyle='#fff6bd88';
 c.lineWidth=1.5;
 c.setLineDash([5,9]);
 c.beginPath();
 c.arc(0,0,Math.min(W*.16,H*.15),0,Math.PI*2);
 c.stroke();
 c.restore();
 renderTravel(c,theme);
 renderWizardActor();
}
// Foreground landmarks approach faster than the horizon as the wizard walks.
function renderTravel(c,theme){
 if(profile.settings.reduced)return;
 const travel=run.actor.walkClock*.38*9;
 const offset=travel%1;
 const passed=Math.floor(travel);
 const roadside=Math.min(W*.56,H*.81);
 for(let i=8;i>=0;i--){
  const depth=(i+offset)/9;
  const landmark=i-passed;
  const perspective=depth*depth;
  const opacity=Math.min(1,depth*5,(1-depth)*14);
  const y=H*(.29+.77*perspective);
  const spread=roadside*(.18+.92*perspective);
  const scale=Math.min(W,H)*(.009+perspective*.103);
  c.save();
  c.globalAlpha=opacity*.42;
  c.strokeStyle='#674830';
  c.lineWidth=Math.max(.5,scale*.036);
  c.beginPath();
  const seam=spread*.58;
  const x=W*.5+(landmark%2?-.24:.24)*seam;
  c.moveTo(x-seam*.54,y);
  c.lineTo(x-seam*.18,y-scale*.06);
  c.lineTo(x+seam*.52,y+scale*.08);
  c.stroke();
  c.restore();
  if(landmark%3===0){
   renderRoadsideMarker(c,W*.5-spread,y,scale,opacity,theme.color,-1);
   renderRoadsideMarker(c,W*.5+spread,y,scale,opacity,theme.color,1);
  }
 }
}
function renderRoadsideMarker(c,x,y,size,opacity,color,side){
 c.save();
 c.translate(x,y);
 c.scale(side*size,size);
 c.globalAlpha=opacity*.87;
 c.fillStyle='#392a2666';
 c.beginPath();
 c.ellipse(.13,.02,.65,.18,0,0,Math.PI*2);
 c.fill();
 c.fillStyle='#775643';
 c.beginPath();
 c.moveTo(-.39,0);
 c.lineTo(-.29,-.52);
 c.lineTo(-.10,-.72);
 c.lineTo(.29,-.68);
 c.lineTo(.44,-.47);
 c.lineTo(.44,-.06);
 c.lineTo(.11,.08);
 c.closePath();
 c.fill();
 c.fillStyle='#c19670';
 c.beginPath();
 c.moveTo(-.39,0);
 c.lineTo(-.29,-.52);
 c.lineTo(-.10,-.72);
 c.lineTo(.14,-.52);
 c.lineTo(.11,.08);
 c.closePath();
 c.fill();
 c.fillStyle='#e0b78a';
 c.beginPath();
 c.moveTo(-.10,-.72);
 c.lineTo(.29,-.68);
 c.lineTo(.44,-.47);
 c.lineTo(.14,-.52);
 c.closePath();
 c.fill();
 c.strokeStyle=color;
 c.lineWidth=.055;
 c.beginPath();
 c.moveTo(-.17,-.39);
 c.lineTo(-.29,-.26);
 c.lineTo(-.16,-.14);
 c.lineTo(-.04,-.27);
 c.closePath();
 c.stroke();
 c.restore();
}
function renderEnemy(o){if(o.dead)return;if(run.mode==='tower'){renderDefenseEnemy(o);return;}const c=gameCtx,p=position(o),scale=p.scale||.9;const size=run.mode==='math'?Math.max(47,Math.min(72,W*.12)):Math.max(35,Math.min(65,Math.min(W,H)*.105))*scale;const color=RUNES[o.rune]?.color||'#98d9d3';c.save();c.translate(p.x,p.y-(o.kick||0));c.rotate(Math.sin((o.id||0)*4)*(o.impact||0)*.2);if(o.targeted)c.globalAlpha=.55;c.shadowColor=color;c.shadowBlur=profile.settings.reduced?3:12;c.fillStyle='#1a2851';const close=run.mode==='tower'?o.t>.83:o.z<220;c.strokeStyle=o.impact>0?'#fff5d9':close?'#ffad8c':color;c.lineWidth=o.impact>0||close?2.5:1.4;c.beginPath();c.roundRect(-size*.57,-size*.57,size*1.14,size*1.14,7);c.fill();c.stroke();c.shadowBlur=0;if(run.mode==='math'){c.fillStyle='#f1e5c3';c.font=`600 ${Math.max(14,size*.28)}px system-ui`;c.textAlign='center';c.textBaseline='middle';c.fillText(o.mathText,0,0);}else drawGlyph(o.rune,0,0,size*.75,color);if(run.mode==='tower'){c.fillStyle='#1e353b';c.fillRect(-size*.4,size*.7,size*.8,3);c.fillStyle=color;c.fillRect(-size*.4,size*.7,size*.8*Math.max(0,o.hp/o.maxHp),3);}c.restore();}
function renderBoss(){const b=activeBoss,c=gameCtx,p=position(b);if(b.dying>0&&b.dying<1.7)return;const s=Math.max(.65,Math.min(1.6,(p.scale||1)*.9))*Math.min(W/350,H/260);c.save();c.translate(p.x,p.y-(b.kick||0));c.scale(s,s);c.globalAlpha=b.dying>0?b.dying/2.4:1;const col=BIOMES[b.biome].color;c.fillStyle='#183339';c.strokeStyle=col+'99';c.lineWidth=2;c.shadowBlur=18;c.shadowColor=col;c.beginPath();c.moveTo(-45,-35);c.lineTo(-62,15);c.lineTo(-45,43);c.lineTo(-25,35);c.lineTo(-26,65);c.lineTo(26,65);c.lineTo(25,35);c.lineTo(45,43);c.lineTo(62,15);c.lineTo(45,-35);c.closePath();c.fill();c.stroke();c.fillStyle='#304b4a';c.beginPath();c.moveTo(-22,-55);c.lineTo(15,-61);c.lineTo(28,-37);c.lineTo(15,-20);c.lineTo(-17,-20);c.closePath();c.fill();c.stroke();c.fillStyle='#def5dc';c.fillRect(-12,-41,8,3);c.fillRect(6,-41,8,3);c.shadowBlur=0;drawGlyph(b.currentSeal,0,10,40,RUNES[b.currentSeal].color);if(b.vulnerable>0){c.strokeStyle='#ecd18c';c.lineWidth=2;c.beginPath();c.ellipse(0,15,76,33,0,0,Math.PI*2);c.stroke();}c.restore();}
function renderPad(dt){const c=drawCtx;c.clearRect(0,0,PW,PH);if(run?.mode==='math'){renderMathInk(c);return;}if(padVisible.length>1){c.lineCap='round';c.lineJoin='round';for(const [width,color,blur]of [[8,'#9a76485c',14],[3,'#e5c486',6],[1,'#fff9de',0]]){c.beginPath();padVisible.forEach((p,i)=>i&&!p.breakStart?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.strokeStyle=color;c.lineWidth=width;c.shadowColor='#f0d393';c.shadowBlur=profile.settings.reduced?0:blur;c.stroke();}c.shadowBlur=0;}for(const p of padParticles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;c.globalAlpha=Math.max(0,p.life*2);c.fillStyle='#ead096';c.fillRect(p.x,p.y,2,2);}c.globalAlpha=1;padParticles=padParticles.filter(p=>p.life>0);}
function frame(now){const dt=Math.min(.05,(now-(lastFrame||now))/1000);lastFrame=now;if(!profile.settings.reduced&&!paused)animationClock+=dt;if(playing){update(dt);renderScene();renderPad(dt);}requestAnimationFrame(frame);}
requestAnimationFrame(frame);
