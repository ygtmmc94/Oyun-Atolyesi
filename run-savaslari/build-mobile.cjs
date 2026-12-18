const fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'dist'),out=path.join(dist,'oyna');fs.mkdirSync(out,{recursive:true});
const inlineAsset=(name,mime)=>'data:'+mime+';base64,'+fs.readFileSync(path.join(dist,name)).toString('base64');
let html=fs.readFileSync(path.join(dist,'index.html'),'utf8');
html=html.replace(/<script data-mobile-entry>[\s\S]*?<\/script>/,'');
html=html.replace('GELİŞTİRME · 0.9.6','ÖN SÜRÜM · 0.9.6');
html=html.replace('href="assets/icon.svg"','href="'+inlineAsset('assets/icon.svg','image/svg+xml')+'"');
html=html.replace(/<link rel="stylesheet" href="([^"?]+)(?:\?[^"]*)?">/g,(_,filename)=>{
 let css=fs.readFileSync(path.join(dist,filename),'utf8');
 css=css.replace(/assets\/portal-mobile\.webp/g,inlineAsset('assets/portal-mobile.webp','image/webp'));
 return '<style>'+css+'</style>';
});
html=html.replace(/<script src="([^"?]+)(?:\?[^"]*)?"><\/script>/g,(_,filename)=>{
 let js=fs.readFileSync(path.join(dist,filename),'utf8');
 if(filename==='loadout.js'){for(const name of ['mages/vela-v090','sanctuary-room-v090','sanctuary-items-v090','basic-staff-v092'])js=js.split('assets/'+name+'.webp').join(inlineAsset('assets/'+name+'.webp','image/webp'));for(const name of ['milo','lina','nova','pofi'])js=js.split('assets/mages/'+name+'-v080.webp').join(inlineAsset('assets/mages/'+name+'-v080.webp','image/webp'));js=js.split('assets/staves-v080.webp').join(inlineAsset('assets/staves-v080.webp','image/webp'));}
 if(filename==='sound-effects.js')for(const name of fs.readdirSync(path.join(dist,'assets/sfx-v095')))if(name.endsWith('.wav'))js=js.replace('assets/sfx-v095/'+name,inlineAsset('assets/sfx-v095/'+name,'audio/wav'));
 if(filename==='ui.js')js=js.split('\n').filter(line=>!line.includes('serviceWorker.register')).join('\n');
 return '<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>';
});
const loading='<div id="webLoadStatus" role="status" style="position:fixed;inset:0;z-index:9999;background:#101c30;color:#f5ecd8;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px;text-align:center;font:18px system-ui"><strong style="font-size:28px;margin-bottom:14px">Rün Savaşları</strong><span id="webLoadMessage">Oyun yükleniyor…</span><button id="webRetry" style="display:none;margin-top:20px;padding:14px 24px;font:inherit;border:0;border-radius:12px;background:#edd29a;color:#172137" onclick="location.reload()">Yeniden aç</button></div><noscript style="position:fixed;inset:0;z-index:10000;background:#101c30;color:white;padding:48px">Oynamak için tarayıcında JavaScript açık olmalı.</noscript>';
const errorGuard='<script>window.addEventListener("error",function(){if(window.runWebReady)return;var message=document.getElementById("webLoadMessage"),retry=document.getElementById("webRetry");if(message)message.textContent="Oyun yüklenemedi. Yeniden açmayı deneyebilirsin.";if(retry)retry.style.display="block";});</script>';
html=html.replace(/<body([^>]*)>/,'<body$1>'+loading+errorGuard);
const ready='<script>window.runWebReady=typeof startRun==="function"&&document.getElementById("content").innerHTML.length>0;if(window.runWebReady){document.getElementById("webLoadStatus").style.display="none";}else{document.getElementById("webLoadMessage").textContent="Oyun yüklenemedi. Yeniden açmayı deneyebilirsin.";document.getElementById("webRetry").style.display="block";}if("serviceWorker" in navigator&&location.protocol==="https:"){navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).then(function(){return navigator.serviceWorker.ready;}).then(function(){if(typeof checkPhoneOfflineReady==="function")checkPhoneOfflineReady();}).catch(function(){});}</script>';
html=html.replace('</body>',ready+'</body>');
html=html.replace('<meta name="viewport"','<meta name="run-web-build" content="2026-12-08-iphone-home-app"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Rün Savaşları"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><link rel="apple-touch-icon" href="icon-180.png"><meta name="viewport"');
if(/(?:src|href)="assets\//.test(html)||/<script src=/.test(html)||/<link rel="stylesheet"/.test(html))throw Error('Unbundled game asset');
fs.writeFileSync(path.join(out,'index.html'),html);
const kidsOut=path.join(dist,'ogren');fs.mkdirSync(kidsOut,{recursive:true});
let kidsHtml=html.replace('data-app="magic"','data-app="math"').replace('<title>Rün Savaşları · Kadim Ayin</title>','<title>Matematik Koşusu · Sayıların Büyüsü</title>').replace('Rün Savaşları</strong>','Matematik Koşusu</strong>').replace('name="apple-mobile-web-app-title" content="Rün Savaşları"','name="apple-mobile-web-app-title" content="Matematik Koşusu"').replace(inlineAsset('assets/icon.svg','image/svg+xml'),inlineAsset('assets/math-icon.svg','image/svg+xml'));
fs.writeFileSync(path.join(kidsOut,'index.html'),kidsHtml);

const manifest={id:'/oyna/',name:'Rün Savaşları · Kadim Ayin',short_name:'Rün Savaşları',lang:'tr',start_url:'/oyna/',scope:'/oyna/',display:'standalone',orientation:'portrait-primary',background_color:'#101c30',theme_color:'#111c3b',icons:[192,512].map(size=>({src:'icon-'+size+'.png',sizes:size+'x'+size,type:'image/png',purpose:'any'}))};
fs.writeFileSync(path.join(out,'manifest.webmanifest'),JSON.stringify(manifest));
fs.writeFileSync(path.join(kidsOut,'manifest.webmanifest'),JSON.stringify({...manifest,id:'/ogren/',start_url:'/ogren/',scope:'/ogren/',name:'Matematik Koşusu · Sayıların Büyüsü',short_name:'Matematik Koşusu',theme_color:'#d7f3ed',background_color:'#eff5ff'}));
const phoneWorker=require('./scripts/phone-worker.cjs');
fs.writeFileSync(path.join(out,'sw.js'),phoneWorker('run-web-096-20261208','run-web-'));
fs.writeFileSync(path.join(kidsOut,'sw.js'),phoneWorker('math-web-096-20261208','math-web-'));
async function icons(){let canvas;try{canvas=require('@napi-rs/canvas');}catch{canvas=require('@napi-rs/canvas');}const svg=await canvas.loadImage(fs.readFileSync(path.join(dist,'assets/app-icon-v098.png'))),mathSvg=await canvas.loadImage(fs.readFileSync(path.join(dist,'assets/math-icon.svg')));for(const size of [180,192,512]){const c=canvas.createCanvas(size,size);c.getContext('2d').drawImage(svg,0,0,size,size);fs.writeFileSync(path.join(out,'icon-'+size+'.png'),c.toBuffer('image/png'));const m=canvas.createCanvas(size,size);m.getContext('2d').drawImage(mathSvg,0,0,size,size);fs.writeFileSync(path.join(kidsOut,'icon-'+size+'.png'),m.toBuffer('image/png'));}console.log('Mobile web build: '+html.length+' bytes, game assets embedded.');}
icons().catch(e=>{console.error(e.message);process.exitCode=1;});
