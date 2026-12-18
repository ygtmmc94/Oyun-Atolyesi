# Oyun Atölyesi

Tarayıcı, mobil ve Unity için geliştirdiğim oyunların kaynak dosyaları, çizimleri, sesleri ve oynanabilir prototipleri.

![İki Uç — Gelgit Panayırı](project-game/assets/gelgit-panayiri.jpg)

## Oyunlar

| Proje | Tarayıcıda açılacak klasör | Ek kaynaklar |
| --- | --- | --- |
| Rün Savaşları ve Matematik Koşusu | [Web oyunu](run-savaslari/dist/) | [Android](run-savaslari/android/) · [iOS](run-savaslari/ios/) |
| ChesSouls · Sekiz Karelik Lanet | [Gotik satranç](chessouls/kul-gambiti/dist/) | [iOS](chessouls/ios/) · [Görsel ve efekt kredileri](chessouls/kul-gambiti/dist/assets/CREDITS.txt) |
| Hockey Blast | [Bulmaca](hockey-blast/) | [Unity projesi](hockey-blast/unity/) · [Çizimler](hockey-blast/art/) |
| ASTRAL · Yıldız Destesi | [Kart oyunu](astral/) | [Savaş sistemi](astral/COMBAT-README.md) |
| İki Uç · Gelgit Panayırı | [Macera](project-game/) | [Testler](project-game/tests/) |
| Ağ Kenti · Serbest Düşüş | [3B parkur](project-game/ag-kenti/) | [Three.js lisansı](project-game/ag-kenti/LICENSE) |
| Aramızda Bir Çizgi | [İki kişilik macera](project-game/hayal/) | |
| Gizli Hasat | [Oyun](gizli-hasat/) | |
| Rün Koşusu | [İlk prototip](run-kosusu/) | |
| Mistik Rün Koşusu | [Kadim Ayin](mistik-run-kosusu/) | [Runner Wizard sürümü](runner-wizard/) |

## Bilgisayarda oyna

Depoyu indirip kök dizininde aşağıdaki komutu çalıştır. Tarayıcıda [yerel oyun klasörlerini](http://127.0.0.1:8080/) açıp tablodaki dizinlerden birine git.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

## Mobil projeler

Rün Savaşları için Node.js ve `@napi-rs/canvas` gerekir. `run-savaslari` içinde `node build-mobile.cjs` çalıştır. Ardından platforma göre `node scripts/android-sync.cjs` veya `node scripts/ios-sync.cjs` ile web kaynaklarını eşitle. ChesSouls için `python3 chessouls/ios/sync-game.py` çalıştır. Cihaza yüklerken kendi geliştirici hesabını ve imzalama ayarlarını kullan.

## Görseller

<img src="project-game/ag-kenti/oynanis.png" alt="Ağ Kenti oynanış" width="48%"> <img src="hockey-blast/art/arcade-rink-v2.webp" alt="Hockey Blast oyun alanı" width="48%">

Üçüncü taraf kütüphane ve efektlerin lisansları proje dizinlerinde yer alır.
