const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const noop=()=>{};
const context2d=new Proxy({setTransform:noop,createLinearGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]||noop});
const elements=new Map();
const windowEvents={};
const drawTimers=new Map();
let timerId=0;
function advanceDrawTimers(){for(const [id,callback] of [...drawTimers]){if(drawTimers.delete(id))callback();}}
function element(id){if(!elements.has(id))elements.set(id,{hidden:true,textContent:'',innerHTML:'',style:{},dataset:{},classList:{add:noop,remove:noop,toggle:noop},getContext:()=>context2d,getBoundingClientRect:()=>({left:0,top:0,width:400,height:400}),listeners:{},addEventListener(type,listener){this.listeners[type]=listener;},setPointerCapture:noop,querySelector:()=>({focus:noop,innerHTML:''}),querySelectorAll:()=>[],setAttribute:noop,focus:noop});return elements.get(id);}
const events={};const ctx={console,structuredClone,crypto:require('node:crypto').webcrypto,performance:{now:()=>1000},setTimeout:callback=>{drawTimers.set(++timerId,callback);return timerId;},clearTimeout:id=>drawTimers.delete(id),requestAnimationFrame:noop,ResizeObserver:class{observe(){}},matchMedia:()=>({matches:false}),Image:class{constructor(){this.complete=false;this.naturalWidth=0;}},devicePixelRatio:1,navigator:{},location:{protocol:'file:'},localStorage:{getItem:()=>null,setItem:noop},document:{getElementById:element,querySelectorAll:()=>[],querySelector:()=>element('qs'),addEventListener:(k,f)=>events[k]=f,activeElement:element('active'),body:{dataset:{app:'magic'},classList:{add:noop,remove:noop,toggle:noop}}},addEventListener:(type,listener)=>{windowEvents[type]=listener;}};ctx.window=ctx;ctx.window.scrollTo=noop;vm.createContext(ctx);for(const f of ['game.js','install.js','scoring.js','sound-effects.js','legacy-core.js','math-run.js','loadout.js','art-vfx.js','loadout-combat.js','defense.js','commerce.js','storefront.js','sanctuary.js','ui.js'])vm.runInContext(fs.readFileSync(__dirname+'/dist/'+f,'utf8'),ctx,{filename:f});
const run=s=>vm.runInContext(s,ctx);let checks=0;const check=(name,f)=>{f();checks++;console.log('PASS '+name)};
const fresh=()=>run("startRun('tower');run.tower.started=true");
function tick(seconds){for(let t=0;t<seconds;t+=.05)run('update(.05)');}
function place(type,row,col){
 ctx.placement={type,row,col};
 return run('(function(){const n=run.tower.towers.length;if(!selectDefenseCard(placement.type))return false;const p=defenseCell(placement.row,placement.col),r=gameCanvas.getBoundingClientRect();towerClick({clientX:r.left+p.x*r.width/W,clientY:r.top+p.y*r.height/H});return run.tower.towers.length>n})()');
}
function drawRune(key){
 const vertices=key==='CIRCLE'?Array.from({length:55},(_,i)=>[150+80*Math.cos(i/54*Math.PI*2),150+80*Math.sin(i/54*Math.PI*2)]):{
 LINE:[[40,150],[260,150]],TRIANGLE:[[150,35],[260,245],[40,245],[150,35]],SQUARE:[[40,40],[260,40],[260,260],[40,260],[40,40]],V_SHAPE:[[40,40],[150,260],[260,40]]}[key];
 const points=[];for(let i=1;i<vertices.length;i++)for(let j=0;j<9;j++)points.push([vertices[i-1][0]+(vertices[i][0]-vertices[i-1][0])*j/9,vertices[i-1][1]+(vertices[i][1]-vertices[i-1][1])*j/9]);points.push(vertices.at(-1));
 const send=(type,p)=>{const listener=type==='pointerdown'?element('drawCanvas').listeners.pointerdown:windowEvents[type];listener({clientX:p[0],clientY:p[1],pointerId:1,pointerType:'touch',button:0,isPrimary:true,preventDefault:noop});};
 send('pointerdown',points[0]);points.slice(1,-1).forEach(p=>send('pointermove',p));send('pointerup',points.at(-1));
}
check('ilk ekranda seçili ateşçi boş kareye tek dokunuşla kurulur',()=>{
 run("startRun('tower');update(30)");assert.equal(run('obstacles.length'),0);assert.equal(run('run.tower.essence'),150);
 run('const firstCell=defenseCell(2,0);towerClick({clientX:firstCell.x,clientY:firstCell.y})');
 assert.equal(run('run.tower.towers.length'),1);assert.equal(run('run.tower.essence'),100);assert.equal(run('run.castCount'),0);assert.equal(run('run.tower.started'),true);assert.equal(run('selectedTower'),null);
 tick(2.7);assert.equal(run('obstacles[0].row'),2);assert.equal(run('obstacles[0].rune'),'LINE');
});
check('tahta beş dikey sütun ve beş derinlik karesidir',()=>{
 fresh();assert.equal(run('DEFENSE_ROWS*DEFENSE_COLS'),25);
 assert.ok(run('defenseCell(1,0).x')>run('defenseCell(0,0).x'));assert.equal(run('defenseCell(1,0).y'),run('defenseCell(0,0).y'));
 assert.ok(run('defenseCell(0,1).y')<run('defenseCell(0,0).y'));
});
check('beş savunucu çizim istemeden kart ve kareyle kurulur',()=>{
 fresh();run('run.tower.essence=1000');let index=0;
 for(const type of Object.keys(run('towerDefs'))){assert.equal(place(type,index++,0),true);}
 assert.equal(run('run.tower.towers.length'),5);assert.equal(run('run.castCount'),0);assert.equal(run('run.shots.length'),0);
});
check('yetersiz para, hazırlanan kart ve dolu kare ödeme almaz',()=>{
 fresh();assert.equal(place('storm',0,0),true);assert.equal(run('run.tower.essence'),25);assert.equal(place('wall',0,1),false);assert.equal(run('run.tower.essence'),25);
 run('run.tower.essence=1000');assert.equal(place('storm',1,0),false);assert.equal(place('wall',0,0),false);assert.equal(run('run.tower.essence'),1000);
 tick(7.1);assert.equal(place('storm',1,0),true);
});
check('altın dokunmadan düzenli gelir, üretici ek gelir sağlar',()=>{
 fresh();place('sun',0,0);tick(7.1);assert.equal(run('run.tower.essence'),125);tick(2);assert.equal(run('run.tower.essence'),150);
});
check('gelir animasyonuna dokunmak ikinci ödeme vermez',()=>{
 fresh();run('addDefenseOrb(.5,.2)');const before=run('run.tower.essence');run('cancelDefensePlacement();towerClick({clientX:W*.5,clientY:H*.2});towerClick({clientX:W*.5,clientY:H*.2})');assert.equal(run('run.tower.essence'),before);
});
for(const shape of ['LINE','CIRCLE','TRIANGLE','SQUARE','V_SHAPE'])check(shape+' çizimi yalnız seçili sütundaki tek hedefe gider',()=>{
 fresh();ctx.key=shape;run("cancelDefensePlacement();var chosen=spawnEnemy(key);chosen.row=3;chosen.x=.6;var farther=spawnEnemy(key);farther.row=3;farther.x=.85;var outside=spawnEnemy(key);outside.row=1;outside.x=.2;selectDefenseColumn(3)");
 drawRune(shape);assert.equal(run('run.shots.length'),1);assert.equal(run('run.shots[0].target===chosen'),true);
 run('updateProjectiles(.6)');assert.equal(run('chosen.dead'),true);assert.equal(run('farther.hp'),3);assert.equal(run('outside.hp'),3);
});
check('seçili sütunda eşleşme yoksa başka sütuna otomatik atlamaz',()=>{
 fresh();run("const otherOnly=spawnEnemy('LINE');otherOnly.row=1;selectDefenseColumn(3)");assert.equal(run("triggerSpellHit('LINE')"),false);assert.equal(run('run.shots.length'),0);
});
check('atıştan sonra sütun değiştirmek mermiyi başka sütuna taşımaz',()=>{
 fresh();run("const pinned=spawnEnemy('LINE');pinned.row=0;selectDefenseColumn(0);triggerSpellHit('LINE');const originX=run.shots[0].from.x;selectDefenseColumn(4);updateProjectiles(.1)");assert.equal(run('run.shots[0].from.x'),run('originX'));assert.equal(run('run.shots[0].target.row'),0);
});
check('kart seçiliyken çizim birim kurmaz ve doğru düşmanı vurur',()=>{
 fresh();run("const drawingEnemy=spawnEnemy('LINE');drawingEnemy.row=2;selectDefenseColumn(2)");drawRune('LINE');assert.equal(run('run.tower.towers.length'),0);assert.equal(run('run.shots.length'),1);assert.equal(run('run.tower.essence'),150);
});
check('otomatik savunucu yalnız kendi sütununda ve menzilinde ateş eder',()=>{
 fresh();place('ember',2,0);run("const inRange=spawnEnemy('LINE');inRange.row=2;inRange.x=.6;const offColumn=spawnEnemy('LINE');offColumn.row=1;offColumn.x=.6;run.tower.towers[0].cd=0;updateTowers(.01)");assert.equal(run('run.tower.bolts.length'),1);assert.equal(run('run.tower.bolts[0].target===inRange'),true);assert.equal(run('inRange.hp'),3);tick(1.1);assert.ok(run('inRange.hp')<3);assert.equal(run('offColumn.hp'),3);
 fresh();place('ember',2,0);run("const outsideRange=spawnEnemy('LINE');outsideRange.row=2;outsideRange.x=1;run.tower.towers[0].cd=0;updateTowers(.01)");assert.equal(run('run.tower.bolts.length'),0);
});
check('buz yavaşlatır ve fırtına iki hedefi aşmaz',()=>{
 fresh();place('frost',0,0);run("const frozen=spawnEnemy('LINE');frozen.row=0;frozen.x=.4");tick(1);assert.ok(run('frozen.slow')>0);
 fresh();place('storm',0,0);run("for(let i=0;i<3;i++){const o=spawnEnemy('LINE');o.row=0;o.x=.4+i*.05}run.tower.towers[0].cd=0;updateTowers(.01)");assert.equal(run('run.tower.bolts.length'),2);
});
check('duvar düşmanı durdurur ve hasarla yıkılır',()=>{
 fresh();place('wall',0,1);run("const blocked=spawnEnemy('LINE');blocked.row=0;blocked.x=1.5/DEFENSE_COLS+.06;const blockedX=blocked.x");tick(3);assert.equal(run('blocked.x'),run('blockedX'));assert.ok(run('run.tower.towers[0].hp')<22);
 run('run.tower.towers[0].hp=1');tick(1.2);assert.equal(run('run.tower.towers.length'),0);assert.ok(run('blocked.x')<run('blockedX'));
});
check('yetenekler de seçili sütuna bağlıdır',()=>{
 fresh();run("const dangerOther=spawnEnemy('LINE');dangerOther.row=0;dangerOther.x=.1;const fireChosen=spawnEnemy('LINE');fireChosen.row=2;fireChosen.x=.5;selectDefenseColumn(2);run.fire=100;useSkill('fire');updateProjectiles(.9)");assert.equal(run('fireChosen.dead'),true);assert.equal(run('dangerOther.hp'),3);
 fresh();run("selectDefenseColumn(3);const noSkillTarget=spawnEnemy('LINE');noSkillTarget.row=1;run.storm=100;useSkill('storm')");assert.equal(run('run.storm'),100);assert.equal(run('run.castQueue.length'),0);
});
check('zırhı doğru rün kırar, normal atış önce zırha gider',()=>{
 fresh();run("run.tower.wave=3;run.tower.enemySerial=2;const armor=spawnEnemy('LINE');applyHit(armor,1,'#fff','tower')");assert.equal(run('armor.hp'),5);assert.equal(run('armor.armor'),1);run("applyHit(armor,3,'#fff','spell')");assert.equal(run('armor.armor'),0);assert.equal(run('armor.hp'),2);
});
check('ilk kaçış aynı sütunu kurtarır, ikincisi kaybettirir',()=>{
 fresh();run("const leak=spawnEnemy('LINE');leak.row=0;leak.x=0;const follower=spawnEnemy('LINE');follower.row=0;const safe=spawnEnemy('LINE');safe.row=1;updateTowers(.01)");assert.equal(run('run.tower.shields[0]'),false);assert.equal(run('leak.dead&&follower.dead&&!safe.dead'),true);assert.equal(run('run.finished'),false);
 run("const secondLeak=spawnEnemy('LINE');secondLeak.row=0;secondLeak.x=0;updateTowers(.01)");assert.equal(run('run.finished'),true);
});
check('sütun seçimi ve iptal para harcamaz, kaldırma yarım bedel verir',()=>{
 fresh();place('wall',0,0);run('selectDefenseColumn(4);cancelDefensePlacement();run.tower.remove=true;const removeCell=defenseCell(0,0);towerClick({clientX:removeCell.x,clientY:removeCell.y})');assert.equal(run('run.tower.towers.length'),0);assert.equal(run('run.tower.essence'),125);
});
check('son dalga titan ölmeden kazanılmaz',()=>{
 fresh();run('run.tower.wave=6;run.tower.break=0;run.tower.spawned=defenseQuota()-1;const titan=spawnEnemy();run.tower.spawned++;updateTowers(.01)');assert.equal(run('titan.kind'),'titan');assert.equal(run('run.finished'),false);run('applyHit(titan,100);updateTowers(.01)');assert.equal(run('run.finished'),true);
});
check('duraklatma geliri, düşmanı ve kart süresini durdurur',()=>{
 fresh();place('sun',0,0);run("const stopped=spawnEnemy('LINE');paused=true;update(5)");assert.equal(run('stopped.x'),1.03);assert.equal(run('run.tower.time'),0);assert.equal(run('run.tower.cooldowns.sun'),3);assert.equal(run('run.tower.essence'),100);
});
check('yeni koşu ve diğer modlar savunma durumunu taşımaz',()=>{
 fresh();place('ember',0,0);run("spawnEnemy('LINE');startRun('tower')");assert.equal(run('run.tower.towers.length+obstacles.length'),0);assert.equal(run('run.tower.started'),false);
 for(const mode of ['campaign','endless','math','practice']){ctx.mode=mode;run('startRun(mode);renderScene()');assert.equal(run('run.mode'),mode);}
});
check('telefon ve masaüstünde hücre dokunuşu aynı kareye yerleştirir',()=>{
 for(const [width,height] of [[360,260],[390,410],[960,650]]){fresh();ctx.viewport={width,height};run('W=viewport.width;H=viewport.height;renderScene()');assert.equal(place('ember',3,1),true);assert.equal(run('run.tower.towers[0].row'),3);assert.equal(run('run.tower.towers[0].col'),1);run('renderScene()');}
});
check('para eklemeden savunma ve çizim altı dalgayı bitirebilir',()=>{
 fresh();run("W=H=400;const plan=[{type:'sun',row:0,col:0},...Array.from({length:5},(_,row)=>({type:'ember',row,col:1})),{type:'sun',row:4,col:0},...Array.from({length:5},(_,row)=>({type:'frost',row,col:2})),...Array.from({length:5},(_,row)=>({type:'wall',row,col:3})),...Array.from({length:5},(_,row)=>({type:'storm',row,col:0}))];let buildIndex=0,decisionTime=0,drawTime=0;for(let i=0;i<12000&&!run.finished;i++){update(.05);drawTime+=.05;decisionTime+=.05;if(decisionTime>=.5){decisionTime=0;const build=plan[buildIndex];if(build&&run.tower.essence>=towerDefs[build.type].cost&&!(run.tower.cooldowns[build.type]>0)){selectDefenseCard(build.type);if(placeDefenseTower(build.row,build.col))buildIndex++;}}if(drawTime>=2){drawTime=0;const danger=obstacles.filter(o=>!o.dead&&!o.targeted).sort((a,b)=>a.x-b.x)[0];if(danger){selectDefenseColumn(danger.row);triggerSpellHit(danger.rune);}}}");assert.equal(run('run.finished'),true);assert.ok(run('run.hp')>0);assert.equal(run('run.tower.wave'),6);assert.equal(run('run.kills'),66);console.log('Simulated match '+run('run.time.toFixed(1)')+' s · '+run('buildIndex')+' paid placements.');
});
console.log('All '+checks+' defense checks passed.');
