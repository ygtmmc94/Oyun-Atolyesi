const fs=require('node:fs'),assert=require('node:assert/strict');
for(const app of ['magic','math']){
const entry=app==='magic'?'oyna':'ogren';
const html=fs.readFileSync(__dirname+'/dist/'+entry+'/index.html','utf8');
assert.ok(html.includes('data-app="'+app+'"'));
const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
assert.ok(scripts.length>=9);assert.ok(!/<script src=|<link rel="stylesheet"|(?:src|href)="assets\//.test(html));
let source=fs.readFileSync(__dirname+'/test-game.cjs','utf8').split("check('sefer hedefleri")[0];
const oldLoop="for(const f of ['game.js','install.js','scoring.js','sound-effects.js','legacy-core.js','math-run.js','loadout.js','art-vfx.js','loadout-combat.js','defense.js','commerce.js','storefront.js','sanctuary.js','ui.js'])vm.runInContext(fs.readFileSync(__dirname+'/dist/'+f,'utf8'),ctx,{filename:f});";
assert.ok(source.includes(oldLoop));
source=source.replace("dataset:{app:'magic'}","dataset:{app:'"+app+"'}");
source=source.replace(oldLoop,`if(legacy)vm.runInContext("delete Array.prototype.at;delete Array.prototype.flat;delete Array.prototype.flatMap;Object.fromEntries=undefined;ResizeObserver=undefined;CanvasRenderingContext2D=function(){};",ctx);for(const script of mobileScripts)vm.runInContext(script,ctx);`);
for(const legacy of [false,true]){
 const harness=new Function('require','__dirname','mobileScripts','legacy',source+';return {run,ctx,events,element,windowEvents,advanceDrawTimers};');
 const {run,ctx,events,element,windowEvents,advanceDrawTimers}=harness(require,__dirname,scripts,legacy);
 assert.equal(run('runWebReady'),true,'menu boot in '+(legacy?'legacy':'modern')+' environment');
 if(legacy){assert.equal(run('typeof Array.prototype.at'), 'function');assert.equal(run('typeof CanvasRenderingContext2D.prototype.roundRect'),'function');}
 for(const mode of (app==='math'?['math']:['campaign','math','tower','practice'])){ctx.mobileMode=mode;run('startRun(mobileMode);renderScene()');assert.equal(run('run.mode'),mode);}
 run("startRun('math');run.countdown=0;obstacles[0].mathAnswer=11");
 if(legacy){
  ctx.document.createEvent=()=>({preventDefault(){},initEvent(type){this.type=type;}});
  const target=element('drawCanvas');target.dispatchEvent=e=>{const fn=target.listeners[e.type]||windowEvents[e.type];if(fn)fn(e);};
  const send=(kind,x,y)=>events[kind]({target,changedTouches:[{clientX:x,clientY:y,identifier:3}],preventDefault(){}});
  for(const x of [70,160]){send('touchstart',x,50);send('touchmove',x,90);send('touchend',x,150);advanceDrawTimers();}
 }else{
  run('pressKeypad(1);pressKeypad(1);submitMathAnswer()');
 }
 assert.equal(run('run.shots.length'),1);run('updateProjectiles(.6)');assert.equal(run('run.kills'),1);
 console.log('PASS '+(legacy?'legacy touch-only':'modern')+' '+app+' browser: bundled boot, supported modes and two-digit answer.');
}
const manifest=JSON.parse(fs.readFileSync(__dirname+'/dist/'+entry+'/manifest.webmanifest'));
for(const icon of manifest.icons)assert.ok(fs.existsSync(__dirname+'/dist/'+entry+'/'+icon.src));
console.log('PASS complete portable web package; no external game code, art or sound dependencies.');

}
