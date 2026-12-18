// Original, deterministic sound design. No external samples, music or API dependency.
const fs=require('node:fs'),path=require('node:path');
const RATE=24000,TAU=Math.PI*2,dir=path.join(__dirname,'../dist/assets/sfx-v095');
fs.mkdirSync(dir,{recursive:true});
let seed=9501;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const buffer=seconds=>new Float64Array(Math.ceil(seconds*RATE));
function mix(out,part,offset=0,gain=1){const start=Math.round(offset*RATE);for(let i=0;i<part.length&&i+start<out.length;i++)if(i+start>=0)out[i+start]+=part[i]*gain;return out;}
function pluck(seconds,root,level=.3,material='crystal'){
 const out=buffer(seconds),modes=material==='wood'?[[1,1],[2.01,.25],[3.98,.1]]:material==='harp'?[[1,1],[2,.2],[3.002,.11],[4.01,.035]]:[[1,1],[2.71,.19],[4.08,.07],[5.43,.02]];
 for(let i=0;i<out.length;i++){const t=i/RATE,attack=1-Math.exp(-t/.008);for(const [ratio,amp]of modes)out[i]+=level*amp*attack*Math.exp(-t/(seconds*(ratio===1?.25:.12)))*Math.sin(TAU*root*ratio*t+.01*Math.sin(TAU*3*t));}
 return out;
}
function air(seconds,level=.25,from=400,to=2200,shape='swell'){
 const out=buffer(seconds);let low=0,dark=0,phase=0;
 for(let i=0;i<out.length;i++){const t=i/RATE,u=i/out.length,cut=from+(to-from)*u,a=1-Math.exp(-TAU*cut/RATE);low+=a*((random()*2-1)-low);dark+=.045*(low-dark);const envelope=shape==='burst'?(1-Math.exp(-t/.006))*Math.exp(-t/(seconds*.2)):Math.pow(Math.sin(Math.PI*u),1.3);phase+=TAU*(230+170*u)/RATE;out[i]=level*envelope*((low-dark)*1.4+Math.sin(phase)*.08);}
 return out;
}
function bloom(seconds,root,level=.3){const out=buffer(seconds);for(let i=0;i<out.length;i++){const t=i/RATE,e=(1-Math.exp(-t/.012))*Math.exp(-t/.12);out[i]=level*e*(Math.sin(TAU*root*t+1.1*(1-Math.exp(-t*28)))+.12*Math.sin(TAU*root*2.02*t));}return out;}
function crackle(seconds,level=.15,count=15){const out=buffer(seconds);for(let n=0;n<count;n++){const start=random()*seconds*.8,d=.007+random()*.015;mix(out,air(d,level*(.2+random()*.8),800,3400,'burst'),start);}return out;}
function reflections(input,seconds=.16){const out=buffer(input.length/RATE+seconds);mix(out,input);for(const [time,gain]of [[.039,.12],[.081,.065],[.139,.028]])mix(out,input,time,gain);return out;}
function finish(input){
 // Band-limit the material and leave headroom for several simultaneous game voices.
 const out=new Float64Array(input.length);let lp=0,dc=0,peak=0,square=0;
 for(let i=0;i<input.length;i++){dc+=.007*(input[i]-dc);lp+=.68*(input[i]-dc-lp);const fade=Math.min(1,i/(RATE*.006),(input.length-1-i)/(RATE*.03));out[i]=lp*Math.max(0,fade);peak=Math.max(peak,Math.abs(out[i]));square+=out[i]*out[i];}
 const rms=Math.sqrt(square/out.length),gain=Math.min(.58/(peak||1),.105/(rms||1));
 for(let i=0;i<out.length;i++)out[i]*=gain;
 return out;
}
function write(name,input){const data=finish(input),wav=Buffer.alloc(44+data.length*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(RATE,24);wav.writeUInt32LE(RATE*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(data.length*2,40);for(let i=0;i<data.length;i++)wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,data[i]))*32767),44+i*2);fs.writeFileSync(path.join(dir,name+'.wav'),wav);return data;}
const families={sprout:{root:392,material:'wood',air:750},ember:{root:220,material:'wood',air:1100},frost:{root:659.25,material:'crystal',air:2600},storm:{root:493.88,material:'crystal',air:1900},bloom:{root:523.25,material:'harp',air:1400},astral:{root:293.66,material:'crystal',air:1800}};
const cues={};
for(const [family,f]of Object.entries(families)){
 for(const variant of ['a','b']){const b=buffer(.38),root=f.root*(variant==='a'?1:1.12246);mix(b,air(.27,.3,350,f.air));mix(b,pluck(.3,root,.25,f.material),.025);if(family==='ember')mix(b,crackle(.25,.12,8));if(family==='storm')mix(b,crackle(.22,.18,18));if(family==='astral')mix(b,pluck(.29,root*1.5,.08),.04);cues['cast-'+family+'-'+variant]=write('cast-'+family+'-'+variant,reflections(b,.14));}
 const hit=buffer(.44);mix(hit,air(.23,.27,1500,f.air,'burst'));mix(hit,bloom(.25,family==='ember'?118:family==='sprout'?175:210,.18));mix(hit,pluck(.4,f.root,.24,f.material));
 if(family==='bloom')mix(hit,pluck(.32,f.root*1.5,.1,'harp'),.055);if(family==='frost')mix(hit,pluck(.28,f.root*1.333,.08),.04);if(family==='storm')mix(hit,crackle(.2,.17,15));if(family==='astral')mix(hit,pluck(.4,f.root*2,.12),.07);
 cues['impact-'+family]=write('impact-'+family,reflections(hit));
}
function cue(name,seconds,fn){const b=buffer(seconds);fn(b);cues[name]=write(name,reflections(b));}
cue('fire-release',.52,b=>{mix(b,air(.46,.45,300,1900));mix(b,crackle(.4,.12,20));mix(b,bloom(.3,125,.17),.12);});
cue('fire-burst',.72,b=>{mix(b,air(.58,.6,1400,350,'burst'));mix(b,bloom(.45,108,.3));mix(b,crackle(.46,.25,26),.045);mix(b,pluck(.4,440,.045,'harp'),.09);});
cue('storm-gather',.5,b=>{mix(b,air(.45,.38,700,2800));mix(b,crackle(.38,.17,21));mix(b,pluck(.3,739.99,.12),.11);});
cue('storm-strike',.62,b=>{mix(b,crackle(.24,.5,38));mix(b,air(.35,.5,3200,400,'burst'));mix(b,bloom(.3,155,.18));mix(b,pluck(.4,493.88,.15),.02);});
cue('stone-collapse',.85,b=>{for(let i=0;i<7;i++){mix(b,bloom(.19,95+random()*170,.16),i*.06);mix(b,air(.16,.18,600,180,'burst'),i*.06);}mix(b,pluck(.5,293.66,.08,'wood'),.1);});
cue('ward-hurt',.34,b=>{mix(b,bloom(.2,196,.24));mix(b,air(.23,.23,1100,250,'burst'));mix(b,pluck(.22,392,.08,'wood'),.02);});
cue('ward-place',.32,b=>{mix(b,pluck(.28,293.66,.3,'wood'));mix(b,pluck(.22,587.33,.12,'harp'),.045);mix(b,air(.16,.13,300,1100));});
cue('boss-awaken',1.05,b=>{mix(b,air(.9,.4,160,900));mix(b,pluck(.9,146.83,.24,'wood'),.03);mix(b,pluck(.75,220,.13,'crystal'),.15);});
cue('boss-release',1.1,b=>{mix(b,air(.55,.35,700,170,'burst'));for(const [i,f]of [293.66,440,587.33].entries())mix(b,pluck(.6,f,.19,'crystal'),i*.13+.04);});
cue('rune-ready',.55,b=>{mix(b,air(.32,.18,400,1700));mix(b,pluck(.35,440,.22,'harp'));mix(b,pluck(.36,587.33,.2,'harp'),.1);});
cue('victory',1.15,b=>{for(const [i,f]of [293.66,440,587.33,880].entries())mix(b,pluck(.55,f,.22,'harp'),i*.12);mix(b,air(.65,.14,500,1800),.14);});
cue('gentle-end',.72,b=>{mix(b,pluck(.5,440,.2,'harp'));mix(b,pluck(.5,293.66,.2,'harp'),.13);mix(b,air(.3,.12,1000,300),.04);});
cue('ui-touch',.13,b=>{mix(b,pluck(.11,587.33,.16,'wood'));mix(b,air(.055,.045,500,1800,'burst'));});
cue('ui-erase',.19,b=>mix(b,air(.15,.16,1300,400)));
cue('gold-reward',.48,b=>{for(const [i,f]of [587.33,880,1174.66].entries())mix(b,pluck(.25,f,.16,'harp'),i*.055);});
cue('collection-open',.78,b=>{mix(b,air(.5,.2,500,2000));for(const [i,f]of [392,587.33,783.99].entries())mix(b,pluck(.45,f,.2,'crystal'),i*.09);});
cue('equip',.27,b=>{mix(b,air(.17,.16,450,1800));mix(b,pluck(.21,440,.18,'wood'),.03);});
cue('room-build',.78,b=>{mix(b,pluck(.3,196,.26,'wood'));mix(b,air(.32,.17,700,1700));mix(b,pluck(.45,587.33,.18,'harp'),.11);mix(b,pluck(.4,880,.12,'harp'),.18);});
cue('mana-full',.42,b=>{mix(b,pluck(.34,659.25,.13,'harp'));mix(b,pluck(.28,987.77,.09,'harp'),.06);mix(b,air(.23,.1,500,1500));});
cue('math-correct',.32,b=>{mix(b,pluck(.23,587.33,.16,'harp'));mix(b,pluck(.24,783.99,.13,'harp'),.06);});
cue('wave-ready',.57,b=>{mix(b,pluck(.4,293.66,.22,'wood'));mix(b,pluck(.35,440,.15,'harp'),.09);mix(b,air(.3,.13,400,1400));});
// A short review reel is kept outside the deployed game assets.
const output=path.join(__dirname,'../../../..','outputs/v095');fs.mkdirSync(output,{recursive:true});
const reelKeys=['cast-sprout-a','impact-sprout','cast-ember-a','fire-release','fire-burst','cast-frost-a','impact-frost','storm-gather','storm-strike','stone-collapse','room-build','victory'];
let offset=0;const reel=buffer(reelKeys.reduce((sum,key)=>sum+cues[key].length/RATE+.32,0));for(const key of reelKeys){mix(reel,cues[key],offset,.8);offset+=cues[key].length/RATE+.32;}
const finalReel=write('_review-reel',reel);fs.renameSync(path.join(dir,'_review-reel.wav'),path.join(output,'Buyu-Sesleri-Onizleme.wav'));
fs.writeFileSync(path.join(output,'Ses-Sirasi.json'),JSON.stringify(reelKeys,null,2)+'\n');
console.log(JSON.stringify({clips:Object.keys(cues).length,rate:RATE,review:path.join(output,'Buyu-Sesleri-Onizleme.wav'),seconds:finalReel.length/RATE}));
