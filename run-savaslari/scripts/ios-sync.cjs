'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const original=fs.readFileSync(path.join(root,'dist/install.js'),'utf8').replace(/<\/script/gi,'<\\/script');
const native=fs.readFileSync(path.join(root,'ios/Shared/native-runtime.js'),'utf8').replace(/<\/script/gi,'<\\/script');
const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src data: blob:; connect-src data:; font-src data:; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'";

async function main(){
 let canvas;try{canvas=require('@napi-rs/canvas');}catch{canvas=require('@napi-rs/canvas');}
 const record={version:'0.9.6',generatedAt:new Date().toISOString(),apps:[]};
 for(const [flavor,entry,icon]of [['Magic','oyna','app-icon-v098.png'],['Kids','ogren','math-icon.svg']]){
  const source=path.join(root,'dist',entry,'index.html');
  let html=fs.readFileSync(source,'utf8');
  if(!html.includes(original))throw Error('Mobil paket eski; önce node build-mobile.cjs çalıştır.');
  html=html.replace(original,native);
  html=html.replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>/g,'');
  // Do not register an online service worker inside a bundled application.
  html=html.replace(/if\("serviceWorker" in navigator&&location\.protocol==="https:"\)\{navigator\.serviceWorker\.register[\s\S]*?\.catch\(function\(\)\{\}\);\}/g,'');
  html=html.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="'+csp+'">');
  html=html.replace('Telefona ekle / çevrimdışı oyun','iPhone uygulaması / çevrimdışı oyun');
  html=html.replace('Bu web sürümünde reklam takibi ve gerçek ödeme yoktur. Android test sürümünde isteğe bağlı reklamlar, yetişkin yaş grubu ve izin tercihlerinden sonra açılabilir.','Bu iPhone sürümünde reklam takibi ve gerçek ödeme yoktur. Oyun ve kayıtlar cihazında çalışır.');
  // UIKit supplies the safe viewport; shared CSS budgets every mode inside it.
  html=html.replace('<html lang="tr">','<html lang="tr" data-native="ios">');
  html=html.replace('</head>','<style>html,body{height:100%;overscroll-behavior:none}</style></head>');
  if(/serviceWorker\.register|<script src=|<link rel="stylesheet"|(?:src|href)="assets\//.test(html))throw Error('iOS paketinde dış bağımlılık kaldı.');
  const dir=path.join(root,'ios',flavor,'Game');fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'index.html'),html);
  const assets=path.join(root,'ios',flavor,'Assets.xcassets');
  const appIcon=path.join(assets,'AppIcon.appiconset'),background=path.join(assets,'LaunchBackground.colorset');
  fs.mkdirSync(appIcon,{recursive:true});fs.mkdirSync(background,{recursive:true});
  fs.writeFileSync(path.join(assets,'Contents.json'),JSON.stringify({info:{author:'xcode',version:1}},null,2));
  fs.writeFileSync(path.join(appIcon,'Contents.json'),JSON.stringify({images:[{filename:'AppIcon.png',idiom:'universal',platform:'ios',size:'1024x1024'}],info:{author:'xcode',version:1}},null,2));
  fs.writeFileSync(path.join(background,'Contents.json'),JSON.stringify({colors:[{idiom:'universal',color:{'color-space':'srgb',components:{red:'0.063',green:'0.110',blue:'0.188',alpha:'1.000'}}}],info:{author:'xcode',version:1}},null,2));
  const image=await canvas.loadImage(fs.readFileSync(path.join(root,'dist/assets',icon)));
  const c=canvas.createCanvas(1024,1024),ctx=c.getContext('2d');ctx.fillStyle='#101c30';ctx.fillRect(0,0,1024,1024);ctx.drawImage(image,0,0,1024,1024);
  fs.writeFileSync(path.join(appIcon,'AppIcon.png'),c.toBuffer('image/png'));
  record.apps.push({flavor,entry,bytes:Buffer.byteLength(html),sha256:crypto.createHash('sha256').update(html).digest('hex')});
  console.log(flavor+': çevrimdışı iOS oyun dosyası ve simge hazır.');
 }
 fs.writeFileSync(path.join(root,'ios/bundle-manifest.json'),JSON.stringify(record,null,2)+'\n');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
