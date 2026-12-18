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
check('sefer hedefleri ve yıldız kilidi',()=>{run("startRun('campaign',1);run.countdown=0;run.kills=6;update(.7)");assert.equal(run('run.finished'),true);assert.equal(run('profile.level'),2);assert.equal(run('profile.stars[1]'),3);const gold=run('profile.gold');run('finishRun(true)');assert.equal(run('profile.gold'),gold);});
check('boss kırılganlığı ve tek ölüm ödülü',()=>{run("startRun('campaign',3);run.countdown=0;spawnBoss();applyHit(activeBoss,1)");assert.equal(run('activeBoss.vulnerable'),3.2);const hp=run('activeBoss.hp');run("run.fire=100;useSkill('fire');update(1)");assert.equal(run('activeBoss.hp'),hp-2);run('applyHit(activeBoss,99);update(2.5)');assert.equal(run('run.finished'),true);});
check('ölü hedef iki kez ödül vermez',()=>{run("startRun('campaign',1);run.countdown=0;const duplicateTarget=spawnEnemy('LINE');applyHit(duplicateTarget);applyHit(duplicateTarget)");assert.equal(run('run.kills'),1);});
check('iki basamaklı matematik cevap beklemesi',()=>{run("startRun('math');run.countdown=0;obstacles=[];const mathTarget=spawnEnemy();mathTarget.mathAnswer=29;pressKeypad(2)");assert.equal(run('mathInputBuffer'),'2');assert.equal(run('run.shots.length'),0);run('pressKeypad(9)');assert.equal(run('run.shots.length'),0);run('submitMathAnswer()');assert.equal(run('run.shots.length'),1);assert.equal(run('mathInputBuffer'),'');});
check('yanlış matematik can götürmez ve rastgele cevap üretmez',()=>{run("startRun('math');run.countdown=0;obstacles=[];const wrongTarget=spawnEnemy();wrongTarget.mathAnswer=29;pressKeypad(4)");assert.equal(run('run.hp'),3);assert.equal(run('run.shots.length'),0);assert.equal(run('mathInputBuffer'),'4');});
check('sonsuz modda sonlu hedef yok',()=>{run("startRun('endless');run.countdown=0;run.kills=120;update(.01)");assert.equal(run('run.finished'),false);assert.equal(run('run.goal'),Infinity);assert.equal(run('currentStage'),3);});
check('savunmada kart ve kare doğrudan birim yerleştirir',()=>{run("startRun('tower');var quickCell=defenseCell(2,0);towerClick({clientX:quickCell.x,clientY:quickCell.y})");assert.equal(run('run.tower.towers.length'),1);assert.equal(run('run.tower.essence'),100);assert.equal(run('run.castCount'),0);});
check('savunma son dalga kazanma koşulu',()=>{run("startRun('tower');run.countdown=0;run.tower.started=true;run.tower.break=0;run.tower.wave=6;run.tower.spawned=defenseQuota();obstacles=[];updateTowers(.01)");assert.equal(run('run.finished'),true);});
check('doğrulanmamış satın alma hak vermez',()=>{assert.equal(run("applyEntitlements({entitlements:['cosmetic_founder']})"),false);assert.equal(run("profile.owned.includes('founder')"),false);});
check('ayrılınca çizim zamanlayıcısı ve hedef temizlenir',()=>{run("startRun('campaign');strokePoints=[{x:1,y:2}];leaveRun()");assert.equal(run('strokePoints.length'),0);assert.equal(run('playing'),false);assert.equal(run('obstacles.length'),0);});
function stroke(shape){const pts=[];if(shape==='CIRCLE'){for(let i=0;i<=80;i++){const a=i/80*2*Math.PI;pts.push({x:150+80*Math.cos(a),y:150+80*Math.sin(a)});}}else{const coords={LINE:[[50,150],[250,150]],TRIANGLE:[[50,250],[150,50],[250,250],[50,250]],SQUARE:[[50,50],[250,50],[250,250],[50,250],[50,50]],V_SHAPE:[[50,50],[150,250],[250,50]],Z_SHAPE:[[50,50],[250,50],[50,250],[250,250]],L_SHAPE:[[50,50],[50,250],[250,250]]}[shape];for(let i=1;i<coords.length;i++)for(let j=0;j<=30;j++)pts.push({x:coords[i-1][0]+(coords[i][0]-coords[i-1][0])*j/30,y:coords[i-1][1]+(coords[i][1]-coords[i-1][1])*j/30});}return pts;}
for(const shape of ['LINE','CIRCLE','TRIANGLE','SQUARE','V_SHAPE','Z_SHAPE','L_SHAPE'])check('32 noktalı çizim '+shape,()=>{ctx.sample=stroke(shape);run("startRun('practice');obstacles=[];strokePoints=sample;allStrokes=[sample]");assert.equal(run('processDrawing()'),shape);});
check('küçük dokunma büyü oluşturmaz',()=>{run("startRun('practice');strokePoints=[{x:1,y:1},{x:2,y:2}];allStrokes=[];processDrawing()");assert.equal(run('run.shots.length'),0);});

for(const shape of ['SLASH','CRESCENT','SERPENT'])check('ileri rün '+shape,()=>{const pts=[];for(let i=0;i<=100;i++){let x,y,t=i/100;if(shape==='SLASH'){x=50+200*t;y=250-200*t;}else if(shape==='CRESCENT'){const a=Math.PI*.3+t*Math.PI*1.4;x=150+80*Math.cos(a);y=150+80*Math.sin(a);}else{const u=t<.5?t*2:(t-.5)*2;const v=1-u;const p=t<.5?[[190,50],[86,50],[86,150],[150,150]]:[[150,150],[214,150],[214,250],[110,250]];x=v*v*v*p[0][0]+3*v*v*u*p[1][0]+3*v*u*u*p[2][0]+u*u*u*p[3][0];y=v*v*v*p[0][1]+3*v*v*u*p[1][1]+3*v*u*u*p[2][1]+u*u*u*p[3][1];}pts.push({x,y});}ctx.sample=pts;run("startRun('practice');obstacles=[];strokePoints=sample;allStrokes=[sample]");assert.equal(run('processDrawing()'),shape);});
check('iki vuruşlu artı',()=>{const a=Array.from({length:30},(_,i)=>({x:50+i*200/29,y:150})),b=Array.from({length:30},(_,i)=>({x:150,y:50+i*200/29}));ctx.sample=[a,b];run("startRun('practice');obstacles=[];allStrokes=sample;strokePoints=sample.flat()");assert.equal(run('processDrawing()'),'PLUS');});


check('savunucu öldürmesi sınırsız kaynak üretmez',()=>{run("startRun('tower');run.countdown=0;const idleTarget=spawnEnemy('LINE');applyHit(idleTarget,9,'#fff','tower')");assert.equal(run('run.tower.essence'),150);assert.equal(run('run.tower.orbs.length'),0);});

check('rün mermisi uçuş bitmeden hasar vermez',()=>{run("startRun('practice');obstacles=[];const flightTarget=spawnEnemy('LINE');launchShot(flightTarget,'#aaddff');updateProjectiles(.15)");assert.equal(run('flightTarget.dead'),false);run('updateProjectiles(.5)');assert.equal(run('flightTarget.dead'),true);assert.ok(run('run.debris.length')>0);});
check('alev topu gerçek mermi ve gecikmeli patlama kullanır',()=>{run("startRun('campaign');run.countdown=0;const fireTarget=spawnEnemy('LINE');run.fire=100;useSkill('fire')");assert.equal(run('run.fire'),0);assert.equal(run('fireTarget.dead'),false);assert.equal(run('run.shots[0].kind'),'fire');run('updateProjectiles(.1)');assert.equal(run('fireTarget.dead'),false);run('updateProjectiles(.8)');assert.equal(run('fireTarget.dead'),true);assert.ok(run("run.effects.some(e=>e.kind==='explosion')"));});
check('şimşek uyarıdan sonra vurur ve tekrar ödül vermez',()=>{run("startRun('campaign');run.countdown=0;const boltTarget=spawnEnemy('LINE');run.storm=100;useSkill('storm');updateCombatArt(.1)");assert.equal(run('boltTarget.dead'),false);run('updateCombatArt(.2)');assert.equal(run('boltTarget.dead'),true);const points=run('run.score');run('updateCombatArt(.2)');assert.equal(run('run.score'),points);assert.ok(run("run.effects.some(e=>e.kind==='bolt')"));});
check('hedefsiz skill mana tüketmez',()=>{run("startRun('campaign');run.countdown=0;obstacles=[];run.fire=100;useSkill('fire')");assert.equal(run('run.fire'),100);assert.equal(run('run.shots.length'),0);});
check('taş parçaları yerçekimiyle düşer ve esnekliği kaybederek seker',()=>{run("startRun('practice');run.debris=[{x:10,y:99,vx:100,vy:100,g:440,ground:100,r:3,rotation:0,spin:2,life:1.5,maxLife:1.8,bounces:0}];updateCombatArt(.05)");assert.equal(run('run.debris[0].y'),100);assert.ok(run('run.debris[0].vy')<0);assert.ok(Math.abs(run('run.debris[0].vy'))<100);assert.equal(run('run.debris[0].bounces'),1);});
check('efekt bütçesi sınırlı ve süresi bitenler temizlenir',()=>{run("startRun('practice');for(let i=0;i<1000;i++){fxParticle({x:0,y:0,vx:0,vy:0,color:'#fff'});effect({kind:'ring',life:.2});}updateCombatArt(.3)");assert.ok(run('run.particles.length')<=run('FX_LIMITS.particles'));assert.equal(run('run.effects.length'),0);});
check('duraklatma gecikmeli skill hasarını da durdurur',()=>{run("startRun('campaign');run.countdown=0;const pausedTarget=spawnEnemy('LINE');run.storm=100;useSkill('storm');paused=true;update(1)");assert.equal(run('pausedTarget.dead'),false);run('paused=false;update(.3)');assert.equal(run('pausedTarget.dead'),true);});
check('yeni koşu bekleyen skill ve efektleri temizler',()=>{run("startRun('campaign');run.countdown=0;spawnEnemy('LINE');run.storm=100;useSkill('storm');startRun('campaign')");assert.equal(run('run.castQueue.length'),0);assert.equal(run('run.effects.length'),0);assert.equal(run('run.debris.length'),0);});
check('karakter yay tepkisi kare hızlarında kararlı',()=>{for(const rate of [30,60,120]){run("startRun('practice');run.actor.velocity=120");for(let i=0;i<rate*2;i++)run('updateCombatArt('+1/rate+')');assert.ok(Math.abs(run('run.actor.recoil'))<.01);assert.ok(Number.isFinite(run('run.actor.velocity')));}});
check('kalabalıkta doğru rün yalnızca en yakın eşleşmeye gider',()=>{
 run("startRun('campaign',5);run.countdown=0;const farLine=spawnEnemy('LINE');farLine.z=700;const otherRune=spawnEnemy('TRIANGLE');otherRune.z=90;const closeLine=spawnEnemy('LINE');closeLine.z=180");
 ctx.sample=stroke('LINE');
 assert.equal(run('strokePoints=sample;allStrokes=[sample];processDrawing()'),'LINE');
 assert.equal(run('run.shots.length'),1);
 assert.equal(run('run.shots[0].target===closeLine'),true);
 run('updateProjectiles(.55)');
 assert.equal(run('closeLine.dead&&!farLine.dead&&!otherRune.dead'),true);
});
check('yankı aynı rüne bir kez sıçrar ve kendisini tekrar tetiklemez',()=>{
 run("startRun('endless');run.countdown=0;run.perks.chain++;const echoStart=spawnEnemy('LINE');echoStart.z=250;const echoOther=spawnEnemy('CIRCLE');echoOther.z=280;const echoNext=spawnEnemy('LINE');echoNext.z=320;const echoThird=spawnEnemy('LINE');echoThird.z=380;triggerSpellHit('LINE');updateProjectiles(.55)");
 assert.equal(run('run.shots.length'),1);
 assert.equal(run("run.shots[0].kind==='echo'&&run.shots[0].target===echoNext"),true);
 assert.equal(run('echoNext.dead'),false);
 run('updateProjectiles(.55);updateProjectiles(.55)');
 assert.equal(run('run.kills'),2);
 assert.equal(run('!echoOther.dead&&!echoThird.dead'),true);
 assert.equal(run('run.castCount'),1);
});
check('şimşek iki hedefle sınırlı ve üçüncüye yankı yapmaz',()=>{
 run("startRun('endless');run.countdown=0;run.perks.chain++;const stormWave=Array.from({length:3},(_,i)=>{const o=spawnEnemy('LINE');o.z=180+i*80;return o});run.storm=100;useSkill('storm')");
 assert.equal(run('run.castQueue.length'),2);
 assert.equal(run('stormWave[0].targeted&&stormWave[1].targeted&&!stormWave[2].targeted'),true);
 run('updateCombatArt(.5);updateProjectiles(.6)');
 assert.equal(run('run.kills'),2);
 assert.equal(run('stormWave[2].dead'),false);
});
check('alev topu farklı şeritteki mührü patlatmaz',()=>{
 run("startRun('campaign');run.countdown=0;const emberMain=spawnEnemy('LINE');const emberNear=spawnEnemy('CIRCLE');const emberOtherLane=spawnEnemy('TRIANGLE');emberMain.z=100;emberNear.z=130;emberOtherLane.z=110;emberNear.lane=emberMain.lane;emberOtherLane.lane=emberMain.lane+1;run.fire=100;useSkill('fire');updateProjectiles(.9)");
 assert.equal(run('emberMain.dead&&emberNear.dead&&!emberOtherLane.dead'),true);
});
check('muhafızın aynı mührüne ikinci mermi yüklenmez',()=>{
 run("startRun('campaign',3);run.countdown=0;spawnBoss();triggerSpellHit(activeBoss.currentSeal);triggerSpellHit(activeBoss.currentSeal)");
 assert.equal(run('run.shots.length'),1);
 assert.equal(run('run.castCount'),1);
 run('updateProjectiles(.55)');
 assert.equal(run('activeBoss.phase'),1);
 assert.equal(run('activeBoss.targeted'),false);
});
check('talimde değiştirilen hedef eski mermiye puan vermez',()=>{
 run("startRun('practice');const practiceOld=obstacles[0];triggerSpellHit('LINE');obstacles=[];const practiceNew=spawnEnemy('CIRCLE');updateProjectiles(.55)");
 assert.equal(run('run.shots.length'),0);
 assert.equal(run('run.score'),0);
 assert.equal(run('practiceNew.dead'),false);
});
check('eski ayarda yavaşlama açık olsa da çizim temposu değiştirmez',()=>{
 const travel=drawing=>run(`startRun('campaign');run.countdown=0;profile.settings.slow=true;isDrawing=${drawing};update(.05);run.actor.walkClock`);
 assert.equal(travel(true),travel(false));
 const walking=run('run.actor.walkClock');
 run('paused=true;update(.05)');
 assert.equal(run('run.actor.walkClock'),walking);
});
check('üçgen başlangıç köşesi, çizim yönü ve küçük kapanış boşluğundan bağımsız tanınır',()=>{
 const variants=[
  [[145,20],[225,128],[60,110],[145,20]],
  [[145,20],[60,110],[225,128],[151,31]],
  [[62,105],[140,32],[157,44],[216,115],[79,106]],
  [[221,110],[147,20],[133,32],[56,101],[192,112]]
 ];
 for(const points of variants){
  run("startRun('practice');obstacles=[];spawnEnemy('TRIANGLE')");
  ctx.sample=points.map(([x,y])=>({x,y}));
  assert.equal(run('strokePoints=sample;allStrokes=[sample];processDrawing()'),'TRIANGLE');
  assert.equal(run('run.shots[0].target.rune'),'TRIANGLE');
 }
});
check('sonsuz ayinde sekizinci ve on altıncı mühürde bir muhafız gelir',()=>{
 run("startRun('endless');run.countdown=0;run.nextBoon=Infinity;run.kills=7;update(.05)");
 assert.equal(run('activeBoss'),null);
 run('run.kills=8;update(.05);const firstCheckpoint=activeBoss;run.hp=1;applyHit(activeBoss,99);update(2.5)');
 assert.equal(run('run.checkpoints'),1);
 assert.equal(run('run.hp'),2);
 assert.equal(run('run.finished'),false);
 assert.equal(run('activeBoss'),null);
 run('run.kills=15;update(.05)');
 assert.equal(run('activeBoss'),null);
 run('run.kills=16;update(.05)');
 assert.equal(run('activeBoss!==firstCheckpoint&&!!activeBoss'),true);
});
check('üçgen köprüye gider, çöküş duraklar ve tek seferde iki hasar verir',()=>{
 run("startRun('campaign',3);run.countdown=0;spawnBoss();const hpBeforeBridge=activeBoss.hp;const sealBeforeBridge=activeBoss.currentSeal");
 ctx.sample=[{x:140,y:20},{x:205,y:112},{x:62,y:112},{x:140,y:20}];
 assert.equal(run('strokePoints=sample;allStrokes=[sample];processDrawing()'),'TRIANGLE');
 assert.equal(run('run.shots[0].target===run.bridge'),true);
 assert.equal(run("triggerSpellHit('TRIANGLE')"),false);
 run('updateProjectiles(.55);paused=true;update(.8)');
 assert.equal(run('activeBoss.hp'),run('hpBeforeBridge'));
 run('paused=false;update(.55);update(.8)');
 assert.equal(run('activeBoss.hp'),run('hpBeforeBridge')-2);
 assert.equal(run('activeBoss.currentSeal'),run('sealBeforeBridge'));
 assert.equal(run("triggerSpellHit('TRIANGLE')"),false);
});
check('tamamlanan çizim ikinci rünün noktalarını kirletmez',()=>{
 run("startRun('practice');obstacles=[]");
 ctx.sample=stroke('LINE');
 assert.equal(run('strokePoints=sample;allStrokes=[sample];padVisible=strokePoints;processDrawing()'),'LINE');
 assert.equal(run('strokePoints.length+allStrokes.length'),0);
 assert.equal(run('padVisible===sample'),true);
});
function gestureLine(points,steps=10){
 const path=[];
 for(let i=1;i<points.length;i++){
  const [ax,ay]=points[i-1], [bx,by]=points[i];
  for(let j=0;j<steps;j++)path.push([ax+(bx-ax)*j/steps,ay+(by-ay)*j/steps]);
 }
 return [...path,points.at(-1)];
}
const gestureArc=(start,end)=>Array.from({length:35},(_,i)=>{
 const angle=start+(end-start)*i/34;
 return [.5+.5*Math.cos(angle),.5+.5*Math.sin(angle)];
});
const mobileGestures={
 LINE:[gestureLine([[0,.45],[.38,.49],[.75,.46],[1,.51]])],
 CIRCLE:[gestureArc(1,7.06)],
 TRIANGLE:[gestureLine([[.48,.03],[.73,.45],[1,.93],[.50,.96],[.04,.99],[.28,.56],[.46,.10]],5)],
 SQUARE:[gestureLine([[.53,.02],[.88,.02],[.97,.12],[1,.84],[.93,.97],[.15,1],[.04,.91],[.02,.15],[.11,.05],[.45,.02]],4)],
 V_SHAPE:[gestureLine([[.04,.04],[.27,.46],[.51,.97],[.71,.51],[.98,.06]],5)],
 Z_SHAPE:[gestureLine([[.02,.03],[.95,.07],[.79,.28],[.06,.94],[.98,.98]],5)],
 L_SHAPE:[gestureLine([[.06,.03],[.02,.53],[.06,.93],[.18,.98],[1,.95]],5)],
 SLASH:[gestureLine([[.06,.94],[.50,.46],[.98,.04]],7)],
 CRESCENT:[gestureArc(.32*Math.PI,1.66*Math.PI)],
 SERPENT:[gestureLine([[.9,.07],[.61,.01],[.26,.10],[.09,.24],[.22,.39],[.51,.49],[.83,.62],[.91,.78],[.77,.93],[.43,.98],[.08,.90]],4)],
 PLUS:[gestureLine([[.06,.51],[.51,.47],[.96,.50]],5),gestureLine([[.5,.03],[.53,.48],[.49,.96]],5)],
};
function dispatchGesture(points,id=1,{pointerType='touch',coalesced=false}={}){
 const send=(type,[x,y])=>{
  const event={clientX:x,clientY:y,pointerId:id,pointerType,button:type==='pointerdown'&&pointerType==='mouse'?0:-1,isPrimary:true,preventDefault:noop};
  if(coalesced&&type==='pointermove')event.getCoalescedEvents=()=>[{clientX:x-.2,clientY:y-.2}];
  const listener=type==='pointerdown'?element('drawCanvas').listeners[type]:windowEvents[type];
  listener(event);
 };
 send('pointerdown',points[0]);
 points.slice(1,-1).forEach(point=>send('pointermove',point));
 send('pointerup',points.at(-1));
}
for(const [key,paths] of Object.entries(mobileGestures))check('çizim alanından isabet · '+key,()=>{
 for(const phone of [[360,640],[414,896]]){
  for(const reverse of [false,true]){
   run("startRun('practice');profile.settings.assist=false;obstacles=[]");
   ctx.testRune=key;
   run('spawnEnemy(testRune)');
   const width=phone[0]-122, height=phone[1]<700?94:136;
   const shapeWidth=Math.min(width-24,key==='LINE'?180:key==='CIRCLE'?95:130);
   const shapeHeight=height-24;
   for(const path of paths){
    const points=path.map(([x,y],i)=>[35+x*shapeWidth+Math.sin(i*1.7)*1.3,12+y*shapeHeight+Math.cos(i*1.2)*1.1]);
    dispatchGesture(reverse?points.reverse():points,1,{pointerType:reverse?'mouse':'touch',coalesced:reverse});
   }
   advanceDrawTimers();
   assert.equal(run('run.shots.length'),1,`${key} ${phone} reverse=${reverse}`);
   assert.equal(run('run.shots[0].target.rune'),key);
   run('updateProjectiles(.55)');
   assert.equal(run('run.kills'),1);
   assert.match(element('recognizedBadge').textContent,/^✓/);
  }
 }
});
check('birbirinden ayrı hızlı çizgiler artı rününe dönüşmez',()=>{
 run("startRun('practice');obstacles=[];spawnEnemy('LINE');spawnEnemy('LINE')");
 dispatchGesture([[20,18],[76,18],[120,18]]);
 dispatchGesture([[32,59],[94,58],[145,58]]);
 advanceDrawTimers();
 assert.equal(run('run.shots.length'),2);
 assert.equal(run("run.shots.every(s=>s.target.rune==='LINE')"),true);
});
check('çizim sırasında boyut değişimi ve yakalanamayan dokunma isabeti engellemez',()=>{
 run("startRun('practice')");
 const pad=element('drawCanvas');
 pad.setPointerCapture=()=>{throw new Error('capture unavailable')};
 pad.listeners.pointerdown({clientX:35,clientY:50,pointerId:4,pointerType:'touch',button:-1,preventDefault:noop});
 windowEvents.pointermove({clientX:78,clientY:50,pointerId:4,preventDefault:noop});
 run('resize()');
 windowEvents.pointerup({clientX:135,clientY:51,pointerId:4});
 advanceDrawTimers();
 assert.equal(run('run.shots.length'),1);
 pad.setPointerCapture=noop;
});
check('rün tanınır fakat eşleşen hedef olmadığında büyü atılmaz',()=>{
 run("startRun('practice');obstacles=[];spawnEnemy('TRIANGLE')");
 dispatchGesture([[20,36],[80,36],[140,35]]);
 advanceDrawTimers();
 assert.equal(run('run.shots.length'),0);
 assert.match(element('recognizedBadge').textContent,/Rüzgâr kesisi · hedef yok/);
});
for(let digit=0;digit<=9;digit++)check('tek alanda çizilen cevap otomatik vurur '+digit,()=>{
 for(let variant=0;variant<3;variant++){
  run("startRun('math');run.countdown=0;obstacles=[]");
  ctx.requiredDigit=digit;
  run("constTarget=spawnEnemy();constTarget.mathAnswer=requiredDigit");
  const forms=run('DIGIT_FORMS['+digit+']');
  const paths=forms[variant%forms.length];
  for(const path of paths){
   const pts=gestureLine(path,7).map(([x,y],i)=>[55+x*95+Math.sin(i*.8)*1.2,20+y*100+Math.cos(i*.7)*1.1]);
   dispatchGesture(variant===2?pts.reverse():pts,1,{pointerType:'touch'});
  }
  assert.equal(run('run.shots.length'),0);
  advanceDrawTimers();
  assert.equal(run('run.shots.length'),1);
  run('updateProjectiles(.6)');
  assert.equal(run('run.kills'),1);
 }
});
check('üç seçenekte dört işlem tam sayı ve pozitif sonuç verir',()=>{
 for(let tier=0;tier<3;tier++){
  run("selectedMathDifficulty="+tier+";startRun('math')");
  assert.equal(run('mathTier()'),tier);
  for(let i=0;i<100;i++){
   run('run.spawned='+i);
   const question=run('generateMath()');
   const [a,op,b]=question.mathText.split(' ');
   const expected={'+':()=>+a+ +b,'−':()=>a-b,'×':()=>a*b,'÷':()=>a/b}[op]();
   assert.equal(question.mathAnswer,expected);
   assert.ok(Number.isInteger(expected)&&expected>=0&&expected<=999);
   if(tier===0)assert.ok(expected<=10);
  }
 }
});
check('tek alanda iki basamaklı cevap soldan sağa okunur',()=>{
 run("startRun('math');run.countdown=0;obstacles=[];const twoDigitTarget=spawnEnemy();twoDigitTarget.mathAnswer=12");
 for(const [slot,digit] of [1,2].entries()){
  for(const path of run('DIGIT_FORMS['+digit+'][0]'))dispatchGesture(gestureLine(path).map(([x,y])=>[30+slot*115+x*65,20+y*95]));
 }
 advanceDrawTimers();
 assert.equal(run('run.shots.length'),1);
 run('updateProjectiles(.6)');
 assert.equal(run('twoDigitTarget.dead'),true);
});
check('yanlış cevap ateşlenmez ve kolay düzey bekleyince can eksiltmez',()=>{
 run("selectedMathDifficulty=0;startRun('math');run.countdown=0;obstacles[0].mathAnswer=7");
 for(const path of run('DIGIT_FORMS[3][0]'))dispatchGesture(gestureLine(path).map(([x,y])=>[40+x*70,20+y*95]));
 advanceDrawTimers();
 assert.equal(run('run.shots.length'),0);
 assert.equal(run('run.mathDigits[0]'),3);
 run('obstacles[0].z=49;update(.05)');
 assert.equal(run('run.hp'),3);
 assert.ok(run('obstacles[0].z')>800);
 run('clearMathDigit()');
 for(const path of run('DIGIT_FORMS[7][0]'))dispatchGesture(gestureLine(path).map(([x,y])=>[40+x*70,20+y*95]));
 advanceDrawTimers();
 assert.equal(run('run.shots.length'),1);
});
check('duraklatma ve yeni oyun gecikmeli otomatik cevabı iptal eder',()=>{
 run("startRun('math');run.countdown=0;obstacles[0].mathAnswer=1");
 dispatchGesture([[80,25],[80,120]]);
 run('pauseGame()');
 advanceDrawTimers();
 assert.equal(run('run.shots.length'),0);
 run("startRun('campaign')");
 advanceDrawTimers();
 assert.equal(run('run.shots.length'),0);
});
check('seçilen zorluk koşu içinde kendiliğinden yükselmez',()=>{
 run("selectedMathDifficulty=0;startRun('math');run.kills=30");
 assert.equal(run('mathTier()'),0);
 run("selectedMathDifficulty=2;startRun('math')");
 assert.equal(run('mathTier()'),2);
});
const handwriting = {
 0:[[[.5,0],[.2,.08],[.03,.35],[0,.7],[.25,.97],[.7,1],[.97,.7],[1,.25],[.78,.04],[.5,0]]],
 1:[[[.12,.24],[.55,0],[.55,1]]],
 2:[[[.04,.18],[.18,.04],[.59,0],[.94,.16],[1,.3],[.8,.49],[.08,.92],[.02,1],[1,1]]],
 3:[[[.03,.03],[.55,0],[.94,.14],[1,.27],[.78,.43],[.2,.49],[.77,.52],[1,.72],[.95,.87],[.65,1],[.02,.98]]],
 4:[[[.65,0],[.02,.64],[1,.64]],[[.73,.1],[.73,1]]],
 5:[[[.98,.02],[.1,.02],[.04,.49],[.62,.44],[.94,.6],[.98,.84],[.66,1],[.05,.97]]],
 6:[[[.83,.02],[.51,.03],[.19,.25],[.04,.51],[0,.78],[.25,.98],[.61,1],[.95,.8],[1,.6],[.73,.45],[.38,.47],[.07,.69]]],
 7:[[[.03,.03],[.98,.03],[.38,1]]],
 8:[[[.5,.48],[.02,.22],[.18,.03],[.62,0],[.95,.13],[1,.3],[.02,.79],[.12,.97],[.7,1],[1,.82],[.95,.67],[.5,.48]]],
 9:[[[.9,.42],[.53,.49],[.1,.42],[0,.2],[.23,.02],[.65,0],[.98,.17],[1,.41],[.83,.7],[.48,.98]]],
};
const arcStroke=(cx,cy,rx,ry,start,end)=>Array.from({length:30},(_,i)=>{
 const t=start+(end-start)*i/29; return [cx+rx*Math.cos(t),cy+ry*Math.sin(t)];
});
const alternateDigits={
 0:[arcStroke(.5,.5,.5,.5,Math.PI*.3,Math.PI*2.3)],
 1:[[[.5,0],[.5,1]]],
 2:[[[0,.08],[.5,0],[1,.2],[1,.38],[0,1],[1,1]]],
 3:[arcStroke(.1,.25,.85,.25,-Math.PI/2,Math.PI/2),arcStroke(.1,.75,.85,.25,-Math.PI/2,Math.PI/2)],
 4:[[[0,0],[0,.6],[1,.6]],[[.7,0],[.7,1]]],
 5:[[[.1,0],[.1,.5],[.6,.45],[1,.65],[1,.85],[.6,1],[0,.95]],[[.1,0],[1,0]]],
 6:[[[1,0],[.5,.1],[.05,.55],[0,.8],[.35,1],[.8,.94],[1,.65],[.7,.45],[.3,.5],[.05,.65]]],
 7:[[[0,0],[1,0],[.3,1]],[[.22,.5],[.78,.5]]],
 8:[arcStroke(.5,.25,.43,.25,Math.PI*.5,Math.PI*2.5),arcStroke(.5,.75,.5,.25,-Math.PI*.5,Math.PI*1.5)],
 9:[arcStroke(.5,.26,.5,.26,0,Math.PI*2),[[1,.25],[.8,.7],[.45,1]]],
};
check('bütün mümkün cevaplar farklı el yazılarıyla okunur',()=>{
 const answers=new Set();
 for(const tier of run('MATH_TIERS')){
  for(let a=1;a<=Math.floor(tier.limit/2);a++)for(let b=1;b<=Math.floor(tier.limit/2);b++)answers.add(a+b);
  for(let a=1;a<=tier.limit;a++)for(let b=0;b<=a;b++)answers.add(a-b);
  for(let a=1;a<=tier.factor;a++)for(let b=1;b<=tier.factor;b++){answers.add(a*b);answers.add(a);}
 }
 let cases=0;
 for(const value of [...answers].sort((a,b)=>a-b)){
  for(const fixture of [handwriting,alternateDigits]){
   for(const [width,height,jitter,reverse] of [[30,45,0,false],[60,90,1,false],[82,115,1.5,true]]){
    const strokes=[];
    [...String(value)].forEach((digit,index)=>{
     for(const points of fixture[digit]){
      const path=gestureLine(points,4).map(([x,y],i)=>({
       x:20+index*(width+18)+x*width+Math.sin(i*.73)*jitter+y*3,
       y:10+y*height+Math.cos(i*.91)*jitter,
      }));
      strokes.push(reverse?path.reverse():path);
     }
    });
    ctx.auditInk=strokes;
    const found=run('recognizeMathInk(auditInk)');
    assert.equal(found.map(x=>x===null?'?':x).join(''),String(value),'answer='+value+' size='+width+' reverse='+reverse);
    run("startRun('math');run.countdown=0;obstacles[0].mathAnswer="+value);
    for(const path of strokes)dispatchGesture(path.map(point=>[point.x,point.y]),1,{pointerType:'touch'});
    advanceDrawTimers();
    assert.equal(run('run.shots.length'),1,'automatic shot for '+value);
    run('updateProjectiles(.6)');
    assert.equal(run('run.kills'),1,'hit for '+value);
    cases++;
   }
  }
 }
 console.log('Validated '+answers.size+' distinct answers in '+cases+' handwriting cases.');
});
check('anlaşılmayan yazı yanlış matematik mesajı vermez',()=>{
 run("startRun('math');run.countdown=0;obstacles[0].mathAnswer=5;run.mathDigits=[null];submitMathAnswer()");
 assert.match(element('recognizedBadge').textContent,/Yazını tam okuyamadım/);
 assert.equal(run('run.shots.length'),0);
 run('run.mathDigits=[999];submitMathAnswer()');
 assert.match(element('recognizedBadge').textContent,/Ben 999 okudum/);
 assert.equal(run('run.hp'),3);
});
check('tüm işlem ve operand birleşimleri doğru soru üretir',()=>{
 const tiers=run('MATH_TIERS');
 run('savedMathRandom=Math.random;Math.random=()=>auditRandom.shift()');
 let generated=0;
 try{
 for(let tier=0;tier<tiers.length;tier++){
  run('selectedMathDifficulty='+tier+";startRun('practice');run.mode='math';run.mathDifficulty="+tier);
  const config=tiers[tier];
  for(let op=0;op<4;op++){
   const firstMax=op===0?Math.floor(config.limit/2):op===1?config.limit:config.factor;
   for(let a=1;a<=firstMax;a++){
    const secondMax=op===1?a:firstMax;
    for(let b=op===1?0:1;b<=secondMax;b++){
     ctx.auditRandom=[(a-.5)/firstMax,op===1?(b+.5)/(a+1):(b-.5)/secondMax];
     run('run.spawned='+ (op+1));
     const question=run('generateMath()');
     const expected=op===0?a+b:op===1?a-b:op===2?a*b:b;
     assert.equal(question.mathAnswer,expected);
     const operands=question.mathText.split(' ');
     assert.equal(Number(operands[0]),op===3?a*b:a);
     assert.equal(Number(operands[2]),op===3?a:b);
     generated++;
    }
   }
  }
 }
 }finally{run('Math.random=savedMathRandom');}
 console.log('Validated '+generated+' operation and operand combinations.');
});
console.log('All '+checks+' behavioral checks passed.');
