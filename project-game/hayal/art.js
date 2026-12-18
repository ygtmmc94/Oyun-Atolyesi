'use strict'
const canvas=$('canvas'),c=canvas.getContext('2d'),inkColor='#292939',white='#fff4d3',red='#ed7059',gold='#ffc249',green='#68c2ac',sky=document.createElement('canvas')
let W,H,U,X,Y,clock=0
const schemes=[['#74baba','#ffe2ae','#72968a'],['#649acf','#ffeae0','#948bbe'],['#df776a','#ffcf8e','#ad5e65'],['#546b96','#b9d6d7','#546786'],['#967192','#ffbc80','#84627a'],['#51a5b0','#f8e1c1','#537d8b'],['#354372','#b798c0','#444376'],['#b45149','#ffb851','#823c4d'],['#6db2bd','#ffe5a6','#70887c']]
function path(d,f,s=inkColor,w=2){let p=new Path2D(d);if(f){c.fillStyle=f;c.fill(p)}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke(p)}}
function oval(x,y,r,h,f,s=null,w=2){c.beginPath();c.ellipse(x,y,r,h,0,0,7);if(f){c.fillStyle=f;c.fill()}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke()}}
function rect(x,y,w,h,f,r=0,s=null,l=2){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=f;c.fill();if(s){c.strokeStyle=s;c.lineWidth=l;c.stroke()}}
function label(str,x,y,size,color=inkColor,font='system-ui',align='center'){c.font='800 '+size+'px '+font;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y)}
function at(x,y,k,f){c.save();c.translate(x,y);c.scale(k,k);f();c.restore()}
function backdrop(){
 let [a,b,d]=schemes[level],g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,a);g.addColorStop(.68,b);g.addColorStop(1,d);rect(0,0,W,H,g)
 oval(W*.77,H*.3,H*.13,H*.13,'#fff3caa8')
 for(let i=0;i<17;i++)at(((i*337)%997)/997*W,H*(.13+(i%5)*.085),H/800*(.55+i%4*.23),()=>{
 path('M-130 0Q-120 -18 -88 -14Q-81 -58 -48 -42C-46 -96 56 -110 59 -44Q93 -53 93 -23Q139 -29 150 0Q5 18 -130 0','#fff4d687',null)})
 for(let j=0;j<2;j++)for(let i=0;i<24;i++){
 let x=W*i/22,h=H*(.2+.11*Math.sin(i*7+j)+j*.03),y=H*(.76+j*.18)-h
 c.globalAlpha=.18+j*.14;rect(x,y,W/19,H,d);path('M'+x+' '+y+'l'+W/38+' -44l'+W/38+' 44Z',d,null)
 for(let k=0;k<3;k++)rect(x+8,y+12+22*k,9,14,white,3)}
 c.globalAlpha=1
 for(let j=0;j<2;j++)for(let i=0;i<20;i++)oval(i*W/18,H*(1.02-j*.02),W/12,H*(.13+.06*Math.sin(i*4+j)),j?'#25445266':'#fff1bf77')
 let pix=c.getImageData(0,0,W,H),v=pix.data
 for(let i=0;i<v.length;i+=4){let n=(Math.random()-.5)*13;v[i]+=n;v[i+1]+=n;v[i+2]+=n}
 c.putImageData(pix,0,0);sky.width=W;sky.height=H;sky.getContext('2d').drawImage(canvas,0,0);sky.level=level
}
function resize(){W=canvas.width=Math.max(900,innerWidth);H=canvas.height=Math.round(W*innerHeight/innerWidth);c.lineCap=c.lineJoin='round';backdrop()}
function proj(x,z,y=0){return [X+U*(x+.23*z),Y+U*(.55*z-.84*y)]}
function polygon(points,f,s,w){path('M'+points.map(a=>a.join(' ')).join('L')+'Z',f,s,w)}
function slab(b){
 let {x,w,z,d,y,kind}=b,l=x-.5,r=l+w,n=z-.5,f=n+d,A=proj(l,n,y),B=proj(r,n,y),C=proj(r,f,y),D=proj(l,f,y),h=kind==='paper'?.55:.2
 let down=([a,b],m=1)=>[a,b+h*U*m],col=kind==='paper'?[red,green,gold][Math.floor(x/7)%3]:kind==='loose'?'#9d75be':green
 polygon([A,D,down(D),down(A)],'#985650',inkColor,2)
 polygon([D,C,down(C),down(D)],col,inkColor,2)
 if(kind==='paper'){
 polygon([down(D,.14),down(C,.14),down(C,.79),down(D,.79)],'#fcd397',inkColor,1.5)
 for(let k=.25;k<.8;k+=.16)polygon([down(D,k),down(C,k)],null,'#a46245',.8)
 for(let i=0;i<3;i++)at(...down(D,.45),U/65,()=>{rect(14+i*14,-6,5,12,col,2,inkColor,1)})
 }
 polygon([A,B,C,D],kind==='ink'?'#495166':kind==='loose'?'#caa2ee':kind==='paper'?white:'#a7ddbb',inkColor,2)
 if(kind==='paper'){
 for(let i=1;i<w;i++)polygon([proj(l+i,n,y),proj(l+i,f,y)],null,'#69a6af88',1)
 for(let i=1;i<d;i++)polygon([proj(l,n+i,y),proj(r,n+i,y)],null,'#69a6af88',1)
 polygon([proj(l+.28,n,y),proj(l+.28,f,y)],null,'#ef7868',1.4)
 for(let i=0;i<w*2;i++){let [u,v]=proj(l+.25+i*.5,n,y);oval(u,v+3,U*.07,U*.05,inkColor);path('M'+u+' '+(v+3)+'q-10 -20 2 -18',null,inkColor,3)}
 }else if(kind==='ink'||kind==='loose')at(...proj(x,z),U/60,()=>{for(let i=-9;i<13;i+=6)path('M-21 '+i+'l42 -3',null,'#ffffffaa',1.6)})
}
function star(x,y,r,f){let pts=Array.from({length:10},(_,i)=>[x+Math.sin(.628*i)*r*(i%2?.48:1),y-Math.cos(.628*i)*r*(i%2?.48:1)]);polygon(pts,f,inkColor,1.7)}
function marker(x,z,str,col=gold,r=.43){
 at(...proj(x,z),U/60,()=>{oval(0,0,60*r,32*r,col,inkColor);oval(0,0,50*r,25*r,null,white,1.6);label(str,0,0,17)})}
function exit(x){
 at(...proj(x,0),U/60,()=>{
 oval(0,0,59,29,'#ffba3866','#fffcda',3);oval(0,0,49,23,'#fff7df88','#ae6038',1)
 star(0,-33+5*Math.sin(clock*3),22,gold)
 if(hold)rect(-42,-71,84*hold,7,green,4)
 })
}
function character(p){
 let [x,y]=proj(p.x,p.z,p.y),i=p.i,role=book()?i:level===7?4+i:level*2+i,small=i&&p.act&&(level===1||level===8),s=U/64*(small?.56:1),bounce=Math.sin(clock*5+i)*2,walk=Math.sin(p.walk)*8
 if(ground(p))oval(...proj(p.x,p.z,ground(p).y),U*.4,U*.125,'#38223648')
 if(p.inv>0&&Math.sin(t*30)<0)return
 at(x,y,s,()=>{
 c.scale(p.face,1)
 let col=i?red:gold
 if((role===2||role===11||level===8&&!i&&stage)&&p.act)for(let k of [-1,1])at(k*18,-38,1,()=>{c.scale(k,1);c.rotate(Math.sin(clock*28)*.6);path('M0 0Q52 -45 43 -12Q40 3 28 0Q32 17 0 7Z',white)})
 for(let k of [-1,1]){
 let u=k*(12+walk),v=p.ground?-6-Math.max(0,k*walk):-11+k*6
 path('M'+k*9+' -26 Q'+(k*7-walk)+' -12 '+u+' '+v,null,inkColor,6)
 oval(u+3,v,11,5,'#854632',inkColor,2)
 path('M'+k*16+' -38q'+k*20+' 0 '+k*14+' '+(p.act?-10:16-k*walk),null,inkColor,5)
 oval(k*30,p.act?-48:-22-k*walk,7,7,white,inkColor,2)}
 c.translate(0,bounce)
 if(role===0){path('M-19 -22V-64L0 -96L19 -64V-22Q0 -16 -19 -22',gold);path('M-19 -64L0 -96L19 -64L9 -69L0 -63L-10 -69Z','#ffdda8');path('M-7 -84L0 -96L7 -84Z',inkColor);rect(-18,-29,36,7,'#d78230',2)}
 else if(role===1){rect(-23,-70,46,51,red,10,inkColor,2.5);rect(-23,-32,46,13,white,5,inkColor)}
 else {oval(0,-42,25,25,col,inkColor,2.6);oval(-10,-58,7,3,'#ffffff88')
 if(role===6)path('M-15 -61Q-3 -64 2 -84L17 -61',green)
 else{rect(-18,-79,36,18,i?'#387878':'#ae4339',7,inkColor);label(['','','≋','•','✦','●','','♫','☀','☾','∞','◇','☼','◐'][role],0,-71,15,white)}}
 for(let k of [-1,1]){oval(5+k*8,-47,7.7,12,white,inkColor,1.6);oval(8+k*8,-46,4.6,8,inkColor);path('M'+(8+k*8)+' -47l6 -3v5Z',white,null)}
 path('M-4 -34Q5 -23 15 -36Q5 -32 -4 -34',white,inkColor,1.7)
 })
 at(x,y-s*(role===0?112:99),1,()=>{rect(-16,-10,32,20,inkColor,9);label('P'+((i^swap)+1),0,0,12,white)})
}
function monster(){
 at(...proj(11.6,0,1.4),U/70,()=>{
 c.translate(0,Math.sin(clock*4)*8)
 for(let k=-1;k<=1;k++)at(0,-65,1,()=>{c.rotate(k*.63);path('M-9 0L-14 -48L-32 -65H32L14 -48L9 0',gold);oval(0,-65,32,8,'#aa4239',inkColor)})
 oval(0,0,75,80,'#db5943',inkColor,4)
 for(let i of [-1,1]){oval(i*23,-21,22,32,white,inkColor,3);oval(i*23-9,-20,9,16,inkColor);path('M0 -32L'+i*47+' -61',null,inkColor,7)}
 path('M-41 27Q0 65 41 27Q0 39 -41 27',white,inkColor,3)
 path('M-9 -7L-48 -12L-80 -36V26L-48 6L-9 7Z',gold);oval(-80,-5,12,31,'#722e34',inkColor,3)
 path('M0 72L-40 54V96L0 80L40 96V54Z',boss.open?green:'#7c3042')
 if(boss.open)star(0,76,17,gold)
 })
}
function scene(i){
 let split=!stage,arena=level===7&&stage,w=split?W/2:W
 c.save();c.beginPath();c.rect(i*w,0,w,H);c.clip()
 U=Math.min(w/(split?11.9:arena?16.5:20),H/(split?7:9));X=w*i+w/2-U*(split?4.5:arena?6:8);Y=H*.56
 for(let b of tiles)if((b.side===2||b.side===i)&&!(level===6&&!stage&&!flags[i]&&b.kind==='mint'))slab(b)
 if(stage||!i)for(let [x,z] of ink.values())slab({x,z,w:1,d:1,y:0,kind:'ink'})
 if(stage||i)for(let [x,z] of loose)slab({x,z,w:1,d:1,y:0,kind:'loose'})
 if(!stage&&!book()){
 let active=level===3&&i&&t%1.6>.88
 marker(...pad(i),flags[i]?(level===4&&isFinite(flags[i])?Math.max(0,Math.ceil(flags[i]-t)):'✓'):'!',active?gold:i?red:gold,.7)
 if(!flags[i]&&[2,7].includes(level)&&!i)marker(4,sideZ(i),'◎',red)
 }
 if(book()){
 if((!stage&&i||stage===1)&&!flags[1]){
 let x=stage?8:2,z=stage?1:0
 at(...proj(x,z),U/60,()=>{rect(-24,-53,48,53,'#645c6e',3,inkColor);for(let n=0;n<8;n++)path('M-21 '+(-4-n*6)+'l42 -4',null,white,1);label('✕',0,-27,28,red)})}
 if(level===0&&(stage||i)&&stock>0){
 let q=P[1],x=Math.round(q.x)+q.dx,z=Math.round(q.z)+(q.dx?0:q.dz)
 if(!ground(q,x,z))marker(x,z,'+', '#d5aaff')
 }
 if(stage===1&&flags[1])marker(9,-1,'→',green)
 if(stage||!i){let p=P[0];if(p.tip)marker(...p.tip,'✎',gold,.32)}
 }
 if(stage&&!book()&&!arena)for(let j=0;j<2;j++){
 let x=1+j*7
 if(flags[j]){if(level===4&&isFinite(flags[j]))marker(x,0,Math.ceil(flags[j]-t));continue}
 if(level===1)marker(x+6,0,'↧',red)
 if(level===2||level===3||level===4){marker(x,-1,level===2?'◎':level===3?(flags['water'+j]?'✓':'♦'):'☀');marker(x,1,level===2?'●':level===3?'♫':'☾',level===3&&t%1.6>.88?gold:red,level===3?.42+t%1.6*.16:.46)}
 if(level===5||level===6)marker(x,0,'☀')
 if(level===5)marker(x+7,0,'✉',red)
 if(flags['light'+j])for(let n=2;n<6;n++)marker(x+n,j?-1:1,'✧',white)
 }
 if(arena&&boss.hp>0){
 marker(2,0,'●',red,.94);monster()
 if(boss.wave===11||boss.blast){let v=boss.lane;polygon([proj(-.5,v-.8),proj(10.5,v-.8),proj(10.5,v+.8),proj(-.5,v+.8)],boss.blast?'#ff3423d9':'#ff34234d',red,2)}
 if(boss.wave<10.9&&boss.wave>-.5)polygon([proj(boss.wave,-3.5,.2),proj(boss.wave,3.5,.2)],null,white,10)
 for(let s of shots)oval(...proj(s.x,s.z,s.y),11,11,green,inkColor)
 }else exit(stage?arena?9:15:8)
 for(let p of [...P].sort((a,b)=>a.z-b.z))if(stage||p.i===i)character(p)
 for(let f of fx){let [x,y]=proj(f.x,f.z,f.y);star(x+Math.cos(f.a)*(.55-f.life)*90,y+Math.sin(f.a)*(.55-f.life)*90,8*f.life,gold)}
 c.restore()
}
function hud(){
 let k=Math.min(W/1200,H/650,1.45)
 at(W/2,0,k,()=>{
 rect(-243,12,486,63,inkColor,21)
 label('0'+(level+1)+'   ✦   '+chapters[level][0],0,35,25,white,'Georgia')
 label(!stage?'I   /   BİRBİRİNİZİ BULUN':stage===2?'III   /   SON KÖPRÜ':'II   /   BİRLİKTE GEÇİN',0,60,12,gold)
 let hint=t<until?msg:objective()
 rect(-525,85,1050,37,'#fff5ddec',18)
 label(hint,0,103,Math.min(17,1690/hint.length))
 if(book()){rect(-166,129,332,32,inkColor,16);label('Grafit  '+(6-ink.size)+' / 6'+(level===0?'    •    Mor çizgi  '+stock:''),0,145,16,white)}
 if(level===2||level===7){rect(-233,130,466,34,inkColor,15);label('Boya  '+P[0].load+' + '+P[1].load+(level===7?'    ♥ '+boss.lives+'    Borazan  '+boss.hp+'/12'+(boss.open?'    ATEŞ!':''):''),0,147,17,white)}
 })
 for(let i of [0,1])at(W*(i?.75:.25),H-52*k,k,()=>{
 let r=i^swap
 rect(-257,-39,514,78,'#ffefcc',19,inkColor,3);rect(-246,-28,62,56,i?red:gold,12,inkColor)
 label('P'+(r+1),-215,0,23)
 label(chapters[level][1+i]+'   ·   '+(r?'Oklar   M zıpla   K güç':'WASD   Boşluk zıpla   F güç'),-167,-13,17,inkColor,'system-ui','left')
 let h=chapters[level][3+i]
 if(level===0&&i)h='Durup sil • Mor çizgiyi yön + güç ile taşı'
 if(level===0&&!i)h='Kenarda dur • Güç + yön ile çiz'
 if(!stage&&!book())h=flags[i]?'Çapraz zıpla ve yıldızda arkadaşını bekle.':lesson(i)
 label(h,-167,13,Math.min(15,660/h.length), '#694238','system-ui','left')
 })
}
function render(){
 if(sky.level!==level)backdrop();c.drawImage(sky,0,0)
 if(!level)return renderSheet()
 canvas.style.cursor="default";scene(0);if(!stage){scene(1);rect(W/2-2,0,4,H,inkColor)}
 hud()
}
let last=0
function frame(now){
 let dt=Math.min(.08,(now-last)/1000);last=now;clock=now/1000
 while(dt>0&&!mode){let s=Math.min(1/90,dt);tick(s);dt-=s}
 render();requestAnimationFrame(frame)
}
bindPaper();level=chapters[saved]?saved:0;stage=savedStage;reset();resize();onresize=resize;menu('intro');requestAnimationFrame(frame)
