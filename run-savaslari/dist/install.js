'use strict';
let phoneInstallPrompt=null,phoneOfflineReady=false;
function phoneStandalone(){return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;}
function phoneAppPath(){return document.body.dataset.app==='math'?'/ogren/':'/oyna/';}
function phoneInstallLink(){return (location.origin||'https://run-savaslari-kadim-ayin-demo.yigit-memeci.chatgpt.site')+phoneAppPath()+'?kur=1';}
function setPhonePlayMode(active){document.documentElement?.classList.toggle('game-active',active);}
function phoneOfflineText(){return phoneOfflineReady?'Çevrimdışı oyun hazır':'İlk açılışta internet gerekli';}
function refreshPhoneOfflineStatus(){for(const el of document.querySelectorAll('[data-offline-status]'))el.textContent=phoneOfflineText();}
async function checkPhoneOfflineReady(){
 try{if(!('caches'in window))return;phoneOfflineReady=!!(await caches.match(new URL(phoneAppPath()+'index.html',location.origin).href));refreshPhoneOfflineStatus();}catch{}
}
function phoneInstallHTML(){return `<button class="phone-install-card" data-action="phoneinstall"><span class="phone-install-icon" aria-hidden="true">▣</span><span><strong>${phoneStandalone()?'Ana ekran uygulaman':'Telefona ekle'}</strong><small>${phoneStandalone()?'Uygulama görünümünde açık':'Ana ekran simgesinden, tarayıcı çubuğu olmadan oyna'}</small><small data-offline-status>${phoneOfflineText()}</small></span><b>${phoneStandalone()?'Bilgi':'Nasıl?'}</b></button>`;}
function showPhoneInstall(){
 const installed=phoneStandalone(),name=document.body.dataset.app==='math'?'Matematik Koşusu':'Rün Savaşları';
 showModal(`<button class="phone-close" data-action="close" aria-label="Kurulum yönergesini kapat">×</button><span class="eyebrow">TELEFONUNDAKİ OYUNUN</span><h2 id="modalTitle">${installed?'Uygulama olarak açık':name+'’nı ana ekrana ekle'}</h2><p>${installed?'Oyunu artık ana ekrandaki simgesinden açabilirsin.':'WhatsApp’ın içinden oynamak yerine ana ekran simgesini kullan. Böylece tarayıcının geri gitme ve sayfa kaydırma hareketleri çizime daha az karışır.'}</p>${installed?'':`<ol class="phone-install-steps"><li><strong>Bu bağlantıyı Safari’de aç.</strong><span>Aşağıdan kopyalayıp Safari’nin adres alanına yapıştırabilirsin.</span></li><li><strong>Paylaş düğmesine dokun.</strong><span>Menüden “Ana Ekrana Ekle”yi seç.</span></li><li><strong>Varsa “Web Uygulaması Olarak Aç”ı açık tut.</strong><span>“Ekle”ye dokun. Sonra oyunu yeni simgesinden aç.</span></li></ol><label class="phone-copy-label" for="phoneInstallUrl">Safari’de açılacak bağlantı<input id="phoneInstallUrl" readonly value="${phoneInstallLink()}" aria-label="Oyun bağlantısı"></label><button class="secondary phone-copy" data-action="copyinstall">Bağlantıyı kopyala</button>${phoneInstallPrompt?'<button class="primary phone-copy" data-action="nativeinstall">Uygulama olarak ekle</button>':''}<details class="phone-android"><summary>Android kullanıyorum</summary><p>Oyunu Chrome’da aç. Menüden “Uygulamayı yükle” veya “Ana ekrana ekle”yi seç.</p></details>`}<p class="phone-offline" data-offline-status>${phoneOfflineText()}</p><p class="phone-install-note">İlk kez internetle açıp “Çevrimdışı oyun hazır” yazısını bekle. iPhone’un Ana Ekran / Denetim Merkezi hareketleri sistem tarafından yönetilir; çizime ekranın kenarından başlama.</p><div class="modalactions"><button class="primary" data-action="close">Oyuna dön</button></div>`);
 checkPhoneOfflineReady();
}
async function copyPhoneInstallLink(){
 try{await navigator.clipboard.writeText(phoneInstallLink());toast('Bağlantı kopyalandı. Safari’ye yapıştırıp açabilirsin.');}catch{toast('Yukarıdaki bağlantıyı seçip kopyala, Safari’de aç.');}
}
async function promptPhoneInstall(){
 if(!phoneInstallPrompt){showPhoneInstall();return;}
 const prompt=phoneInstallPrompt;phoneInstallPrompt=null;await prompt.prompt();await prompt.userChoice;
}
function phoneInstallBoot(){if(/(?:^|[?&])kur=1(?:&|$)/.test(location.search||'')&&!phoneStandalone())showPhoneInstall();checkPhoneOfflineReady();}
addEventListener('beforeinstallprompt',event=>{event.preventDefault();phoneInstallPrompt=event;});
addEventListener('appinstalled',()=>{phoneInstallPrompt=null;toast('Ana ekran simgen hazır. Oyunu oradan açabilirsin.');});
