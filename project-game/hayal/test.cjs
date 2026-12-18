const vm=require('vm'),fs=require('fs')
vm.runInNewContext(fs.readFileSync(__dirname+'/game.js','utf8')+'\n'+fs.readFileSync(__dirname+'/notebook.js','utf8')+'\n('+function(){
function go(n,...ks){
 for(let k of ks)if(!keys.has(k))tap.add(k)
 keys.clear();ks.forEach(k=>keys.add(k))
 for(let j=0;j<Math.round(n*120)&&!mode;j++)tick(1/120)
}
let A='KeyA',D='KeyD',W='KeyW',S='KeyS',F='KeyF',K='KeyK',L='ArrowLeft',R='ArrowRight',U='ArrowUp',V='ArrowDown'
function assert(b){if(!b)throw Error(JSON.stringify({level,stage,mode,P,flags,ink:[...ink],boss}))}
function walk(i,x,z,...h){
 let p=P[i]
 for(let k=0;k<350&&!mode;k++){
 let dx=x-p.x,dz=z-p.z
 if(Math.hypot(dx,dz)<.08)return
 let ks=[...h]
 if(Math.abs(dx)>.05)ks.push(dx>0?i?R:D:i?L:A)
 if(Math.abs(dz)>.05)ks.push(dz>0?i?V:S:i?U:W)
 go(1/60,...ks)
 }
 assert(false)
}
function cross(i,x,z){walk(i,P[i].x,z);walk(i,x,z)}
function pen(x,z){cross(0,x,z);go(.64,F);go(.12)}
function finish(){walk(0,15,0);walk(1,15,0);go(1.1)}
function bookstart(){pen(2,0);walk(0,8,0);walk(1,2,0);go(.15,K);walk(1,4,-.7);go(.18,R,V,'KeyM');go(.38,R);go(.26);walk(1,8,0);go(1.2)}
for(level=1;level<9;level++){
 try{
 stage=0;mode='';reset()
 if(book())bookstart()
 else{
 let m=sideZ(0)>0;walk(0,...pad(0));walk(1,...pad(1));if(level===3)while(t%1.6<.94)go(.03)
 go(.06,F,K);go(.1);go((4-pad(0)[0])/4.4,D,R,...(level===1?[K]:[]));go(.19,D,R,m?W:S,m?V:U,'KeyM','Space');go(.37,D,R);go(.3);walk(0,8,0);walk(1,8,0);go(1.1)}
 assert(stage===1)
 if(book()){
 pen(2,0);walk(0,8,0);cross(1,5,0);go(.41,K);walk(1,8,0);walk(1,8,1);go(.15,K)
 if(level===0){pen(9,-1);walk(0,15,-1);cross(1,15,-1);finish();assert(stage===2)
 pen(2,0);walk(0,8,0);cross(1,5,0);go(.41,K);walk(1,8,0);pen(9,0);walk(0,15,0);walk(1,15,0);go(1.1)}
 else {walk(1,8,0);go(1.59,D,F);go(.6);finish()}
 }
 if(level===1){walk(0,1,0);walk(1,1,0);for(let j=0;j<2;j++){go(1.6,D,F,K);go(.61,K);walk(1,8+7*j,0,K);walk(0,8+7*j,0)}go(1.1)}
 if(level===2||level===3||level===4){
 for(let j=0;j<2;j++){
 let x=1+j*7;walk(0,x,-1);walk(1,x,1);let z=level===2?j?1:-1:level===3?j?-1:1:0
 if(level===3){go(.2,F);while(t%1.6<.95)go(.04);go(.08,K)}
 else go(.21,F,K)
 assert(flags[j]);go(.23,...(z===0?[S,U]:z===1?[S]:[U]));if(z!==0)go(.22,z===1?S:U)
 go(1.59,D,R);go(.1)
 }
 go(1.2)}
 if(level===5){for(let j=0;j<2;j++){let x=1+7*j;walk(1,x,0);go(1.59,F,K,R);go(.6,F);go(.15,K);cross(0,x+7,0)}go(1.1)}
 if(level===6){for(let j=0;j<2;j++){let x=1+7*j,z=j?-1:1;walk(1,x,z);walk(1,x+7,z,F,K);cross(0,x+7,z)}go(1.1)}
 if(level===7){for(let i=0;i<1900&&boss.hp>0&&!mode;i++){let ks=[F,K];if(boss.wave>2.1&&boss.wave<3.68)ks.push('Space','KeyM');go(1/60,...ks)}walk(0,9,0);walk(1,9,0);go(1.1)}
 assert(mode==='end');console.log('PASS',level+1)
 }catch(e){console.log('FAIL',e.message);process.exitCode=1}
}
level=0;stage=0;mode='';reset()
function route(x,y,u,v){
 let a=[x,y]
 for(let {x:m,y:h} of paper.gates.filter(g=>g.x>x&&g.x<u)){
 stroke(a,[m,h]);a=[m,h]
 }
 stroke(a,[u,v])
}
stroke([3,0],[8,1]);go(.9,D);assert(P[0].x<3.5&&deaths>0);console.log('PASS straight shortcut blocked')
reset();route(3,0,8,1);rub(14.6,1)
assert(paper.gates.every(threaded))
go(.55,D);go(.3,D,'Space');assert(P[0].x<3.5&&P[0].inv>0);console.log('PASS jump shortcut blocked')
reset();route(3,0,8,1);let count=paper.lines.length;go(.48,K,L);assert(!paper.wall&&count===paper.lines.length);console.log('PASS keyboard wall preserves bridge')
go(1.51,D,L);go(.29,D);go(1);assert(stage===1)
for(let j=1;j<=2;j++){
 let s=paper
 for(let n=0;n<3;n++){
 let [,x,y]=s.shelves[n],[u,,v]=s.shelves[n+1]
 route(x,y,u,v);assert(s.gates.filter(g=>g.x>x&&g.x<u).every(threaded))
 let target=u+1.35
 go((target-P[0].x)/4.7,D,R);go(.12)
 assert(P[0].ground&&Math.abs(P[0].y-v)<.1&&P[1].ground&&s.gates.filter(g=>g.x<u).every(g=>g.passed===3))
 if(j===1&&n<2)assert(s.lead===leadLimit)
 if(j===2&&n===1){assert(s.lead<2);go(.35);let before=s.lead;go(.08,K);assert(s.lead>before+.4);console.log('PASS offscreen recovery');for(let a of s.lines.slice())if(a.x>=x)rub(a.x,a.y);assert(s.lead>7.9)}
 }
 go(1)
}
assert(mode==='end');console.log('PASS side scroll, curved ramp, sharpeners and recycling')
mode='';stage=0;swap=true;reset();stroke([0,2],[15,2]);assert(paper.lead===0);go(.4,R);assert(P[0].x>2);console.log('PASS limit and swapped roles')
}.toString()+')()',{console,process,document:{querySelector:()=>({})},onkeydown:null,onkeyup:null,onblur:null})
