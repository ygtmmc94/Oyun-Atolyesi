# Hockey Blast 1996 — Unity aktarımı ve çalıştırma rehberi

Bu paket, mevcut HTML oyununun Unity içinde çalışan native C# temel sürümüdür. Hedef sürüm bilgisayarında kurulu olan **6000.5.2f1**. HTML dosyası kaynak karşılaştırması için ayrıca saklanır; native oyun onu çalıştırmaz.

## 1. Hazırlananlar ve doğrulama sınırı

- Blok Puzzle + Atış: 20 bölüm.
- Sadece Top Sokma: 20 bölüm.
- Aynı 6×6 tahta, sabit parçalar, döndürme, çözülebilirlik denetimi, satır temizleme, ipucu ve geri alma.
- Aynı 480×880 oyun koordinatları, 60 Hz fizik, sürtünme, sekme katsayıları, halkaların sırası ve gol koşulu.
- İlk sekmeyi gösteren nişan yardımı; açı ve güç kontrolleri; sapanla mouse atışı.
- Jetonlar: ilk bölüm zaferi 120, tekrar zaferi 40, yıldız başına 10. Aynı sonuç iki kere ödenmez.
- Dokuz eşyalı oda, gerçek ölçü referansları, satın alma, serbest sürükleme, yön değiştirme, boyut, depo, geri alma ve kaydetme.
- PNG görselleri projede; harici CDN veya ücretli eklenti bağımlılığı yok.

**Kontroller:** Unity'nin kurulu C# derleyicisiyle runtime ve Editor araçları hatasız derlendi. Editor dışındaki C# test yürütücüsü, aynı native sınıfların oyun mantığını çalıştırarak 40 bölümün yerleşim ve gol çözümlerini, tekrar ödeme engelini ve dokuz eşyanın odaya sığmasını doğruladı. Test sırasında ses, parçacık ve disk yazımı devre dışı bırakıldı. Bu sonuç görsel Play Mode testi anlamına gelmez.

**Kalan doğrulama:** Bu oturumda Unity Licensing Client bağlantısı kurulamadı. Bu nedenle Editor Play Mode, sahnenin Editor tarafından açılması, görüntü kalitesi, mouse etkileşimleri, ses ve gerçek executable build henüz doğrulanmadı. ZIP bir kaynak projedir; hazır `.app` veya `.exe` değildir.

## 2. İlk kez açma

1. ZIP'i aç. İçinde `Assets`, `Packages`, `ProjectSettings` bulunan **HockeyBlastUnity** klasörünü seçmelisin; `Assets` alt klasörünü değil.
2. Unity Hub'da Projects üzerinden mevcut projeyi diskten ekle. `HockeyBlastUnity` klasörünü göster.
3. Editor sürümü olarak **6000.5.2f1** seç. Projeyi farklı sürümde yükseltmek istersen önce klasörün kopyasını al.
4. Hub hesabının açık olduğunu ve uygun Unity lisansının etkin olduğunu kontrol et. Lisans hizmeti sorunu varsa Hub ve Editor'ü normal şekilde kapatıp Hub'dan yeniden aç. Lisans dosyalarını silme veya seri numarası/şifre paylaşma.
5. İlk açılışta Unity import ve script derlemesi yapar. Console'da kırmızı hata kalmamasını bekle.
6. Project panelinde `Assets/Scenes/HockeyBlast.unity` dosyasını çift tıkla.
7. Üstteki **Play** düğmesine bas. Game panelini aç; pencereyi büyüt.
8. Ana menüde bir mod veya Atari odam seç.

Editor aracı Project importundan sonra şirket/ürün adını, pencere boyutunu ve build sahnesini ayarlar. Gerektiğinde `Hockey Blast > Projeyi hazırla` menüsünü kullanabilirsin. Scene tek bir oyun bileşeni içerir; kamera yoksa çalışma anında oluşturulur.

## 3. Oyun kontrolleri

### Blok puzzle

- Alttaki üç parçadan birine tıkla.
- Sağdaki `Parçayı döndür` ile yönünü değiştir.
- Tahtada parçanın **sol üst hücresine** tıkla.
- Native temel sürümde parça yerleşimi seç-ve-tıkla şeklindedir; web sürümündeki parçayı sürükleyerek yerleştirme UX'i ayrıca port edilmemiştir.
- Yerleşim kalan parçaları çözülemez yapıyorsa reddedilir.
- Tam satırlar temizlenir. Bütün parçalar kullanılıp tahta temizlenince atış açılır.
- `Yerleşim ipucu` parçayı uygun yöne çevirir; satır ve sütunu metinde gösterir.
- `Geri al` son yerleşim/döndürme adımını geri getirir. Atıştan sonra blok düzenini değiştirmek için bölümü sıfırla.

### Atış

- Sağdaki açı kaydırıcısı dikeyden sapmayı belirler. Negatif sola, pozitif sağa atar.
- Güç kaydırıcısı %35–100 aralığındadır.
- `Atış yap` seçtiğin açı ve gücü kullanır.
- Alternatif olarak diske tıkla, aşağı çek ve bırak. Çekiş yönü ve uzunluğu atışı belirler.
- Çizgi ilk duvar temasını ve kısa sekme devamını gösterir; halkalar arasında çözümü veren kalıcı çizgi yoktur.
- 1, 2 ve 3 halkalarını sırayla geç. Bölümün istediği duvar sekmeleri tamamlanmadan gol sayılmaz.
- `Atışı yenile` blok çözümünü koruyup diski başlangıca alır.
- Bölüm düğmeleriyle 1–20 arasında geçebilirsin. Yıldızlar iki modda ayrı tutulur.

## 4. Odayı döşeme

Oda ekranında satın alma kartları altta bulunur. Satın alınan eşya otomatik spawn olmaz; envanterde bekler.

- Karttan eşyayı seç, odada boş bir yere tıkla.
- Yerleştirilmiş eşyaya doğrudan tıklayıp sürükle.
- `Yönü çevir` iki izometrik bakış yönü arasında ayna çevirme yapar. Dört yönlü gerçek 3D dönüş değildir; bunun için ek sprite açıları veya 3D modeller gerekir.
- `Boyut − / +` küçük, normal ve büyük arasında geçer: 0.85 / 1.00 / 1.15.
- `Izgaraya oturt` açıkken 2.5% adımlarla yerleşir; kapalıyken serbest konumlandırma yapabilirsin.
- Mobilyalar zemindeki izdüşümleriyle çakışma kontrolüne girer. Halı bir zemin katmanıdır ve mobilyanın altında durabilir.
- Posterler duvar bölgesine, diğer eşyalar zemine yerleşir.
- `Depoya al` satın alınmış eşyayı odadan çıkarır; mülkiyet ve jetonlar değişmez.
- `Geri al` son oda düzenlemesini geri getirir.
- Yerleşimler otomatik kaydedilir. `Odayı kaydet` ayrıca kayıt yazar.

Temel ölçüler: yatak 100×200 cm; halı 160×160 cm; puf 80×80 cm; kasetçalar 45×18 cm; raf 100×35 cm; TV sehpası 110×45 cm; bilgisayar masası 120×60 cm; atari 70×80 cm, yüksekliği 175 cm. Stilize çizimlerin ekran oranları bu referanslara göre ayarlanmıştır; 3D santimetre hassasiyetinde modeller değildir.

## 5. Kayıt dosyası ve web ilerlemesini taşıma

Unity sürümü ayrı bir kayıt kullanır. Web sürümündeki tarayıcı kaydını otomatik okuyamaz; ilk çalışmada sıfır jetonla başlar. Web dosyan ve kayıtların bu paket oluşturulurken değiştirilmedi.

Native kayıt adı: `hockey1996-unity.json`. Konum `Application.persistentDataPath` altında oluşturulur. Ürün ayarlarıyla macOS'ta normal konumu şöyledir:

```text
~/Library/Application Support/Hockey1996/Hockey Blast 1996/hockey1996-unity.json
```

Yazım önce `.tmp` dosyasına yapılır, mevcut dosya varsa `.bak` yedeği alınır. Hata olursa oyun bildirim gösterir. Bu yöntem uygulama düzeyinde kopyalama kullanır; tam transaction/atomik dosya değiştirme garantisi değildir.

### Web kaydını dönüştürme

1. Web sürümündeki `hockey1996-save` kaydını JSON olarak dışarı al. Bu, gerçek kullanıcı kaydın olmalı; oyun HTML dosyası değildir. Sandboxed iframe yerel depolamayı engelliyorsa kayıt üst uygulamanın widget durumunda bulunabilir; bu durumda host'tan kayıt dışarı alınmadan otomatik aktarılamaz.
2. Paket içindeki dönüştürücüyü çalıştır:

```bash
python3 Tools/import_web_save.py browser-save.json unity-save.json
```

3. Unity'de sahneyi aç ve Play'e bas.
4. `Hockey Blast > Unity kaydı içe aktar (Play Mode)` menüsünü seç.
5. Dönüştürülmüş `unity-save.json` dosyasını göster.

Dönüştürücü jetonları, iki modun yıldızlarını ve bölüm konumlarını, satın alınan eşyaları ve oda konum/yön/boyutlarını taşır. Orijinal web kaydını silmez. İçe aktarma Unity kaydını değiştirir; önce native JSON'un bir kopyasını almak iyi bir geri dönüş sağlar.

## 6. Dosyaların görevleri

```text
Assets/
  Scripts/HockeyBlast.cs        Native oyun, çizim, giriş, solver, oda ve kayıt
  Editor/EditorTools.cs         Proje hazırlama, import, doğrulama, texture ayarları
  Scenes/HockeyBlast.unity      Başlangıç sahnesi
  Resources/GameData.json       15 parça şekli ve 40 bölüm
  Resources/Room.png            Oda arka planı
  Resources/Items.png           Dokuz eşyalı sprite atlası
  StreamingAssets/WebReference.html  Web sürümü, karşılaştırma/yedek
Tools/import_web_save.py        Tarayıcı kaydı → native Unity kaydı
Packages/manifest.json         Yalnız gerekli Unity modülleri
ProjectSettings/ProjectVersion.txt  6000.5.2f1
```

`GameData.json` array'leri bir üst nesnenin içinde tutar. Parça matrisleri `rows`, `cols`, `cells` biçiminde düzleştirildi; Unity JsonUtility'nin jagged-array/dictionary kısıtına takılmamak için bu şema kullanıldı.

Kod ilk portu incelemeyi kolaylaştırmak için tek runtime bileşeninde toplandı. Üretim geliştirmesinde `GameSimulation`, `BoardSolver`, `RoomController`, `EconomyService`, `SaveService`, `GameView` şeklinde ayırmak doğru sonraki adımdır. Solver/ekonomi/fizik, renderer'dan ayrı tutulmalıdır.

## 7. Fizik neden hemen Rigidbody2D yapılmadı?

Mevcut rotalar belirli katsayılarla tasarlandı. Rigidbody2D'ye doğrudan geçmek temas noktalarını, hız kaybını ve bölüm çözümlerini değiştirebilir.

Bu portta:

- Saha koordinatı: 480×880.
- Başlangıç: (240,575).
- Disk yarıçapı: 12.
- Sol/sağ merkez sınırı: 36–444.
- Üst/alt merkez sınırı: 37–643.
- Her frame değil, 60 Hz simülasyon adımı.
- Hıza göre 1–8 alt adım.
- Duvar yansıma katsayısı: 0.92.
- Sürtünme: adım başına 0.988.
- Durma eşiği: 0.2.
- Maksimum atış başlangıç hızı: 19.8.
- Nişan önizlemesi aynı katsayıları kullanır.

Görsel renderer'ı değiştirmek için bunları değiştirmek gerekmez. Gerçek Rigidbody2D'ye geçilecekse önce aynı 40 çözüm referansı korunmalı ve bütün rotalar yeniden test edilmelidir.

## 8. Unity grafik kalitesini nasıl yükseltiriz?

Unity motoru aynı düşük kaliteli sprite'ı kendiliğinden yüksek kaliteli art'a dönüştürmez. Kalite; kaynak çizim, kompozisyon, ışık, kamera, animasyon ve doğru render ayarlarından gelir.

### Pakette bugün olan

Native C# ile pixel çizim, PNG oda/atlas, point filtering, mipmap kapatma, kırpılmış atlas görüntüleri, basit pixel parçacıkları, ton sesleri ve gerçek zamanlı nişan çizgisi var.

**Render sınırlaması:** İlk portun ekranı IMGUI (`OnGUI`) ile çiziliyor. Bu, Editor'de ve native player'da çalışan Unity çizimidir; HTML/WebView değildir. Ancak üretim kalitesinde Canvas/UI Toolkit veya dünya-space SpriteRenderer sahnesi değildir. URP 2D ışıklar ve kamera post-processing bu GUI çizimlerine otomatik etki etmez. Paket şu an ışıklı URP final sürümü olarak sunulmuyor.

### Önerilen üretim grafiği geçişi

1. Ayrı bir geliştirme kopyasında Universal Render Pipeline ve 2D Renderer kur.
2. Saha arka planını, blokları, diski, hedef ve halkaları `SpriteRenderer` objelerine taşı. Fizik koordinatlarını mantıkta tut; render transform'una dönüştür.
3. HUD, düğmeler, envanter ve menüleri Canvas'a taşı. Canvas Scaler'ı reference resolution 800×1050 ile ayarla; oda ekranında içerik düzenini responsive tut.
4. Sprite atlasını ayrı sprite'lara slice et. Sprite Editor rectangle'larını mevcut `crop` değerlerinden üret; atlas koordinatları bu portta 1280 referansı üzerinden normalleştirilir.
5. Oda içi objeleri SpriteRenderer ile sahneye taşı; Sorting Group veya Y-based sorting kullan. Halı en arkada kalır. Duvar posterleri farklı layer'da durur.
6. Ortam için düşük yoğunluklu global Light 2D, pencere için sıcak alan ışığı, ekranlar için küçük renkli ışıklar ekle.
7. Işık alacak sprite'larda Sprite-Lit materyal kullan. HUD yazıları ve numerik halkalar okunaklı kalmalı.
8. Pixel Perfect Camera kullan. Kaynak sprite PPU'larını tutarlı seç. Hareketli sprite'larda kamera/pixel snap ayarlarını birlikte test et.
9. Hafif bloom, sınırlı vignette ve çok düşük chromatic aberration ile 90'lar hissi ver. Fazla blur/bloom halkaları ve nişan çizgisini okunamaz yapmasın.
10. Satır temizlemede kısa ekran geri bildirimi, 150–250 ms block kırılma animasyonu, 300–500 ms pixel debris kullan. Parçacıkları havuzla; her patlamada objeleri yeniden oluşturma.
11. Golde 300–600 ms hedef reaksiyonu ve kısa ses akoru; ring geçişinde hızlı renk/ölçek tepkisi ekle. Mekanik state değişimini animasyon callback'lerine bağlama.
12. Oda satın alımında eşyayı otomatik spawn etme. Oyuncunun yerleştirmesini bekle; commit anında kısa highlight ve yumuşak yerleşim animasyonu uygula.

Bu ayarlar önerilen başlangıç noktalarıdır; uygulanmış URP scene asset'leri pakette yoktur. Mevcut UI portunu iyileştirmek ile native SpriteRenderer/URP renderer'ına geçmek ayrı işlerdir.

## 9. HTML'yi Unity içine gömmek istersek

Alternatif yöntem bir WebView bileşenidir. HTML ve scriptler yerel dosya olarak yüklenir, oyun web motorunda çalışır; Unity host uygulama olur. Unity standart paketinde her platform için hazır bir HTML WebView bileşeni varsayılmamalıdır; hedef platforma uygun eklenti gerekir.

Bu yöntem hızlı davranış eşleşmesi sağlar ama Unity'nin 2D ışık, SpriteRenderer, kamera post-processing ve platform giriş sistemini web oyununa doğrudan kazandırmaz. Kayıt köprüsü ve local-file izinleri ayrıca gerekir. Kullanıcı verisi ve iframe CSP'sini gevşetmeden tasarlanmalıdır. Bu pakette WebView entegrasyonu yapılmadı; `WebReference.html` yalnız referans dosyadır.

Bu proje için native C# yolunu seçmemizin nedeni, uzun vadede render ve mekanikleri ayrı geliştirebilmek.

## 10. Build alma

1. Editörde kırmızı derleme hatası olmadığından emin ol.
2. `Hockey Blast > Projeyi hazırla` ile sahnenin build listesine eklendiğini kontrol et.
3. `File > Build Profiles` aç.
4. Hedef platform için bir profile oluştur ve etkinleştir.
5. Mac için Apple Silicon veya Universal hedefi seç. Windows için Windows Standalone. Tarayıcı için Web profile.
6. İlgili platform modülü yüklü değilse Hub üzerinden ekle.
7. Build alırken çıktıyı kaynak projenin `Assets` klasörüne yazma. Ayrı `Builds/Mac`, `Builds/Windows`, `Builds/Web` klasörleri kullan.
8. Önce development build'de açılış, bütün ekranlar, save/load ve input'u kontrol et.

Bu bilgisayarda Mac, Windows ve WebGL playback engine klasörleri görüldü. Android/iOS modülleri doğrulanmadı. Mobil uyumluluk için bu IMGUI portuna dokunma input'u, safe-area, cihaz ekranı ve performans QA'sı eklenmelidir; paket mobil final ürün olarak test edilmedi.

Web build çift tıklanan `index.html` yerine HTTP/HTTPS üzerinden servis edilmelidir. Sunucunun Unity Web build için doğru sıkıştırma/MIME başlıklarını vermesi gerekir. Sites'a geçişte bu build, önceki tek HTML dosyasından farklı bir artefakttır.

## 11. Test çalıştırma

Unity'de menü: `Hockey Blast > 40 bölümü ve odayı doğrula`. Editor içindeki otomatik test görüntü/ses QA'sının yerine geçmez; tüm rotaları ve solver'ı kontrol eder. Test gerçek oyuncu kaydına jeton yazmaz.

Başarı log'u:

```text
UNITY_VERIFY_OK: 40 levels + economy + 9 furniture
```

Manuel Play Mode kontrolleri:

- Blok modunda seçme, döndürme, yerleştirme ve yanlış hamle reddi.
- Aynı bölümde iki farklı atış; yenilemede blokların korunması.
- Halkaları yanlış sırayla geçince gol reddi.
- Aynı bölüm tekrar kazanıldığında jeton gelmesi.
- Sonuç penceresinde aynı sonucu yeniden işleyerek jeton çoğalmaması.
- Odaya satın alınan eşyayı oyuncunun yerleştirmesi.
- Yön/boyut değiştirme, çakışma reddi, depo ve geri alma.
- Oyunu kapatıp yeniden açınca jetonlar ve oda düzeni.
- Farklı Game view aspect ratio'larında HUD ve tıklama hizası.

## 12. Lisans engeli ve gerçek durum

Batch Editor doğrulaması sırasında Unity Licensing Client IPC bağlantısı kurulamadı ve headless lisans yetkisi bulunamadı. Bu, kod derleme hatası olarak raporlanmadı; Unity Editor çalıştırma ortamı engelidir. Ücretli lisans satın alman gerektiği sonucunu çıkarmıyoruz. Hub'dan normal kullanıcı oturumu ile açmak ve kendi planına uygun lisansı kontrol etmek gerekir.

Lisans engeli yüzünden şu an Mac `.app`, Windows `.exe` veya WebGL build teslim edilmedi. Çalıştırılabilir kod, bölüm verileri, sahne, PNG varlıklar ve hazırlama/doğrulama araçları teslim edildi.

## 13. Resmî kaynaklar

- [Unity Hub — Managing licenses](https://docs.unity.com/en-us/hub/manage-license)
- [Unity 6 — 2D game development in URP](https://docs.unity.com/en-us/engine/6000.0/manual/unity2d/2d-urp)
- [Unity 6000.5 — JSON Serialization](https://docs.unity.com/en-us/engine/6000.5/manual/scripting/compilation-and-code-reload/script-serialization/json-serialization)
- [Unity 6000.5 — Application.persistentDataPath](https://docs.unity.com/en-us/engine/6000.5/script-reference/unityengine/application/persistentdatapath)
- [Unity — Create and manage build profiles](https://docs.unity.com/en-us/engine/6000.3/manual/building-and-publishing/build-settings/create-build-profile)
- [Unity 6000.5 — Web setting configurations](https://docs.unity.com/en-us/engine/6000.5/manual/platform-specific/webgl/building-distribution/web-optimization/web-setting-configurations)
