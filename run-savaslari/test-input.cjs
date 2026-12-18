const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const noop=()=>{};
const context2d=new Proxy({setTransform:noop,createLinearGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]||noop});
const elements=new Map();
const windowEvents={};
const drawTimers=new Map();
let timerId=0,fakeNow=0;
function advanceTime(ms){
 const end=fakeNow+ms;let ticks=0;
 while(true){
  const next=[...drawTimers].filter(([,t])=>t.due<=end).sort((a,b)=>a[1].due-b[1].due)[0];
  if(!next)break;if(++ticks>10000)throw Error('timer loop');
  fakeNow=next[1].due;drawTimers.delete(next[0]);next[1].callback();
 }
 fakeNow=end;
}

function element(id){if(!elements.has(id))elements.set(id,{hidden:true,textContent:'',innerHTML:'',style:{},dataset:{},classList:{add:noop,remove:noop,toggle:noop},getContext:()=>context2d,getBoundingClientRect:()=>({left:0,top:0,width:400,height:400}),listeners:{},addEventListener(type,listener){this.listeners[type]=listener;},setPointerCapture:noop,querySelector:()=>({focus:noop,innerHTML:''}),querySelectorAll:()=>[],setAttribute:noop,focus(){ctx.document.activeElement=this;},blur(){if(ctx.document.activeElement===this)ctx.document.activeElement=element("active");}});return elements.get(id);}
const events={};const ctx={console,structuredClone,crypto:require('node:crypto').webcrypto,performance:{now:()=>fakeNow},setTimeout:(callback,delay=0)=>{drawTimers.set(++timerId,{callback,due:fakeNow+delay});return timerId;},clearTimeout:id=>drawTimers.delete(id),requestAnimationFrame:noop,ResizeObserver:class{observe(){}},matchMedia:()=>({matches:false}),Image:class{constructor(){this.complete=false;this.naturalWidth=0;}},devicePixelRatio:1,navigator:{},location:{protocol:'file:'},localStorage:{getItem:()=>null,setItem:noop},document:{getElementById:element,querySelectorAll:()=>[],querySelector:()=>element('qs'),addEventListener:(k,f)=>events[k]=f,activeElement:element('active'),body:{dataset:{app:'magic'},classList:{add:noop,remove:noop,toggle:noop}}},addEventListener:(type,listener)=>{windowEvents[type]=listener;}};ctx.window=ctx;ctx.window.scrollTo=noop;vm.createContext(ctx);for(const f of ['game.js','install.js','scoring.js','sound-effects.js','legacy-core.js','math-run.js','loadout.js','art-vfx.js','loadout-combat.js','defense.js','commerce.js','storefront.js','sanctuary.js','ui.js'])vm.runInContext(fs.readFileSync(__dirname+'/dist/'+f,'utf8'),ctx,{filename:f});
const run=s=>vm.runInContext(s,ctx);let checks=0;const check=(name,f)=>{f();checks++;console.log('PASS '+name)};
function stroke(points,id=1){
 const send=(type,p)=>{const listener=type==='pointerdown'?element('drawCanvas').listeners.pointerdown:windowEvents[type];listener({clientX:p[0],clientY:p[1],pointerId:id,pointerType:'touch',button:0,isPrimary:true,preventDefault:noop});};
 send('pointerdown',points[0]);
 for(let i=1;i<points.length;i++)for(let j=1;j<=6;j++)send('pointermove',[points[i-1][0]+(points[i][0]-points[i-1][0])*j/6,points[i-1][1]+(points[i][1]-points[i-1][1])*j/6]);
 send('pointerup',points.at(-1));
}
function fresh(value){ctx.answer=value;run("startRun('math');run.countdown=0;obstacles[0].mathAnswer=answer");}
function digit(n,slot,gap=2){for(const path of run('DIGIT_FORMS['+n+'][0]')){stroke(path.map(([x,y])=>[20+slot*(50+gap)+50*x,15+90*y]));advanceTime(100);}}
check('ilk rakamdan sonra 8 saniye beklemek çizimi silmez',()=>{
 fresh(12);digit(1,0);advanceTime(8000);assert.equal(run('run.mathInk.length'),1);assert.equal(run('run.shots.length'),0);assert.deepEqual(Array.from(run('run.mathDigits')),[1]);digit(2,1);advanceTime(600);assert.equal(run('run.shots.length'),1);run('updateProjectiles(.6)');assert.equal(run('run.kills'),1);
});
check('90 iki basamaklı cevap, dört aralık ve gerçek rakam beklemeleriyle tamamlanır',()=>{
 let total=0;
 for(let value=10;value<=99;value++)for(const gap of [0,2,6,18]){
  fresh(value);
  const ds=[...String(value)].map(Number);
  digit(ds[0],0,gap);advanceTime(2000);
  assert.equal(run('run.shots.length'),0,'early submit '+value);assert.ok(run('run.mathInk.length')>0,'lost first digit '+value);
  digit(ds[1],1,gap);advanceTime(800);
  assert.equal(run('run.shots.length'),1,'answer='+value+' gap='+gap+' got='+run('JSON.stringify(run.mathDigits)'));
  run('updateProjectiles(.6)');assert.equal(run('run.kills'),1);total++;
 }
 console.log('Validated '+total+' slow two-digit attempts, including touching digits.');
});
check('üç basamaklı cevap rakamlar arasında 4 saniye bekleyebilir',()=>{
 for(const answer of [100,108,120,121,132,144]){
  fresh(answer);for(const [i,n]of [...String(answer)].entries()){digit(Number(n),i,2);advanceTime(i<2?4000:700);}
  assert.equal(run('run.shots.length'),1,'answer '+answer);run('updateProjectiles(.6)');assert.equal(run('run.kills'),1);
 }
});
check('tüm rakamlar açık çizim durumunda ve küçük ölçeklerde tanınır',()=>{
 for(let n=0;n<=9;n++)for(const scale of [.5,1]){
  fresh(n);for(const points of run('DIGIT_FORMS['+n+'][0]'))stroke(points.map(([x,y])=>[40+x*60*scale,10+y*90*scale]));advanceTime(700);assert.equal(run('run.shots.length'),1,'digit '+n+' scale '+scale);
 }
});
check('zor düzeyde yazarken süre dolması soruyu veya mürekkebi silmez',()=>{
 run('selectedMathDifficulty=2');fresh(12);digit(1,0);advanceTime(2000);const text=run('obstacles[0].mathText');run('obstacles[0].z=49;update(.1)');assert.equal(run('run.mathInk.length'),1);assert.equal(run('obstacles[0].mathText'),text);assert.equal(run('run.hp'),3);digit(2,1);advanceTime(700);assert.equal(run('run.shots.length'),1);
});
check('yanlış okuma matematik yanlışı olarak sunulmaz ve yazı korunur',()=>{
 fresh(28);digit(2,0);advanceTime(1500);digit(3,1);advanceTime(700);assert.equal(run('run.shots.length'),0);assert.ok(run('run.mathInk.length')>0);assert.match(element('recognizedBadge').textContent,/Ben 23 okudum/);
});
check('son çizgiyi geri alıp kalan cevabı kaybetmeden düzeltilebilir',()=>{
 fresh(28);digit(2,0);digit(3,1);advanceTime(700);run('undoMathStroke()');assert.equal(run('run.mathInk.length'),1);digit(8,1);advanceTime(700);assert.equal(run('run.shots.length'),1);
});
check('dokunma iptali önceki rakamı korur',()=>{
 fresh(12);digit(1,0);advanceTime(1500);element('drawCanvas').listeners.pointerdown({clientX:110,clientY:20,pointerId:7,pointerType:'touch',isPrimary:true,button:0,preventDefault:noop});windowEvents.pointermove({clientX:120,clientY:25,pointerId:7,preventDefault:noop});windowEvents.pointercancel({pointerId:7});assert.ok(run('run.mathInk.length')>=1);assert.equal(run('run.shots.length'),0);
});
check('boyut değişimi mürekkebi yeni yüzeye taşır, aynı ölçü tuvali sıfırlamaz',()=>{
 fresh(12);digit(1,0);advanceTime(1000);run('PW=PH=400');const before=run('run.mathInk[0][0].x');const pad=element('drawCanvas'),old=pad.getBoundingClientRect;
 pad.getBoundingClientRect=()=>({left:0,top:0,width:200,height:200});run('resize()');assert.equal(run('run.mathInk[0][0].x'),before*.5);const revision=run('run.mathInkRevision');run('resize()');assert.equal(run('run.mathInkRevision'),revision);pad.getBoundingClientRect=old;
});
check('eğik ve farklı oranlı geometrik rünler doğru hedefe gider',()=>{
 const forms={TRIANGLE:[[.5,0],[1,1],[0,1],[.5,0]],SQUARE:[[0,0],[1,0],[1,1],[0,1],[0,0]],V_SHAPE:[[0,0],[.5,1],[1,0]]};
 for(const [key,points]of Object.entries(forms))for(const deg of [-22,-12,0,12,22])for(const aspect of [.7,1,1.3]){
  ctx.key=key;run("startRun('practice');obstacles=[];spawnEnemy(key)");const a=deg*Math.PI/180;
  stroke(points.map(([x,y])=>[140+(x*Math.cos(a)-y*Math.sin(a))*80*aspect,60+(x*Math.sin(a)+y*Math.cos(a))*90]));advanceTime(1300);
  assert.equal(run('run.shots.length'),1,key+' rotation='+deg+' aspect='+aspect);assert.equal(run('run.shots[0].target.rune'),key);
 }
});
check('birkaç harekette tamamlanan üçgen ve artı çalışır',()=>{
 run("startRun('practice');obstacles=[];spawnEnemy('TRIANGLE')");
 stroke([[140,30],[220,170]]);advanceTime(150);stroke([[220,170],[60,170]]);advanceTime(150);stroke([[60,170],[140,30]]);advanceTime(1300);assert.equal(run('run.shots.length'),1);
 run("startRun('practice');obstacles=[];spawnEnemy('PLUS')");stroke([[60,100],[220,100]]);advanceTime(150);stroke([[140,30],[140,180]]);advanceTime(700);assert.equal(run('run.shots.length'),1);
});
check('başta sıfır bulunan doğru değer de kabul edilir',()=>{
 fresh(3);digit(0,0);advanceTime(1000);assert.equal(run('run.shots.length'),0);digit(3,1);advanceTime(700);assert.equal(run('run.shots.length'),1);
});
check('okunamayan ilk rakamda bile erken uyarı çıkmaz ve çizim korunur',()=>{
 fresh(12);
 const ink=[[60,100],[150,104]];
 stroke(ink);
 advanceTime(3000);
 assert.equal(run('run.mathInk.length'),1);
 assert.deepEqual(Array.from(run('run.mathDigits')),[null]);
 assert.equal(element('recognizedBadge').textContent,'Sonraki rakamı yanına yaz');
 assert.equal(run('run.shots.length'),0);
 assert.ok(!fs.readFileSync(__dirname+'/dist/index.html','utf8').includes('mathReadHelp'));
});
check('klavye çok basamaklı cevabı bekler, yanlışta açık kalır ve doğru cevapta kapanır',()=>{
 for(const answer of [5,12,144]){
  fresh(answer);
  element('mathKeyboardOpen').listeners.click();
  const input=element('mathKeyboardInput'),dialog=element('mathKeyboard');
  assert.equal(ctx.document.activeElement,element('mathKeyboardClose'));
  assert.equal(dialog.hidden,false);
  const text=String(answer);
  const tap=key=>element('mathKeyboardKeys').listeners.click({target:{closest:()=>({dataset:{mathKey:key}})}});
  const type=value=>{while(input.value)tap('Backspace');for(const key of value)tap(key);};
  if(text.length>1){
   type(text.slice(0,-1));
   advanceTime(5000);
   assert.equal(dialog.hidden,false);
   assert.equal(run('run.shots.length'),0);
   assert.equal(element('mathKeyboardStatus').textContent,'Cevabını yaz');
  }
  type('9'.repeat(text.length));
  assert.equal(dialog.hidden,false);
  assert.equal(element('mathKeyboardStatus').textContent,'Bir daha dene');
  assert.equal(run('run.hp'),3);
  assert.equal(run('run.shots.length'),0);
  type(text);
  assert.equal(dialog.hidden,true);
  assert.notEqual(ctx.document.activeElement,input);
  assert.equal(run('run.shots.length'),1);
  tap('5');
  assert.equal(run('run.shots.length'),1);
  run('updateProjectiles(.6)');
  assert.equal(run('run.kills'),1);
 }
});
check('klavyeyi açarken soru bekler, çizime dönünce eski mürekkep korunur',()=>{
 run('selectedMathDifficulty=2');fresh(12);digit(1,0);advanceTime(700);
 const question=run('currentMathTarget()');
 element('mathKeyboardOpen').listeners.click();
 run('update(200)');
 assert.equal(run('currentMathTarget()'),question);
 assert.equal(run('run.hp'),3);
 element('mathKeyboardClose').listeners.click();
 assert.equal(element('mathKeyboard').hidden,true);
 assert.equal(run('run.mathInk.length'),1);
 digit(2,1);advanceTime(700);
 assert.equal(run('run.shots.length'),1);
});
check('duraklatma ve yeni moda geçiş klavyeyi kapatır, eski giriş büyü atmaz',()=>{
 fresh(5);element('mathKeyboardOpen').listeners.click();
 run('pauseGame()');
 assert.equal(element('mathKeyboard').hidden,true);
 run('paused=false');
 element('mathKeyboardOpen').listeners.click();
 run("startRun('practice')");
 assert.equal(element('mathKeyboard').hidden,true);
 run("enterMathKey('5')");
 assert.equal(run('run.shots.length'),0);
});
console.log('All '+checks+' timed and adversarial input checks passed.');
