'use strict'
// All pencil lengths and collisions are measured in the same world coordinates.
const leadLimit=9
let paper
// Each eyelet checks the path at the player's feet as they cross it.
const eyelets=[
 [[4.65,1.45],[6.45,-.42]],
 [[4.6,-.85],[6,1.03],[7.6,.25],
  [13.6,.4],[15,1.72],[16.5,-.22],
  [22.4,1.24],[23.95,-.36],[25.52,1.45]],
 [[4.7,1.54],[6.42,.12],[8.3,.48],
  [14.7,-.82],[16.45,.64],[18.25,.18],
  [24.5,1.65],[26.2,.51],[27.48,.89],[28.8,-.14]]
]
function crosses(a,x){
 let w=a.u-a.x
 if(Math.abs(w)<.00001||x<Math.min(a.x,a.u)-.00001||x>Math.max(a.x,a.u)+.00001)return null
 return a.y+(a.v-a.y)*clamp((x-a.x)/w,0,1)
}
function threaded(g){
 return paper.lines.some(a=>{
 let y=crosses(a,g.x)
 return y!==null&&Math.abs(y-g.y)<=g.r
 })
}
function sheet(){
 const shelves=[
 [[0,3,0],[8,11,1],[15,18,0]],
 [[0,3,0],[9,12,1.4],[18,21,0],[27,30,1]],
 [[0,3,1],[10,13,-.4],[20,23,1.2],[30,34,0]]
 ][stage]
 paper={shelves,gates:eyelets[stage].map(([x,y])=>({x,y,r:[.47,.37,.30][stage],passed:0})),lead:leadLimit,lines:[],wall:stage?null:14.6,
   sharpeners:stage===1?[10.5,19.5]:stage===2?[11.5]:[],cam:9,drag:null,brush:null,
   goal:stage?shelves.at(-1)[0]+1.6:9.5}
 for(let p of P){
 let [a,b,y]=shelves[!stage&&p.i?2:0]
 p.x=!stage&&p.i?16.6:1+p.i*1.25;p.y=y;p.z=0;p.face=!stage&&p.i?-1:1
 p.safe=[p.x,0,y];p.coyote=.1
 }
 if(!stage)stroke([11,1],[15,0],true)
 else {
 let y=shelves[0][2]
 stroke([3,y],[4,y+(paper.gates[0].y-y)/(paper.gates[0].x-3)],true)
 }
}
function stroke(a,b,printed=false){
 let dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
 if(length<.0001)return
 let use=printed?length:Math.min(length,paper.lead)
 if(!printed)paper.lead=Math.max(0,paper.lead-use)
 let n=Math.ceil(use/.085)
 for(let i=0;i<n;i++){
 let k=i*use/n/length,l=(i+1)*use/n/length
 paper.lines.push({x:a[0]+dx*k,y:a[1]+dy*k,u:a[0]+dx*l,v:a[1]+dy*l,len:use/n,printed})
 }
}
function rub(x,y,r=.43){
 let s=paper,refund=0
 if(s.wall&&Math.abs(s.wall-x)<r+.16&&y>-.5&&y<2.8){s.wall=null;tone(710);say('Geçit açıldı. İkiniz de yıldızın yanında durun.')}
 s.lines=s.lines.filter(a=>{
 if(!stage&&a.printed)return true
 let u=(a.x+a.u)/2,v=(a.y+a.v)/2
 if(Math.hypot(x-u,y-v)>r||P.some(p=>p.ground&&Math.abs(p.x-u)<.36&&Math.abs(p.y-v)<.26))return true
 refund+=a.len;return false
 })
 s.lead=Math.min(leadLimit,s.lead+refund)
}
function paperPoint(e){
 let b=canvas.getBoundingClientRect()
 return [((e.clientX-b.left)*W/b.width-X)/U,(Y-(e.clientY-b.top)*H/b.height)/(.84*U)]
}
function snapEdge(point){
 for(let [l,r,h] of paper.shelves)for(let x of [l,r])
 if(Math.hypot(point[0]-x,point[1]-h)<.38)return [x,h]
 return point
}
function paintMove(e){
 if(level||mode||!paper.drag)return
 let d=paper.drag,b=paperPoint(e),a=d.pos
 if(b[1]<-2.3||b[1]>3.65||b[0]<0||b[0]>paper.shelves.at(-1)[1]){d.pos=null;return}
 if(!d.erase&&(!a||e.type==='pointerup'))b=snapEdge(b)
 if(d.erase){
 let n=a?Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.16):0
 for(let j=0;j<n;j++)rub(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n)
 rub(...b)
 }else if(a)stroke(a,b)
 d.pos=b
}
function bindPaper(){
 canvas.style.touchAction='none'
 canvas.oncontextmenu=e=>{if(!level)e.preventDefault()}
 canvas.onpointerdown=e=>{
 if(level||mode)return
 canvas.setPointerCapture(e.pointerId)
 paper.drag={erase:e.button===2||e.shiftKey,pos:null}
 paintMove(e)
 }
 canvas.onpointermove=paintMove
 canvas.onpointerup=e=>{if(!level){paintMove(e);paper.drag=null}}
 canvas.onpointercancel=()=>{if(!level)paper.drag=null}
}
function tickSheet(dt){
 t+=dt
 let s=paper
 for(let p of P){
 const r=p.i^swap,dx=+keys.has(r?'ArrowRight':'KeyD')-keys.has(r?'ArrowLeft':'KeyA'),
 dy=+keys.has(r?'ArrowUp':'KeyW')-keys.has(r?'ArrowDown':'KeyS'),
 active=keys.has(r?'KeyK':'KeyF')||tap.has(r?'KeyK':'KeyF'),jump=tap.has(r?'KeyM':'Space')
 p.act=active;p.inv-=dt
 if(p.i){
 if(active){
 if(stage&& !s.brush && P.every(q=>q.ground)){
 // Only collect ink behind both permanent respawn points.
 let back=Math.min(...P.map(q=>q.safe[0]))
 let edge=s.shelves.find(([l,r])=>back>=l&&back<=r)?.[0]??0
 let old=s.lead
 s.lines=s.lines.filter(a=>{
 if(Math.max(a.x,a.u)>=Math.min(edge,s.cam-9))return true
 s.lead=Math.min(leadLimit,s.lead+a.len);return false
 })
 if(s.lead>old+.01)say('Geride kalan çizgiden '+(s.lead-old).toFixed(1)+' m grafit toplandı.')
 }
 if(!s.brush)s.brush=s.wall?[s.wall,1]:[p.x-p.face*.65,p.y+.15]
 s.brush[0]=clamp(s.brush[0]+dx*dt*7,s.cam-9,s.cam+9)
 s.brush[1]=clamp(s.brush[1]+dy*dt*7,-2.3,3.65)
 rub(...s.brush,.58)
 }else s.brush=null
 }
 if(jump&&p.coyote>0&&!active){p.v=6.6;p.ground=false;p.coyote=0;tone(440)}
 let dir=active&&p.i?0:dx
 if(dir)p.face=dir
 p.walk=dir?p.walk+dt*14:0
 let nx=clamp(p.x+dir*dt*4.7,.25,s.shelves.at(-1)[1]-.25)
 if(!stage)nx=p.i?Math.max(nx,s.goal+.46):Math.min(nx,s.goal-.46)
 if(s.wall)nx=p.x>s.wall?Math.max(nx,s.wall+.34):Math.min(nx,s.wall-.34)
 let other=P[1-p.i]
 if(stage&&Math.abs(nx-other.x)>13&&Math.abs(nx-other.x)>Math.abs(p.x-other.x))nx=p.x
 let oldX=p.x,oldY=p.y,walking=p.ground
 p.x=nx
 let prev=p.y;p.v-=18*dt;p.y+=p.v*dt
 let floor=-Infinity,safe=null
 const check=(h,b)=>{
 if(h>floor&&prev+(p.ground?.24:.035)>=h&&p.y<=h+(p.ground?.21:0)&&p.v<=0){floor=h;safe=b}
 }
 for(let b of s.shelves)if(nx>=b[0]-.09&&nx<=b[1]+.09)check(b[2],b)
 for(let a of s.lines){
 let w=a.u-a.x
 if(Math.abs(w)<.00001||nx<Math.min(a.x,a.u)-.045||nx>Math.max(a.x,a.u)+.045)continue
 check(a.y+(a.v-a.y)*clamp((nx-a.x)/w,0,1),null)
 }
 p.ground=floor!==-Infinity;p.coyote-=dt
 for(let g of s.gates){
 if(oldX>=g.x||nx<g.x)continue
 let y=oldY+(floor-oldY)*(g.x-oldX)/(nx-oldX)
 if(!walking||!p.ground||Math.abs(y-g.y)>g.r+.16||!threaded(g)){
 respawn(p);s.brush=null
 say('Halkadan yürüyerek geç. Çizgiyi ortasından geçirip yeşile döndür.')
 break
 }
 if(!(g.passed&(1<<p.i)))tone(540+g.passed*90,.09)
 g.passed|=1<<p.i
 }
 if(p.x!==nx)continue
 if(p.ground){p.y=floor;p.v=0;p.coyote=.1
 if(safe)p.safe=[clamp(nx,safe[0]+.45,safe[1]-.45),0,floor]}
 if(p.y<-3.4){respawn(p);s.brush=null;say('Çizgiyi kitap kenarına kadar uzat. Sağ tıkla hatalı kısmı sil.');continue}
 s.sharpeners=s.sharpeners.filter(x=>{
 let h=s.shelves.find(b=>b[0]<=x&&b[1]>=x)[2]
 if(Math.abs(nx-x)>.55||Math.abs(p.y-h)>1.3||s.lead>=leadLimit-.001)return true
 s.lead=leadLimit;tone(920,.32);say('Kalemtıraş bulundu! Grafit tamamen doldu.');return false
 })
 }
 if(stage&&!s.drag){
 let target=clamp(Math.min((P[0].x+P[1].x)/2+2.25,Math.min(P[0].x,P[1].x)+7.6),9,s.shelves.at(-1)[1]-9)
 s.cam+=(target-s.cam)*(1-Math.exp(-dt*6))
 }
 hold=P.every(p=>Math.abs(p.x-s.goal)<1.37&&p.ground&&Math.abs(p.y-(stage?s.shelves.at(-1)[2]:1))<.4)&&!s.wall?hold+dt:0
 if(hold>=.75){tone(850,.4)
 if(stage<2){stage++;keys.clear();reset();save()}
 else{if(!done.includes(0))done.push(0);menu('end');save()}}
 tap.clear()
}
function renderSheet(){
 const s=paper,k=Math.min(W/1200,H/650)
 U=Math.min(W/19,H/10.4);X=W/2-s.cam*U;Y=H*.593
 canvas.style.cursor='crosshair'
 let top=H*.181,bot=H*.846
 rect(0,top,W,bot-top,'#fff4dbe8')
 c.save();c.beginPath();c.rect(0,top,W,bot-top);c.clip()
 for(let z=-5;z<=6;z+=.5){let v=proj(0,0,z)[1];rect(0,v,W,1,'#7396b846')}
 for(let x=0;x<36;x+=.5)rect(X+x*U,top,1,bot-top,'#7396b82f')
 for(let x=0;x<36;x+=9)rect(X+x*U,top,2,bot-top,'#d66f673f')
 for(let x=0;x<36;x+=.72)at(X+x*U,top+10,k,()=>{oval(0,0,6,4,inkColor);path('M0 0q-10 -24 6 -24',null,inkColor,4)})
 for(let [a,b,h] of s.shelves){
 let [x,y]=proj(a,0,h),w=(b-a)*U
 rect(x,y,w,U*.76,'#bc5944',U*.1,inkColor,2)
 rect(x+U*.1,y+U*.12,w-U*.1,U*.5,'#f9d399',3,inkColor,1.5)
 for(let i=1;i<4;i++)rect(x+U*.14,y+U*(.12+i*.12),w-U*.18,1,'#ac7757')
 rect(x,y,w,U*.12,green,3,inkColor,2)
 }
 for(let printed of [true,false]){
 c.beginPath()
 for(let a of s.lines)if(a.printed===printed){c.moveTo(...proj(a.x,0,a.y));c.lineTo(...proj(a.u,0,a.v))}
 c.strokeStyle=printed?'#825597':inkColor;c.lineWidth=U*.104;c.stroke()
 c.strokeStyle='#ffffff44';c.lineWidth=U*.024;c.stroke()
 }
 for(let g of s.gates){
 if(Math.abs(g.x-s.cam)>10)continue
 let ok=threaded(g),complete=stage?g.passed===3:!!(g.passed&1)
 at(...proj(g.x,0,g.y),U/60,()=>{
 let radius=g.r*50.4,col=complete?'#628e80':ok?'#208a72':'#b14335'
 if(!complete){
 c.save();c.setLineDash([4,8]);c.globalAlpha=.5
 path('M0 -420V-'+(radius+7)+' M0 '+(radius+7)+'V400',null,col,2)
 c.restore()
 }
 oval(0,0,radius,radius,null,white,8)
 oval(0,0,radius,radius,null,col,4)
 if(!ok&&!complete)oval(0,0,3,3,col)
 if(ok||complete)label('✓',0,-radius-13,18,col)
 for(let i=0;i<(stage?2:1);i++)oval(stage?i*12-6:0,radius+12,4,4,g.passed&(1<<i)?(i?red:gold):white,inkColor,1.2)
 })
 }
 if(s.wall)at(...proj(s.wall,0,0),U/60,()=>{
 for(let y=-125;y<4;y+=8)path('M-9 '+y+'l18 -8',null,'#825597',6)
 label('SİL',0,-146,16,'#825597')})
 for(let x of s.sharpeners){
 let h=s.shelves.find(b=>b[0]<=x&&b[1]>=x)[2]
 at(...proj(x,0,h+.83+.08*Math.sin(clock*4)),U/60,()=>{
 c.rotate(-.2);rect(-23,-16,46,32,gold,6,inkColor,2.5);rect(-8,-12,25,14,'#b6d2cf',2,inkColor);oval(4,-5,3,3,inkColor);oval(-17,1,5,10,inkColor)
 star(22,-21,9,white)})}
 let gy=stage?s.shelves.at(-1)[2]:1
 at(...proj(s.goal,0,gy),U/60,()=>{oval(0,-3,64,7,'#e5a63180');star(0,-38+Math.sin(clock*3)*4,22,gold);if(hold)rect(-36,-78,96*hold,7,green,3)})
 for(let p of P)character(p)
 for(let a of [s.brush,s.drag?.erase&&s.drag.pos])if(a)oval(...proj(a[0],0,a[1]),U*.53,U*.45,'#ef735955',red,2)
 c.restore()
 at(W/2,0,k,()=>{
 rect(-236,8,472,49,inkColor,18)
 label('Defter Arası   /   '+['Ters kıvrım','Dalgalı geçit','İğne deliği'][stage],0,32,24,white,'Georgia')
 let h=hold>0?'Buluştunuz!':t<until?msg:s.lead<.001?'Grafit bitti! Eski yolu silin veya sarı kalemtıraşa dokunun.':objective()
 rect(-460,65,920,37,white,17);label(h,0,84,16)
 })
 at(16,17,k,()=>{
 rect(0,0,228,67,inkColor,16);label('GRAFİT     '+(Math.floor(s.lead*10)/10).toFixed(1)+' / 9 m',114,20,16,white)
 rect(18,39,192,12,'#545366',6);rect(18,39,192*s.lead/leadLimit,12,s.lead<1?red:gold,6)})
 for(let i of [0,1])at(W*(i?.75:.25),H-48*k,k,()=>{
 let r=i^swap
 rect(-284,-37,568,74,white,17,inkColor,3)
 label('P'+(r+1)+'   '+(i?'Silgi':'Kalem')+'    ·    '+(r?'← → hareket   M zıpla':'A D hareket   Boşluk zıpla'),0,-13,17)
 label(i&&stage===2?(r?'K':'F')+' ile ekran gerisindeki grafiti al • Yönle sil':i&&s.wall?(r?'K':'F')+' tuşuna basarak mor duvarı aç':i?(r?'K + oklar':'F + WASD')+' ile sil  •  Sağ fareyle de silebilirsin':'Sol fareyi basılı tutup serbestçe çiz',0,14,16,'#85442e')
 })
}
