'use strict'
const chapters=[
['Defter Arası','Kalem','Silgi','Sol fareyle serbestçe çiz. Grafit çizgi uzunluğuna göre azalır.','Güç ve yön tuşlarıyla ya da sağ fareyle sil. Grafiti geri kazan.','Çocuklar kaldırıma bir kapı çizdi. Kapı içeriden açıldı. Şimdi aynı defterin iki ayrı yüzündeler.','Köprü çizip birlikte ilerleyin. Kalemtıraş grafiti doldurur, silinen yol grafit kazandırır.'],
['Cep Göğü','Kanat','Minik','Basılı tutarak uç. İki saniyelik nefesin var.','Basılı tutarak küçül ve dar kemerlerden geç.','Çatıda bir gökyüzü cebi var. İçinden tersine esen bir rüzgâr çıkıyor.','Minik yanındayken Kanat uçarsa birlikte yükselirsiniz. Her kemeri açmak için Minik içinden geçsin.'],
['Renk Sirki','Atıcı','Boya','Boya topunu yıldız hedefine gönder.','Havuzda renk topla. Yakında arkadaşına aktar.','Renklerini kaybeden sirk yeniden açılmayı bekliyor.','Boya renkli dairede dolsun. Atıcı yakında topu alsın ve hedefi boyasın.'],
['Yağmur Konseri','Damla','Nota','Boruyu doldurmak için damla işaretinde bas.','Halka büyüyünce nota işaretinde bas.','Yağmur tavana yağıyor. Piyanonun tuşlarından bir merdiven yapabilir misiniz?','Damla boruyu doldursun. Nota, ritim halkası altın olduğunda çalsın.'],
['Saat Kulesi','Tik','Tak','Güneş plakasına basıp saati kur.','Ay plakasında arkadaşınla aynı anda bas.','Kulenin iki akrebi de kendini yelkovan sanıyor.','Ayrı plakalarda güçlerinizi birlikte basılı tutun. Köprü kapanmadan koşun.'],
['Uçurtma Postası','Makara','Uçurtma','Yere tutunup ipi sabitle.','İp sabitken basılı tutup ileri süzül.','Bir mektup eve giden sokağın adını taşıyor. Rüzgâr adresi uçurmak üzere.','Makara sabit zeminde tutunsun. Uçurtma uçup karşıdaki posta damgasına bassın.'],
['Ayna Gölü','Işık','Gölge','Güneş işaretinden yolu aydınlat.','Görünen izlerin yanındayken basılı tutarak yolu sabitle.','Gölde gölgeler sahiplerinden önce hareket ediyor.','Işık güneşte sabit dursun. Gölge ışıklı yolu basılı tutarak geçsin.'],
['Karnaval Fırtınası','Atıcı','Boya','Basılı tutarak boya fırlat.','Havuzdan boya alıp yakında aktar.','Bay Borazan son kapıyı yuttu! Nefes alırken papyonunu boyayın.','Şeritlerden kaçın, dalgaların üzerinden atlayın. Borazan soluklanınca ateş edin.'],
['Eve Son Çizgi','Kalem','Silgi','Yönle çiz, basılı tutarak kanat aç.','İzi sil, dar kapıda basılı tutarak küçül.','Kaldırım karşıda. Biriniz kapıyı tamamlayın, diğeriniz önündeki duvarı silin.','İlk yolu çizin. Silgi duvarı açsın. İkinci boşlukta yan yana durup birlikte uçun.']
]
const $=s=>document.querySelector(s),overlay=$('#overlay'),keys=new Set(),tap=new Set()
let audio,muted=false,done=[],saved=0,savedStage=0,swap=false,mode='',level=0,stage=0,t=0,P,tiles,ink,flags,hold,msg,until,shot,shots,fx,boss,deaths=0
try{let d=JSON.parse(localStorage.getItem('cizgi1'));if(d){done=d.done;saved=d.level;savedStage=d.stage||0;swap=d.swap}}catch{}
function save(){try{localStorage.setItem('cizgi1',JSON.stringify({done,level,swap,stage:mode==="end"?0:stage}))}catch{}saved=level}
function tone(h=480,d=.12){if(muted||!audio)return;let a=audio.createOscillator(),g=audio.createGain();a.type='triangle';a.frequency.value=h;a.connect(g);g.connect(audio.destination);g.gain.value=.09;g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+d);a.start();a.stop(audio.currentTime+d)}
function unlock(){try{audio??=new AudioContext();audio.resume()}catch{}}
$('#sound').onclick=()=>{muted=!muted;$('#sound').textContent=muted?'Ses kapalı':'Ses açık';unlock();tone()}
const btn=(s,f,c='')=>'<button class="'+c+'" onclick="'+f+'">'+s+'</button>'
function menu(m){
 if(!level&&paper)paper.drag=null;mode=m;keys.clear();tap.clear();overlay.hidden=!m;if(!m)return
 let c=chapters[level],body='',back=btn('Geri',"menu('pause')")
 if(m==='list')body='<h1>Hayal katları</h1><div class=grid>'+chapters.map((a,i)=>btn((done.includes(i)?'✓ ':'')+(i+1)+' · '+a[0]+'<span>'+a[1]+' & '+a[2]+'</span>', 'start('+i+')',i===level?'primary':'')).join('')+'</div>'+back
 else if(m==='end')body='<h1>'+(level===8?'Yeniden sokaktayız!':'Kat tamamlandı!')+'</h1><p>'+(level===8?'Kapı kapanırken kaldırımda tek bir damla yukarı süzüldü.':c[0]+' geride kaldı. İki arkadaş asansörün farklı pencerelerinden baktı.')+'</p><p>'+done.length+' / 9 kat · '+deaths+' düşüş</p>'+btn(level===8?'Baştan oyna':'Sonraki kat','start('+((level+1)%9)+')','primary')+btn('Katlar',"menu('list')")
 else if(m==='lost')body='<h1>Bir nefes daha!</h1><p>Bay Borazan’ın kırmızı şeridinden çıkın. Beyaz ses dalgası yaklaşınca zıplayın. Papyonu açıldığında boya atın.</p>'+btn('Karşılaşmayı tekrarla','retry()','primary')+btn('Katlar',"menu('list')")
 else{
 let intro=m==='intro', title=intro&&level===0?'Aramızda Bir Çizgi':c[0]
 body='<small>KAT 0'+(level+1)+' &nbsp; / &nbsp; '+(intro?'İKİ KİŞİLİK MACERA':'DURAKLATILDI')+'</small><h1>'+title+'</h1><p>'+(intro&&!stage?c[5]:objective())+'</p><div class=grid>'+[0,1].map(i=>'<div class=card><b>'+(i+1)+' · '+c[1+(i^swap)]+'</b><p>'+(i?'Oklar · M zıpla · K güç':'WASD · Boşluk zıpla · F güç')+'</p>'+c[3+(i^swap)]+'</div>').join('')+'</div>'+btn(intro?(stage?'Kaldığınız odadan başla ▸':'Birlikte başla ▸'):'Devam et','play()','primary')+btn('Katlar · '+done.length+'/9',"menu('list')")+btn('Rolleri değiştir','change()')+(!intro?btn('Odayı yenile','retry()'):'')+'<p style="font-size:13px">Aynı klavyede iki oyuncu &nbsp; • &nbsp; Esc menü &nbsp; • &nbsp; R odayı yeniler</p>'
 }
 $('section').innerHTML=body
}
function start(i){level=i;stage=deaths=0;reset();save();menu('intro')}
function play(){document.activeElement?.blur();unlock();tone();menu('')}
function change(){swap=!swap;save();menu(mode)}
function retry(){reset();play()}
onkeydown=e=>{if(e.repeat)return;if(e.code==='Escape'){mode? (mode==='lost'||mode==='end'?start(level):play()):menu('pause');return}
if(mode){if(e.code==='Enter'&&e.target.tagName!=='BUTTON'){if(mode==='intro'||mode==='pause')play();else if(mode==='lost')retry();else if(mode==='end')start((level+1)%9)}return}
e.preventDefault();if(e.code==='KeyR')return retry();keys.add(e.code);tap.add(e.code)}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{if(!mode)menu('pause')}
const dist=(p,x,z)=>Math.hypot(p.x-x,p.z-z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),id=(x,z)=>x+','+z
function block(x,w,z=-2,d=5,y=0,kind='paper',side=2){tiles.push({x,w,z,d,y,kind,side})}
function reset(){
 stock=0;loose=level===0?(stage?[[2+1,2],[6,2],[10,2]]:[[3,1],[5,-1]]):[];t=hold=until=0;msg='';tiles=[];ink=new Map;flags=[0,0];shots=[];fx=[];shot=null
 P=[0,1].map(i=>({i,x:1,z:stage?(i?1:-1):0,y:0,v:0,ground:true,safe:[1,stage?(i?1:-1):0,0],cd:0,air:2,load:0,inv:0,face:1,walk:0,coyote:0}))
 if(!level){sheet();return}
 boss={hp:12,lives:6,timer:0,lane:0,wave:0,cycle:-1}
 if(!stage){for(let i=0;i<2;i++){block(0,3,-1,3,0,'paper',i);block(7,3,-1,3,0,'paper',i)
 if((level===0||level===8)&&!i)continue
 let s=sideZ(i);block(3,2,s<0?-2:1,2,.25,'mint',i);block(6,1,s<0?0:-1,2,.2,'mint',i)}}
 else if(level===7){block(0,11,-3,7);P[1].x=3}
 else {block(0,3);block(7,3);block(14,3)}
}
function ground(p,x=p.x,z=p.z){
 let a=tiles.find(b=>(b.side===2||b.side===p.i)&&x>=b.x-.5&&x<b.x+b.w-.5&&z>=b.z-.5&&z<b.z+b.d-.5)
 if(a)return a
 if((stage||p.i)&&loose.some(([u,v])=>u===Math.round(x)&&v===Math.round(z)))return {y:0,kind:"loose"}
 if((stage||!p.i)&&ink.has(id(Math.round(x),Math.round(z))))return {y:0,kind:'ink'}
 return null
}
const book=()=>level===0||level===8
function objective(){
 if(!level)return ['Çizgiyi iki halkanın içinden geçir ve üzerinden yürü. Silgi mor duvarı açsın.','İkiniz de yeşil halkalardan yürüyün. Sarı kalemtıraşlar grafiti doldurur.','Dar halkalara dikkat! Son köprü için geçtiğiniz yolu silerek grafit kazanın.'][stage]
 if(!stage)return book()?'Kalem yolu çizsin • Silgi taramayı açsın • İkiniz de yıldızlara ulaşın':'Önce renkli düğmende gücünü kullan. Sonra kendi yıldızına ulaş.'
 if(level===0&&stage===1)return 'Silgi, orta adadaki taramayı aç. Kalem, işaretli sıradan devam et.'
 if(level===7&&boss.hp<=0)return 'Kapı açıldı! Birlikte sağdaki yıldıza koşun.'
 return chapters[level][6]
}
function say(s){if(msg!==s||t>until){msg=s;until=t+1.7}}
function spark(x,z,y=0){tone(680);for(let i=0;i<10;i++)fx.push({x,z,y,a:i*2.4,life:.55})}
function bridge(j,z=0,k='mint'){let x=3+j*7;if(!tiles.some(b=>b.x===x&&b.side===2))block(x,4,z,1,0,k);flags[j]=1;spark(x,z)}
function draw(p){
 if(!p.act){p.tip=null;return}
 if(!p.tip){if(!p.ground)return;p.tip=[Math.round(p.x),Math.round(p.z)]}
 if(p.cd>0)return
 let [x,z]=p.tip;let dx=p.dx,dz=p.dz;if(!dx&&!dz)dx=1;if(dx)dz=0;x+=dx;z+=dz
 if(!stage&&p.x<1.5&&x===2){p.tip=[2,z];p.cd=.05;return}
 if(x<3||x>(stage?13:6)||Math.abs(z)>2||x>=7&&x<=9){say('Boşluğun kenarında dur ve boşluğa doğru çiz.');return}
 if(loose.some(([u,v])=>u===x&&v===z)){p.tip=[x,z];p.cd=.18;return}
 if(stage===1&&x>=10&&(!flags[1]||z!==-1)){say('Önce taramayı silin. Yıldızlı sıradan çizin.');return}
 if(level===8&&stage&&x>=10)return
 if(ink.size>=6&&!ink.has(id(x,z))){say('Grafit bitti! Silgi, gerideki yolu sil.');return}
 ink.set(id(x,z),[x,z]);p.tip=[x,z];p.cd=.18;tone(310+ink.size*46)
}
function erase(p){
 if(!p.act||p.cd>0)return
 if(!stage&&dist(p,2,0)<1.6&&!flags[1]){flags[1]=1;p.cd=.3;spark(2,0);return}
 if(stage===1&&dist(p,8,1)<1.5&&!flags[1]){flags[1]=1;spark(8,1);return}
 if(!stage)return
 let a=[...ink.values()].filter(([x,z])=>dist(p,x,z)<=2.25&&(x<p.x-.45||p.dx<0||p.dx>0&&x>p.x)&&!P.some(q=>Math.round(q.x)===x&&Math.round(q.z)===z)).sort((a,b)=>a[0]-b[0])
 if(a.length){let [x,z]=a[0];ink.delete(id(x,z));p.cd=.35;spark(x,z)}
 else say('Silmek için boş bir çizgiye yaklaş.')
}
function sideZ(i){return book()?-1:((level+i)%2?1:-1)}
function pad(i){return [level===5?0:level===6?2:1,sideZ(i)]}
function lesson(i){
 return [
 ['',''],['Kanat işaretinde yüksel ve adalara uç.','Gücünü kullanarak dar kapıdan geç.'],
 ['Daireden hedefi boya.','Havuzdan boya topla.'],
 ['Boruyu doldur.','Halka sarıyken gücünü kullan.'],
 ['Saati kur, süre dolmadan karşıya atla.','Saati kur, süre dolmadan karşıya atla.'],
 ['Makarayı sabitle ve yola çık.','Gücünü tutarak uç.'],
 ['Yolu aydınlat.','Gölgedeki basamakları görünür yap.'],
 ['İlk hedefi boya.','Renk havuzunu etkinleştir.']
 ][level][i]
}
let loose,stock
function recycle(p){
 if(!p.act||p.cd>0||level!==0||!p.ground)return false
 let i=loose.findIndex(([x,z])=>dist(p,x,z)<1.65&&!P.some(q=>Math.round(q.x)===x&&Math.round(q.z)===z&&(stage||q.i)))
 if(i>=0&&!p.dx&&!p.dz){let [x,z]=loose.splice(i,1)[0];stock++;p.cd=.4;spark(x,z);say('Çizgiyi aldın. Yön + güç ile boşluğa yerleştir.');return true}
 if(stock&&(p.dx||p.dz)){
 let x=Math.round(p.x)+p.dx,z=Math.round(p.z)+(p.dx?0:p.dz)
 if(!ground(p,x,z)&&x>=0&&x<=(stage?16:9)&&Math.abs(z)<=2){stock--;loose.push([x,z]);spark(x,z);p.cd=.45}
 else say('Çizgiyi boş bir kareye yönelt.')
 return true}
 return false
}
function powers(dt){
 let [a,b]=P
 if(book()){
 if(level!==8||!stage||a.x<7)draw(a)
 let wall=!flags[1]&&(!stage||stage===1&&dist(b,8,1)<1.5)
 if(wall||!recycle(b))erase(b)
 if(level===8&&stage&&flags[1]&&a.x>=7)fly(a,b,dt,true)
 return}
 if(!stage){
 for(let p of P){
 let i=p.i,[x,z]=pad(i)
 if(p.act&&!flags[i]&&dist(p,x,z)<.85){
 if(level===3&&i&&t%1.6<.88){say('Altın halkayı bekle.');continue}
 flags[i]=level===4?t+5:1;spark(x,z)
 }
 if(level===4&&flags[i]&&p.x>=6.5&&p.ground)flags[i]=Infinity
 if(level===4&&flags[i]&&t>flags[i]&&p.x<6.5){flags[i]=0;p.safe=[1,0,0];respawn(p);say('Saat durdu. Plakayı yeniden kur.')}
 if(flags[i]&&(level===1&&!i||level===5&&i))fly(p,P[1-i],dt,false)
 }
 return}
 if(level===7){fight(dt);return}
 for(let j=0;j<2;j++){
 let x=1+7*j
 if(level===1){
 if(a.x>=x-1.5&&a.x<x+5.5)fly(a,b,dt,true)
 if(!flags[j]&&b.act&&dist(b,x+6,0)<1.6)bridge(j)
 }
 if(level===2&&!flags[j]){
 if(b.act&&dist(b,x,1)<1.3&&!b.load){b.load=1;tone()}
 if(b.load&&dist(a,b.x,b.z)<2.6&&!a.load){b.load=0;a.load=1;tone(840)}
 if(a.act&&a.load&&dist(a,x,-1)<1.5){a.load=0;bridge(j,j?1:-1)}
 }
 if(level===3&&!flags[j]){
 if(a.act&&dist(a,x,-1)<1.2&&!flags['water'+j]){flags['water'+j]=1;spark(x,-1)}
 if(b.press&&dist(b,x,1)<1.3){
 if(!flags['water'+j])say('Önce Damla boruyu doldursun.')
 else if(t%1.6>.88)bridge(j,j?-1:1)
 else say('Altın halkayı bekle!')}}
 if(level===4){
 if(!flags[j]&&a.act&&b.act&&dist(a,x,-1)<1.3&&dist(b,x,1)<1.3){bridge(j);flags[j]=t+6}
 if(flags[j]&&t>flags[j]&&flags[j]!==Infinity){
 if(P.every(p=>p.x>x+5.5&&p.safe[0]>=x+6))flags[j]=Infinity
 else {flags[j]=0;tiles=tiles.filter(r=>r.x!==x+2);for(let p of P)if(p.x>x+1.5){p.x=x;p.z=p.i?1:-1;p.safe=[x,p.z,0]}say('Süre doldu. Birlikte tekrar kurun.')}}}
 if(level===5&&!flags[j]){
 if(a.act&&a.ground&&dist(a,x,0)<1.7&&b.x>=x-1.5&&b.x<x+5.5)fly(b,a,dt,false)
 if(b.act&&b.ground&&dist(b,x+7,0)<1.5)bridge(j)
 }
 if(level===6&&!flags[j]){
 let on=a.act&&dist(a,x,0)<1.5
 flags['light'+j]=on
 if(on&&b.act&&b.x>x+1&&b.x<x+6&&Math.abs(b.z-(j?-1:1))<.62){
 let n=clamp(Math.round(b.x)+1,x+2,x+5)
 for(let k=x+2;k<=n;k++)ink.set(id(k,j?-1:1),[k,j?-1:1])
 if(n===x+5){flags[j]=1;spark(n,j?-1:1)}
 }}
 }
}
function fly(p,q,dt,carry){
 if(p.act&&p.air>0&&p.y>=-.35){
 p.air-=dt;p.v=p.y<1.15?2.8:.3;p.ground=false
 if(carry&&dist(q,p.x,p.z)<1.7&&q.y>-.5){q.x=p.x-.42;q.z=p.z+.48;q.y=p.y;q.v=p.v;q.ground=false;q.carried=true}}
}
function fight(dt){
 let [a,b]=P,B=boss;if(B.hp<=0)return
 let period=B.hp>8?5:B.hp>4?4.3:3.8
 B.timer-=dt
 if(B.timer<=0){B.timer=period;B.cycle++;B.lane=clamp(Math.round(P[B.cycle%2].z),-2,2);B.wave=11;B.hit=false;tone(170,.4)}
 B.open=B.timer<2.1;B.blast=B.timer<period-1.1&&B.timer>period-1.55
 if(B.timer<period-1.1)B.wave-=dt*(B.hp>4?4.6:5.7)
 if(b.act&&dist(b,2,0)<1.8&&!b.load&&b.cd<=0){b.load=4;b.cd=.6;tone(560)}
 if(b.load&&dist(a,b.x,b.z)<3.1&&!a.load){a.load=b.load;b.load=0;tone(740)}
 if(a.act&&a.load&&a.cd<=0&&B.open){a.load--;a.cd=.33;shots.push({x:a.x,z:a.z,y:a.y+1});tone(970)}
 for(let s of shots){s.x+=dt*16;s.z*=1-dt*6;if(s.x>=10.7){B.hp--;spark(10,0,1);if(!B.hp){shots=[];return}}}
 shots=shots.filter(s=>s.x<10.7)
 for(let p of P)if(p.inv<=0&&((B.blast&&Math.abs(p.z-B.lane)<.8)||(B.wave<10.9&&Math.abs(p.x-B.wave)<.34&&p.y<.33))){
 B.lives--;p.inv=1.6;tone(105,.3);if(B.lives<=0){menu('lost');return}}
}
function respawn(p){[p.x,p.z,p.y]=p.safe;p.v=0;p.ground=true;p.tip=null;p.air=2;p.inv=1;deaths++;tone(140)}
function tick(dt){
 if(!level)return tickSheet(dt)
 t+=dt
 for(let p of P){let r=p.i^swap,k=r?'KeyK':'KeyF',j=r?'KeyM':'Space'
 p.dx=+keys.has(r?'ArrowRight':'KeyD')-keys.has(r?'ArrowLeft':'KeyA');p.dz=+keys.has(r?'ArrowDown':'KeyS')-keys.has(r?'ArrowUp':'KeyW')
 p.act=keys.has(k)||tap.has(k);p.press=tap.has(k);p.jump=tap.has(j);p.cd-=dt;p.inv-=dt;p.carried=false
 }
 powers(dt)
 for(let p of P){
 if(p.carried)continue
 let lock=book()&&!p.i&&p.act&&!(level===8&&stage&&p.x>=7)
 if(stage&&level===5&&p.i===0&&p.act&&p.ground){p.dx=p.dz=0}
 if(p.jump&&p.coyote>0&&!lock&&!(level===0&&stage===2)){p.v=6.5;p.ground=false;p.coyote=0;tone(425)}
 let speed=lock?0:4.4/Math.max(1,Math.hypot(p.dx,p.dz))
 let nx=p.x+p.dx*speed*dt,nz=p.z+p.dz*speed*dt
 if(p.dx)p.face=p.dx
 if(speed&&(p.dx||p.dz))p.walk+=dt*14;else p.walk=0
 if(!stage&&p.i&&book()&&!flags[1])nx=Math.min(2.2,nx)
 if(!stage&&!book()&&!flags[p.i])nx=Math.min(2.2,nx)
 if(!stage&&level===1&&p.i&&!p.act&&p.x<2.5&&nx>=2.5){nx=2.46;say('Minik geçerken gücünü basılı tutsun.')}
 if(stage===1&&book()&&!flags[1])nx=Math.min(9.2,nx)
 if(stage&&level===1&&p.i&&!p.act&&[7,14].some(x=>nx>x-.45&&p.x<=x-.45)){nx=p.x;say('Minik, geçitte gücünü basılı tut!')}
 if(stage&&level===7){nx=clamp(nx,0,10);nz=clamp(nz,-3,3)}
 let g=ground(p,nx,nz)
 if(!g||g.y<=p.y+.31){p.x=nx;p.z=nz}else g=null
 let prev=p.y;p.v-=18*dt;p.y+=p.v*dt;p.ground=false;p.coyote-=dt
 if(g&&prev>=g.y-.31&&p.y<=g.y&&p.v<=0){p.y=g.y;p.v=0;p.ground=true;p.coyote=.1;p.air=2
 if(g.kind==='paper'&&p.x>=g.x-.1&&p.x<=g.x+g.w-.9&&Math.abs(p.z)<=1.85)p.safe=[Math.round(p.x),Math.round(p.z),g.y]}
 if(p.y<-3)respawn(p)
 }
 let end=stage?level===7?9:15:8
 let ok=P.every(p=>dist(p,end,0)<1.48&&p.ground)&&(!stage||level!==7||boss.hp<=0)
 hold=ok?hold+dt:0
 if(hold>=1){tone(920,.45)
 if(!stage||level===0&&stage===1){stage++;keys.clear();reset();save();say(objective())}
 else{if(!done.includes(level))done.push(level);menu('end');save()}}
 fx=fx.filter(f=>(f.life-=dt)>0);tap.clear()
}
