'use strict';
// No payment or advertisement is simulated. A native provider must confirm completion.
const KIDS_APP=document.body.dataset.app==='math';
const STORE_SKUS=['cosmetic_founder','cosmetic_aurora','staff_astral'];
// Legacy verified entitlements remain restorable after these mages moved to earned gold.
const STORE_SKINS={cosmetic_founder:'founder',cosmetic_aurora:'aurora'};
const GIFT_GOLD=[40,50,60,70,80,100,150];
function cleanCommerce(saved){
 const s=saved&&typeof saved==='object'?saved:{};
 return {version:1,goldLooks:Array.isArray(s.goldLooks)?[...new Set(s.goldLooks.filter(id=>['founder','aurora'].includes(id)))]:[],audience:KIDS_APP?'child':['adult','child'].includes(s.audience)?s.audience:'unknown',giftDate:typeof s.giftDate==='string'?s.giftDate:'',giftDay:Math.max(0,Math.min(7,Number(s.giftDay)||0)),day:typeof s.day==='string'?s.day:'',kills:Math.max(0,Number(s.kills)||0),runs:Math.max(0,Number(s.runs)||0),taskClaims:Array.isArray(s.taskClaims)?s.taskClaims:[],ads:Math.max(0,Number(s.ads)||0),lastAd:Math.max(0,Number(s.lastAd)||0),receipts:Array.isArray(s.receipts)?s.receipts.filter(v=>typeof v==='string'):[],verifiedSkus:Array.isArray(s.verifiedSkus)?s.verifiedSkus.filter(v=>STORE_SKUS.includes(v)):[]};
}
profile.commerce=cleanCommerce(profile.commerce);
// Earlier prototypes granted local demo products. Those are not store purchases.
profile.transactions=profile.transactions.filter(t=>!String(t.transactionId||'').startsWith('demo-'));
profile.entitlements=profile.commerce.verifiedSkus.slice();
if(!KIDS_APP)for(const [sku,skin]of Object.entries(STORE_SKINS))if(!profile.commerce.verifiedSkus.includes(sku)&&!profile.commerce.goldLooks.includes(skin))profile.owned=profile.owned.filter(v=>v!==skin);
if(!profile.owned.includes(profile.skin))profile.skin='keeper';
if(!KIDS_APP)profile.staffOwned=profile.staffOwned.filter(id=>id!=='astral'||profile.commerce.verifiedSkus.includes('staff_astral'));
if(profile.commerce.verifiedSkus.includes('staff_astral')&&!profile.staffOwned.includes('astral'))profile.staffOwned.push('astral');
if(!profile.staffOwned.includes(profile.staff))profile.staff='sprout';
let commerceBusy=false,storeCatalog=[],commerceStatus={adsAvailable:false,billingAvailable:false,platform:'web',testMode:false};
const nativeRequests=new Map();let nativeRequestNumber=0;
window.RuneCommerce={receive(message){
 const item=nativeRequests.get(message?.id);if(!item)return;
 nativeRequests.delete(message.id);clearTimeout(item.timer);
 if(message.error)item.reject(new Error(typeof message.error==='string'?message.error:message.error.message||'İşlem tamamlanamadı.'));
 else item.resolve(message.result||{});
}};
function nativeCall(method,payload={}){
 if(!window.RuneNative?.request)return Promise.reject(new Error('Bu özellik Android sürümünde açılacak.'));
 return new Promise((resolve,reject)=>{const id='rune-'+(++nativeRequestNumber);const timer=setTimeout(()=>{nativeRequests.delete(id);reject(new Error('Bağlantı zaman aşımına uğradı. Ödül veya ödeme kaydı oluşturulmadı.'));},method==='reward'||method==='purchase'||method==='audience'?180000:20000);nativeRequests.set(id,{resolve,reject,timer});try{window.RuneNative.request(JSON.stringify({id,method,payload}));}catch(error){clearTimeout(timer);nativeRequests.delete(id);reject(error);}});
}
function refreshCommerceDay(){const c=profile.commerce,d=dateKey();if(c.day!==d){c.day=d;c.kills=0;c.runs=0;c.taskClaims=[];c.ads=0;}}
function commerceAdult(){return !KIDS_APP&&profile.commerce.audience==='adult';}
function canWatchReward(){refreshCommerceDay();return commerceAdult()&&storageAvailable&&!commerceBusy&&commerceStatus.adsAvailable&&profile.commerce.ads<3&&Date.now()-profile.commerce.lastAd>=90000;}
async function syncCommerce(){
 if(KIDS_APP||!window.RuneNative?.request)return;
 try{await nativeCall('audience',{audience:profile.commerce.audience});commerceStatus={...commerceStatus,...await nativeCall('status')};}
 catch{commerceStatus.adsAvailable=false;commerceStatus.billingAvailable=false;}
 if(commerceAdult())try{const result=await nativeCall('catalog');storeCatalog=(Array.isArray(result)?result:result.products||[]).filter(p=>STORE_SKUS.includes(p.sku)&&typeof p.price==='string');}catch{storeCatalog=[];commerceStatus.billingAvailable=false;}
 if(!playing&&typeof renderPage==='function')renderPage(currentPage);
}
function claimGift(){
 if(!storageAvailable)return false;refreshCommerceDay();const c=profile.commerce;if(c.giftDate===dateKey())return false;
 const amount=GIFT_GOLD[c.giftDay%7];c.giftDay=c.giftDay%7+1;c.giftDate=dateKey();profile.gold+=amount;persist();return amount;
}
function taskDefinitions(){return [{id:'casts',name:'Rün ustası',desc:'10 isabetli büyü yap',value:profile.daily.casts,goal:10,reward:60},{id:'kills',name:'Sığınağın koruyucusu',desc:'20 düşmanı yen',value:profile.commerce.kills,goal:20,reward:80},{id:'runs',name:'Bir ayin daha',desc:'2 oyun tamamla',value:profile.commerce.runs,goal:2,reward:50}];}
function claimTask(id){if(!storageAvailable)return false;refreshCommerceDay();refreshDaily();const t=taskDefinitions().find(v=>v.id===id);if(!t||t.value<t.goal)return false;if(id==='casts'){if(profile.daily.claimed)return false;profile.daily.claimed=true;}else{if(profile.commerce.taskClaims.includes(id))return false;profile.commerce.taskClaims.push(id);}profile.gold+=t.reward;persist();return t.reward;}
function recordRunEconomy(win,reward){
 if(KIDS_APP||run.mode==='math'||run.mode==='practice'||run.scoreEnded&&!run.kills)return;
 refreshCommerceDay();profile.commerce.runs++;profile.commerce.kills+=run.kills;
 run.rewardGold=reward;run.rewardId=crypto.randomUUID();run.rewardClaimed=false;
}
function rewardOfferHTML(){
 if(KIDS_APP||run?.mode==='math'||run?.mode==='practice'||!commerceAdult()||!run?.rewardGold)return '';
 return `<div class="result-bonus"><span class="reward-symbol">◈</span><div><strong>Ödülünü ikiye katla</strong><small>İsteğe bağlı reklam · +${run.rewardGold} altın</small></div><button class="reward-btn" data-commerce="result-ad" ${run.rewardClaimed?'disabled':''}>${run.rewardClaimed?'Ödül alındı':'▷ '+(commerceStatus.testMode?'Test reklamı':'Reklam izle')}</button></div>`;
}
function applyAdReward(placement,result,context){
 if(!result?.completed||typeof result.receipt!=='string'||!result.receipt||!commerceAdult())return false;
 refreshCommerceDay();const c=profile.commerce;if(c.receipts.includes(result.receipt)||c.ads>=3)return false;
 let amount=50;
 if(placement==='result_double'){if(!context||run!==context||!run.finished||run.rewardClaimed||!run.rewardGold||run.mode==='math'||run.mode==='practice')return false;amount=run.rewardGold;run.rewardClaimed=true;}
 else if(placement!=='sanctuary_gold')return false;
 c.receipts.push(result.receipt);c.ads++;c.lastAd=Date.now();profile.gold+=amount;persist();return amount;
}
async function watchReward(placement){
 if(!commerceAdult())return;
 if(!commerceStatus.adsAvailable){showRewardPlacement(placement);return;}
 if(commerceBusy)return;
 if(!storageAvailable){toast('Ödülünü kaydetmek için cihaz depolaması gerekli.');return;}
 if(!canWatchReward()){toast(profile.commerce.ads>=3?'Bugünkü reklam ödüllerini aldın. Ücretsiz oynamaya devam edebilirsin.':'Yeni reklam ödülü için biraz bekle.');return;}
 const context=run;commerceBusy=true;setCommerceButtons(true);
 try{const result=await nativeCall('reward',{placement});const amount=applyAdReward(placement,result,context);if(amount){toast('Ödülün eklendi · +'+amount+' altın');if(placement==='result_double')showRewardReceipt(amount);else renderPage(currentPage);}else toast('İzleme tamamlanmadı. Reklam ödülü eklenmedi.');}
 catch{toast('Reklam şu anda yüklenemiyor. Ödülün değişmedi.');}
 finally{commerceBusy=false;setCommerceButtons(false);}
}
function applyEntitlements(result){
 if(!result?.verified||!Array.isArray(result.entitlements))return false;
 const skus=[...new Set(result.entitlements.filter(s=>STORE_SKUS.includes(s)))];
 profile.commerce.verifiedSkus=skus;profile.entitlements=skus.slice();
 for(const [sku,skin]of Object.entries(STORE_SKINS)){profile.owned=profile.owned.filter(v=>v!==skin);if(skus.includes(sku)||profile.commerce.goldLooks.includes(skin))profile.owned.push(skin);}
 if(!profile.owned.includes(profile.skin))profile.skin='keeper';profile.staffOwned=profile.staffOwned.filter(id=>id!=='astral');if(skus.includes('staff_astral'))profile.staffOwned.push('astral');if(!profile.staffOwned.includes(profile.staff))profile.staff='sprout';persist();return true;
}
async function buyStoreProduct(sku){
 if(!commerceAdult()||!STORE_SKUS.includes(sku)||commerceBusy)return;
 if(!commerceStatus.billingAvailable){toast('Satın almalar henüz açılmadı. Şu an ödeme alınmıyor.');return;}
 if(!storeCatalog.some(p=>p.sku===sku)){toast('Mağaza fiyatı yüklenemedi. Sonra tekrar deneyebilirsin.');return;}
 commerceBusy=true;setCommerceButtons(true);
 try{const result=await nativeCall('purchase',{sku});if(result.state==='pending')toast('Ödeme beklemede. Onaylandığında görünüm açılacak.');else if(result.state==='cancelled')toast('Satın alma iptal edildi.');else if(applyEntitlements(result)){hideModal();renderPage('shop');toast('Mağaza hakların güncellendi.');}else toast('Satın alma doğrulanamadı. Görünüm açılmadı.');}
 catch{toast('Satın alma tamamlanamadı. Mağaza hesabından işlemini kontrol edebilirsin.');}
 finally{commerceBusy=false;setCommerceButtons(false);}
}
async function restoreStore(){
 if(!commerceAdult()||commerceBusy)return;
 if(!commerceStatus.billingAvailable){toast('Satın almalar açıldığında Google Play hesabından geri yükleyebileceksin.');return;}
 commerceBusy=true;setCommerceButtons(true);
 try{const result=await nativeCall('restore');if(applyEntitlements(result)){renderPage('shop');toast(profile.commerce.verifiedSkus.length?'Satın almaların geri yüklendi.':'Bu hesapta satın alınmış görünüm bulunamadı.');}else toast('Mağaza hakları doğrulanamadı.');}catch{toast('Geri yükleme tamamlanamadı. Mevcut görünümlerin korundu.');}finally{commerceBusy=false;setCommerceButtons(false);}
}
const commerceButtonStates=new WeakMap();
function setCommerceButtons(disabled){document.querySelectorAll('[data-commerce="sanctuary-ad"],[data-commerce="result-ad"],[data-commerce="purchase"],[data-commerce="restore"]').forEach(b=>{if(disabled){commerceButtonStates.set(b,b.disabled);b.disabled=true;}else if(commerceButtonStates.has(b)){b.disabled=commerceButtonStates.get(b);commerceButtonStates.delete(b);}});}
refreshCommerceDay();persist();
