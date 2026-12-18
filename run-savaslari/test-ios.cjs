'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),crypto=require('node:crypto');
let checks=0;
async function check(name,fn){await fn();checks++;console.log('PASS '+name);}
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
function harness(flavor){
 const html=fs.readFileSync(path.join(__dirname,'ios',flavor,'Game/index.html'),'utf8');
 const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
 let source=fs.readFileSync(path.join(__dirname,'test-game.cjs'),'utf8').split("check('sefer hedefleri")[0];
 const loop="for(const f of ['game.js','install.js','scoring.js','sound-effects.js','legacy-core.js','math-run.js','loadout.js','art-vfx.js','loadout-combat.js','defense.js','commerce.js','storefront.js','sanctuary.js','ui.js'])vm.runInContext(fs.readFileSync(__dirname+'/dist/'+f,'utf8'),ctx,{filename:f});";
 assert.ok(source.includes(loop),'baseline test harness script loop');
 source=source.replace("dataset:{app:'magic'}","dataset:{app:'"+(flavor==='Kids'?'math':'magic')+"'}");
 source=source.replace('addEventListener:(k,f)=>events[k]=f','addEventListener:(k,f)=>{(documentListeners[k]??=[]).push(f);events[k]=f;}');
 source='const documentListeners={};'+source;
 source=source.replace(loop,`ctx.queueMicrotask=queueMicrotask;ctx.document.readyState='loading';ctx.document.documentElement={classList:{toggle:noop}};ctx.webkit={messageHandlers:{runeApp:{postMessage:value=>nativeMessages.push(value)}}};for(const script of mobileScripts)vm.runInContext(script,ctx);`);
 const messages=[];
 const h=new Function('require','__dirname','mobileScripts','nativeMessages',source+';return {run,ctx,element,events,windowEvents,advanceDrawTimers,documentListeners};')(require,__dirname,scripts,messages);
 return {...h,html,messages,send(type,event){for(const fn of h.documentListeners[type]||[])fn(event);}};
}
function drawOne(h,x,pointerId){
 const e=(x,y)=>({clientX:x,clientY:y,pointerId,preventDefault(){}});
 h.element('drawCanvas').listeners.pointerdown(e(x,50));
 for(let y=60;y<=150;y+=10)h.windowEvents.pointermove(e(x,y));
 h.windowEvents.pointerup(e(x,150));
 h.advanceDrawTimers();
}
(async()=>{
 for(const flavor of ['Magic','Kids']){
  let h;
  await check(flavor+' bundled app boots offline without PWA installer or remote assets',async()=>{
   h=harness(flavor);await flush();
   assert.equal(h.run('runWebReady'),true);
   h.send('DOMContentLoaded',{});
   assert.ok(h.messages.some(m=>m.kind==='ready'));
   assert.equal(h.run('phoneInstallHTML()'),'');
   assert.equal(h.run('phoneStandalone()'),true);
   assert.ok(!h.html.includes('serviceWorker.register'));
   assert.ok(!/<script src=|<link rel="stylesheet"|(?:src|href)="assets\//.test(h.html));
   assert.ok(h.html.includes('Content-Security-Policy'));
   assert.ok(h.html.includes("connect-src data:"));
  });
  await check(flavor+' gameplay mode reaches native gesture and scrolling controls',()=>{
   for(const mode of (flavor==='Kids'?['math']:['campaign','endless','tower','math','practice'])){
    h.ctx.testMode=mode;h.run('startRun(testMode);renderScene()');
    assert.equal(h.run('run.mode'),mode);
    assert.equal(h.messages.at(-1).active,true);
    h.run('leaveRun()');assert.equal(h.messages.at(-1).active,false);
   }
  });
  await check(flavor+' handwritten two-digit answer survives native background pause and auto-casts',async()=>{
   h.run("startRun('math');run.countdown=0;obstacles[0].mathAnswer=11");
   drawOne(h,70,1);
   assert.equal(h.run('run.shots.length'),0);
   const ink=h.run('JSON.stringify(run.mathInk)');assert.notEqual(ink,'[]');
   h.run('runeIOSSuspend()');assert.equal(h.run('paused'),true);
   assert.equal(h.run('JSON.stringify(run.mathInk)'),ink);
   assert.equal(h.messages.at(-1).active,false);
   // Same resume state transition as the game's delegated click handler.
   h.run('hideModal();paused=false;if(run.mathInk.length)queueMathRecognition()');
   const listener=h.documentListeners.click[0];listener({target:{closest:()=>({})}});await flush();
   assert.equal(h.messages.at(-1).active,true);
   drawOne(h,160,2);
   assert.equal(h.run('run.shots.length'),1);
   h.run('updateProjectiles(.6)');assert.equal(h.run('run.kills'),1);
  });
  await check(flavor+' native stub denies unconfigured payment and advertising rewards',async()=>{
   const status=await h.run("nativeCall('status')");assert.equal(status.platform,'ios');
   assert.equal(status.billingAvailable,false);assert.equal(status.adsAvailable,false);
   const before=h.run('profile.gold');
   for(const method of ['purchase','restore','reward'])await assert.rejects(h.run("nativeCall('"+method+"',{sku:'staff_astral',placement:'result_double'})"),/kapalı/);
   assert.equal(h.run('profile.gold'),before);
   assert.equal(h.run("profile.staffOwned.includes('astral')"),flavor==='Kids');
  });
  await check(flavor+' snapshot matches the audited embedded game',()=>{
   const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'ios/bundle-manifest.json')));
   const record=manifest.apps.find(app=>app.flavor===flavor);
   assert.equal(record.sha256,crypto.createHash('sha256').update(h.html).digest('hex'));
   assert.equal(record.bytes,Buffer.byteLength(h.html));
  });
 }
 console.log('All '+checks+' iOS bundle integration checks passed. Native compilation and physical iPhone testing are separate checks.');
})().catch(e=>{console.error(e);process.exitCode=1;});
