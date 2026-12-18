'use strict';
// The sanctuary is earned progression. It has no payment, advertisement or network provider.
const SANCTUARY_TASKS=[
 {id:'restore',name:'Odaya ilk nefes',action:'Odayı toparla',desc:'Tozu kaldır, zemini onar. Bu oda artık senin sığınağın.',stars:1,gold:40,index:-1,x:50,y:75,size:24},
 {id:'rug',name:'Yıldız dokuma halı',action:'Halıyı ser',desc:'Soğuk taşların üstüne yumuşak bir başlangıç.',stars:1,gold:60,index:0,x:49,y:100,size:40,z:1},
 {id:'desk',name:'Büyü masası',action:'Masayı yerleştir',desc:'Yeni rünlerini yazacağın, mektuplarını okuyacağın bir köşe.',stars:2,gold:100,index:1,x:72,y:77,size:29,z:5},
 {id:'shelf',name:'Unutulmuş kitaplık',action:'Kitapları yerleştir',desc:'Dağılan büyü kitapları yeniden bir arada.',stars:2,gold:120,index:2,x:40,y:69,size:23,z:4},
 {id:'lamp',name:'Ateşböceği feneri',action:'Feneri yak',desc:'Sığınak, gece de sıcak ve aydınlık kalsın.',stars:1,gold:80,index:3,x:55,y:37,size:13,z:8},
 {id:'chair',name:'Bulut koltuk',action:'Koltuk köşesini kur',desc:'Uzun bir ayinden sonra dinlenmek de bir büyü.',stars:2,gold:140,index:4,x:24,y:95,size:26,z:10},
 {id:'plant',name:'Ay filizi',action:'Filizi dik',desc:'Biraz su, biraz ışık. Sığınakta yeni bir yaşam.',stars:1,gold:90,index:5,x:90,y:83,size:18,z:9},
 {id:'banner',name:'Muhafızların sancağı',action:'Sancağı as',desc:'Bu kapının ardında dostların için her zaman bir yer var.',stars:2,gold:160,index:6,x:69,y:42,size:14,z:3},
 {id:'familiar',name:'Pırıltı’nın yuvası',action:'Pırıltı’yı karşıla',desc:'Minik gök kedisi, evin yolunu yeniden buldu.',stars:2,gold:180,index:7,x:57,y:93,size:15,z:14},
 {id:'beacon',name:'Yuva yıldızı',action:'Yuva yıldızını uyandır',desc:'Bir zamanlar terk edilmiş bu oda, şimdi geri dönmek istediğin yer.',stars:3,gold:220,index:8,x:83,y:97,size:19,z:15}
];
const SANCTUARY_STORIES=[
 {at:0,title:'Rüzgârın getirdiği anahtar',text:'Fırtınadan kaçarken eski kulenin kapısında küçük bir anahtar buldun. İçerisi sessiz, biraz tozlu… ama pencereden hâlâ umut sızıyor.'},
 {at:3,title:'Masanın çekmecesindeki mektup',text:'Masayı yerleştirince çekmecesinde Vela’nın yarım kalmış mektubunu buldun: “Bir ev, eşyalarıyla değil; geri dönen dostlarıyla tamamlanır.”'},
 {at:4,title:'Kitapların arasındaki iz',text:'Kayıp rün kitabı, yeni kitaplığın en alt rafındaymış. Sayfaların arasında minik mavi pati izleri var. Burada senden önce de meraklı biri yaşamış.'},
 {at:9,title:'Küçük bir misafir',text:'Pırıltı pencerenin önünde belirdi. Gök kedisi fenerin sıcaklığına kıvrıldı ve seni selamladı. Bu oda artık iki kişilik bir yuva.'},
 {at:10,title:'Işığı yanan ev',text:'Yuva yıldızı uyandı. Vela, Milo ve diğer dostların ışığı görüp kapını çaldı. Bir oda döşedin; birlikte yeni hikâyeler yaşayacağınız bir ev kurdun.'}
];
function sanctuaryInt(value,fallback=0,max=1000000){const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):fallback;}
const SANCTUARY_ROOMS=[
 {id:'wind',name:'Rüzgâr Odası',icon:'⌂',hint:'İlk yuvan',names:null},
 {id:'observatory',name:'Yıldız Gözlemevi',icon:'✧',hint:'Gökyüzünün kayıp haritası',names:['Gözlemevini onar','Takımyıldız halısı','Gözlem masası','Yıldız kitaplığı','Kutup feneri','Gece koltuğu','Gece filizi','Gök sancağı','Pırıltı’nın seyir köşesi','Gökyüzü küresi']},
 {id:'garden',name:'Ay Bahçesi',icon:'❧',hint:'Kulenin yeniden filizlenen kalbi',names:['Bahçeyi temizle','Yaprak dokuma','Fide masası','Tohum rafı','Bahçe feneri','Dinlenme koltuğu','Ay çiçeği','Bahçe flaması','Pırıltı’nın bahçe köşesi','Yaşam kristali']}
];
function cleanSanctuaryRoom(s){
 const completed=[];
 if(Array.isArray(s?.completed))for(const t of SANCTUARY_TASKS){if(!s.completed.includes(t.id))break;completed.push(t.id);}
 const upgrades={},decor={};
 for(const t of SANCTUARY_TASKS)if(t.index>=0&&completed.includes(t.id)){
  if(s?.upgrades?.[t.id])upgrades[t.id]=1;
  const d=s?.decor?.[t.id];if(d&&typeof d==='object')decor[t.id]={x:Number.isFinite(d.x)?Math.max(t.size/2,Math.min(100-t.size/2,d.x)):t.x,y:Number.isFinite(d.y)?Math.max(t.size*1.5,Math.min(100,d.y)):t.y,style:['classic','moon','forest'].includes(d.style)?d.style:'classic'};
 }
 return {completed,upgrades,decor,theme:s?.theme==='night'&&completed.length>=5?'night':'day'};
}
function cleanSanctuary(saved){
 const s=saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:null;
 const first=cleanSanctuaryRoom(s),second=cleanSanctuaryRoom(first.completed.length===10?s?.rooms?.observatory:null),third=cleanSanctuaryRoom(second.completed.length===10?s?.rooms?.garden:null);
 const active=s?.activeRoom==='garden'&&second.completed.length===10?'garden':s?.activeRoom==='observatory'&&first.completed.length===10?'observatory':'wind';
 return {version:2,stars:s?sanctuaryInt(s.stars,0):2,earned:s?sanctuaryInt(s.earned,0):0,...first,activeRoom:active,rooms:{observatory:second,garden:third}};
}
if(!KIDS_APP)profile.sanctuary=cleanSanctuary(profile.sanctuary);
let sanctuaryPreview=true,sanctuaryLastChange='',sanctuaryMoving='';
function sanctuaryState(){return profile.sanctuary;}
function sanctuaryRoom(){return SANCTUARY_ROOMS.find(r=>r.id===sanctuaryState().activeRoom)||SANCTUARY_ROOMS[0];}
function sanctuaryRoomState(id=sanctuaryRoom().id){return id==='wind'?sanctuaryState():sanctuaryState().rooms[id];}
function sanctuaryRoomUnlocked(id){const i=SANCTUARY_ROOMS.findIndex(r=>r.id===id);return i===0||i>0&&sanctuaryRoomState(SANCTUARY_ROOMS[i-1].id).completed.length===10;}
function sanctuarySelectRoom(id){if(KIDS_APP||!sanctuaryRoomUnlocked(id)||playing&&!run?.finished)return false;sanctuaryState().activeRoom=id;sanctuaryMoving='';sanctuaryLastChange='';persist();return true;}
function sanctuaryTasks(){const room=sanctuaryRoom(),i=SANCTUARY_ROOMS.indexOf(room);return SANCTUARY_TASKS.map((t,n)=>room.names?{...t,name:room.names[n],action:room.names[n],desc:n===0?room.hint+' · Yeni bir başlangıç.':room.names[n]+' ile bu odayı kendine ait bir yere dönüştür.',gold:t.gold+i*40}:t);}
function sanctuaryStories(){if(sanctuaryRoom().id==='wind')return SANCTUARY_STORIES;const garden=sanctuaryRoom().id==='garden';return [
 {at:0,title:garden?'Uyuyan bahçenin kapısı':'Çatıdaki gizli merdiven',text:garden?'Gözlemevindeki ışık, sarmaşıklarla örtülü kapıyı açtı. Kurumuş bahçe yeniden canlanmayı bekliyor.':'Yuva yıldızı, çatının gizli merdivenini aydınlattı. Burada yarım kalmış bir gökyüzü haritası var.'},
 {at:3,title:garden?'İlk tohum':'Yarım kalan harita',text:garden?'Milo’nun getirdiği tohumları masaya bıraktın. Yeni yaşam küçük bir adımla başlıyor.':'Vela’nın notlarını masaya serdin. Eksik takımyıldızın izini birlikte bulabilirsiniz.'},
 {at:4,title:garden?'Raflardaki mevsimler':'Yıldızların dili',text:garden?'Lina tohumları mevsimlerine göre ayırdı. Dostların bu bahçede kendilerine bir köşe buluyor.':'Eski kitaplardan biri, kulenin altında unutulmuş bir bahçeden söz ediyor.'},
 {at:9,title:'Pırıltı yine yanında',text:garden?'Pırıltı çiçeklerin arasındaki yeni köşesine kıvrıldı. Bahçe artık sessiz değil.':'Pırıltı pencereye yerleşti. Birlikte kayan yıldızları sayıyorsunuz.'},
 {at:10,title:garden?'Yaşayan bir yuva':'Gökyüzünün anahtarı',text:garden?'Yaşam kristali parladı. Üç odalık yuvan dostlarınla, bitkilerle ve kendi seçimlerinle büyüdü.':'Gökyüzü küresi tamamlandı. Işığı aşağıdaki Ay Bahçesi’nin kilidini açtı.'}
 ];}
function sanctuaryNext(){if(KIDS_APP)return null;return sanctuaryTasks()[sanctuaryRoomState().completed.length]||null;}
function sanctuaryChapter(){const count=KIDS_APP?0:sanctuaryRoomState().completed.length;return (KIDS_APP?SANCTUARY_STORIES:sanctuaryStories()).filter(s=>s.at<=count).length-1;}
function sanctuaryDecorate(id,changes){
 if(KIDS_APP||!storageAvailable||playing&&!run?.finished)return false;
 const s=sanctuaryRoomState(),t=sanctuaryTasks().find(t=>t.id===id);if(!t||t.index<0||!s.completed.includes(id))return false;
 const d={x:t.x,y:t.y,style:'classic',...s.decor[id]};
 if(changes.reset){d.x=t.x;d.y=t.y;}
 if(changes.x!==undefined){if(!Number.isFinite(changes.x)||!Number.isFinite(changes.y))return false;d.x=Math.round(Math.max(t.size/2,Math.min(100-t.size/2,changes.x))*10)/10;d.y=Math.round(Math.max(t.size*1.5,Math.min(100,changes.y))*10)/10;}
 if(changes.style!==undefined){if(!['classic','moon','forest'].includes(changes.style))return false;d.style=changes.style;}
 s.decor[id]=d;persist();return true;
}
function sanctuaryRunStars(win,candidate=run){
 if(KIDS_APP||!candidate||candidate.mode==='practice'||!candidate.finished)return 0;
 const kills=sanctuaryInt(candidate.kills),score=sanctuaryInt(candidate.score);
 if(!kills&&!score)return 0;
 let stars=kills>=24?3:kills>=12?2:kills>=3?1:0;
 if(win)stars=Math.max(1,stars);
 if(win&&(candidate.mode==='tower'||candidate.mode==='campaign'&&candidate.level%3===0))stars=Math.max(2,stars);
 return Math.min(3,stars);
}
function sanctuaryRecordRun(win){
 if(KIDS_APP||!run||run.sanctuaryAwarded||!run.finished)return 0;
 run.sanctuaryAwarded=true;
 const stars=sanctuaryRunStars(win);
 run.sanctuaryStars=storageAvailable?stars:0;
 if(!stars||!storageAvailable)return 0;
 const s=sanctuaryState();s.stars=Math.min(1000000,s.stars+stars);s.earned=Math.min(1000000,s.earned+stars);
 return stars; // finishRun persists this together with its ordinary rewards.
}
function sanctuarySettleExit(){
 if(KIDS_APP||!playing||!run||run.finished||run.mode==='practice')return 0;
 run.finished=true;
 return sanctuaryRecordRun(false); // leaveRun persists once; exit creates no extra gold reward.
}
function sanctuaryRewardHTML(){if(KIDS_APP||!run?.sanctuaryStars)return '';return `<div class="sanctuary-run-reward"><span>✦</span><div><strong>+${run.sanctuaryStars} Ayin yıldızı</strong><small>Sığınağında yeni bir eşya için bir adım daha.</small></div><button class="secondary" data-action="finishsanctuary">Sığınağıma git</button></div>`;}
function sanctuaryCanPay(task,currency){if(KIDS_APP||!storageAvailable||!task)return false;return currency==='stars'?sanctuaryState().stars>=task.stars:currency==='gold'?profile.gold>=task.gold:false;}
function sanctuaryBuild(id,currency){
 if(KIDS_APP||!storageAvailable||playing&&!run?.finished)return false;
 const next=sanctuaryNext();if(!next||next.id!==id||!sanctuaryCanPay(next,currency))return false;
 if(currency==='stars')sanctuaryState().stars-=next.stars;else profile.gold-=next.gold;
 sanctuaryRoomState().completed.push(next.id);sanctuaryLastChange=next.id;persist();sound('room');return true;
}
function sanctuaryUpgrade(id,currency){
 if(KIDS_APP||!storageAvailable||playing&&!run?.finished)return false;
 const t=sanctuaryTasks().find(item=>item.id===id),s=sanctuaryRoomState();
 if(!t||t.index<0||s.completed.length!==SANCTUARY_TASKS.length||!s.completed.includes(id)||s.upgrades[id])return false;
 if(!sanctuaryCanPay({stars:2,gold:140},currency))return false;
 if(currency==='stars')sanctuaryState().stars-=2;else profile.gold-=140;
 s.upgrades[id]=1;sanctuaryLastChange=id;persist();sound('room');return true;
}
function sanctuarySetTheme(theme){if(KIDS_APP||sanctuaryRoomState().completed.length<5||!['day','night'].includes(theme))return false;sanctuaryRoomState().theme=theme;persist();return true;}
function sanctuarySprite(index,extra=''){return `<span class="sanctuary-sprite ${extra}" aria-hidden="true" style="background-image:url('${SANCTUARY_ITEMS_ART}');background-position:${index%3*50}% ${Math.floor(index/3)*50}%"></span>`;}
function sanctuaryObjectHTML(task,ghost=false){
 const upgraded=!!sanctuaryRoomState().upgrades[task.id],changed=sanctuaryLastChange===task.id,d=ghost?{}:sanctuaryRoomState().decor[task.id]||{};
 return `<button class="sanctuary-object ${ghost?'ghost':''} ${upgraded?'upgraded':''} ${changed?'new-object':''} decor-${d.style||'classic'} ${sanctuaryMoving===task.id?'moving':''}" style="--sx:${d.x??task.x}%;--sy:${d.y??task.y}%;--ss:${task.size}%;z-index:${task.z||1}" data-sanctuary-open="${task.id}" aria-label="${ghost?task.action:task.name+(upgraded?' · geliştirildi':' · incele')}">${sanctuarySprite(task.index)}${upgraded?'<span class="sanctuary-object-star">✦</span>':''}${ghost?'<span class="sanctuary-place-mark">＋</span>':''}</button>`;
}
function sanctuarySceneHTML(){
 const s=sanctuaryRoomState(),next=sanctuaryNext();
 const objects=sanctuaryTasks().filter(t=>t.index>=0&&s.completed.includes(t.id)).map(t=>sanctuaryObjectHTML(t)).join('');
 return `<div class="sanctuary-scene room-${sanctuaryRoom().id} ${s.completed.length?'restored':'dusty'} ${s.theme==='night'?'night':''}" style="background-image:url('${SANCTUARY_ROOM_ART}')" aria-label="${s.completed.length} adımı tamamlanmış büyücü sığınağın"><div class="sanctuary-daylight"></div><div class="sanctuary-dust" aria-hidden="true"><span>✧</span><span>✧</span><span>✧</span></div>${objects}${next&&next.index>=0&&sanctuaryPreview?sanctuaryObjectHTML(next,true):''}${!s.completed.length?'<button class="sanctuary-first-light" data-sanctuary-open="restore" aria-label="Odayı toparla"><span>✦</span><small>Buradan başla</small></button>':''}<div class="sanctuary-resident" aria-hidden="true">${renderCharacterPortrait(profile.skin,false)}</div><div class="sanctuary-scene-label"><span>${sanctuaryRoom().name}</span><b>${s.completed.length===10?'Birlikte bir yuva':s.completed.length>=5?'Işığı yanan sığınak':s.completed.length?'İlk sıcaklık':'Yeni bir başlangıç'}</b></div></div>`;
}
function sanctuaryWalletHTML(){const s=sanctuaryState();return `<div class="sanctuary-wallet"><span><i>✦</i><b>${s.stars}</b><small>Ayin yıldızı</small></span><span><i>◈</i><b>${profile.gold.toLocaleString('tr-TR')}</b><small>Altın</small></span></div>`;}
function renderSanctuary(){
 if(KIDS_APP)return renderKidsHome();
 const s=sanctuaryRoomState(),count=s.completed.length,next=sanctuaryNext(),chapter=sanctuaryStories()[sanctuaryChapter()],upgrades=Object.keys(s.upgrades).length;
 return `<section class="sanctuary-page"><header class="sanctuary-heading"><div><span class="eyebrow">KÜÇÜK BİR ODA, YENİ BİR HİKÂYE</span><h1>Senin sığınağın.</h1></div><button class="sanctuary-journal" data-sanctuary="journal" aria-label="Sığınak günlüğünü oku">☷<small>Günlük</small></button></header>${sanctuaryWalletHTML()}${sanctuaryRoomsHTML()}${sanctuarySceneHTML()}${sanctuaryMoving?`<p class="sanctuary-edit-hint">Eşyayı yerleştirmek için odada bir yere dokun. <button class="secondary" data-sanctuary="cancelmove">Vazgeç</button></p>`:""}<div class="sanctuary-stage-tools"><span>${count} / 10 oda adımı${upgrades?' · '+upgrades+' / 9 eşya geliştirildi':''}</span>${count>=5?`<div class="sanctuary-theme" role="group" aria-label="Oda ışığı"><button data-sanctuary-theme="day" aria-pressed="${s.theme==='day'}">☀ Gündüz</button><button data-sanctuary-theme="night" aria-pressed="${s.theme==='night'}">☾ Gece</button></div>`:''}</div><progress class="sanctuary-progress" max="10" value="${count}" aria-label="Sığınağın tamamlanması">${count}/10</progress><article class="sanctuary-story"><span class="sanctuary-story-mark">✧</span><div><small>GÜNLÜK · ${sanctuaryChapter()+1} / 5</small><h2>${chapter.title}</h2><p>${chapter.text}</p></div></article>${next?sanctuaryNextCard(next):sanctuaryCompleteCard()}${sanctuaryCatalogHTML()}<div class="sanctuary-how"><strong>Oyna, kazan, yuvanı büyüt.</strong><p>Sefer, savunma, sonsuz mod veya Matematik Koşusu’nda ilerledikçe Ayin yıldızı kazanırsın. Eşyalar için yıldızlarını <b>ya da</b> altınını kullanabilirsin.</p><button class="primary" data-page="home">Oyna ve yıldız kazan</button></div><p class="sanctuary-save-note">Odan ve eşyaların bu cihazda saklanır. Reklam izlemek veya satın alma yapmak gerekmez.</p></section>`;
}
function sanctuaryNextCard(task){return `<article class="sanctuary-next"><div class="sanctuary-next-art">${task.index<0?'<span class="sanctuary-clean-icon">✦</span>':sanctuarySprite(task.index)}</div><div class="sanctuary-next-copy"><small>SIRADAKİ ADIM</small><h2>${task.action}</h2><p>${task.desc}</p><div class="sanctuary-price"><span>✦ ${task.stars} yıldız</span><small>veya</small><span>◈ ${task.gold} altın</span></div></div><button class="primary" data-sanctuary-open="${task.id}">Yerleştir</button>${task.index>=0?`<label class="sanctuary-preview-toggle"><input type="checkbox" data-sanctuary-preview ${sanctuaryPreview?'checked':''}>Odada yerini göster</label>`:''}</article>`;}
function sanctuaryCompleteCard(){const s=sanctuaryRoomState(),left=sanctuaryTasks().filter(t=>t.index>=0&&!s.upgrades[t.id]);return `<article class="sanctuary-complete"><span>✦</span><h2>${left.length?'Sığınağın bir yuvaya dönüştü.':'Her köşesi senin emeğin.'}</h2><p>${left.length?'Şimdi eşyalarına son dokunuşları ekleyebilirsin. Odadaki bir eşyaya dokun: 2 yıldız veya 140 altınla geliştir.':'Dokuz eşyanın da son dokunuşu tamamlandı. Pırıltı’yı ziyaret edebilir, oda ışığını değiştirebilir ve yeni ayinlerden sonra evine dönebilirsin.'}</p></article>${left.length?`<div class="sanctuary-upgrade-list">${left.map(t=>`<button data-sanctuary-open="${t.id}">${sanctuarySprite(t.index)}<span>${t.name}<small>Son dokunuş ekle</small></span><b>✦ 2</b></button>`).join('')}</div>`:''}`;}
function sanctuaryHomeTeaser(){if(KIDS_APP)return '';const s=sanctuaryState(),next=sanctuaryNext();return `<button class="sanctuary-home-teaser" data-page="sanctuary"><span class="sanctuary-home-icon">⌂</span><span><strong>Sığınağını büyüt</strong><small>${sanctuaryRoom().name} · ${next?next.action:'Oda tamamlandı'} · ${sanctuaryRoomState().completed.length}/10</small></span><b>✦ ${s.stars}</b></button>`;}
function showSanctuaryJournal(){if(KIDS_APP)return;const stories=sanctuaryStories().filter(s=>s.at<=sanctuaryRoomState().completed.length);showModal(`<span class="eyebrow">SIĞINAK GÜNLÜĞÜ</span><h2 id="modalTitle">Bir odadan bir yuvaya.</h2><div class="sanctuary-journal-pages">${stories.map((s,i)=>`<article><small>${i+1}. SAYFA</small><h3>${s.title}</h3><p>${s.text}</p></article>`).join('')}</div><div class="modalactions"><button class="primary" data-action="close">Odama dön</button></div>`);}
function showSanctuaryItem(id){
 if(KIDS_APP)return;
 const task=sanctuaryTasks().find(t=>t.id===id);if(!task)return;
 const s=sanctuaryRoomState(),built=s.completed.includes(id),next=sanctuaryNext();
 if(!built&&next?.id!==id){showModal(`<h2 id="modalTitle">${task.name}</h2><div class="sanctuary-modal-art">${sanctuarySprite(task.index)}</div><p>${task.desc}</p><p>✦ ${task.stars} yıldız veya ◈ ${task.gold} altın. Önce sıradaki oda adımını tamamla.</p><button class="secondary" data-action="close">Geri</button>`);return;}
 const canUpgrade=built&&task.index>=0&&s.completed.length===10&&!s.upgrades[id],done=!!s.upgrades[id];
 showModal(`<span class="eyebrow">${built?'SIĞINAĞINDA':'YENİ BİR ADIM'}</span><h2 id="modalTitle">${task.name}</h2><div class="sanctuary-modal-art">${task.index<0?'<span class="sanctuary-clean-icon">✦</span>':sanctuarySprite(task.index)}</div><p>${task.desc}</p>${!built?`<p class="sanctuary-pay-note">Bir ödeme biçimi seç. Yıldız ve altın birlikte harcanmaz.</p><div class="sanctuary-payments"><button class="primary" data-sanctuary-build="${id}" data-currency="stars" ${sanctuaryCanPay(task,'stars')?'':'disabled'}>✦ ${task.stars} yıldızla yap</button><button class="secondary" data-sanctuary-build="${id}" data-currency="gold" ${sanctuaryCanPay(task,'gold')?'':'disabled'}>◈ ${task.gold} altınla yap</button></div>${!sanctuaryCanPay(task,'stars')&&!sanctuaryCanPay(task,'gold')?'<p>Bu adım için biraz daha kaynak gerekiyor. Bir ayin oynayarak kazanabilirsin.</p>':''}`:canUpgrade?`<p>Son dokunuş: yeni parıltı ve süslemelerle bu köşe daha da sana ait olsun.</p><div class="sanctuary-payments"><button class="primary" data-sanctuary-upgrade="${id}" data-currency="stars" ${sanctuaryCanPay({stars:2,gold:140},'stars')?'':'disabled'}>✦ 2 yıldızla geliştir</button><button class="secondary" data-sanctuary-upgrade="${id}" data-currency="gold" ${sanctuaryCanPay({stars:2,gold:140},'gold')?'':'disabled'}>◈ 140 altınla geliştir</button></div>`:`<p>${done?'Son dokunuşu da tamamlandı.':s.completed.length<10?'Odanı tamamlayınca bu eşyaya son dokunuş ekleyebilirsin.':'Bu köşe artık tamamlandı.'}</p>`}${built&&task.index>=0?sanctuaryDecorControls(task):''}${id==='familiar'&&built?'<button class="secondary sanctuary-pet" data-sanctuary="pet">Pırıltı’yı sev</button>':''}<div class="modalactions"><button class="secondary" data-action="close">Geri</button>${!built?'<button class="secondary" data-sanctuary="play">Oyna ve kazan</button>':''}</div>`);
}
function sanctuaryAfterChange(beforeChapter,label){
 hideModal();renderPage('sanctuary');toast(label);
 if(sanctuaryChapter()>beforeChapter){const story=sanctuaryStories()[sanctuaryChapter()];showModal(`<span class="eyebrow">GÜNLÜĞÜNDE YENİ BİR SAYFA</span><h2 id="modalTitle">${story.title}</h2><p>${story.text}</p><div class="modalactions"><button class="primary" data-action="close">Odama bak</button></div>`);}
}
document.addEventListener('click',e=>{
 if(KIDS_APP)return;
 const scene=e.target.closest('.sanctuary-scene');
 if(sanctuaryMoving&&scene){const r=scene.getBoundingClientRect();if(sanctuaryDecorate(sanctuaryMoving,{x:(e.clientX-r.left)/r.width*100,y:(e.clientY-r.top)/r.height*100})){sanctuaryMoving='';renderPage('sanctuary');toast('Eşyanın yeri kaydedildi.');}return;}
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.sanctuaryRoom){const id=b.dataset.sanctuaryRoom;if(sanctuarySelectRoom(id))renderPage('sanctuary');else showSanctuaryRoomPreview(id);return;}
 if(b.dataset.sanctuaryMove){sanctuaryMoving=b.dataset.sanctuaryMove;hideModal();renderPage('sanctuary');return;}
 if(b.dataset.sanctuaryStyle){if(sanctuaryDecorate(b.dataset.item,{style:b.dataset.sanctuaryStyle})){renderPage('sanctuary');showSanctuaryItem(b.dataset.item);}return;}
 if(b.dataset.sanctuaryReset){if(sanctuaryDecorate(b.dataset.sanctuaryReset,{reset:true})){renderPage('sanctuary');showSanctuaryItem(b.dataset.sanctuaryReset);}return;}

 if(b.dataset.sanctuaryOpen){showSanctuaryItem(b.dataset.sanctuaryOpen);return;}
 if(b.dataset.sanctuaryBuild){const before=sanctuaryChapter();if(sanctuaryBuild(b.dataset.sanctuaryBuild,b.dataset.currency))sanctuaryAfterChange(before,'Sığınağına yeni bir parça eklendi.');else toast('Bu adım henüz yapılamıyor. Kaynaklarını kontrol et.');return;}
 if(b.dataset.sanctuaryUpgrade){const before=sanctuaryChapter();if(sanctuaryUpgrade(b.dataset.sanctuaryUpgrade,b.dataset.currency))sanctuaryAfterChange(before,'Son dokunuş tamamlandı.');else toast('Bu eşya şu anda geliştirilemiyor.');return;}
 if(b.dataset.sanctuaryTheme){if(sanctuarySetTheme(b.dataset.sanctuaryTheme))renderPage('sanctuary');return;}
 const action=b.dataset.sanctuary;
 if(action==='cancelmove'){sanctuaryMoving='';renderPage('sanctuary');}
 if(action==='journal')showSanctuaryJournal();
 if(action==='play'){hideModal();if(playing&&run?.finished)leaveRun();else renderPage('home');}
 if(action==='pet')toast('Pırıltı mırıldanıyor. Burada seninle mutlu.');
});
document.addEventListener('change',e=>{if(!KIDS_APP&&e.target.dataset.sanctuaryPreview!==undefined){sanctuaryPreview=e.target.checked;renderPage('sanctuary');}});

function sanctuaryRoomsHTML(){return `<nav class="sanctuary-rooms" aria-label="Sığınak odaları">${SANCTUARY_ROOMS.map((r,i)=>{const open=sanctuaryRoomUnlocked(r.id),state=sanctuaryRoomState(r.id);return `<button data-sanctuary-room="${r.id}" aria-pressed="${sanctuaryRoom().id===r.id}" class="${open?'':'locked'}"><span>${open?r.icon:'🔒'}</span><strong>${r.name}</strong><small>${open?state.completed.length+'/10 tamamlandı':SANCTUARY_ROOMS[i-1].name+' tamamlanınca'}</small></button>`;}).join('')}</nav>`;}
function showSanctuaryRoomPreview(id){const i=SANCTUARY_ROOMS.findIndex(r=>r.id===id),room=SANCTUARY_ROOMS[i];if(!room||i===0)return;showModal(`<span class="eyebrow">KİLİTLİ ODA · ${i+1}/3</span><h2 id="modalTitle">${room.name}</h2><p>${room.hint}</p><p>${SANCTUARY_ROOMS[i-1].name} içindeki 10 adımı tamamla. Ek eşya geliştirmeleri zorunlu değil.</p><div class="sanctuary-catalog">${room.names.map((name,n)=>`<article>${n?sanctuarySprite(n-1):'✦'}<strong>${name}</strong><small>✦ ${SANCTUARY_TASKS[n].stars} veya ◈ ${SANCTUARY_TASKS[n].gold+i*40}</small></article>`).join('')}</div><button class="secondary" data-action="close">Odama dön</button>`);}
function sanctuaryCatalogHTML(){const s=sanctuaryRoomState(),next=sanctuaryNext();return `<details class="sanctuary-catalog-wrap"><summary>Bu odaya neler alabilirim? · 10 adım</summary><div class="sanctuary-catalog">${sanctuaryTasks().map(t=>`<button data-sanctuary-open="${t.id}">${t.index<0?'✦':sanctuarySprite(t.index)}<strong>${t.name}</strong><small>${s.completed.includes(t.id)?'✓ Yerleştirildi · düzenle':t.id===next?.id?'Sıradaki · ✦ '+t.stars+' / ◈ '+t.gold:'🔒 ✦ '+t.stars+' / ◈ '+t.gold}</small></button>`).join('')}</div></details>`;}
function sanctuaryDecorControls(task){const style=sanctuaryRoomState().decor[task.id]?.style||'classic';return `<section class="sanctuary-decor-controls"><h3>Senin zevkin, senin düzenin</h3><p>Renk ve yer değişiklikleri ücretsizdir.</p><div class="sanctuary-style-options">${[['classic','Sıcak ahşap'],['moon','Ay ışığı'],['forest','Orman']].map(([id,name])=>`<button class="secondary decor-${id}" data-sanctuary-style="${id}" data-item="${task.id}" aria-pressed="${style===id}">${name}${style===id?' ✓':''}</button>`).join('')}</div><button class="primary" data-sanctuary-move="${task.id}">Yerini kendim seçeyim</button><button class="secondary" data-sanctuary-reset="${task.id}">Varsayılan yerine koy</button></section>`;}
