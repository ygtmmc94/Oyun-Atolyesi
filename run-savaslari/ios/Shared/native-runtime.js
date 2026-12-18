'use strict';
// This file replaces the PWA installer only in bundled iOS builds.
window.RuneIOS = Object.freeze({version:'0.9.6',offline:true});
function runeIOSPost(message){window.webkit?.messageHandlers?.runeApp?.postMessage(message);}
function phoneStandalone(){return true;}
function phoneAppPath(){return document.body.dataset.app==='math'?'/ogren/':'/oyna/';}
function phoneInstallLink(){return '';}
function phoneOfflineText(){return 'Çevrimdışı oyun · Uygulamada hazır';}
function phoneInstallHTML(){return '';}
function refreshPhoneOfflineStatus(){}
async function checkPhoneOfflineReady(){return true;}
function showPhoneInstall(){showModal('<span class="eyebrow">IPHONE UYGULAMASI</span><h2 id="modalTitle">Oyun cihazında hazır</h2><p>İnternet olmadan oynayabilirsin. İlerlemen bu uygulamada saklanır.</p><div class="modalactions"><button class="primary" data-action="close">Oyuna dön</button></div>');}
async function copyPhoneInstallLink(){showPhoneInstall();}
async function promptPhoneInstall(){showPhoneInstall();}
function setPhonePlayMode(active){
 document.documentElement?.classList.toggle('game-active',active);
 runeIOSPost({kind:'playing',active:!!active});
}
function phoneInstallBoot(){
 const ready=()=>runeIOSPost({kind:window.runWebReady===true?'ready':'failed'});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});
 else ready();
}
function runeIOSSuspend(){
 if(typeof persist==='function')persist();
 if(typeof playing!=='undefined'&&playing&&run&&!run.finished&&!paused)pauseGame();
 if(typeof stopAllSfx==='function')stopAllSfx();
 // Resume stays an explicit tap, including after an interruption.
 runeIOSPost({kind:'playing',active:false});
}
// Resuming also restores native scroll/idle/gesture handling.
document.addEventListener('click',event=>{
 queueMicrotask(()=>{
  if(typeof playing!=='undefined'&&playing&&run&&!run.finished&&!paused)setPhonePlayMode(true);
 });
});
// Real ads and payments remain disabled. No local fake purchase/reward is issued.
window.RuneNative=Object.freeze({request(raw){
 const request=JSON.parse(raw),status={platform:'ios',adsAvailable:false,billingAvailable:false,testMode:false};
 let response={id:request.id};
 if(request.method==='status'||request.method==='audience')response.result=status;
 else if(request.method==='catalog')response.result={products:[]};
 else response.error={code:'unavailable',message:'Bu iPhone sürümünde reklam ve gerçek ödeme kapalı.'};
 queueMicrotask(()=>window.RuneCommerce?.receive(response));
}});
