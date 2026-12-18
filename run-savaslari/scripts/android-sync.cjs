// Copies the generated, fully embedded games. No remote site dependency in Android.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
for(const [flavor,entry] of [['magic','oyna'],['kids','ogren']]){
 const source=path.join(root,'dist',entry),target=path.join(root,'android/app/src',flavor,'assets/game');
 if(!fs.existsSync(path.join(source,'index.html')))throw Error('Önce mobil web paketini üret: dist/'+entry+'/index.html eksik.');
 fs.rmSync(target,{recursive:true,force:true});fs.mkdirSync(target,{recursive:true});
 for(const name of ['index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'])if(fs.existsSync(path.join(source,name)))fs.copyFileSync(path.join(source,name),path.join(target,name));
 // Offline Android app does not register a Service Worker or redirect to hosted routes.
 let html=fs.readFileSync(path.join(target,'index.html'),'utf8');
 html=html.replace(/if\("serviceWorker" in navigator&&location\.protocol===\"https:\"\)\{navigator\.serviceWorker\.register\([^;]+;\}/g,'');
 fs.writeFileSync(path.join(target,'index.html'),html);
 const iconDir=path.join(root,'android/app/src',flavor,'res/drawable');
 fs.mkdirSync(iconDir,{recursive:true});
 if(fs.existsSync(path.join(source,'icon-512.png')))fs.copyFileSync(path.join(source,'icon-512.png'),path.join(iconDir,'ic_launcher.png'));
 console.log(flavor+': '+entry+' bundled into Android assets.');
}
