const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),report={physicalDeviceTested:false,playBillingTested:false,liveAdsEnabled:false,packages:[]};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
for(const flavor of ['magic','kids']){
 const apk=path.join(root,`android/app/build/outputs/apk/${flavor}/debug/app-${flavor}-debug.apk`);
 const manifest=fs.readFileSync(path.join(root,`android/app/build/intermediates/merged_manifests/${flavor}Debug/process${flavor[0].toUpperCase()+flavor.slice(1)}DebugManifest/AndroidManifest.xml`),'utf8');
 const permissions=[...manifest.matchAll(/<uses-permission[^>]*android:name="([^"]+)"/g)].map(m=>m[1]);
 assert.match(manifest,/android:targetSdkVersion="36"/);
 const bytes=cp.execFileSync('unzip',['-p',apk,'assets/game/index.html'],{maxBuffer:16*1024*1024});
 const bundled=fs.readFileSync(path.join(root,`android/app/src/${flavor}/assets/game/index.html`));
 assert.equal(sha(bytes),sha(bundled),'APK must contain the current offline game');
 const html=bytes.toString();assert.ok(html.includes('runWebReady'));assert.ok(!html.includes('navigator.serviceWorker.register'));
 const dex=cp.execFileSync('unzip',['-p',apk,'classes*.dex'],{maxBuffer:64*1024*1024}).toString('latin1');
 if(flavor==='kids'){
  assert.ok(!permissions.some(p=>/INTERNET|AD_ID|BILLING|ACCESS_NETWORK_STATE/.test(p)),'No network/ad/payment permissions in kids APK');
  assert.ok(!dex.includes('Lcom/google/android/gms/ads/'),'No Google Ads SDK classes in kids APK');
  assert.ok(!dex.includes('Lcom/android/billingclient/'),'No Play Billing SDK classes in kids APK');
 }else{
  assert.ok(permissions.includes('android.permission.INTERNET'));assert.ok(dex.includes('Lcom/google/android/gms/ads/'));assert.ok(dex.includes('Lcom/android/billingclient/'));
  assert.ok(!manifest.includes('MobileAdsInitProvider'),'No automatic Google Ads provider initialization');
 }
 report.packages.push({flavor,apk,bytes:fs.statSync(apk).size,sha256:sha(fs.readFileSync(apk)),embeddedGameSha256:sha(bytes),permissions,targetSdk:36});
 console.log('PASS '+flavor+': offline game current; target API36; permissions and SDK separation verified.');
}
const output=path.join(root,'android/build/package-audit.json');fs.writeFileSync(output,JSON.stringify(report,null,2));console.log('Audit report: '+output);
