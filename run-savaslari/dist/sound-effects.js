'use strict';
// Original elemental sound bank, rendered by scripts/render-magic-audio.cjs.
const MAGIC_SFX={"boss-awaken":"assets/sfx-v095/boss-awaken.wav","boss-release":"assets/sfx-v095/boss-release.wav","cast-astral-a":"assets/sfx-v095/cast-astral-a.wav","cast-astral-b":"assets/sfx-v095/cast-astral-b.wav","cast-bloom-a":"assets/sfx-v095/cast-bloom-a.wav","cast-bloom-b":"assets/sfx-v095/cast-bloom-b.wav","cast-ember-a":"assets/sfx-v095/cast-ember-a.wav","cast-ember-b":"assets/sfx-v095/cast-ember-b.wav","cast-frost-a":"assets/sfx-v095/cast-frost-a.wav","cast-frost-b":"assets/sfx-v095/cast-frost-b.wav","cast-sprout-a":"assets/sfx-v095/cast-sprout-a.wav","cast-sprout-b":"assets/sfx-v095/cast-sprout-b.wav","cast-storm-a":"assets/sfx-v095/cast-storm-a.wav","cast-storm-b":"assets/sfx-v095/cast-storm-b.wav","collection-open":"assets/sfx-v095/collection-open.wav","equip":"assets/sfx-v095/equip.wav","fire-burst":"assets/sfx-v095/fire-burst.wav","fire-release":"assets/sfx-v095/fire-release.wav","gentle-end":"assets/sfx-v095/gentle-end.wav","gold-reward":"assets/sfx-v095/gold-reward.wav","impact-astral":"assets/sfx-v095/impact-astral.wav","impact-bloom":"assets/sfx-v095/impact-bloom.wav","impact-ember":"assets/sfx-v095/impact-ember.wav","impact-frost":"assets/sfx-v095/impact-frost.wav","impact-sprout":"assets/sfx-v095/impact-sprout.wav","impact-storm":"assets/sfx-v095/impact-storm.wav","mana-full":"assets/sfx-v095/mana-full.wav","math-correct":"assets/sfx-v095/math-correct.wav","room-build":"assets/sfx-v095/room-build.wav","rune-ready":"assets/sfx-v095/rune-ready.wav","stone-collapse":"assets/sfx-v095/stone-collapse.wav","storm-gather":"assets/sfx-v095/storm-gather.wav","storm-strike":"assets/sfx-v095/storm-strike.wav","ui-erase":"assets/sfx-v095/ui-erase.wav","ui-touch":"assets/sfx-v095/ui-touch.wav","victory":"assets/sfx-v095/victory.wav","ward-hurt":"assets/sfx-v095/ward-hurt.wav","ward-place":"assets/sfx-v095/ward-place.wav","wave-ready":"assets/sfx-v095/wave-ready.wav"};
const sfxData=new Map(),sfxBuffers=new Map(),sfxDecoding=new Map(),sfxVoices=new Set(),sfxLast=new Map();
let sfxMaster=null,sfxEpoch=0,sfxVariant=0;
const SFX_LIMITS={voices:10,combat:5,ui:2,stinger:2};
function resolveSfx(kind,element='arcane',details={}){
 const staff=details.staffId||(typeof activeStaff==='function'?activeStaff().id:'sprout');
 const family=['sprout','ember','frost','storm','bloom','astral'].includes(staff)?staff:'sprout';
 const elemental={fire:'ember',frost:'frost',storm:'storm',earth:'sprout',arcane:'astral'};
 if(kind==='cast')return {name:'cast-'+family+'-'+(sfxVariant++%2?'b':'a'),group:'cast-'+family,bus:'combat',gain:.64,priority:2,cooldown:65};
 if(kind==='impact')return {name:'impact-'+family,group:'impact-'+family,bus:'combat',gain:.74,priority:3,cooldown:55};
 if(kind==='defenseCast')return {name:'cast-'+(elemental[element]||'sprout')+'-a',group:'defense-cast',bus:'combat',gain:.32,priority:1,cooldown:160};
 if(kind==='defenseImpact')return {name:'impact-'+(elemental[element]||'sprout'),group:'defense-hit',bus:'combat',gain:.25,priority:1,cooldown:120};
 const events={fire:['fire-release',.75],fireImpact:['fire-burst',.86],thunder:['storm-gather',.7],stormImpact:['storm-strike',.77],bridge:['stone-collapse',.78],hurt:['ward-hurt',.63],tower:['ward-place',.57],place:['ward-place',.57],boss:['boss-awaken',.7,'stinger'],bossDefeat:['boss-release',.73,'stinger'],ready:['rune-ready',.58,'stinger'],victory:['victory',.72,'stinger'],defeat:['gentle-end',.58,'stinger'],ui:['ui-touch',.26,'ui'],erase:['ui-erase',.25,'ui'],reward:['gold-reward',.53,'ui'],unlock:['collection-open',.63,'stinger'],equip:['equip',.42,'ui'],room:['room-build',.61,'stinger'],mana:['mana-full',.36,'ui'],mathCorrect:['math-correct',.38,'ui'],wave:['wave-ready',.55,'stinger']};
 const item=events[kind];if(!item)return null;
 const bus=item[2]||'combat';return {name:item[0],group:item[0],bus,gain:item[1],priority:bus==='stinger'?4:bus==='ui'?2:3,cooldown:kind==='mana'?1000:bus==='stinger'?300:bus==='ui'?90:65};
}
function soundVolume(){const n=Number(profile.settings.soundVolume??.7);return Math.max(0,Math.min(1,Number.isFinite(n)?n:.7));}
function audioGraph(){
 if(sfxMaster)return;
 const master=audioCtx.createGain(),lowCut=audioCtx.createBiquadFilter(),softTop=audioCtx.createBiquadFilter(),limiter=audioCtx.createDynamicsCompressor();
 master.gain.value=soundVolume()*.7;lowCut.type='highpass';lowCut.frequency.value=85;lowCut.Q.value=.5;softTop.type='lowpass';softTop.frequency.value=6200;softTop.Q.value=.5;
 limiter.threshold.value=-16;limiter.knee.value=16;limiter.ratio.value=4;limiter.attack.value=.006;limiter.release.value=.12;
 master.connect(lowCut);lowCut.connect(softTop);softTop.connect(limiter);limiter.connect(audioCtx.destination);sfxMaster=master;
}
function stopAllSfx(){
 sfxEpoch++;
 for(const voice of [...sfxVoices])voice.stop();
 sfxVoices.clear();
}
function applySoundSettings(){if(!profile.settings.sound||soundVolume()===0)stopAllSfx();if(sfxMaster)sfxMaster.gain.value=profile.settings.sound?soundVolume()*.7:0;}
function sfxBytes(name){
 if(!sfxData.has(name)){const promise=fetch(MAGIC_SFX[name]).then(r=>{if(!r.ok)throw Error('SFX unavailable');return r.arrayBuffer();});sfxData.set(name,promise);promise.catch(()=>sfxData.delete(name));}
 return sfxData.get(name);
}
function sfxBuffer(name){
 if(sfxBuffers.has(name))return Promise.resolve(sfxBuffers.get(name));
 if(!sfxDecoding.has(name)){
  const promise=sfxBytes(name).then(bytes=>audioCtx.decodeAudioData(bytes.slice(0))).then(buffer=>{sfxBuffers.set(name,buffer);sfxDecoding.delete(name);return buffer;}).catch(error=>{sfxDecoding.delete(name);throw error;});
  sfxDecoding.set(name,promise);
 }
 return sfxDecoding.get(name);
}
function sfxAllowed(config,requested,epoch,session){return profile.settings.sound&&soundVolume()>0&&epoch===sfxEpoch&&session===run&&performance.now()-requested<450&&(!playing||!paused||config.bus!=='combat')&&(!playing||!run?.finished||config.bus!=='combat');}
function reserveSfx(config){
 const same=[...sfxVoices].filter(v=>v.bus===config.bus),limit=SFX_LIMITS[config.bus];
 if(same.length>=limit)same[0].stop();
 if(sfxVoices.size>=SFX_LIMITS.voices){const candidate=[...sfxVoices].sort((a,b)=>a.priority-b.priority)[0];if(candidate.priority>config.priority)return false;candidate.stop();}
 return true;
}
function playSfxFallback(config,requested,epoch,session){
 if(typeof Audio==='undefined'||!sfxAllowed(config,requested,epoch,session)||!reserveSfx(config))return;
 const audio=new Audio(MAGIC_SFX[config.name]),voice={...config,stop(){audio.pause();audio.onended=null;sfxVoices.delete(voice);}};
 audio.volume=Math.min(1,soundVolume()*.7*config.gain);audio.onended=()=>sfxVoices.delete(voice);sfxVoices.add(voice);audio.play().catch(()=>voice.stop());
}
function sound(kind='cast',element='arcane',details={}){
 if(!profile.settings.sound||soundVolume()===0)return;
 const config=resolveSfx(kind,element,details);if(!config||!MAGIC_SFX[config.name])return;
 const now=performance.now();if(now-(sfxLast.get(config.group)??-1000)<config.cooldown)return;
 if(playing&&paused&&config.bus==='combat')return;
 sfxLast.set(config.group,now);const epoch=sfxEpoch,session=run;
 try{
  const Context=window.AudioContext||window.webkitAudioContext;if(!Context){playSfxFallback(config,now,epoch,session);return;}
  audioCtx??=new Context();audioGraph();applySoundSettings();
  if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
  sfxBuffer(config.name).then(buffer=>{
   if(!sfxAllowed(config,now,epoch,session)||!reserveSfx(config))return;
   const source=audioCtx.createBufferSource(),gain=audioCtx.createGain();source.buffer=buffer;source.playbackRate.value=config.bus==='combat'?.985+Math.random()*.03:1;gain.gain.value=config.gain;
   source.connect(gain);gain.connect(sfxMaster);
   let cleaned=false;const voice={...config,stop(){if(cleaned)return;cleaned=true;source.onended=null;try{source.stop();}catch{}source.disconnect();gain.disconnect();sfxVoices.delete(voice);}};
   source.onended=()=>voice.stop();sfxVoices.add(voice);source.start();
  }).catch(()=>playSfxFallback(config,now,epoch,session));
 }catch{playSfxFallback(config,now,epoch,session);}
}
function primeSfx(){
 if(!profile.settings.sound||soundVolume()===0)return;
 try{const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;audioCtx??=new Context();audioGraph();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});for(const name of ['cast-'+(typeof activeStaff==='function'?activeStaff().id:'sprout')+'-a','ui-touch','ward-hurt','rune-ready'])sfxBuffer(name).catch(()=>{});}catch{}
}
function updateSoundState(){
 if(!run||run.finished)return;
 const previous=run.audioMana||{fire:run.fire,storm:run.storm};
 if(!['practice','math'].includes(run.mode)&&['fire','storm'].some(key=>run[key]>=100&&previous[key]<100))sound('mana');
 run.audioMana={fire:run.fire,storm:run.storm};
}
document.addEventListener('pointerdown',primeSfx,{once:true,passive:true});
document.addEventListener('click',e=>{
 const b=e.target.closest('button,a[data-action]');if(!b||b.disabled||b.dataset.setting)return;
 if(b.dataset.page||b.dataset.shopTab||b.dataset.lookPreview||b.dataset.staffPreview||['settings','pause','resume','close','scoreboard'].includes(b.dataset.action))sound('ui');
 if(b.dataset.action==='clear'||b.dataset.action==='mathundo')sound('erase');
},true);
// Bytes may load in advance, but no audio context or sound starts before user interaction.
if(typeof fetch==='function'&&location.protocol!=='file:')for(const name of Object.keys(MAGIC_SFX))sfxBytes(name).catch(()=>{});
