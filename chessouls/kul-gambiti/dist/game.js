'use strict';

const $ = id => document.getElementById(id);
const canvas = $('field');
const ctx = canvas.getContext('2d');
const arena = $('arena');
const screen = $('screen');
const sheet = $('sheet');
const home = sheet.innerHTML;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const mix = (a, b, f) => a + (b - a) * f;
const equal = (a, b) => a.x === b.x && a.y === b.y;
const inside = p => p.x >= 0 && p.x < 8 && p.y >= 0 && p.y < 8;
const pos = (x, y) => ({x, y});
const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const direction = [pos(0,-1), pos(1,0), pos(0,1), pos(-1,0)];
const straight = direction;
const diagonal = [pos(1,1), pos(-1,1), pos(-1,-1), pos(1,-1)];
const knight = [pos(2,1),pos(2,-1),pos(-2,1),pos(-2,-1),pos(1,2),pos(1,-2),pos(-1,2),pos(-1,-2)];
const allRays = [...straight, ...diagonal];
const pieces = {
  pawn:{name:'Piyon',icon:'♟',hp:60,damage:13,wind:.73,range:1,attack:'ÇAPRAZ KESİŞ'},
  knight:{name:'At',icon:'♞',hp:100,damage:21,wind:.72,range:2,attack:'L SIÇRAYIŞI'},
  bishop:{name:'Fil',icon:'♝',hp:118,damage:22,wind:.70,range:5,attack:'ÇAPRAZ HÜCUM'},
  rook:{name:'Kale',icon:'♜',hp:145,damage:25,wind:.73,range:5,attack:'DÜZ HAT HÜCUMU'},
  queen:{name:'Vezir',icon:'♛',hp:192,damage:29,wind:.69,range:5,attack:'TAHT KESİĞİ'},
  king:{name:'Şah',icon:'♚',hp:210,damage:30,wind:.64,range:1,attack:'TAÇ MUHAFIZI'}
};
const roster=[
  {kind:'pawn',x:4,y:3},
  {kind:'pawn',x:1,y:1,hp:78,damage:16},
  {kind:'knight',x:2,y:0},
  {kind:'bishop',x:3,y:1},
  {kind:'rook',x:4,y:0},
  {kind:'knight',x:5,y:1,hp:158,damage:26},
  {kind:'queen',x:6,y:0},
  {kind:'king',x:7,y:1}
];
const forge=[85,205,365,570];
const damagePrices=[4,7,10];
const movementPrices={rook:8,queen:15};
const upgradePerks={
  reflex:{name:'Keskin Refleks',detail:'Kusursuz kaçış aralığı 200 ms olur.',price:7,stage:3},
  guard:{name:'Demir Siper',detail:'Blok daha az dayanıklılık harcar.',price:6,stage:3},
  reach:{name:'Keskin Hat',detail:'Uzak vuruşlarda hasar daha yavaş düşer.',price:9,stage:6},
  flask:{name:'Kor İksiri',detail:'Bir iksir daha taşır ve daha çok can yenilersin.',price:8,stage:6}
};
const realms=[
  {name:'Kül Avlusu',light:'#424457',shade:'#232735',stone:'#171b25',moon:'#e7bd7e',glow:'222,169,104'},
  {name:'Çan Mahzeni',light:'#414858',shade:'#242936',stone:'#151720',moon:'#b4bad6',glow:'121,139,192'},
  {name:'Kızıl Taht',light:'#64333d',shade:'#2f2537',stone:'#1e1a26',moon:'#ff9c7c',glow:'213,98,81'}
];
const parryWindow=.22, swingCooldown=.68, inputBuffer=.11;
const colors={gold:'#ffbf74',red:'#ff5a3e',teal:'#a0f1e3',ivory:'#ffdda6'};
const keys=new Set();
const walkActions=['up','right','down','left'];
const lessons=[
  ['Bir kare ilerle','W, yukarı ok veya işaretli kareye tıklayarak ilerle. Piyon yakındaki çapraz kareye vurabilir.'],
  ['Menzilde vur','Rakip yeşil işaretlendiğinde Boşluk’a bas. Kılıç göstergesi dolmadan ikinci darbe inmez.'],
  ['Darbeyi blokla','Rakip saldırıya hazırlanıyor. Shift’i basılı tut ve kalkanla darbeyi karşıla.'],
  ['Saldırıdan kaç','Altındaki kare kırmızı yanınca C’ye bas. Bir yöne basarsan o yöne kaçarsın.'],
  ['Bir hamlede rakibi it','Hamle Odası’nda E’ye bas. Rakibi uzaklaştırdıktan sonra onun hamlesini bekle.']
];
let training=null,battle=null,terrain=[],perks=[];
let state='menu',returnState='menu',time=0,elapsed=0,stage=0,damageDealt=0,blade=0;
let hero,enemies=[],rival,hover=null,checkpoint,realm=0,pixelRatio=1,guardHeld=false;
let mode='real',turn='player',replyAt=0,embers=0,bonus=0,unlocked=[],stance='pawn';
let fx=[],particles=[],motes=[],shake=0,hitstop=0,hitNotice=null;
let resultSheet='',eventUntil=0,nextAt=0,lastFrame=performance.now(),hudNext=0;
let finale=null;
let width=1,height=1,scale=1,backdrop,muted=true,audio;
function sound(name) {
  if (muted) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const t = audio.currentTime;
    const notes = {step:[98,54,.11,'triangle'], swing:[520,123,.17,'triangle'], hit:[110,34,.24,'triangle'], crack:[820,190,.105,'sawtooth'],
      parry:[940,490,.39,'triangle'], block:[720,410,.22,'triangle'], clang:[1570,810,.16,'sine'], warn:[200,91,.30,'sine'],
      heal:[370,650,.42,'sine'], victory:[320,570,.7,'triangle'], dodge:[190,60,.2,'triangle']};
    const layers=name==='hit'?['hit','crack']:name==='block'?['block','clang']:[name];
    for(const layer of layers) {
      const [start,end,length,type]=notes[layer]||notes.step;
      const oscillator=audio.createOscillator();
      const gain=audio.createGain();
      oscillator.type=type;
      oscillator.frequency.setValueAtTime(start,t);
      oscillator.frequency.exponentialRampToValueAtTime(end,t+length);
      gain.gain.setValueAtTime(.001,t);
      gain.gain.exponentialRampToValueAtTime(layer==='crack'||layer==='clang'?.075:name==='step'?.045:.16,t+.011);
      gain.gain.exponentialRampToValueAtTime(.001,t+length);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(t);oscillator.stop(t+length+.02);
    }
  } catch {}
}

function say(message, duration=1.45) {
  $('event').textContent = message;
  $('announce').textContent = message;
  $('event').classList.add('show');
  eventUntil = time + duration;
}
function fighter(team,kind,x,y,hp,damage) {
  return {team,kind,x,y,hp,max:hp,damage,face:team?2:0,moveFace:team?2:0,
    stam:100,flasks:2,ready:0,spend:0,parry:0,guard:false,invul:0,flash:0,healAt:0,
    motion:null,wind:null,stun:0,riposte:0,defendAt:0,guardUntil:0,guardCount:0,
    attackReady:0,recoil:null,deathAt:0,attacks:0,cancelAt:0,enraged:false,phaseBurst:false,
    swingAt:-1,swingSide:1,command:null,queued:null,dodgeQueued:false};
}
function newHero() {
  return fighter(0,'pawn',3,5,100,24);
}
function formation() {
  return roster.map(({kind,x,y,hp,damage})=>fighter(1,kind,x,y,hp??pieces[kind].hp,damage??pieces[kind].damage));
}
function setScreen(next,content) {
  if(next!=='finishing') finale=null;
  state=next;
  screen.dataset.result=next==='won'||next==='lost'?'true':'';
  screen.hidden=next==='play'||next==='finishing';
  $('touch').hidden=next!=='play';
  keys.clear();guardHeld=false;
  if(content!==undefined) sheet.innerHTML=content;
  if(hero) {hero.guard=false;hero.queued=null;hero.dodgeQueued=false;}
}
function menu() {
  battle=null;terrain=[];$('battleRules').hidden=true;
  training=null;
  $('trainingPanel').hidden=true;
  $('topHud').hidden=$('boss').hidden=$('roomRules').hidden=true;
  $('event').classList.remove('show');
  $('runMode').textContent='KÜL AVLUSU · 8 DÜELLO';
  setRealm(0);
  setScreen('menu',home);
}
function begin(saved,selectedMode='real') {
  battle=null;terrain=[];$('battleRules').hidden=true;
  training=null;
  $('trainingPanel').hidden=true;
  mode=saved?.mode??selectedMode;
  perks=[...(saved?.perks??[])];
  embers=saved?.embers??0;bonus=saved?.bonus??0;
  unlocked=[...(saved?.unlocked??[])];stance=saved?.stance??'pawn';
  $('roomRules').hidden=mode!=='turn';
  $('dodgeKey').hidden=$('dodgeTouch').hidden=mode==='turn';
  $('shoveKey').hidden=$('shoveTouch').hidden=mode!=='turn';
  $('attackLabel').textContent=mode==='turn'?'Saldır':'Saldır / savuştur';
  $('moveLabel').textContent=mode==='turn'?'Komşu kareyi seç':'Yaklaş';
  time=hitstop=shake=nextAt=hudNext=0;
  stage=saved?.stage??0;
  elapsed=saved?.elapsed??0;
  damageDealt=saved?.damage??0;
  blade=saved?.blade??0;
  hero=newHero();
  hero.kind=stance;
  if(saved) {hero.hp=saved.hp;hero.flasks=saved.flasks;}
  enemies=formation();
  if(mode==='turn') for(const enemy of enemies) {
    enemy.max=Math.ceil(enemy.max*.66);
    enemy.hp=enemy.max;
  }
  for(let i=0;i<stage;i++) {enemies[i].hp=0;enemies[i].deathAt=-1;}
  hover=null;fx=[];particles=[];hitNotice=null;
  $('topHud').hidden=false;
  setScreen('play');
  enterDuel();
}
function enterDuel() {
  rival=enemies[stage];
  const layouts={
    3:[pos(2,3),pos(5,5)],
    4:[pos(2,4),pos(4,3),pos(5,4)],
    5:[pos(2,2),pos(5,4),pos(3,6)],
    6:[pos(2,3),pos(5,5),pos(3,2)],
    7:[pos(1,3),pos(3,3),pos(5,3),pos(6,5)]
  };
  terrain=layouts[stage]||[];
  terrain=terrain.filter(tile=>![hero,...enemies].some(piece=>piece.hp&&equal(piece,tile)));
  const newRealm=mode==='turn'?1:stage>=6?2:stage>=2?1:0;
  setRealm(newRealm);
  rival.ready=time+.60;
  rival.defendAt=time+.85;
  rival.turnSteps=0;
  hitNotice=null;
  nextAt=0;turn='player';replyAt=0;
  checkpoint={stage,elapsed,damage:damageDealt,blade,hp:hero.hp,flasks:hero.flasks,
    mode,embers,bonus,unlocked:[...unlocked],stance,perks:[...perks]};
  $('runMode').textContent=(mode==='turn'?'HAMLE ODASI':realms[realm].name.toLocaleUpperCase('tr'))+
    ' · '+(stage+1)+' / '+roster.length;
  const announcement=stage===0?'Boşluk saldırı · Shift kalkan · C kaçış':
    stage===2||stage===6?realms[realm].name+' · Kor ateşi yakıldı':pieces[rival.kind].name+' arenada';
  const hint=mode==='turn'?'Sıra sende · Bir kare ilerle veya menzilde vur':announcement;
  say(hint,1.75);
  updateHud();
}
function startTraining() {
  begin();
  training={index:0,completeAt:0,shoved:false};
  setupLesson();
}
function setupLesson() {
  const index=training.index;
  training.completeAt=0;training.shoved=false;
  mode=index===4?'turn':'real';
  hero=newHero();
  if(index) hero.y=4;
  rival=fighter(1,'pawn',4,3,90,14);
  rival.ready=time+.8;
  enemies=[rival];terrain=[];
  keys.clear();guardHeld=false;turn='player';replyAt=0;
  fx=[];particles=[];hover=null;hitNotice=null;
  $('trainingPanel').hidden=false;
  $('trainingTitle').textContent=(index+1)+' / '+lessons.length+' · '+lessons[index][0];
  $('trainingInstruction').textContent=lessons[index][1];
  $('roomRules').hidden=true;
  $('shoveKey').hidden=$('shoveTouch').hidden=mode!=='turn';
  $('dodgeKey').hidden=$('dodgeTouch').hidden=mode==='turn';
  $('runMode').textContent='EĞİTİM · '+(index+1)+' / '+lessons.length;
  $('event').classList.remove('show');
  updateHud();
}
function finishLesson() {
  if(training.completeAt) return;
  training.completeAt=time+.55;
  $('trainingTitle').textContent='Adım tamamlandı';
  sound('heal');
}
function updateTraining() {
  if(!training) return false;
  if(training.completeAt) {
    if(time>=training.completeAt) {
      training.index++;
      if(training.index<lessons.length) setupLesson();
      else {
        $('trainingPanel').hidden=true;
        setScreen('trainingDone',`<div class="chapter">EĞİTİM TAMAMLANDI</div><h2>Düelloya hazırsın</h2><p>Gerçek zamanlı düelloda reflekslerini, Hamle Odası’nda konumunu kullan. Her iki modda da üçüncü ve altıncı zaferden sonra yükseltme seçebilirsin.</p><div class="menuButtons"><button class="primary" id="solo">Gerçek zamanlı düello</button><button id="turnRoom">Hamle Odası</button><button id="menu">Ana menü</button></div>`);
      }
    }
    return true;
  }
  if(training.index===0&&equal(hero,pos(3,4))) finishLesson();
  if(training.index===1&&rival.hp<rival.max) finishLesson();
  if(training.index===4&&training.shoved&&turn==='player') finishLesson();
  return Boolean(training.completeAt);
}
function showGuide(credits=false) {
  if(state==='finishing') return;
  if(!['guide','credits'].includes(state)) returnState=state;
  if(credits) {
    setScreen('credits', `<div class="chapter">ChesSouls</div><h2>Kaynaklar</h2><p>Oyun esini · <a href="https://devmika.itch.io/pawned-souls" target="_blank" rel="noopener">Pawned Souls</a> (Mika)</p><p>Taş heykelleri ve arena çizimleri · ChesSouls<br>Kılıç animasyonu · <a href="https://opengameart.org/content/weapon-slash-effect" target="_blank" rel="noopener">Weapon Slash</a> (Cethiel, CC0)</p><div class="menuButtons"><button class="primary" id="back">Geri dön</button></div>`);
    return;
  }
  if(battle&&returnState!=='menu') {
    setScreen('guide',`<div class="chapter">BEŞLİ ELEME</div><h2>Son taş ayakta kalsın</h2><p>Beş savaşçı birbirine saldırır. WASD, oklar veya tıklamayla ilerle. Boşluk ile vur, Shift ile blokla, C ile kaç, H ile iksir iç. Altın sandığa tıklayarak yaklaş ve vuruşla kır. Son darbeyi vuran, içindeki gücü alır.</p><div class="menuButtons"><button class="primary" id="back">Geri dön</button></div>`);
    return;
  }
  if(mode==='turn'&&returnState!=='menu') {
    setScreen('guide',`<div class="chapter">HAMLE ODASI</div><h2>Sıranı değerlendir</h2><p>Bir kare yürü veya menzile girince Boşluk ile vur. E rakibi iter. Hasarın rakipten düşükse başarılı itiş seni de bir kare geri çeker. Taş ya da kenar rakibin geri çekilmesini engellerse çarpma hasarı verirsin. Shift blok, H iksir. Her seçimden sonra rakip bir hamle yapar.</p><div class="menuButtons"><button class="primary" id="back">Geri dön</button></div>`);
    return;
  }
  setScreen('guide', `<div class="chapter">DÜELLO REHBERİ</div><h2>Vur ve sıyrıl</h2><div class="guideGrid">
    <div><b>01 · Menzile gir</b>WASD, oklar veya tıklamayla ilerle. Rakibe tıklarsan vuruş menziline yaklaşırsın. Yeşil kare vuruş menzilini gösterir.</div>
    <div><b>02 · Boşluk ile vur</b>Piyon yakındaki çapraza, kale düz hatta, vezir düz ve çapraz hatta vurur. Kılıç göstergesi dolunca yeniden saldırabilirsin. Tehlike karesi beyaz parladığında aynı tuşla savuştur. Uzak darbeler daha az hasar verir. Shift’e basılı tutarak kalkanla blokla.</div>
    <div><b>03 · C ile kaç</b>Yönle birlikte C’ye bas. Yön tutmuyorsan piyon rakipten uzağa sıyrılır. Savururken kaçış gecikir. Darbe inmeden hemen önce C, saldırıyı kesip kusursuz kaçış yapar.</div>
    <div><b>04 · Hasarla güçlen</b>Verdiğin hasar kılıcını güçlendirir. Her zafer biraz can yeniler. H ile can iksiri iç. Düşersen aynı düellodan dönebilirsin. Rakibin kalkanı kısa sürer. Kalkanı indirdiği anda tekrar saldır.</div>
  </div><div class="menuButtons"><button class="primary" id="back">Geri dön</button></div>`);
}
function pause() {
  if(battle) {
    setScreen('pause',`<h2>Eleme Arenası duraklatıldı</h2><div class="menuButtons"><button class="primary" id="resume">Devam et</button><button id="battleRoom">Yeni mücadele</button><button id="menu">Ana menü</button></div>`);
    return;
  }
  if(training) {
    setScreen('pause',`<div class="chapter">EĞİTİM DURAKLATILDI</div><div class="menuButtons"><button class="primary" id="resume">Devam et</button><button id="resetLesson">Adımı yenile</button><button id="menu">Ana menü</button></div>`);
    return;
  }
  setScreen('pause',`<div class="chapter">DÜELLO DURAKLATILDI</div><h2>Kızıl Taht</h2><div class="menuButtons"><button class="primary" id="resume">Devam et</button><button id="retry">Düelloyu yenile</button><button id="menu">Ana menü</button></div>`);
}
function openShop() {
  if(!hero?.hp||nextAt||(mode==='turn'&&turn!=='player')) return;
  const damagePrice=damagePrices[bonus];
  const card=(id,title,detail,label,disabled=false)=>
    `<button data-buy="${id}" ${disabled?'disabled':''}><strong>${title}</strong><span>${detail}</span><small>${label}</small></button>`;
  const movement=Object.entries(movementPrices).map(([kind,price])=>{
    const owned=unlocked.includes(kind);
    return card(kind,pieces[kind].name+' ol',kind==='rook'?'Düz hatta ilerle ve vur.':'Düz ve çapraz hatta ilerle ve vur.',
      stance===kind?'Seçili':owned?'Seç':'◆ '+price,stance===kind||(!owned&&embers<price));
  }).join('');
  const extras=Object.entries(upgradePerks).filter(([,perk])=>stage>=perk.stage&&(mode==='real'||perk.stage===6||perk===upgradePerks.guard))
    .map(([id,perk])=>card(id,perk.name,perk.detail,perks.includes(id)?'Alındı':'◆ '+perk.price,
      perks.includes(id)||embers<perk.price)).join('');
  setScreen('shop',`<div class="chapter">${stage} ZAFER · ◆ ${embers} KÖZ</div><h2>Köz Ocağı</h2><div class="shopGrid">${card('damage','Kılıç +6','Her vuruşa +6 hasar.',damagePrice?'◆ '+damagePrice:'En yüksek seviye',!damagePrice||embers<damagePrice)}${movement}${extras}</div><p>Bir yükseltme seç ve sonraki düelloya geç. Kale ve vezirle açık hattaki bir kareye tıklayarak ilerle, menzilde Boşluk ile vur.</p><div class="menuButtons"><button class="primary" id="resume">Yükseltmeyi atla</button>${stance==='pawn'?'':'<button data-buy="pawn">Piyona dön</button>'}</div>`);
}
function buyUpgrade(id) {
  if(state!=='shop') return;
  if(id==='damage') {
    const price=damagePrices[bonus];
    if(!price||embers<price) return;
    embers-=price;bonus++;
  } else if(id==='pawn'||Object.hasOwn(movementPrices,id)) {
    if(id!=='pawn'&&!unlocked.includes(id)) {
      const price=movementPrices[id];
      if(embers<price) return;
      embers-=price;unlocked.push(id);
    }
    stance=id;hero.kind=id;
  } else if(Object.hasOwn(upgradePerks,id)) {
    const perk=upgradePerks[id];
    if(stage<perk.stage||perks.includes(id)||embers<perk.price) return;
    embers-=perk.price;perks.push(id);
    if(id==='flask') hero.flasks++;
  } else return;
  Object.assign(checkpoint,{embers,bonus,unlocked:[...unlocked],stance,perks:[...perks],flasks:hero.flasks});
  setScreen('play');
  say(id==='damage'?'Kılıç güçlendi · +6 hasar':upgradePerks[id]?.name||pieces[hero.kind].name+' hazır',1.45);
  sound('heal');updateHud();
}
function formatTime(seconds) {
  const n=Math.floor(seconds);
  return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
}
function end(won) {
  resultSheet=`<div class="chapter">${won?'SEFER TAMAMLANDI':'PİYON DÜŞTÜ'}</div><h2>${won?'Taht senin':pieces[rival.kind].name+' kazandı'}</h2><p>${won?roster.length:stage} / ${roster.length} düello · ${damageDealt} hasar · ${formatTime(elapsed)}</p><div class="menuButtons">${won?'':'<button class="primary" id="retry">Bu düelloyu tekrar dene</button>'}<button ${won?'class="primary"':''} id="restart">Baştan başla</button><button id="menu">Ana menü</button></div>`;
  startFinale(won,won?rival:hero);
}
function startFinale(won,fallen) {
  const duration=reduced?.65:1.70;
  finale={won,focus:pos(fallen.x,fallen.y),elapsed:0,duration};
  setScreen('finishing');
  $('topHud').hidden=true;
  $('boss').hidden=true;
  say(won?'ZAFER':'YENİLGİ',duration);
  sound(won?'victory':'hit');
}
function updateHud() {
  $('timer').textContent=formatTime(elapsed);
  $('roundNum').textContent=training?'ANTRENMAN':`DÜELLO ${stage+1} / ${roster.length}`;
  $('p0hp').style.width=hero.hp/hero.max*100+'%';
  $('p0st').style.width=hero.stam+'%';
  $('p0info').textContent=`${hero.hp} CAN · ◈ ${hero.flasks}`;
  const previous=forge[blade-1]||0;
  const next=forge[blade];
  $('forgeFill').style.width=(next?100*(damageDealt-previous)/(next-previous):100)+'%';
  const remaining=Math.max(0,hero.attackReady-time);
  $('attackFill').style.width=mode==='turn'?(turn==='player'?'100%':'0%'):100*(1-clamp(remaining/swingCooldown,0,1))+'%';
  $('attackInfo').textContent=mode==='turn'?(turn==='player'?'SIRA SENDE':'RAKİBİN HAMLESİ'):hero.wind?'VURUŞ':remaining?'KILIÇ HAZIRLANIYOR · '+remaining.toFixed(1).replace('.',',')+' sn':'VURUŞ HAZIR';
  $('emberCount').textContent='◆ '+embers+' Köz';
  $('heroName').textContent=pieces[hero.kind].icon+' '+pieces[hero.kind].name;
  $('stanceInfo').textContent=stance==='rook'?'Düz hatta hareket ve saldırı':
    stance==='queen'?'Düz ve çapraz hatta hareket ve saldırı':'';
  const attackDamage=mode==='turn'?turnPower(hero):hero.damage+blade*4+bonus*6;
  $('forgeInfo').textContent=`KILIÇ ${blade+1} · ${attackDamage} HASAR${next?' · '+damageDealt+'/'+next:''}`;
  $('boss').hidden=false;
  $('bossName').textContent='Kızıl '+pieces[rival.kind].name;
  $('bossHp').textContent=`${rival.hp} / ${rival.max}${mode==='turn'?' · '+turnPower(rival)+' HASAR':''}`;
  $('bossFill').style.width=rival.hp/rival.max*100+'%';
  const open=canStrike();
  const threat=threatTo(hero);
  const forecast=scaledDamage(attackDamage,dist(hero,rival),perks.includes('reach')?.075:.13);
  const notice=hitNotice?.until>time?hitNotice:null;
  $('bossMove').textContent=mode==='turn'&&!nextAt&&!notice?
    (turn!=='player'?'RAKİP HAMLE YAPIYOR':open?'BOŞLUK VUR / E İT · '+forecast+' HASAR':'BİR KARE SEÇ'):
    nextAt?'DÜELLO KAZANILDI':threat?.wind.heavy?'AĞIR SALDIRI · C İLE KAÇ':
    threat&&threat.wind.impact-time<=parryWindow?'ŞİMDİ SAVUŞTUR · BOŞLUK':
    notice?notice.text:rival.guard?'RAKİP KALKAN KALDIRDI':
    open&&!remaining?'MENZİLDE · BOŞLUK · '+forecast+' HASAR':rival.wind?rival.wind.name:pieces[rival.kind].attack;
  $('boss').classList.toggle('in-range',open&&!remaining&&!nextAt&&!threat?.wind.heavy);
  $('boss').dataset.impact=notice?.type||'';
}
function local(p,sideways,ahead=1) {
  const f=direction[p.face];
  return pos(p.x+f.x*ahead-f.y*sideways,p.y+f.y*ahead+f.x*sideways);
}
const occupied=(point,self)=>Boolean(battle?.drop?.hp&&battle.drop!==self&&equal(battle.drop,point))||terrain.some(tile=>equal(tile,point))||(battle?.units??[hero,...enemies]).some(p=>p!==self&&p.hp>0&&equal(p,point));
const tileKey=p=>p.y*8+p.x;
const add=(a,b)=>pos(a.x+b.x,a.y+b.y);
const manhattan=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
function travel(p,to,duration,lift=0,type='move') {
  p.motion={x:p.x,y:p.y,to,at:time,duration,lift,type};
  p.x=to.x;p.y=to.y;
}
function faceToward(from,to) {
  const x=to.x-from.x,y=to.y-from.y;
  if(!x&&!y) return from.face;
  return Math.abs(y)>=Math.abs(x)?(y<0?0:2):(x>0?1:3);
}
function spend(p,cost) {
  if(p.stam<cost) return false;
  p.stam-=cost;p.spend=time+.4;
  return true;
}
function ray(origin,dir,count) {
  const line=[];
  for(let i=1;i<=count;i++) {
    const p=pos(origin.x+dir.x*i,origin.y+dir.y*i);
    if(!inside(p)) break;
    line.push(p);
  }
  return line;
}
function attackLines(p) {
  if(p.kind==='pawn') return [-1,1].map(side=>[local(p,side)]).filter(([tile])=>inside(tile));
  if(p.kind==='knight') return knight.map(d=>add(p,d)).filter(inside).map(tile=>[tile]);
  const dirs=p.kind==='bishop'?diagonal:p.kind==='rook'?straight:allRays;
  return dirs.map(d=>ray(p,d,p.team===0?7:pieces[p.kind].range)).filter(line=>line.length);
}
function strikeLine(p,target,origin=p) {
  const attacker={...origin,team:p.team,kind:p.kind,face:faceToward(origin,target)};
  for(const line of attackLines(attacker)) {
    const path=[];
    for(const tile of line) {
      path.push(tile);
      if(equal(tile,target)) return path;
      if(occupied(tile,p)) break;
    }
  }
  return null;
}
function routeTo(p,isGoal) {
  const queue=[{x:p.x,y:p.y,first:null}],seen=new Set([tileKey(p)]);
  for(let i=0;i<queue.length;i++) {
    const point=queue[i];
    if(isGoal(point)) return {found:true,next:point.first};
    for(const d of direction) {
      const next=add(point,d),key=tileKey(next);
      if(!inside(next)||seen.has(key)||occupied(next,p)) continue;
      seen.add(key);queue.push({...next,first:point.first||next});
    }
  }
  return {found:false};
}
function canStrike() {
  return Boolean(hero.hp&&rival?.hp&&strikeLine(hero,rival));
}
function walk(p,to) {
  p.cancelAt=0;
  p.moveFace=faceToward(p,to);
  p.face=p.moveFace;
  travel(p,to,p===hero?.12:.19,.055);
  p.ready=time+(p===hero?.14:.28);
}
function threatTo(p) {
  if(battle) return battle.units.filter(unit=>unit.hp&&unit.team!==p.team&&
    unit.wind?.line.some(tile=>equal(tile,p))).sort((a,b)=>a.wind.impact-b.wind.impact)[0];
  const other=p===hero?rival:hero;
  return other.hp&&other.wind?.line.some(tile=>equal(tile,p))?other:null;
}
function slideCost(point) {
  if(stance==='pawn'||equal(hero,point)||manhattan(hero,point)===1) return 0;
  const x=point.x-hero.x,y=point.y-hero.y;
  if(x&&y&&(stance==='rook'||Math.abs(x)!==Math.abs(y))) return 0;
  const length=dist(hero,point);
  const path=ray(hero,pos(Math.sign(x),Math.sign(y)),length);
  if(path.length!==length||path.some(tile=>occupied(tile,hero))) return 0;
  return length*5;
}
function slideHero(point) {
  const cost=slideCost(point);
  if(!cost) return false;
  if(!spend(hero,cost)) {say('Kaymak için dayanıklılık az',.65);return false;}
  hero.face=faceToward(hero,point);
  const duration=Math.min(.31,.12+dist(hero,point)*.03);
  travel(hero,point,duration,.1,'slide');
  hero.ready=time+duration;
  return true;
}
function turnAction(action,point) {
  if(turn!=='player'||nextAt||state!=='play'||training?.completeAt) return;
  if(training&&action!=='move'&&action!=='shove') return;
  if(action==='move') {
    if(!inside(point)||occupied(point,hero)) return;
    if(manhattan(hero,point)===1) walk(hero,point);
    else if(!slideHero(point)) return;
  } else if(action==='attack'||action==='shove') {
    if(!canStrike()||!startAttack(hero,rival,false,action==='shove')) {
      say('Önce vuruş menziline gir',.75);return;
    }
  } else if(action==='guard') {
    if(!spend(hero,3)) return;
    hero.guard=true;
  } else if(action==='heal') {
    if(!hero.flasks||hero.hp>=hero.max) return;
    hero.flasks--;hero.healAt=time+.15;
    sound('heal');
  } else return;
  turn='reply';replyAt=(hero.wind?.impact??time+.15)+.22;
  updateHud();
}
function issue(point) {
  if(state!=='play'||!hero.hp||nextAt||training?.completeAt) return;
  if(mode==='turn') {
    if(equal(point,rival)) say('Boşluk ile vur · E ile it',.8);
    else turnAction('move',point);
    return;
  }
  if(battle) {
    const unit=[...enemies,battle.drop].find(unit=>unit?.hp&&equal(unit,point));
    if(unit) {battle.target=rival=unit;}
    hero.command=unit?{approach:true}:{point};
    advanceCommand();
    return;
  }
  const slide=slideCost(point);
  if(stance!=='pawn'&&!equal(point,rival)&&manhattan(hero,point)!==1&&!slide) {
    say('Açık bir hareket hattı seç',.72);return;
  }
  hero.command=equal(point,rival)?{approach:true}:slide?{point,slide:true}:{point};
  advanceCommand();
}
function advanceCommand() {
  if(!hero.command||hero.guard||hero.ready>time||hero.wind||hero.stun>time) return;
  const {approach,point,slide}=hero.command;
  if(slide) {
    hero.command=null;
    slideHero(point);
    return;
  }
  const path=routeTo(hero,approach?tile=>Boolean(strikeLine(hero,rival,tile)):tile=>equal(tile,point));
  if(path.next) {walk(hero,path.next);return;}
  hero.command=null;
  if(!path.found) say('Yol kapalı',.6);
}
function dodge(p,to) {
  if(!inside(to)||occupied(to,p)||!spend(p,19)) return false;
  const threat=threatTo(p);
  const origin=pos(p.x,p.y);
  p.wind=null;p.command=null;p.queued=null;p.dodgeQueued=false;p.cancelAt=0;
  const perfect=threat&&threat.wind.impact-time<=(p===hero&&perks.includes('reflex')?.20:.12);
  travel(p,to,.15,.17,'dodge');
  p.invul=time+(perfect?.34:.16);p.ready=time+.23;
  if(perfect) {
    p.riposte=time+1.8;
    burst(p,colors.teal,28,'KUSURSUZ KAÇIŞ');
    fx.push({type:'shockwave',p:pos(p.x,p.y),at:time,duration:.45,color:colors.teal,radius:84});
  }
  if(threat&&threat.wind.impact-time<=.40) {
    p.riposte=time+1.35;
    burst(p,colors.teal,14,perfect?null:'SIYRILDI');
  }
  if(training?.index===3&&p===hero&&threat&&!threat.wind.line.some(tile=>equal(tile,to))) finishLesson();
  fx.push({type:'ring',p:origin,at:time,duration:.27,color:colors.ivory});
  sound('dodge');
  return true;
}
function parry(p) {
  if(!spend(p,10)) return false;
  p.parry=time+parryWindow+.025;p.ready=time+.17;p.command=null;
  fx.push({type:'ring',p:{...p},at:time,duration:.29,color:colors.teal});
  return true;
}
function turnPower(piece) {
  return piece===hero?piece.damage+blade+bonus*6:piece.damage;
}
function shoveDestination(attacker,target) {
  const direction=pos(Math.sign(target.x-attacker.x),Math.sign(target.y-attacker.y));
  const destination=add(target,direction);
  return inside(destination)&&!occupied(destination,target)?destination:null;
}
function scaledDamage(damage,distance,falloff=.13) {
  return Math.max(1,Math.round(damage*Math.max(.42,1-(distance-1)*falloff)));
}
function startAttack(p,target,heavy=false,shove=false) {
  const spec=pieces[p.kind];
  const line=heavy?allRays.flatMap(d=>ray(p,d,p.enraged?2:1)):strikeLine(p,target);
  if(!line?.length||!spend(p,shove?16:heavy?26:12)) return false;
  p.face=faceToward(p,target);
  const empowered=p.riposte>time;
  const tactical=mode==='turn';
  const faster=tactical&&turnPower(p)>turnPower(target);
  const delay=tactical?(faster?.15:.30):p===hero?(empowered?.075:.115):heavy?.90:empowered?.46:spec.wind*(p.enraged?.76:1);
  p.wind={line,heavy,empowered,shove,name:shove?'İTME':heavy?'ALAN SÜPÜRMESİ':empowered?'KARŞI VURUŞ':spec.attack,
    at:time,impact:time+delay,damage:(tactical?turnPower(p):p.damage+(p===hero?blade*4+bonus*6:0))+(heavy?8:0)+(empowered?10:0)};
  p.wind.damage=scaledDamage(p.wind.damage,dist(p,target),p===hero&&perks.includes('reach')?.075:.13);
  p.riposte=0;
  if(p===hero) p.attackReady=p.wind.impact+swingCooldown;
  if(p!==hero) {p.attacks++;sound('warn');}
  return true;
}
function moveInput() {
  const codes=[['KeyW','ArrowUp'],['KeyD','ArrowRight'],['KeyS','ArrowDown'],['KeyA','ArrowLeft']];
  let result=-1;
  for(const key of keys) {
    const d=codes.findIndex(row=>row.includes(key));
    if(d>=0) result=d;
  }
  return result;
}
function dodgeHero() {
  const d=moveInput();
  const options=direction.map(v=>add(hero,v)).filter(t=>inside(t)&&!occupied(t,hero));
  const danger=(battle?threatTo(hero):rival)?.wind?.line||[];
  const threatened=tile=>Number(danger.some(t=>equal(t,tile)));
  const preferred=d>=0?add(hero,direction[d]):options.sort((a,b)=>
    threatened(a)-threatened(b)||manhattan(b,rival)-manhattan(a,rival))[0];
  if(preferred&&options.some(t=>equal(t,preferred))) dodge(hero,preferred);
}
function act(action,release=false) {
  if(!hero) return;
  if(mode==='turn') {
    if(release) return;
    const d=walkActions.indexOf(action);
    if(d>=0) turnAction('move',add(hero,direction[d]));
    else if(action!=='dodge') turnAction(action);
    return;
  }
  if(action==='guard'&&release) {guardHeld=false;hero.guard=false;return;}
  if(state!=='play'||!hero.hp||nextAt||training?.completeAt) return;
  if(action==='guard') {guardHeld=true;return;}
  if(hero.stun>time&&action!=='dodge') return;
  if(training&&action==='attack'&&training.index!==1) return;
  if(action==='dodge') {
    if(hero.healAt>time||hero.invul>time) return;
    const incoming=threatTo(hero);
    const window=perks.includes('reflex')?.20:.12;
    if(incoming&&incoming.wind.impact-time<=window) {
      hero.guard=false;
      dodgeHero();
      return;
    }
    hero.guard=false;
    if(hero.stun>time) return;
    if(hero.wind||hero.queued==='attack'||time<hero.cancelAt) hero.dodgeQueued=true;
    else dodgeHero();
    return;
  }
  if(hero.guard) return;
  if(hero.wind||time<hero.ready) {
    if(action==='attack'&&!hero.wind&&Math.max(hero.ready,hero.attackReady)-time<=.15) hero.queued='attack';
    return;
  }
  if(action==='heal') {
    if(!hero.flasks||hero.hp>=hero.max) return;
    hero.command=null;hero.cancelAt=0;hero.ready=time+.52;hero.healAt=time+.44;hero.flasks--;
    sound('heal');fx.push({type:'ring',p:{...hero},at:time,duration:.52,color:colors.gold});
    return;
  }
  const d=walkActions.indexOf(action);
  if(d>=0) {
    hero.command=null;
    const to=add(hero,direction[d]);
    if(inside(to)&&!occupied(to,hero)) walk(hero,to);
    return;
  }
  if(action!=='attack') return;
  hero.command=null;
  const threat=threatTo(hero);
  if(threat&&!threat.wind.heavy&&threat.wind.impact-time<=parryWindow) {parry(hero);return;}
  if(hero.attackReady>time) {
    if(hero.attackReady-time<=inputBuffer) hero.queued='attack';
    return;
  }
  if(battle) {
    const targets=battleTargets(hero);
    if(!targets.includes(rival)&&targets.length) rival=targets[0];
  }
  if(canStrike()) {
    if(!startAttack(hero,rival)) say('Dayanıklılık az',.55);
  } else {
    const p=local({...hero,face:faceToward(hero,rival)},1);
    if(inside(p)) fx.push({type:'slash',p:{...hero},target:p,at:time,duration:.17,color:colors.ivory});
    hero.ready=time+.13;hero.attackReady=time+swingCooldown;
    sound('swing');
  }
}
function train(amount) {
  damageDealt+=amount;
  if(blade>=forge.length||damageDealt<forge[blade]) return;
  blade++;
  burst(hero,colors.gold,26,'KILIÇ +'+blade);
  say('Kılıç güçlendi · '+(hero.damage+blade*4)+' hasar',1.05);
}
function defeat(attacker,target,takeover) {
  target.wind=null;target.deathAt=time;target.guard=false;target.command=null;
  burst(target,colors.red,32);
  stoneFragments(target,reduced?8:38,'#a79b83');
  fx.push({type:'shockwave',p:target,at:time,duration:.56,color:'#f0ae76',radius:116});
  if(battle) {
    say(battleTeams[target.team].name+' · '+pieces[target.kind].name+' devrildi',1);
    return;
  }
  if(target===hero) {end(false);return;}
  if(takeover&&!occupied(target,attacker)) travel(attacker,target,.18,.09,'takeover');
  hero.stam=100;
  hero.hp=Math.min(hero.max,hero.hp+(mode==='turn'?32:22));
  if((stage+1)%3===0) hero.flasks=Math.min(perks.includes('flask')?3:2,hero.flasks+1);
  nextAt=time+.72;
  const reward=4+Math.floor(stage/2);
  embers+=reward;
  say(pieces[target.kind].name+' devrildi · +'+reward+' köz',.68);
  updateHud();
  if(stage===roster.length-1) {end(true);return;}
  sound('victory');
}
function resolveAttack(p) {
  const w=p.wind;
  p.wind=null;
  p.ready=time+(p===hero?.21:w.heavy?.59:w.empowered?.40:.49);
  if(p===hero) p.cancelAt=time+.035;
  p.swingAt=time;p.swingSide=1;
  const color=w.heavy?colors.gold:w.empowered?colors.teal:battle?battleTeams[p.team].color:p.team?colors.red:colors.ivory;
  if(w.heavy) fx.push({type:'impact',p:{...p},tiles:w.line,at:time,duration:.49,color,heavy:true});
  else {
    fx.push({type:'slash',p:{...p},target:w.line.at(-1),at:time,duration:.25,color});
    if(w.line.length>1) fx.push({type:'impact',p:{...p},tiles:w.line,at:time,duration:.30,color,heavy:false});
  }
  const victims=[];
  for(const tile of w.line) {
    if(battle?.drop?.hp&&equal(battle.drop,tile)) {
      hitBattleDrop(p,w.damage);
      if(!w.heavy) break;
      continue;
    }
    if(terrain.some(wall=>equal(wall,tile))) {if(!w.heavy) break;continue;}
    const unit=(battle?.units??[hero,...enemies]).find(e=>e.hp>0&&equal(e,tile));
    if(!unit) continue;
    if(battle?unit.team!==p.team:unit===(p===hero?rival:hero)) victims.push(unit);
    if(!w.heavy) break;
  }
  const counter=!w.heavy&&victims.find(e=>e.parry>=time&&e.parry>0);
  if(counter) {
    counter.parry=0;counter.stam=Math.min(100,counter.stam+22);
    counter.riposte=time+1.75;counter.ready=time+.08;
    p.stun=p.ready=time+.84;
    if(p.kind==='knight') {
      const landing=diagonal.map(d=>add(counter,d)).find(t=>inside(t)&&!occupied(t,p));
      if(landing) travel(p,landing,.21,.42,'redirect');
    }
    burst(counter,colors.teal,37,'SAVUŞTURDU');
    fx.push({type:'shockwave',p:counter,at:time,duration:.48,color:'#98ffe6',radius:98});
    fx.push({type:'contact',p:counter,angle:0,at:time,duration:.36,color:'#95ffe9',blocked:false,powerful:true});
    shake=7;hitstop=.055;sound('parry');
    return;
  }
  for(const e of victims) {
    if(e.invul>time) {e.riposte=time+1.65;continue;}
    const guarded=e.guard&&!w.heavy&&spend(e,e===hero&&perks.includes('guard')?13:23);
    const landing=w.shove&&!guarded?shoveDestination(p,e):null;
    const shoveDamage=Math.ceil(w.damage*.36)+(landing?0:guarded?0:8);
    const exposed=mode!=='turn'&&!training&&!guarded&&(e.wind||time-e.swingAt<.21);
    const rawDamage=w.shove?shoveDamage:Math.round(w.damage*(exposed?1.2:1));
    const damage=guarded?Math.ceil(rawDamage*.22):rawDamage;
    const dealt=Math.min(e.hp,damage);
    e.hp-=dealt;e.flash=time+.17;
    if(training&&e===hero) {
      e.hp=e.max;
      if(training.index===2&&guarded) finishLesson();
    }
    if(p===hero&&!battle) train(dealt);
    if(guarded) {
      e.riposte=time+1.40;
      if(e!==hero) {e.guardUntil=time+.15;e.ready=time+.43;}
    } else {
      e.guard=false;e.healAt=0;e.command=null;e.queued=null;e.dodgeQueued=false;e.cancelAt=0;
      if(e.wind&&!e.wind.heavy&&e.wind.impact-time>.16&&(e===hero||w.empowered||stage<2)) e.wind=null;
      if(exposed) {
        e.wind=null;e.stun=time+.36;
        burst(e,colors.red,16,'DENGESİ BOZULDU');
      }
      if(!e.wind) e.ready=Math.max(e.ready,time+(exposed?.41:.24));
      e.invul=time+.12;
    }
    strikeFeedback(p,e,guarded,dealt,w.empowered||w.heavy||w.shove);
    if(w.shove&&!guarded&&e.hp) {
      if(landing) {
        const retreat=pos(p.x-Math.sign(e.x-p.x),p.y-Math.sign(e.y-p.y));
        travel(e,landing,.20,.10,'shove');
        if(training?.index===4&&p===hero) training.shoved=true;
        if(turnPower(p)<turnPower(e)&&inside(retreat)&&!occupied(retreat,p)) travel(p,retreat,.19,.07,'retreat');
      }
      say(landing?'Taş itildi · '+dealt+' hasar':'Çarpma · '+dealt+' hasar',.9);
    }
    if(!e.hp) defeat(p,e,mode!=='turn'&&!w.heavy);
    else if(!battle&&e===rival&&stage>=6&&!e.enraged&&e.hp<=e.max*.5) {
      e.enraged=true;e.phaseBurst=true;e.wind=null;e.ready=time+.16;e.invul=mode==='turn'?0:time+.38;
      burst(e,colors.red,35,'ÖFKE');
      say(pieces[e.kind].name+' · İkinci safha',1.35);
    }
  }
}
function chooseAction() {
  if(rival.stun>time) return;
  const threat=threatTo(rival);
  if(rival.guard) {
    if(time<rival.guardUntil) return;
    rival.guard=false;rival.ready=Math.max(rival.ready,time+.22);
  }
  if(rival.wind) {
    const remaining=threat?threat.wind.impact-time:Infinity;
    if(stage>=4&&remaining<=.095&&rival.defendAt<=time&&rival.wind.impact-time>.08) {
      const exit=direction.map(d=>add(rival,d)).find(tile=>inside(tile)&&!occupied(tile,rival)&&
        !threat.wind.line.some(hit=>equal(hit,tile)));
      if(exit&&dodge(rival,exit)) rival.defendAt=time+3.2;
    }
    return;
  }
  if(threat&&rival.defendAt<=time&&rival.ready-time<=.18&&!rival.phaseBurst&&!rival.enraged) {
    const escape=stage>=2&&rival.guardCount%2===1&&direction.map(d=>add(rival,d))
      .find(tile=>inside(tile)&&!occupied(tile,rival)&&!threat.wind.line.some(t=>equal(t,tile)));
    if(escape&&dodge(rival,escape)) {
      rival.guardCount++;
      rival.defendAt=time+3.2;
      return;
    }
    if(rival.stam>=26&&spend(rival,3)) {
      rival.guard=true;rival.guardUntil=time+.31;rival.defendAt=time+3.2;
      rival.guardCount++;
      return;
    }
  }
  if(rival.ready>time) return;
  const pulse=rival.phaseBurst&&dist(rival,hero)<=2;
  const heavy=pulse||(['rook','queen','king'].includes(rival.kind)&&dist(rival,hero)===1&&
    rival.attacks%(rival.enraged?2:3)===(rival.enraged?1:2));
  if((heavy||strikeLine(rival,hero))&&startAttack(rival,hero,heavy)) {
    if(pulse) rival.phaseBurst=false;
    return;
  }
  if(mode==='turn'&&dist(rival,hero)===1) return;
  if(rival.kind==='knight'&&dist(rival,hero)>1) {
    const leap=knight.map(d=>add(rival,d)).find(tile=>inside(tile)&&!occupied(tile,rival)&&strikeLine(rival,hero,tile));
    if(leap) {travel(rival,leap,.28,.46,'leap');rival.ready=time+.38;return;}
  }
  if(stage>=3) {
    const flank=direction.map(d=>add(rival,d)).find(tile=>inside(tile)&&!occupied(tile,rival)&&
      strikeLine(rival,hero,tile)&&!strikeLine(hero,tile));
    if(flank) {walk(rival,flank);return;}
  }
  const route=routeTo(rival,tile=>Boolean(strikeLine(rival,hero,tile)));
  if(route.next) {walk(rival,route.next);return;}
  rival.ready=time+.20;
}
function recover(p,dt) {
  if(p.guard) {
    p.stam=Math.max(0,p.stam-dt*12);
    if(!p.stam) p.guard=false;
  } else if(time>p.spend) p.stam=Math.min(100,p.stam+dt*46);
  if(p.healAt&&time>=p.healAt) {
    p.healAt=0;p.hp=Math.min(p.max,p.hp+(mode==='turn'?44:36)+(p===hero&&perks.includes('flask')?14:0));
    burst(p,colors.gold,21,'+ CAN');
  }
}
function rivalTurnAction() {
  if(strikeLine(rival,hero)) {
    const counterable=Boolean(strikeLine(hero,rival));
    const weaker=turnPower(rival)<turnPower(hero);
    const canPush=Boolean(shoveDestination(rival,hero));
    const shove=rival.attacks%3!==2&&((weaker&&counterable&&canPush)||(!canPush&&hero.hp<=12));
    if(startAttack(rival,hero,false,shove)) rival.turnSteps=0;
    return;
  }
  if(dist(rival,hero)===1) return;
  if(rival.turnSteps>=2) {
    rival.turnSteps=0;
    say('Rakip konumunu korudu',.68);
    return;
  }
  const route=routeTo(rival,tile=>Boolean(strikeLine(rival,hero,tile)));
  if(!route.next) {rival.guard=true;return;}
  const adjacent=direction.map(d=>add(rival,d)).filter(tile=>inside(tile)&&!occupied(tile,rival));
  const strikePositions=adjacent.filter(tile=>strikeLine(rival,hero,tile));
  const safe=strikePositions.find(tile=>!strikeLine(hero,tile));
  walk(rival,safe||route.next);
  rival.turnSteps++;
}
function stepTurn() {
  for(const piece of [hero,rival]) if(piece.wind?.impact<=time) resolveAttack(piece);
  if(nextAt||state!=='play'||turn==='player'||time<replyAt) return;
  if(turn==='reply') {
    rival.guard=false;
    rivalTurnAction();
    turn='resolving';
    replyAt=(rival.wind?.impact??time+.19)+.26;
    return;
  }
  hero.guard=false;
  hero.attackReady=0;
  hero.stam=Math.min(100,hero.stam+26);
  rival.stam=Math.min(100,rival.stam+24);
  turn='player';
}
function step(dt) {
  if(finale) {
    finale.elapsed+=dt;
    time+=dt*(finale.elapsed<.58?.55:1);
    if(finale.elapsed>=finale.duration) {
      $('event').classList.remove('show');
      setScreen(finale.won?'won':'lost',resultSheet);
    }
    return;
  }
  time+=dt;
  if(eventUntil&&time>eventUntil) $('event').classList.remove('show');
  if(battle) {stepBattle(dt);return;}
  if(updateTraining()) return;
  if(nextAt) {
    if(time>=nextAt) {
      stage++;
      if(stage===2||stage===6) {hero.flasks=perks.includes('flask')?3:2;hero.hp=Math.max(hero.hp,mode==='turn'?100:80);}
      enterDuel();
      if(stage===3||stage===6) openShop();
    }
    return;
  }
  elapsed+=dt;
  recover(hero,dt);recover(rival,dt);
  if(mode==='turn') {
    stepTurn();
    if(time>=hudNext&&state==='play') {updateHud();hudNext=time+.07;}
    return;
  }
  stepPlayer();
  if(!training) chooseAction();
  else if((training.index===2||training.index===3)&&!rival.wind&&time>=rival.ready) {
    if(!startAttack(rival,hero)) rival.ready=time+.24;
  }
  const ready=[hero,rival].filter(p=>p.wind?.impact<=time).sort((a,b)=>a.wind.impact-b.wind.impact);
  for(const p of ready) if(p.hp&&p.wind&&state==='play'&&!nextAt) resolveAttack(p);
  if(time>=hudNext) {updateHud();hudNext=time+.07;}
}
function stepPlayer() {
  if(guardHeld&&!hero.guard&&!hero.wind&&hero.healAt<=time&&hero.stun<=time&&
     hero.invul<=time&&time>=Math.min(hero.ready,hero.cancelAt||hero.ready)&&hero.stam>=11&&spend(hero,3)) {
    hero.guard=true;hero.command=null;
  }
  if(hero.queued==='attack'&&!hero.wind&&time>=Math.max(hero.ready,hero.attackReady)) {hero.queued=null;act('attack');}
  if(hero.dodgeQueued&&hero.queued!=='attack'&&!hero.wind&&time>=hero.cancelAt) {
    hero.dodgeQueued=false;
    act('dodge');
  }
  const d=moveInput();
  if(d>=0) act(walkActions[d]);
  else advanceCommand();
}
function size() {
  const box = canvas.getBoundingClientRect();
  const ratio = pixelRatio = Math.min(2,devicePixelRatio || 1);
  width = box.width; height = box.height;
  canvas.width = Math.max(1,Math.round(width*ratio)); canvas.height = Math.max(1,Math.round(height*ratio));
  ctx.setTransform(ratio,0,0,ratio,0,0);
  scale = Math.min(width/900,height/560);
  makeBackdrop(ratio);
}
function project(x,y) {
  const z = y/8;
  const depth = z/(1.67-.67*z);
  const half = Math.min(width*.466,height*1.06);
  const horizon = width<590 ? .33 : .285;
  return {x:width*.5 + (x/4-1)*half*(.60+.40*depth) + (depth-.5)*width*.024,
    y:height*(horizon+(.89-horizon)*depth), s:(.62+.38*depth)*scale};
}
function polygon(g, points) {
  g.beginPath(); g.moveTo(points[0].x,points[0].y);
  for (let i=1;i<points.length;i++) g.lineTo(points[i].x,points[i].y);
  g.closePath();
}
function tile(x,y,inset=0) {
  return [project(x+inset,y+inset),project(x+1-inset,y+inset),
    project(x+1-inset,y+1-inset),project(x+inset,y+1-inset)];
}
function center(p) {return project(p.x+.5,p.y+.5);}
function setRealm(next) {
  if(next===realm) return;
  realm=next;
  if(backdrop) makeBackdrop(pixelRatio);
}
const chamberArt=new Image();
chamberArt.addEventListener('load',()=>makeBackdrop(pixelRatio));
chamberArt.src='assets/mahzen.jpg';

function marbleTexture(light) {
  const texture=document.createElement('canvas');
  texture.width=320;texture.height=240;
  const g=texture.getContext('2d');
  const pixels=g.createImageData(texture.width,texture.height);
  const color=light?[169,163,148]:[58,65,68];
  for(let y=0;y<texture.height;y++) for(let x=0;x<texture.width;x++) {
    const warp=Math.sin(y*.034+x*.012)*1.5+Math.sin(y*.077-x*.024)*.41;
    const ridge=Math.pow(Math.max(0,Math.cos(x*.032+y*.057+warp)),18);
    const cloud=Math.sin(x*.031-y*.018)*Math.cos(y*.042+x*.019);
    const speck=(Math.sin(x*272.6+y*701.1)*2759.7)%1;
    const n=cloud*(light?15:8)+speck*(light?9:6)-ridge*(light?32:-12);
    const offset=(y*texture.width+x)*4;
    for(let c=0;c<3;c++) pixels.data[offset+c]=color[c]+n;
    pixels.data[offset+3]=255;
  }
  g.putImageData(pixels,0,0);
  return texture;
}
const stoneTextures=[marbleTexture(true),marbleTexture(false)];

function drawBoardPlinth(g) {
  const left=project(-.23,8.14),right=project(8.23,8.14),depth=height*.086;
  const front=[left,right,pos(right.x-depth*.13,right.y+depth),pos(left.x+depth*.13,left.y+depth)];
  polygon(g,front);
  const face=g.createLinearGradient(0,left.y,0,left.y+depth);
  face.addColorStop(0,'#665b49');face.addColorStop(.24,'#373432');face.addColorStop(1,'#141518');
  g.fillStyle=face;g.fill();
  g.save();g.clip();
  const span=(right.x-left.x)/8;
  for(let i=0;i<8;i++) {
    const x=left.x+(i+.5)*span, half=span*.28;
    const arch=new Path2D();
    arch.moveTo(x-half,left.y+depth);arch.lineTo(x-half,left.y+depth*.62);
    arch.quadraticCurveTo(x-half,left.y+depth*.40,x,left.y+depth*.26);
    arch.quadraticCurveTo(x+half,left.y+depth*.40,x+half,left.y+depth*.62);
    arch.lineTo(x+half,left.y+depth);arch.closePath();
    g.fillStyle='#121416';g.fill(arch);
    g.strokeStyle='#85776281';g.lineWidth=Math.max(1,depth*.065);g.stroke(arch);
  }
  g.restore();
  const edge=(inset,fill,stroke)=>{
    polygon(g,[project(-inset,-inset),project(8+inset,-inset),project(8+inset,8+inset),project(-inset,8+inset)]);
    g.fillStyle=fill;g.fill();g.strokeStyle=stroke;g.lineWidth=1;g.stroke();
  };
  edge(.24,'#34302a','#8e7d60');
  edge(.15,'#191b1c','#a38756');
  edge(.05,'#151818','#61533b');
}

function makeBackdrop(ratio) {
  backdrop=document.createElement('canvas');
  backdrop.width=canvas.width;backdrop.height=canvas.height;
  const g=backdrop.getContext('2d');
  g.scale(ratio,ratio);
  g.fillStyle='#13191e';g.fillRect(0,0,width,height);
  if(chamberArt.naturalWidth) {
    const zoom=Math.max(width/chamberArt.naturalWidth,height/chamberArt.naturalHeight);
    const w=chamberArt.naturalWidth*zoom,h=chamberArt.naturalHeight*zoom;
    g.drawImage(chamberArt,(width-w)/2,(height-h)*.34,w,h);
  }
  const palette=realms[realm];
  const ambient=g.createLinearGradient(0,0,0,height);
  ambient.addColorStop(0,'#0d111acc');ambient.addColorStop(.38,'#10172236');ambient.addColorStop(1,'#0a0b0dde');
  g.fillStyle=ambient;g.fillRect(0,0,width,height);

  g.save();
  const base=project(4,8);
  g.fillStyle='#080a0be0';g.shadowColor='#030405';g.shadowBlur=27;
  g.beginPath();g.ellipse(base.x,base.y+height*.048,width*.47,height*.079,0,0,Math.PI*2);g.fill();
  g.restore();
  drawBoardPlinth(g);

  for(let y=0;y<8;y++) for(let x=0;x<8;x++) {
    const corners=tile(x,y,.014),light=(x+y)%2===0;
    const [a,b,c,d]=corners;
    const texture=stoneTextures[light?0:1];
    const sw=126,sh=106;
    const sx=(x*41+y*83)%(texture.width-sw),sy=(y*47+x*23)%(texture.height-sh);
    polygon(g,corners);g.save();g.clip();
    g.drawImage(texture,sx,sy,sw,sh,Math.min(a.x,d.x),a.y,Math.max(b.x,c.x)-Math.min(a.x,d.x),d.y-a.y);
    const falloff=g.createLinearGradient(0,a.y,0,d.y);
    falloff.addColorStop(0,light?'#fcf2da43':'#adc1d333');
    falloff.addColorStop(.18,'#00000000');falloff.addColorStop(1,'#080d1339');
    g.fillStyle=falloff;g.fill();
    g.restore();
  }
  g.save();
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='#d1b99199';
  g.font=`${Math.max(8,10*scale)}px Georgia`;
  for(let i=0;i<8;i++) {
    const bottom=project(i+.5,8.095);g.fillText('ABCDEFGH'[i],bottom.x,bottom.y);
    const side=project(-.115,i+.5);g.fillText(8-i,side.x,side.y);
  }
  g.restore();
  const light=g.createRadialGradient(width*.56,height*.69,0,width*.56,height*.69,width*.53);
  light.addColorStop(0,`rgba(${palette.glow},.17)`);light.addColorStop(.49,'#00000000');light.addColorStop(1,'#06070b26');
  g.fillStyle=light;g.fillRect(0,0,width,height);
  const rand=i=>{const n=Math.sin(i*91.7+87.123)*45758.5;return n-Math.floor(n);};
  motes=Array.from({length:65},(_,i)=>({x:rand(i*3+1),y:rand(i*3+2),r:rand(i*3+3),v:rand(i*3+4)}));
}

function drawHoveredTile(point,clock) {
  const blocked=terrain.some(tile=>equal(tile,point));
  const color=blocked?'#c17c6b':'#f9d28c';
  const tileCenter=center(point);
  const pulse=reduced?.48:.49+.11*Math.sin(clock*4);
  ctx.save();
  polygon(ctx,tile(point.x,point.y,.052));ctx.clip();
  halo(tileCenter.x,tileCenter.y,45*tileCenter.s,.68,color,pulse);
  ctx.restore();
  ctx.save();
  polygon(ctx,tile(point.x,point.y,.056));
  ctx.strokeStyle=color;ctx.globalAlpha=.83;ctx.lineWidth=1.7;ctx.stroke();
  ctx.restore();
}

function floorMark(p,color,alpha,style) {
  if (!inside(p)) return;
  ctx.save();
  polygon(ctx,tile(p.x,p.y,.047));
  ctx.fillStyle=color;ctx.globalAlpha=alpha;ctx.fill();
  ctx.globalAlpha=Math.min(1,alpha*1.8);
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
  const m=center(p);
  if(style==='warn') {
    ctx.clip();
    halo(m.x,m.y,37*m.s,.57,color,.35);
  } else {
    ctx.fillStyle=color;ctx.font=`bold ${Math.max(11,m.s*18)}px Georgia`;ctx.textAlign='center';
    ctx.fillText(style,m.x,m.y+5*m.s);
  }
  ctx.restore();
}
function drawArenaWall(wall) {
  const edges=tile(wall.x,wall.y,.23);
  const rise=19*center(wall).s;
  const top=edges.map(point=>pos(point.x,point.y-rise));
  polygon(ctx,[edges[3],edges[2],top[2],top[3]]);
  ctx.fillStyle='#1c202c';ctx.fill();
  polygon(ctx,[edges[1],edges[2],top[2],top[1]]);
  ctx.fillStyle='#343847';ctx.fill();
  polygon(ctx,top);
  const surface=ctx.createLinearGradient(top[0].x,top[0].y,top[2].x,top[2].y);
  surface.addColorStop(0,'#a79385');surface.addColorStop(1,'#424555');
  ctx.fillStyle=surface;ctx.fill();ctx.strokeStyle='#dbc098';ctx.lineWidth=1;ctx.stroke();
}

function getMotion(who) {
  const m = who.motion;
  if(!m || time>=m.at+m.duration) return {p:center(who),z:0};
  const f = clamp((time-m.at)/m.duration,0,1), eased=f*f*(3-2*f);
  const p=project(mix(m.x,who.x,eased)+.5,mix(m.y,who.y,eased)+.5);
  return {p,z:Math.sin(f*Math.PI)*m.lift*82*p.s};
}
function halo(x,y,r,vertical,color,alpha) {
  ctx.save();ctx.translate(x,y);ctx.scale(1,vertical);ctx.globalAlpha=alpha;
  const g=ctx.createRadialGradient(0,0,1,0,0,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);
  ctx.restore();
}
const art={}, masks={};
const crowns={
  pawn:'M-12 -54 C-12 -59 -18 -63 -17 -72 C-16 -82 -7 -88 1 -88 C12 -88 19 -81 19 -72 C19 -65 12 -59 12 -54 Z',
  knight:'M-21 -54 C-21 -66 -18 -79 -9 -88 L-9 -105 L0 -98 L9 -108 L13 -94 C18 -91 21 -82 28 -76 L29 -68 L23 -64 L12 -66 L6 -72 C2 -67 8 -61 12 -55 Z',
  bishop:'M-15 -55 C-27 -65 -16 -83 0 -105 C8 -95 12 -88 15 -80 L4 -72 L7 -68 L19 -75 C23 -65 18 -59 14 -55 Z',
  rook:'M-15 -55 L-13 -74 L-24 -83 L-24 -102 L-15 -102 L-15 -93 L-6 -93 L-6 -103 L5 -103 L5 -93 L14 -93 L14 -102 L24 -102 L24 -83 L13 -74 L15 -55 Z',
  queen:'M-15 -55 L-23 -83 L-29 -101 L-17 -91 L-13 -111 L-5 -96 L0 -119 L6 -96 L14 -111 L18 -91 L29 -101 L22 -82 L15 -55 Z',
  king:'M-16 -55 C-20 -65 -28 -73 -22 -85 C-17 -92 -10 -92 -5 -88 L-5 -103 L-16 -103 L-16 -111 L-5 -111 L-5 -123 L5 -123 L5 -111 L16 -111 L16 -103 L5 -103 L5 -88 C10 -92 17 -92 22 -85 C28 -73 20 -65 16 -55 Z'
};
const cuts={
  pawn:'M-9 -75 Q1 -86 11 -77 M-10 -66 Q0 -62 12 -68',
  knight:'M-14 -62 Q-12 -82 2 -91 M5 -87 L11 -86 M12 -72 L23 -70',
  bishop:'M-12 -72 Q-10 -84 -3 -93 M-9 -65 Q2 -61 12 -68',
  rook:'M-20 -85 Q0 -79 20 -85 M-13 -79 L-9 -60 M5 -77 L6 -61',
  queen:'M-16 -81 Q0 -73 16 -81 M-12 -65 Q0 -60 12 -65',
  king:'M-17 -80 Q-9 -89 0 -78 Q10 -89 17 -80 M-11 -68 Q0 -62 11 -68'
};
const metalPalettes={
  ivory:['#554435','#aa8255','#fff4d3','#c4a47a','#514139','#221e23'],
  rival:['#383442','#756d7a','#e5cede','#887486','#4e3648','#1c1722']
};
function buildPiece(kind,palette) {
  const sprite=document.createElement('canvas');
  const top={pawn:90,knight:110,bishop:107,rook:105,queen:121,king:125}[kind];
  sprite.width=232;sprite.height=(top+10)*3;
  const g=sprite.getContext('2d');
  g.scale(3,3);g.translate(116/3,top);
  const metal=g.createLinearGradient(-31,-17,31,-12);
  palette.forEach((color,index)=>metal.addColorStop([0,.15,.33,.51,.76,1][index],color));
  const highlight=palette[2];
  const shape=(data,fill=metal,stroke=palette[1])=>{
    const path=new Path2D(data);
    g.fillStyle=fill;g.fill(path);
    g.strokeStyle=stroke;g.lineWidth=.62;g.stroke(path);
  };
  shape('M-32 -3 C-32 -9 -24 -13 0 -14 C24 -13 32 -9 32 -3 L30 3 C25 11 -25 11 -30 3 Z');
  shape('M-27 -10 Q-23 -17 -18 -20 Q0 -26 18 -20 Q23 -17 27 -10 C19 -2 -19 -2 -27 -10 Z');
  shape('M-19 -20 C-13 -30 -9 -41 -12 -51 L-17 -57 Q0 -62 17 -57 L12 -51 C9 -41 13 -30 19 -20 Q0 -13 -19 -20 Z');
  shape(crowns[kind]);
  shape('M-16 -55 Q0 -50 16 -55 L16 -51 Q0 -44 -16 -51 Z');
  g.save();g.strokeStyle=highlight;g.globalAlpha=.66;g.lineWidth=1;
  g.stroke(new Path2D('M-28 -6 Q0 3 26 -7 M-21 -13 Q0 -6 21 -13 M-10 -23 Q-4 -38 -6 -49 '+cuts[kind]));
  g.restore();
  g.save();g.strokeStyle=palette[0];g.globalAlpha=.8;g.lineWidth=1.4;
  g.stroke(new Path2D('M-4 -25 L0 -38 L4 -25 L0 -21 Z'));
  g.restore();
  return sprite;
}
for(const kind of Object.keys(pieces)) {
  const ivory=buildPiece(kind,metalPalettes.ivory);
  art[kind]={ivory,rival:buildPiece(kind,metalPalettes.rival)};
  masks[kind]=ivory.getContext('2d').getImageData(0,0,ivory.width,ivory.height);
}
const sculptureAssets={
  pawn:'assets/obsidyen-piyon.png',
  knight:'assets/obsidyen-at.png',
  bishop:'assets/obsidyen-fil.png',
  rook:'assets/obsidyen-kale.png',
  queen:'assets/obsidyen-vezir.png',
  king:'assets/obsidyen-sah.png'
};
for(const [kind,asset] of Object.entries(sculptureAssets)) {
  const artwork=new Image();
  artwork.addEventListener('load',()=>{
    const source=document.createElement('canvas');
    source.width=artwork.naturalWidth;source.height=artwork.naturalHeight;
    const g=source.getContext('2d',{willReadFrequently:true});
    g.drawImage(artwork,0,0);
    const pixels=g.getImageData(0,0,source.width,source.height).data;
    let left=source.width,right=-1,top=source.height,bottom=-1;
    for(let y=0;y<source.height;y++) for(let x=0;x<source.width;x++) {
      if(pixels[(y*source.width+x)*4+3]<25) continue;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(right<left) return;
    const cropWidth=right-left+1,cropHeight=bottom-top+1;
    const sprite=document.createElement('canvas');
    sprite.height=700;sprite.width=Math.round(700*cropWidth/cropHeight)+4;
    const layer=sprite.getContext('2d');
    layer.drawImage(source,left,top,cropWidth,cropHeight,2,0,sprite.width-4,698);
    art[kind].sculpture=sprite;
    masks[kind]=layer.getImageData(0,0,sprite.width,sprite.height);
  });
  artwork.src=asset;
}
const pieceScale=kind=>kind==='queen'||kind==='king'?1.16:kind==='rook'?.93:1;
const pieceHeight=kind=>({pawn:84,knight:105,bishop:110,rook:97,queen:119,king:124})[kind];
const slashArt=new Image();
slashArt.src='assets/slash.png';
const hasImage = img => img.complete && img.naturalWidth > 0;

function actor(who, kind, isEnemy, clock) {
  const {p,z}=getMotion(who), active=state==='play', isDead=who.hp<=0;
  const waiting=!battle&&isEnemy&&active&&who!==rival&&!isDead;
  const tone=battle?battleTeams[who.team].color:isEnemy?(waiting?'#aa7d64':'#fa674b'):'#ffd894';
  const factor=pieceScale(kind)*p.s;
  const flash = active && who.flash>time;
  const stunned = who.stun>time;
  const wind = who.wind ? clamp((time-who.wind.at)/(who.wind.impact-who.wind.at),0,1) : 0;
  const death=isDead?clamp((time-who.deathAt)/.68,0,1):0;
  halo(p.x+12*p.s,p.y+5,43*p.s,.26,'#080911',.95);
  halo(p.x,p.y,32*p.s,.32,tone,waiting?.20:.52);
  ctx.save();
  ctx.globalAlpha=waiting?.71:1-death*.75;
  const recoil=who.recoil;
  const bounce=recoil&&!reduced?Math.max(0,1-(time-recoil.at)/.23)**2:0;
  ctx.translate(p.x+(recoil?.x||0)*bounce,p.y-z-death*7*p.s+(recoil?.y||0)*bounce);
  ctx.scale(factor,factor);
  if(!reduced) ctx.rotate((stunned?Math.sin(clock*20)*.05:Math.sin(clock*2+who.x)*.011)+
    death*.58+wind*.07+(recoil?.tilt||0)*bounce);
  if(kind==='pawn') equipment(who,true);
  if (active && who.guard) {
    ctx.strokeStyle='#bcdfefee';ctx.lineWidth=3;
    ctx.beginPath();ctx.ellipse(0,-28,26,35,0,-1.4,2.7);ctx.stroke();
  }
  const sprite=art[kind].sculpture||art[kind][isEnemy?'rival':'ivory'];
  const h=pieceHeight(kind), w=h*sprite.width/sprite.height;
  if(!reduced&&flash) ctx.filter='brightness(1.6)';
  else if(!isEnemy) ctx.filter='brightness(1.19)';
  ctx.shadowColor='#090810';ctx.shadowBlur=7;ctx.shadowOffsetX=3;ctx.shadowOffsetY=3;
  ctx.drawImage(sprite,-w/2,-h+8,w,h);
  ctx.filter='none';ctx.shadowBlur=0;ctx.shadowOffsetX=0;ctx.shadowOffsetY=0;
  if(kind==='pawn'||who.guard) equipment(who,false);
  if (wind > 0) {
    ctx.fillStyle=who.wind.heavy?'#ffd08a':'#ff7758';
    ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=15;
    ctx.font='bold 17px Georgia';ctx.textAlign='center';ctx.fillText(who.wind.heavy?'◆':'!',0,kind==='queen'?-125:-105);
  }
  ctx.restore();
  if(active&&!isDead&&!waiting) {
    const selected=who===hero;
    ctx.save();
    const barWidth=Math.max(18,42*p.s),barY=p.y+8*p.s;
    ctx.fillStyle='#170d0d';ctx.fillRect(p.x-barWidth/2-1,barY-1,barWidth+2,5);
    ctx.fillStyle=tone;ctx.fillRect(p.x-barWidth/2,barY,barWidth*who.hp/who.max,3);
    ctx.strokeStyle=who.riposte>time?colors.teal:tone;
    ctx.lineWidth=selected?2.3:1;
    ctx.beginPath();ctx.ellipse(p.x,p.y,21*p.s,7*p.s,0,0,Math.PI*2);ctx.stroke();
    ctx.restore();
    if(battle) {
      ctx.fillStyle=tone;ctx.font='bold 10px system-ui';ctx.textAlign='center';
      ctx.fillText(battleTeams[who.team].name,p.x,barY+13);
    }
    if(!selected) return;
    const ahead=center(local(who,0));
    const angle=Math.atan2(ahead.y-p.y,ahead.x-p.x);
    ctx.save();ctx.translate(p.x,p.y+2);ctx.rotate(angle);ctx.fillStyle=tone;
    polygon(ctx,[pos(17*p.s,0),pos(9*p.s,-4*p.s),pos(9*p.s,4*p.s)]);ctx.fill();ctx.restore();
  }
}

function equipment(who,blade) {
  ctx.save();
  if(blade) {
    const f=clamp((time-who.swingAt)/.27,0,1);
    const swinging=!reduced&&f<1;
    const side=swinging?who.swingSide:1;
    ctx.translate(12*side,-30);
    ctx.rotate(swinging?side*(-.82+f*2.1):.39);
    const steel=ctx.createLinearGradient(-3,0,4,0);
    steel.addColorStop(0,'#3b2822');steel.addColorStop(.5,'#edcda1');steel.addColorStop(1,'#8d6547');
    polygon(ctx,[pos(-3,-2),pos(-3,-34),pos(0,-42),pos(3,-33),pos(3,-2)]);
    ctx.fillStyle=steel;ctx.fill();
    ctx.fillStyle='#b47e4e';ctx.fillRect(-7,-3,14,3);ctx.fillRect(-2,0,4,8);
  } else {
    ctx.translate(who.guard?0:-13,who.guard?-31:-23);
    ctx.rotate(who.guard?.03:-.23);
    const leather=ctx.createRadialGradient(-3,-5,1,0,0,13);
    leather.addColorStop(0,'#684332');leather.addColorStop(1,'#1e1311');
    ctx.fillStyle=leather;ctx.strokeStyle=who.guard?'#8be4d0':'#bb875c';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.ellipse(0,0,8.5,14,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#d8ab7e';ctx.beginPath();ctx.arc(0,0,2.1,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

function drawMenuPiece(kind,x,y,h,finish) {
  const sprite=art[kind].sculpture||art[kind][finish],w=h*sprite.width/sprite.height;
  halo(x,y,h*.41,.19,'#050609',.96);
  ctx.save();
  ctx.shadowColor='#06070b';ctx.shadowBlur=h*.08;ctx.shadowOffsetX=h*.038;ctx.shadowOffsetY=h*.015;
  ctx.drawImage(sprite,x-w/2,y-h*.955,w,h);
  ctx.restore();
}

function burst(p,color,count,label) {
  const c=center(p);
  for(let i=0;i<(reduced?Math.min(count,8):count);i++) {
    const angle=Math.random()*Math.PI*2,speed=(22+Math.random()*155)*Math.max(scale,.5);
    particles.push({x:c.x,y:c.y-23*p.s,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-45,
      at:time,duration:.26+Math.random()*.55,color});
  }
  if(label) fx.push({type:'text',p:{...p},color,at:time,duration:.83,label});
  fx.push({type:'ring',p:{...p},color,at:time,duration:.45});
}
function stoneFragments(piece,count,color,angle=null) {
  const point=center(piece);
  const size=Math.max(.48,point.s);
  for(let i=0;i<count;i++) {
    const bearing=angle===null?Math.random()*Math.PI*2:angle+(Math.random()-.5)*2.4;
    const speed=(30+Math.random()*160)*size;
    particles.push({x:point.x,y:point.y-19*size,vx:Math.cos(bearing)*speed,
      vy:Math.sin(bearing)*speed*.40-(40+Math.random()*100)*size,
      at:time,duration:.33+Math.random()*.41,color:i%3===0?color:'#54473f',
      chip:(2+Math.random()*5)*size});
  }
}
function strikeFeedback(attacker,target,blocked,damage,powerful) {
  const origin=center(attacker), point=center(target);
  const angle=Math.atan2(point.y-origin.y,point.x-origin.x);
  const color=blocked?'#8ef0ff':powerful?'#ff865c':'#ffd489';
  const strength=blocked?6:powerful?16:12;
  target.recoil={at:time,x:Math.cos(angle)*strength,y:Math.sin(angle)*strength*.48,
    tilt:Math.cos(angle)*(blocked?.08:.24)};
  fx.push({type:'contact',p:{...target},angle,at:time,duration:.39,color,blocked,powerful});
  fx.push({type:'text',p:{...target},at:time,duration:.74,color,strong:true,label:blocked?'BLOK  −'+damage:'−'+damage});
  fx.push({type:'shockwave',p:target,at:time,duration:.43,color,radius:blocked?59:powerful?108:87});
  if(!blocked) stoneFragments(target,reduced?3:powerful?21:12,'#d9b18a',angle);
  const count=reduced?8:blocked?35:powerful?86:64;
  for(let i=0;i<count;i++) {
    const bearing=angle+(Math.random()-.5)*(blocked?3.3:2.2);
    const speed=(52+Math.random()*(blocked?215:345))*Math.max(.5,scale);
    particles.push({x:point.x,y:point.y-31*point.s,vx:Math.cos(bearing)*speed,vy:Math.sin(bearing)*speed-58,
      at:time,duration:.22+Math.random()*.37,color:i%4===0?'#fff9e6':i%3===0&&!blocked?'#ff6538':color,hot:true});
  }
  if(attacker===hero) hitNotice={type:blocked?'block':'hit',until:time+.51,
    text:(blocked?'RAKİP BLOKLADI':powerful?'SERT İSABET':'TEMİZ İSABET')+'  −'+damage};
  shake=Math.max(shake,blocked?5:powerful?13:10);
  hitstop=blocked?.035:powerful?.092:.071;
  sound(blocked?'block':'hit');
}
function drawFx(effect) {
  const f = (time-effect.at)/effect.duration;
  if (f<0 || f>=1) return;
  const p=center(effect.p), s=p.s;
  ctx.save();
  ctx.globalAlpha=1-f;
  ctx.strokeStyle=ctx.fillStyle=effect.color;
  ctx.lineWidth=2;
  if(effect.type==='ring') {
    ctx.beginPath();ctx.ellipse(p.x,p.y,(11+55*f)*s,(5+16*f)*s,0,0,Math.PI*2);ctx.stroke();
  } else if(effect.type==='text') {
    ctx.textAlign='center';
    ctx.font=`bold ${Math.max(effect.strong?20:12,(effect.strong?36:18)*s)}px Georgia`;
    ctx.strokeStyle='#21100c';ctx.lineWidth=effect.strong?5:4;
    const y=p.y-((effect.strong?52:79)+49*f)*s;
    ctx.strokeText(effect.label,p.x,y);ctx.fillText(effect.label,p.x,y);
  } else if(effect.type==='shockwave') {
    ctx.globalCompositeOperation='screen';
    for(const spread of [.66,1]) {
      const radius=(11+effect.radius*f*spread)*s;
      ctx.globalAlpha=(1-f)**2*(spread===1?.92:.46);
      ctx.lineWidth=(1.5+3*(1-f))*s;
      ctx.beginPath();ctx.ellipse(p.x,p.y,radius,radius*.33,0,0,Math.PI*2);ctx.stroke();
    }
  } else if(effect.type==='contact') {
    const y=p.y-30*s;
    const extent=(effect.blocked?66:effect.powerful?130:102)*s;
    const pop=(1-f)**2;
    halo(p.x,y,(extent*.30+extent*.68*f),1,effect.color,pop*.85);
    ctx.translate(p.x,y);ctx.rotate(effect.angle);
    if(!reduced) {
      ctx.save();ctx.globalCompositeOperation='screen';
      ctx.globalAlpha=pop*.85;ctx.strokeStyle=effect.color;ctx.lineWidth=1.6;
      for(let i=0;i<7;i++) {
        const bearing=i*Math.PI*2/7, spread=extent*(.17+f*.66)*(i%2?.68:1);
        ctx.beginPath();ctx.moveTo(Math.cos(bearing)*spread*.38,Math.sin(bearing)*spread*.38);
        ctx.lineTo(Math.cos(bearing)*spread,Math.sin(bearing)*spread);ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalCompositeOperation='screen';
    ctx.globalAlpha=.89*(1-f);
    ctx.lineWidth=(effect.blocked?3:5)*(1-f)*Math.max(.7,s);
    ctx.beginPath();
    if(effect.blocked) {
      const radius=extent*(.34+.62*f);
      for(const size of [radius,radius*.70]) {
        polygon(ctx,Array.from({length:6},(_,index)=>{
          const angle=index*Math.PI/3;
          return pos(Math.cos(angle)*size,Math.sin(angle)*size);
        }));
        ctx.stroke();
      }
    } else {
      ctx.ellipse(0,0,extent*(.30+.70*f),extent*(.20+.27*f),0,0,Math.PI*2);ctx.stroke();
    }
    if(!reduced) {
      ctx.fillStyle='#fff5d5';ctx.globalAlpha=pop*.93;
      polygon(ctx,[pos(-extent*.74,0),pos(-extent*.12,-extent*.055),pos(0,-extent*.29),
        pos(extent*.13,-extent*.055),pos(extent*.88,0),pos(extent*.12,extent*.06),
        pos(0,extent*.27),pos(-extent*.12,extent*.055)]);
      ctx.fill();
    }
  } else if(effect.type==='slash') {
    const t=center(effect.target), angle=Math.atan2(t.y-p.y,t.x-p.x);
    const x=mix(p.x,t.x,.55),y=mix(p.y,t.y,.55)-14*s;
    ctx.translate(x,y);ctx.rotate(angle);
    ctx.globalCompositeOperation='screen';
    if(hasImage(slashArt)) {
      const frame=Math.min(5,Math.floor(f*6));
      const side=slashArt.naturalWidth/6;
      const extent=(reduced?160:204)*s;
      ctx.drawImage(slashArt,side*frame,0,side,slashArt.naturalHeight,-extent*.49,-extent*.49,extent,extent);
    }
    const length=(59+54*f)*s;
    const blade=ctx.createLinearGradient(-length*.45,0,length*.68,-10*s);
    blade.addColorStop(0,'transparent');blade.addColorStop(.46,effect.color);blade.addColorStop(.82,'#fff3dc');blade.addColorStop(1,'transparent');
    ctx.fillStyle=blade;
    if(!reduced) {ctx.shadowColor=effect.color;ctx.shadowBlur=13*s*(1-f);}
    ctx.beginPath();ctx.moveTo(-length*.42,13*s);
    ctx.quadraticCurveTo(length*.24,-39*s,length*.67,-9*s);
    ctx.quadraticCurveTo(length*.19,-20*s,-length*.42,13*s);ctx.closePath();
    ctx.fill();ctx.strokeStyle='#fff1cc';ctx.lineWidth=1.7;ctx.stroke();
    if(!reduced) {
      ctx.shadowBlur=0;ctx.lineWidth=Math.max(.8,1.6*s);
      for(let ribbon=1;ribbon<=2;ribbon++) {
        const offset=ribbon*8*s;
        ctx.globalAlpha=(1-f)*(.55/ribbon);ctx.strokeStyle=effect.color;
        ctx.beginPath();ctx.moveTo(-length*.41,10*s+offset);
        ctx.quadraticCurveTo(length*.19,-37*s+offset,length*.73,-7*s+offset);ctx.stroke();
      }
    }
  } else if(effect.type==='impact') {
    ctx.globalCompositeOperation='screen';
    for(const t of effect.tiles) {
      floorMark(t,effect.color,(1-f)*.62,'warn');
      const c=center(t);
      halo(c.x,c.y,29*c.s,.42,effect.color,(1-f)*.76);
      ctx.beginPath();
      ctx.moveTo(c.x-10*c.s,c.y+7*c.s);
      ctx.lineTo(c.x+(5+19*f)*c.s,c.y-(15+25*f)*c.s);
      ctx.stroke();
    }
    if(effect.heavy) {
      ctx.lineWidth=4;
      ctx.beginPath();ctx.ellipse(p.x,p.y,(10+150*f)*s,(5+50*f)*s,0,0,Math.PI*2);ctx.stroke();
    }
  }
  ctx.restore();
}
function drawMenuAtmosphere(clock,x,y,h,foreground) {
  const phase=reduced?0:clock;
  if(!foreground) {
    ctx.save();
    ctx.globalCompositeOperation='screen';
    const pulse=reduced?.42:.40+.08*Math.sin(phase*1.7);
    halo(x,y+h*.04,h*.91,.39,'#9a341d',pulse);
    halo(x+h*.16,y+h*.03,h*.58,.24,'#d45f29',pulse*.53);
    ctx.restore();
    for(let i=0;i<13;i++) {
      const drift=(phase*(.038+(i%3)*.009)+i/13)%1;
      const rise=y-h*(.04+drift*1.18);
      const spread=h*(.09+.19*drift);
      const sway=-h*.16+Math.sin(i*3.4+drift*4)*h*(.26+drift*.24);
      const alpha=Math.sin(drift*Math.PI)*.37;
      halo(x+sway,rise,spread,1.55,i%3?'#887a86':'#9c6958',alpha);
    }
    return;
  }
  if(reduced) return;
  ctx.save();
  for(let i=0;i<46;i++) {
    const mote=motes[i];
    const age=(phase*(.052+mote.v*.07)+mote.y)%1;
    const px=(i%3===0?width*.48:x)+(mote.x-.5)*h*(i%3===0?2.45:1.70)+Math.sin(phase*.7+i)*h*.09*age;
    const py=y+h*.12-age*h*1.16;
    const hot=i%4===0;
    const radius=(.65+mote.r*(hot?2.15:1.75))*Math.max(.7,scale);
    const opacity=Math.sin(age*Math.PI)*(hot?.83:.44);
    if(hot) halo(px,py,radius*4.8,1,'#f77632',opacity*.53);
    ctx.globalAlpha=opacity;
    ctx.fillStyle=hot?'#ffd395':i%3?'#a8a0a1':'#b99b88';
    ctx.beginPath();ctx.ellipse(px,py,radius*.68,radius,phase*.6+i,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

function draw(clock) {
  if(!backdrop) return;
  const playing=state==='play';
  const active=Boolean(hero)&&state!=='menu'&&(!['guide','credits'].includes(state)||returnState!=='menu');
  ctx.clearRect(0,0,width,height);
  ctx.save();
  if(finale&&!reduced) {
    const focus=center(finale.focus);
    const zoom=1+.12*Math.sin(clamp(finale.elapsed/1.15,0,1)*Math.PI/2);
    ctx.translate(focus.x*(1-zoom),focus.y*(1-zoom));
    ctx.scale(zoom,zoom);
  }
  if(!reduced&&shake>0) ctx.translate(Math.sin(clock*105)*shake*.58,Math.cos(clock*143)*shake*.42);
  ctx.drawImage(backdrop,0,0,width,height);
  if(active) {
    if(training?.index===0) floorMark(pos(3,4),colors.teal,.43,'↑');
    if(playing&&hover) drawHoveredTile(hover,clock);
    if(mode==='turn'&&turn==='player'&&hero.hp&&!nextAt) {
      for(const d of direction) {
        const tile=add(hero,d);
        if(inside(tile)&&!occupied(tile,hero)) floorMark(tile,colors.gold,.16,'·');
      }
      if(hover&&slideCost(hover)&&hero.stam>=slideCost(hover)) floorMark(hover,colors.teal,.26,'◇');
      if(hover&&!equal(hero,hover)&&(manhattan(hero,hover)===1||slideCost(hover))&&
         !occupied(hover,hero)&&strikeLine(rival,hover)) floorMark(hover,colors.red,.35,'warn');
      const landing=canStrike()&&shoveDestination(hero,rival);
      if(landing) floorMark(landing,colors.teal,.22,'↗');
    }
    if(playing&&!battle&&hero.hp&&!nextAt) {
      const goal=hero.command?.approach?rival:hero.command?.point;
      if(goal) floorMark(goal,colors.gold,.24,'⊙');
      if(hero.kind==='pawn') {
        const aimed={...hero,face:faceToward(hero,rival)};
        for(const side of [-1,1]) floorMark(local(aimed,side),colors.gold,.20,'×');
      } else if(hover) {
        const line=strikeLine(hero,hover);
        if(line) for(const tile of line) floorMark(tile,colors.gold,.15,'·');
      }
      if(canStrike()&&(mode!=='turn'||turn==='player')) floorMark(rival,colors.teal,.40,'◇');
    }
    if(playing&&!battle&&rival.wind) {
      const w=rival.wind;
      const progress=clamp((time-w.at)/(w.impact-w.at),0,1);
      const color=w.heavy?colors.gold:w.impact-time<=parryWindow?'#ffe5ba':colors.red;
      for(const t of w.line) floorMark(t,color,.26+.39*progress,'warn');
    }
    for(const wall of terrain) {
      floorMark(wall,'#6c6259',.56,'▦');
      drawArenaWall(wall);
    }
    if(battle?.ring) {
      for(let y=0;y<8;y++) for(let x=0;x<8;x++) {
        const tile=pos(x,y);
        if(outsideBattleRing(tile)) floorMark(tile,colors.red,.24,'warn');
      }
    }
    if(battle&&hero.hp) floorMark(hero,battleTeams[0].color,.64,'◉');
    if(battle?.drop) drawBattleDrop();
    if(playing&&battle&&hero.hp) {
      if(hero.command?.point) floorMark(hero.command.point,colors.gold,.34,'⊙');
      for(const target of battleTargets(hero)) floorMark(target,colors.teal,.38,'◇');
      for(const unit of battle.units) {
        if(!unit.hp||unit.team===0||!unit.wind) continue;
        for(const target of unit.wind.line) floorMark(target,battleTeams[unit.team].color,.37,'warn');
      }
    }
    const visible=(battle?.units??[hero,...enemies]).filter(p=>p.hp||time-p.deathAt<.65)
      .sort((a,b)=>getMotion(a).p.y-getMotion(b).p.y);
    for(const p of visible) actor(p,p.kind,p.team!==0,clock);
    for(const f of fx) drawFx(f);
    ctx.lineCap='round';
    for(const part of particles) {
      const t=time-part.at,a=1-t/part.duration;
      if(a<=0) continue;
      const x=part.x+part.vx*t,y=part.y+part.vy*t+126*t*t;
      ctx.globalAlpha=a;
      if(part.chip) {
        const r=part.chip;
        ctx.fillStyle=part.color;
        polygon(ctx,[pos(x-r,y+r*.5),pos(x+r*Math.cos(t*7),y-r),pos(x+r,y+r)]);
        ctx.fill();
      } else {
        ctx.strokeStyle=part.color;ctx.lineWidth=part.hot?1.1+2.6*a:1+a;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-part.vx*(part.hot?.071:.025),y-part.vy*(part.hot?.071:.025));ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
  } else {
    const compact=width<640;
    const h=Math.min(height*(compact?.48:.66),width*(compact?.58:.43));
    const x=width*(compact?.64:.74),y=height*(compact?.55:.85);
    drawMenuAtmosphere(clock,x,y,h,false);
    halo(x,y-h*.48,h*.73,.91,'#cb9754',.46);
    halo(x,y-h*.52,h*.64,.94,'#798ab9',.28);
    ctx.save();
    ctx.strokeStyle='#e7b67578';ctx.lineWidth=1;
    for(const radius of [h*.51,h*.53]) {
      ctx.beginPath();ctx.arc(x,y-h*.52,radius,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
    drawMenuPiece('queen',x+h*.27,y-h*.09,h*.73,'rival');
    drawMenuPiece('rook',x-h*.28,y+h*.018,h*.55,'rival');
    drawMenuPiece('knight',x,y,h,'ivory');
    drawMenuAtmosphere(clock,x,y,h,true);
  }
  if(!reduced) {
    const palette=realms[realm];
    for(let i=0;i<3;i++) {
      const x=width*(.19+i*.32+.10*Math.sin(clock*.16+i*2));
      halo(x,height*.235+Math.sin(clock*.20+i)*9,width*.32,.095,palette.moon,.075);
    }
    ctx.fillStyle=palette.moon;
    for(const m of motes) {
      ctx.globalAlpha=(.08+.44*m.r)*(.55+.45*Math.sin(clock*2+m.x*30)**2);
      const x=(m.x+clock*.009*(.2+m.v))%1*width;
      const y=(1-((m.y+clock*.026*(.15+m.v))%1))*height;
      ctx.fillRect(x,y,1+2*m.r,1+2*m.r);
    }
  }
  ctx.restore();
  if(finale) {
    const progress=finale.elapsed/finale.duration;
    ctx.fillStyle='rgba(12,7,6,'+(.78*clamp((progress-.42)/.58,0,1))+')';
    ctx.fillRect(0,0,width,height);
  }
}
function frame(now) {
  const dt=Math.min(.033,(now-lastFrame)/1000);
  lastFrame=now;
  if(state==='play'||state==='finishing') {
    if(hitstop>0) hitstop-=dt;
    else step(dt);
    fx=fx.filter(f=>time<f.at+f.duration);
    particles=particles.filter(p=>time<p.at+p.duration);
    shake=Math.max(0,shake-dt*44);
  }
  draw(now/1000);
  requestAnimationFrame(frame);
}
const keyMap={Space:'attack',ShiftLeft:'guard',ShiftRight:'guard',KeyC:'dodge',KeyH:'heal'};
window.addEventListener('keydown',event=>{
  if(event.code==='Escape') {
    if(event.repeat) return;
    if(state==='play') pause();
    else if(state==='pause'||state==='shop') setScreen('play');
    else if(['guide','credits'].includes(state)) back();
    return;
  }
  if(state!=='play'||event.metaKey||event.ctrlKey||event.altKey) return;
  const action=event.code==='KeyE'&&mode==='turn'?'shove':keyMap[event.code];
  if(action) {
    event.preventDefault();
    if(action==='guard') keys.add(event.code);
    if(!event.repeat) act(action);
    return;
  }
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)) {
    event.preventDefault();
    if(!event.repeat) {
      keys.add(event.code);
      act(walkActions[moveInput()]);
    }
  }
});
window.addEventListener('keyup',event=>{
  keys.delete(event.code);
  if(keyMap[event.code]==='guard'&&!keys.has('ShiftLeft')&&!keys.has('ShiftRight')) act('guard',true);
});
window.addEventListener('blur',()=>{if(state==='play') pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play') pause();});
function tileAt(x,y) {
  const front=project(4,8).y, far=project(4,0).y;
  const depth=(y-far)/(front-far);
  if(depth<0||depth>=1) return null;
  const row=depth*1.67/(1+.67*depth)*8;
  const left=project(0,row).x,right=project(8,row).x;
  if(x<left||x>=right) return null;
  return pos(Math.floor((x-left)/(right-left)*8),Math.floor(row));
}
function pointerTile(event) {
  const rect=canvas.getBoundingClientRect();
  const x=event.clientX-rect.left,y=event.clientY-rect.top;
  const tile=tileAt(x,y);
  if(battle?.drop&&tile&&equal(tile,battle.drop)) return tile;
  if(battle&&tile&&manhattan(hero,tile)===1&&!occupied(tile,hero)) return tile;
  const visible=(battle?.units??[hero,...enemies]).filter(e=>e.hp)
    .sort((a,b)=>getMotion(b).p.y-getMotion(a).p.y);
  const sprite=visible.find(e=>{
    const {p,z}=getMotion(e),kind=e.kind||'pawn',mask=masks[kind];
    const factor=pieceScale(kind)*p.s;
    const h=pieceHeight(kind)*factor, top=p.y-z-h+8*factor;
    if(!mask) return !tile&&Math.abs(x-p.x)<11*factor&&y>top&&y<p.y;
    const w=h*mask.width/mask.height;
    const u=Math.floor((x-p.x+w/2)/w*mask.width), v=Math.floor((y-top)/h*mask.height);
    return u>=0&&v>=0&&u<mask.width&&v<mask.height&&mask.data[(v*mask.width+u)*4+3]>100;
  });
  return sprite?pos(sprite.x,sprite.y):tile;
}
canvas.addEventListener('contextmenu',event=>event.preventDefault());
canvas.addEventListener('pointermove',event=>{
  if(state==='play') hover=pointerTile(event);
});
canvas.addEventListener('pointerleave',()=>{hover=null;});
canvas.addEventListener('pointerdown',event=>{
  if(state!=='play'||![0,2].includes(event.button)) return;
  const tile=pointerTile(event);
  if(!hero.hp||!tile) return;
  event.preventDefault();hover=tile;
  if(event.button===2) act('attack');
  else issue(tile);
});
$('touch').addEventListener('pointerdown',event=>{
  const button=event.target.closest('[data-act]');
  if(!button) return;
  event.preventDefault();button.setPointerCapture(event.pointerId);act(button.dataset.act);
});
for(const name of ['pointerup','pointercancel','lostpointercapture']) $('touch').addEventListener(name,event=>{
  if(event.target.dataset.act==='guard') act('guard',true);
});
$('touch').addEventListener('click',event=>{
  const button=event.target.closest('[data-act]');
  if(!button||event.detail) return;
  act(button.dataset.act);
  if(button.dataset.act==='guard') act('guard',true);
});
function back() {
  if(returnState==='play') setScreen('play');
  else if(returnState==='pause') pause();
  else if(returnState==='shop') openShop();
  else if(['lost','won'].includes(returnState)) setScreen(returnState,resultSheet);
  else menu();
}
sheet.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button) return;
  if(button.dataset.buy) {buyUpgrade(button.dataset.buy);return;}
  if(button.id==='solo') begin();
  if(button.id==='battleRoom') startBattle();
  if(button.id==='tutorial') startTraining();
  if(button.id==='resetLesson'&&training) {setScreen('play');setupLesson();}
  if(button.id==='turnRoom') begin(null,'turn');
  if(button.id==='restart') begin(null,mode);
  if(button.id==='retry') begin(checkpoint);
  if(button.id==='menu') menu();
  if(button.id==='resume') setScreen('play');
  if(button.id==='back') back();
});
$('pause').addEventListener('click',()=>{if(state==='play') pause();});
$('guide').addEventListener('click',()=>showGuide());
$('credits').addEventListener('click',()=>showGuide(true));
$('sound').addEventListener('click',()=>{
  muted=!muted;
  $('sound').setAttribute('aria-pressed',String(!muted));
  $('sound').querySelector('span').textContent=muted?'Ses kapalı':'Ses açık';
  if(!muted) sound('step');
});
$('retryLesson').addEventListener('click',()=>{if(training&&state==='play') setupLesson();});
$('exitLesson').addEventListener('click',menu);
const battleTeams=[
  {name:'Sen',color:'#ffe1a3',spawns:[pos(1,7),pos(2,6),pos(0,6)]},
  {name:'Kızıl',color:'#ff7767',spawns:[pos(6,0),pos(7,1),pos(6,1)]},
  {name:'Yeşim',color:'#8ef0ba',spawns:[pos(0,0),pos(1,0),pos(0,1)]},
  {name:'Mor',color:'#d6abff',spawns:[pos(7,6),pos(6,7),pos(6,6)]},
  {name:'Kehribar',color:'#ffbd68',spawns:[pos(0,3),pos(0,4),pos(1,3)]}
];
const battleKinds=['pawn','knight','bishop','rook'];
const battleLayouts=[
  {name:'Dar Geçit',walls:[[3,1],[3,2],[3,3],[4,4],[4,5],[4,6]]},
  {name:'Kırık Avlu',walls:[[2,2],[5,2],[3,3],[2,5],[5,5]]},
  {name:'Açık Meydan',walls:[[2,3],[5,4],[4,1]]},
  {name:'Çapraz Kalıntılar',walls:[[2,1],[3,2],[4,3],[5,5],[2,5]]},
  {name:'İkiz Siper',walls:[[2,2],[2,3],[2,4],[5,3],[5,4],[5,5]]}
];
let previousLayout;
const randomItem=list=>list[Math.floor(Math.random()*list.length)];

function startBattle() {
  begin();
  mode='battle';
  setRealm(2);
  const layout=randomItem(battleLayouts.filter(entry=>entry!==previousLayout));
  previousLayout=layout;
  terrain=layout.walls.map(([x,y])=>pos(x,y));
  const units=battleTeams.map((team,index)=>{
    const spawn=randomItem(team.spawns);
    return fighter(index,randomItem(battleKinds),spawn.x,spawn.y,index?102:100,index?25:24);
  });
  hero=units[0];
  hero.flasks=1;
  enemies=units.slice(1);
  battle={units,target:null,layout,drop:null,dropAt:2.8,ring:0,ringAt:30,burnAt:0};
  rival=enemies[0];
  enemies.forEach((unit,index)=>{unit.ready=.60+index*.085;});
  $('battleRules').hidden=false;
  $('dodgeKey').hidden=$('dodgeTouch').hidden=false;
  $('shoveKey').hidden=$('shoveTouch').hidden=true;
  $('moveLabel').textContent='İlerle / hedef seç';
  $('attackLabel').textContent='Saldır / savuştur';
  $('runMode').textContent='BEŞLİ ELEME · '+layout.name;
  say('Son kalan kazanır · Altın sandıkları kır',2.5);
  updateBattleHud();
}

function battleTargets(unit,origin=unit) {
  const targets=battle.units.filter(other=>other.hp&&other!==unit&&strikeLine(unit,other,origin));
  const drop=battle.drop;
  if(drop&&time>=drop.landAt&&strikeLine(unit,drop,origin)) targets.push(drop);
  return targets;
}
function updateBattleDrop() {
  if(battle.drop&&time>=battle.drop.expires) {
    if(battle.target===battle.drop) battle.target=null;
    battle.drop=null;
    battle.dropAt=time+2.8;
  }
  if(battle.drop||time<battle.dropAt) return;
  const candidates=[];
  for(let y=2;y<=5;y++) for(let x=2;x<=5;x++) {
    const tile=pos(x,y);
    if(!occupied(tile)&&battle.units.some(unit=>unit.hp&&dist(tile,unit)<=3)) candidates.push(tile);
  }
  if(!candidates.length) {battle.dropAt=time+.8;return;}
  battle.drop={...randomItem(candidates),hp:34,max:34,landAt:time+.7,expires:time+8.5};
  say('Altın sandık düşüyor',1.25);
}
function hitBattleDrop(attacker,damage) {
  const drop=battle.drop;
  if(time<drop.landAt) return;
  const dealt=Math.min(drop.hp,damage);
  drop.hp-=dealt;
  strikeFeedback(attacker,drop,false,dealt,false);
  if(drop.hp) return;
  const rewards=[
    ['Vuruş gücü +7',()=>{attacker.damage+=7;}],
    ['Can +34',()=>{attacker.hp=Math.min(attacker.max,attacker.hp+34);}],
    ['Azami can +18',()=>{attacker.max+=18;attacker.hp+=18;}],
    ['Taş değişimi',()=>{attacker.kind=randomItem([...battleKinds,'queen'].filter(kind=>kind!==attacker.kind));}]
  ];
  const [label,apply]=randomItem(rewards);
  apply();
  burst(drop,colors.gold,32);
  if(battle.target===drop) battle.target=null;
  battle.drop=null;
  battle.dropAt=time+4+Math.random()*2;
  const reward=label==='Taş değişimi'?pieces[attacker.kind].name+' oldu':label;
  say(attacker===hero?reward:battleTeams[attacker.team].name+' · '+reward,1.8);
}
function drawBattleDrop() {
  const drop=battle.drop;
  const mark=center(drop);
  const lift=clamp((drop.landAt-time)/.7,0,1);
  const y=mark.y-10-lift*height*.40;
  const size=Math.max(10,mark.s*19);
  floorMark(drop,colors.gold,.54,'◇');
  ctx.save();
  ctx.strokeStyle=colors.gold;
  ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(mark.x,mark.y);ctx.lineTo(mark.x,y);ctx.stroke();
  ctx.fillStyle='#59381e';
  ctx.fillRect(mark.x-size,y-size*.62,size*2,size*1.24);
  ctx.strokeRect(mark.x-size,y-size*.62,size*2,size*1.24);
  ctx.fillStyle=colors.gold;
  ctx.fillRect(mark.x-size,y-size*.80,size*2*drop.hp/drop.max,3);
  ctx.font='bold 11px system-ui';ctx.textAlign='center';
  ctx.fillText('SANDIK',mark.x,y-size-5);
  ctx.restore();
}

function outsideBattleRing(tile) {
  return Math.min(tile.x,tile.y,7-tile.x,7-tile.y)<battle.ring;
}

function updateBattleRing() {
  if(time>=battle.ringAt&&battle.ring<4) {
    battle.ring++;
    battle.ringAt=time+8;
    battle.burnAt=time+2;
    say(battle.ring===4?'Son kor · Tüm tahta yanıyor':'Arena daralıyor · Kırmızı karelerden çık',2);
  }
  if(time<battle.burnAt||!battle.ring) return;
  battle.burnAt=time+1;
  const living=battle.units.filter(unit=>unit.hp).sort((a,b)=>a.hp-b.hp);
  let remaining=living.length;
  for(const unit of living) {
    if(remaining===1) break;
    if(!outsideBattleRing(unit)) continue;
    unit.hp=Math.max(0,unit.hp-12);
    unit.flash=time+.17;
    burst(unit,colors.red,9,'−12');
    if(!unit.hp) {defeat(null,unit,false);remaining--;}
  }
}

function pickBattleRival() {
  const targets=battleTargets(hero);
  if(battle.target?.hp&&(hero.command?.approach||targets.includes(battle.target))) return battle.target;
  const living=targets.length?targets:enemies.filter(unit=>unit.hp);
  return living.sort((a,b)=>manhattan(hero,a)-manhattan(hero,b)||a.hp-b.hp)[0];
}

function battleBot(unit) {
  if(unit.stun>time) return;
  const danger=threatTo(unit);
  if(unit.team>0&&danger&&danger.wind.impact-time<=.10&&unit.defendAt<=time&&
     unit.ready<=time+.12&&unit.invul<=time) {
    const escape=direction.map(dir=>add(unit,dir)).find(tile=>inside(tile)&&!occupied(tile,unit)&&
      !battle.units.some(enemy=>enemy.team!==unit.team&&enemy.wind?.line.some(hit=>equal(tile,hit))));
    if(escape&&dodge(unit,escape)) {
      unit.guard=false;
      unit.defendAt=time+3.2;
      return;
    }
  }
  if(unit.wind||unit.ready>time) return;
  unit.guard=false;
  if(battle.ring<4&&outsideBattleRing(unit)) {
    const escape=routeTo(unit,tile=>!outsideBattleRing(tile)).next;
    if(escape) {walk(unit,escape);return;}
  }
  if(danger&&unit.defendAt<=time&&unit.stam>=26&&spend(unit,3)) {
    unit.guard=true;unit.defendAt=time+2.6;unit.ready=time+.31;
    return;
  }
  const targetScore=target=>{
    if(target===battle.drop) return 24-dist(unit,target)*3;
    const damage=scaledDamage(unit.damage,dist(unit,target));
    const exposed=target.wind||time-target.swingAt<.21;
    const lethal=!target.guard&&damage>=target.hp;
    return damage+(exposed?20:0)+(lethal?35:0)-(target.guard?16:0)-target.hp*.14;
  };
  const targets=battleTargets(unit).sort((a,b)=>targetScore(b)-targetScore(a));
  const target=targets[0];
  const heavy=unit.team>0&&target&&target!==battle.drop&&dist(unit,target)===1&&(target.guard||unit.attacks%4===3);
  if(target&&((heavy&&startAttack(unit,target,true))||startAttack(unit,target))) {
    if(unit.team>0) unit.wind.impact-=heavy?.03:.12;
    return;
  }
  const opponents=battle.units.filter(other=>other.hp&&other!==unit);
  if(battle.drop&&dist(unit,battle.drop)<=3) opponents.push(battle.drop);
  const route=routeTo(unit,tile=>opponents.some(other=>strikeLine(unit,other,tile)));
  if(route.next) {
    walk(unit,route.next);
    unit.ready+=.07+unit.team*.018;
  } else unit.ready=time+.24;
}

function stepBattle(dt) {
  elapsed+=dt;
  updateBattleDrop();
  rival=pickBattleRival();
  const living=battle.units.filter(unit=>unit.hp);
  for(const unit of living) recover(unit,dt);
  if(hero.hp) stepPlayer();
  for(const unit of living) if(unit!==hero) battleBot(unit);
  const strikes=living.filter(unit=>unit.wind?.impact<=time).sort((a,b)=>a.wind.impact-b.wind.impact);
  for(const unit of strikes) if(unit.hp&&unit.wind) resolveAttack(unit);
  updateBattleRing();
  const survivors=battle.units.filter(unit=>unit.hp);
  if(survivors.length===1) {
    const champion=survivors[0];
    const won=champion===hero;
    resultSheet=`<div class="chapter">BEŞLİ ELEME</div><h2>${won?'Son kalan sensin':battleTeams[champion.team].name+' kazandı'}</h2><p>${formatTime(elapsed)}</p><div class="menuButtons"><button class="primary" id="battleRoom">Yeni mücadele</button><button id="menu">Ana menü</button></div>`;
    const fallen=battle.units.filter(unit=>!unit.hp).sort((a,b)=>b.deathAt-a.deathAt)[0];
    startFinale(won,fallen);
    return;
  }
  if(time>=hudNext) {rival=pickBattleRival();updateBattleHud();hudNext=time+.07;}
}

function updateBattleHud() {
  const target=rival;
  const remaining=Math.max(0,hero.attackReady-time);
  const alive=battle.units.filter(unit=>unit.hp).length;
  $('timer').textContent=formatTime(elapsed);
  $('roundNum').textContent=alive+' TAŞ HAYATTA';
  $('p0hp').style.width=hero.hp/hero.max*100+'%';
  $('p0st').style.width=hero.stam+'%';
  $('p0info').textContent=hero.hp+' CAN · ◈ '+hero.flasks;
  $('heroName').textContent=pieces[hero.kind].icon+' '+pieces[hero.kind].name;
  $('attackFill').style.width=100*(1-clamp(remaining/swingCooldown,0,1))+'%';
  $('attackInfo').textContent=!hero.hp?'İZLİYORSUN':hero.wind?'VURUŞ':remaining?'KILIÇ HAZIRLANIYOR':'VURUŞ HAZIR';
  $('stanceInfo').textContent=hero.damage+' VURUŞ GÜCÜ';
  $('forgeFill').style.width='0%';$('forgeInfo').textContent='';
  $('emberCount').textContent='';
  $('battleRules').textContent='WASD ilerle · Boşluk vur / sandık kır · Shift blok · C kaç · H iksir';
  const open=target?.hp&&strikeLine(hero,target);
  $('boss').dataset.impact='';
  $('boss').classList.toggle('in-range',Boolean(open));
  $('boss').hidden=!hero.hp||!target?.hp;
  if(!hero.hp||!target?.hp) return;
  $('bossName').textContent=target===battle.drop?'Altın sandık':battleTeams[target.team].name+' '+pieces[target.kind].name;
  $('bossHp').textContent=target.hp+' / '+target.max;
  $('bossFill').style.width=100*target.hp/target.max+'%';
  $('bossMove').textContent=open?(target===battle.drop?'BOŞLUK İLE KIR':'MENZİLDE · BOŞLUK'):'HÜCUM MENZİLİNE GİR';
}
new ResizeObserver(size).observe(arena);
size();
requestAnimationFrame(frame);
