'use strict';
// Original rendered spell SFX: shaped air/noise, energy transients and short dark reflections.
const MAGIC_SFX={castA:'assets/sfx/cast-a.wav',castB:'assets/sfx/cast-b.wav',impact:'assets/sfx/impact.wav',fire:'assets/sfx/fire.wav',fireImpact:'assets/sfx/fire-impact.wav',stormCharge:'assets/sfx/storm-charge.wav',stormImpact:'assets/sfx/storm-impact.wav',hurt:'assets/sfx/hurt.wav',tower:'assets/sfx/tower.wav',victory:'assets/sfx/victory.wav',boss:'assets/sfx/boss.wav',ready:'assets/sfx/ready.wav'};
const sfxData=new Map(),sfxBuffers=new Map(),sfxVoices=new Set(),sfxLast=new Map();
let sfxMaster=null,sfxLimiter=null,castVariant=0;
function audioGraph(){if(sfxMaster)return;sfxMaster=audioCtx.createGain();sfxMaster.gain.value=.7;sfxLimiter=audioCtx.createDynamicsCompressor();sfxLimiter.threshold.value=-15;sfxLimiter.knee.value=14;sfxLimiter.ratio.value=5;sfxLimiter.attack.value=.003;sfxLimiter.release.value=.14;sfxMaster.connect(sfxLimiter);sfxLimiter.connect(audioCtx.destination);}
function sound(kind='cast',element='arcane'){
 if(!profile.settings.sound)return;
 const name=kind==='cast'?(castVariant++%2?'castB':'castA'):kind==='thunder'?'stormCharge':kind;
 const url=MAGIC_SFX[name];if(!url)return;
 const now=performance.now();if(now-(sfxLast.get(name)??-1000)<(name==='stormImpact'?45:name==='impact'?35:20))return;sfxLast.set(name,now);
 try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();audioGraph();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
  if(!sfxData.has(name))sfxData.set(name,fetch(url).then(r=>{if(!r.ok)throw Error('SFX not available');return r.arrayBuffer();}));
  const requested=now;
  Promise.resolve(sfxBuffers.get(name)||sfxData.get(name).then(async bytes=>{if(sfxBuffers.has(name))return sfxBuffers.get(name);const decoded=await audioCtx.decodeAudioData(bytes.slice(0));sfxBuffers.set(name,decoded);return decoded;})).then(buffer=>{
   // Do not play a stale network-delayed sound or a sound after the player paused/left.
   if(!profile.settings.sound||performance.now()-requested>650||paused&&playing)return;
   if(sfxVoices.size>=12){const oldest=sfxVoices.values().next().value;try{oldest.stop();}catch{}sfxVoices.delete(oldest);}
   const voice=audioCtx.createBufferSource(),gain=audioCtx.createGain();voice.buffer=buffer;
   const pitches={fire:.9,storm:1.08,frost:1.06,earth:.86,arcane:1};voice.playbackRate.value=kind==='cast'?(pitches[element]||1)*(1+(Math.random()-.5)*.035):1;
   gain.gain.value=name==='impact'?.7:name==='stormImpact'?.78:name==='fireImpact'?.8:name==='tower'?.65:1;
   voice.connect(gain);gain.connect(sfxMaster);sfxVoices.add(voice);voice.onended=()=>{sfxVoices.delete(voice);voice.disconnect();gain.disconnect();};voice.start();
  }).catch(()=>{sfxData.delete(name);if(!profile.settings.sound||paused&&playing)return;
   // Direct file opens may disallow fetch; HTMLAudio can still play the packaged WAV.
   if(typeof Audio==='undefined')return;const voice=new Audio(url);voice.volume=.42;voice.play().catch(()=>{});
  });
 }catch{}
}
// Warm the sample bytes during loading. AudioContext is created only from a user action.
if(typeof fetch==='function'&&location.protocol!=='file:')for(const [name,url]of Object.entries(MAGIC_SFX)){const promise=fetch(url).then(r=>{if(!r.ok)throw Error('SFX not available');return r.arrayBuffer();});sfxData.set(name,promise);promise.catch(()=>sfxData.delete(name));}
