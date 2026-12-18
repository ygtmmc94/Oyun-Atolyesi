'use strict';
const MAGES={
 keeper:{id:'keeper',name:'Milo',role:'Yıldız Çırağı',asset:'assets/mages/milo-v080.webp',desc:'Meraklı, neşeli ve her yeni rüne hazır.',price:0},
 ember:{id:'ember',name:'Lina',role:'Köz Kaşifi',asset:'assets/mages/lina-v080.webp',desc:'Kıvırcık saçları ve kocaman cesaretiyle bir maceracı.',price:120},
 moon:{id:'moon',name:'Vela',role:'Kâğıt Büyücüsü',asset:'assets/mages/vela-v090.webp',desc:'Katlanmış yıldız kâğıdından doğan, rüzgârla yol alan özgün bir dost.',frontGrip:[.84,.39],backGrip:[.84,.39],staffGrip:.42,price:250},
 founder:{id:'founder',name:'Nova',role:'Tilki Büyücü',asset:'assets/mages/nova-v080.webp',desc:'Kocaman kuyruğu ve yıldız merakıyla çevik bir dost.',price:420},
 aurora:{id:'aurora',name:'Pofi',role:'Orman Dostu',asset:'assets/mages/pofi-v080.webp',desc:'Mantar şapkasıyla sığınağa neşe getiren minik büyücü.',price:500}
};
const SANCTUARY_ROOM_ART='assets/sanctuary-room-v090.webp';
const SANCTUARY_ITEMS_ART='assets/sanctuary-items-v090.webp';
const PORTRAIT_BASIC_STAFF={asset:'assets/basic-staff-v092.webp',width:1024,height:1536,grip:[495,735]};
const STAVE_ART='assets/staves-v080.webp';
const STAVES=[
 {id:'sprout',index:0,name:'Filiz Asası',desc:'Yeşil ışık küresi, yaprak izi ve filiz patlaması.',price:0,color:'#80edb1',light:'#eaffcb',trail:'leaves',effect:'sprout',sound:'arcane'},
 {id:'ember',index:1,name:'Anka Asası',desc:'Alev damlası, köz kuyruğu ve ateş halkası.',price:150,color:'#ff9355',light:'#fff0ba',trail:'embers',effect:'ember',sound:'fire'},
 {id:'frost',index:2,name:'Buz Çiçeği',desc:'Dönen buz kristali, keskin iz ve kar tanesi isabeti.',price:220,color:'#83d9ff',light:'#f2fdff',trail:'ice',effect:'frost',sound:'frost'},
 {id:'storm',index:3,name:'Fırtına Çatalı',desc:'Kırık şimşek, titreşen elektrik izi ve yıldırım çatalları.',price:280,color:'#bc9dff',light:'#f5e9ff',trail:'lightning',effect:'storm',sound:'storm'},
 {id:'bloom',index:4,name:'Bahar Dalı',desc:'Çiçek çekirdeği, uçuşan taç yapraklar ve çiçek açan isabet.',price:360,color:'#ff9fc7',light:'#fff2d6',trail:'petals',effect:'bloom',sound:'earth'},
 {id:'astral',index:5,name:'Yıldız Yörüngesi',desc:'Altın yıldız, çift yörünge izi ve takımyıldızı isabeti.',sku:'staff_astral',color:'#e7c36b',light:'#fff4ce',trail:'stars',effect:'astral',sound:'arcane'},
 {id:'basic',index:-1,name:'Çırak Asası',desc:'Her zaman senin. Oyma ahşap uç, sıcak altın ışık ve sade rün halkası.',price:0,color:'#e9cf8a',light:'#fff8dc',trail:'runes',effect:'basic',sound:'arcane'}
];
function activeStaff(id=profile.staff){return STAVES.find(s=>s.id===id)||STAVES[0];}
const mageImages={};for(const [id,m]of Object.entries(MAGES)){const img=new Image();img.src=m.asset;mageImages[id]=img;}
const staffAtlas=new Image();staffAtlas.src=STAVE_ART;
const basicStaffImage=new Image();basicStaffImage.src=PORTRAIT_BASIC_STAFF.asset;
profile.staffOwned=Array.isArray(profile.staffOwned)?profile.staffOwned.filter(id=>STAVES.some(s=>s.id===id)):['sprout'];
if(!profile.staffOwned.includes('sprout'))profile.staffOwned.unshift('sprout');
if(!profile.staffOwned.includes('basic'))profile.staffOwned.push('basic');
profile.staff=profile.staffOwned.includes(profile.staff)?profile.staff:'sprout';
function staffArtHTML(id,extra=''){const s=activeStaff(id);return `<span class="staff-art ${extra}" role="img" aria-label="${s.name}" style="background-image:url('${s.id==='basic'?PORTRAIT_BASIC_STAFF.asset:STAVE_ART}');${s.id==='basic'?'background-size:contain;background-repeat:no-repeat;background-position:center':'background-position:'+s.index/5*100+'% center'}"></span>`;}

if(document.body.dataset.app==='math'){profile.owned=Object.keys(MAGES);profile.staffOwned=STAVES.map(s=>s.id);}
