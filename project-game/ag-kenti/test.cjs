const vm=require('vm'),fs=require('fs'),THREE=require(__dirname+'/three.min.js')
THREE.WebGLRenderer=class {domElement={};setPixelRatio(){}setSize(){}render(){}setRenderTarget(){}}
let document=new Proxy({},{get:(o,k)=>k==='body'||k==='style'?document:()=>document})
let code=fs.readFileSync(__dirname+'/game.js','utf8').replace("'use strict'",'').replace(/function texture.*\n/,'function texture(){return {}}\n').replace("for(let btn of document.querySelectorAll('[data-k]'))","for(let btn of [])")
vm.runInNewContext(code+`

const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
mode='play'
assert(new Set(rings.map(r=>Math.sign(r.position.x))).size===2,'Ring layout')
for(let i=0;i<7;i++){shot=0;fire()}
assert(ammo===0&&balls.length===6,'Six shots only')
pack(p.clone().add(V(2,0,0)));collect(1/120)
assert(ammo===3,'Refill')
reset();nearby();keys.add('Space')
let empty=false,refilled=false,cycles=0
// Full pendulum arcs now take up to 4.5 s. Exercise six handoffs over 25 s.
for(let i=0;i<3000;i++){
 if(i%5===0){city(p);nearby();replenish();draw(1/24)}
 if(i%60===0)fire()
 const was=anchor
 step(1/120)
 if(was&&!anchor)cycles++
 if(ammo===0)empty=true
 if(empty&&ammo>0)refilled=true
 assert(Number.isFinite(p.length())&&v.length()<(jet?150:windExit>0?101:72)&&ammo>=0&&ammo<=6,'Flight bounds')
}
assert(cycles>5&&p.z< -600&&hits>=10&&refilled,'Swing and refill during flight')
console.log({cycles,hits,metres:-Math.round(p.z),refilled})
reset();nearby();step(1/120)
assert(anchor&&ammo===6&&hits===0,'Fresh start')
keys.clear();let before=v.clone();step(1/120)
assert(!anchor&&before.distanceTo(v)<2,'Momentum on early release')
for(let k of ['KeyA','KeyD']){
 restart();keys.add(k);keys.add('Space')
 for(let i=0;i<750;i++){
 if(i%5===0){city(p);nearby();replenish();draw(1/24)}
 step(1/120)
 assert(Number.isFinite(p.length())&&p.y>=1.28,'Turn and collision')
 if(mode==='dead')break
 }
 keys.delete(k)
}
for(const ctrl of ['ControlLeft','ControlRight']){
 restart();keys.add('Space')
 const tick=()=>{city(p);nearby();step(1/120)}
 for(let i=0;i<120;i++)tick()
 keys.add(ctrl)
 for(let i=0;i<360&&!grip?.landed;i++)tick()
 assert(grip?.landed&&!anchor&&v.length()===0,'Wall acquisition')
 const pos=p.clone(),normal=grip.n.clone()
 const duration=ctrl==='ControlLeft'?170:478
 for(let i=0;i<duration;i++){
 tick()
 if(i%6===0)draw(.05)
 assert(grip&&p.distanceTo(pos)<.001,'No sliding')
 }
 if(ctrl==='ControlLeft'){
 keys.delete(ctrl);tick()
 assert(!grip&&v.dot(normal)>13&&v.y>15,'Voluntary kick')
 }else{
 for(let i=0;i<4;i++)tick()
 assert(!grip&&locked&&v.dot(normal)>6,'Four-second expiry')
 for(let i=0;i<170;i++){tick();assert(!grip,'No repeat until release')}
 keys.delete(ctrl);tick();assert(!locked,'Release lock')
 }
 for(let i=0;i<120;i++){tick();if(i%6===0)draw(.05)}
 assert(Number.isFinite(camera.position.length()),'Camera recovery')
 console.log(ctrl,'ok')
}
// Measure height gained above the point where the player actually releases.
function measureRelease(when){
 restart();keys.add('Space')
 let released=false,start,peak,elapsed
 for(let i=0;i<1300;i++){
 city(p);nearby()
 if(!released&&when()){
 released=true;start=peak=p.y;elapsed=i/120;keys.clear()
 }
 step(1/120)
 if(released){
 peak=max(peak,p.y)
 if(v.y<0&&i/120-elapsed>.05)break
 }
 }
 assert(released,'Missed release phase')
 return {gain:Math.round(peak-start),peak:Math.round(peak),seconds:elapsed}
}
const early=measureRelease(()=>charge>.30)
const high=measureRelease(()=>charge>.94)
const apex=measureRelease(()=>grace>0&&v.y<0)
assert(early.gain>5&&high.gain>early.gain+30&&apex.gain>=55&&apex.peak>high.peak+20,'Launch must reward apex timing')
console.log({early,high,apex})
// A fall with no controls must end the run and freeze motion until a restart.
restart()
for(let i=0;i<900&&mode==='play';i++){city(p);nearby();step(1/120)}
assert(mode==='dead'&&!hero.visible&&p.y<1.8,'Street fall')
const stop=p.clone()
press('KeyF');press('KeyP');step(1/120)
assert(mode==='dead'&&p.equals(stop)&&balls.length===0,'Death is terminal')
press('KeyR')
assert(mode==='play'&&hero.visible&&p.y===133.3&&ammo===6&&hits===0,'Retry')
for(const [x,z,y] of [[0,-45,1.3],[8,-26,1.75]]){
 p.set(x,y,z);v.set(0,-32,0);step(1/120)
 assert(mode==='dead','Ground and sidewalk')
 press('Space')
 assert(mode==='play'&&keys.has('Space'),'Retry with swing')
 keys.clear()
}
const roof=near.find(b=>b!==launch&&!near.some(a=>a.x===b.x&&a.z===b.z&&a.h>b.h))
p.set(roof.x,roof.h+1.31,roof.z);v.set(0,-9,0);step(1/120)
assert(mode==='play'&&v.y===0,'Rooftop is safe')
console.log('Ground, sidewalk, restart and rooftop OK')
// Both shift keys must have a bounded, descending glide even if held indefinitely.
race=true
function advance(n){
 for(let i=0;i<n&&mode==='play';i++){
 if(i%6===0){city(p);nearby();replenish();draw(.05)}
 step(1/120)
 }
}
for(const key of ['ShiftLeft','ShiftRight']){
 restart();p.set(0,165,-11);keys.add(key)
 advance(360)
 assert(gliding&&fuel<2.01&&p.y<159&&p.y>152,'Glide uses time and loses altitude')
 advance(245)
 assert(!gliding&&fuel===0&&wingLock,'Empty glide')
 keys.clear();keys.add('Space');advance(420)
 assert(fuel>1,'Swing recharge')
}
restart();keys.add('ShiftLeft');advance(238)
assert(jet&&passes===1&&v.length()>140&&p.y>128,'Wind tunnel entrance')
const entryZ=p.z
advance(24)
assert(entryZ-p.z>27,'Actual channel displacement')
advance(30)
assert(!jet&&windExit>0&&v.length()>55,'Exit momentum')
advance(74)
assert(!jet&&windExit===0&&v.length()<46&&fuel>4.5,'Return to glide')
restart();p.set(5,134.5,-114.5);v.set(0,0,-30);step(1/120)
assert(jet&&passes===1,'Side entrance halfway through tunnel')
restart();p.set(0,135,-191);v.set(0,0,-36);keys.add('ShiftLeft');advance(5)
const first=bots[0]
assert(target()===first,'Drone targeting priority')
fire();advance(55)
assert(first.userData.hp===1&&first.visible,'One web damages drone')
fire();advance(57)
assert(first.userData.hp===0&&!first.visible&&kills===1,'Second web destroys drone')
restart()
const rotor=traps.find(t=>t.kind===2)
rotor.g.rotation.z=Math.PI/3
p.copy(rotor.g.position);p.z-=6
assert(barrierContact(rotor,rotor.g.position.clone().add(V(0,0,7))),'Swept rotor collision')
p.set(3,141,-221);v.set(0,0,-40);keys.add('ShiftLeft');immune=.8;advance(4)
assert(health===2&&stagger>0&&v.y< -20&&!gliding&&!anchor,'Barrier interrupts glide even during drone immunity')
advance(36)
assert(p.y<135&&health===2,'One falling hit per barrier')
harm('DRON')
assert(health===2,'Invulnerable during recovery')
immune=0;harm('DRON');immune=0;harm('DRON')
assert(mode==='dead'&&health===0,'Lost all hearts')
restart();assert(health===3&&ammo===6&&passes===0&&kills===0,'Clean race reset')
console.log({barriers:traps.length,drones:bots.length})
keys.add('Space')
advance(7200)
assert(mode==='dead','Passive swing fails')
restart()
for(let i=0;i<7200&&mode==='play';i++){
 if(i%5===0){
 city(p);nearby();replenish();draw(1/24)
 keys.clear()
 keys.add(-p.z<240?'ShiftLeft':'Space')
 if(p.z< -163&&p.z> -222)keys.add('KeyA')
 const q=traps.find(h=>{
 const d=h.g.position.z-p.z
 return d<0&&d> -55&&Math.abs(h.y-p.y-v.y*.52)<(h.kind===3?19:13)
 })
 if(q)keys.add(q.g.position.x>0?'KeyA':'KeyD')
 if(target()?.userData.hp&&i%45===0)fire()
 }
 step(1/120)
}
console.log({mode,raceTime,health,passes,kills})
assert(mode==='won'&&-p.z>=1505&&kills>=4&&passes>0&&health>0,'Race to finish')
`,{THREE,document,innerWidth:1000,innerHeight:700,devicePixelRatio:1,performance,requestAnimationFrame(){},console})
