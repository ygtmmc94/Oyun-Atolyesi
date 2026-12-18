# ASTRAL — Combat v2

Oyunu `index.html` üzerinden bir statik sunucuda açın. Tek dosyalık ASTRAL.html ayrıca dağıtılır.

Üç düşman, düşman başına üç hamle; üç ücretsiz kart değişimi. Oyuncu 110 can ve 16 altınla başlar.
- Kül Gözcüsü: 240 can, 12 saldırı, 0 zırh; Yıldız zayıflığı.
- Prizma Avcısı: 1000 can, 20 saldırı, 16 zırh; Kristal zayıflığı.
- Hiçlik Hükümdarı: 2600 can, 29 saldırı, 28 zırh; Kuyruklu zayıflığı.
- Son hamlede düşman saldırısı +8. Yenilen düşman karşı saldırmaz.
- Ay: kart başına 8 anlık kalkan; Kuyruklu: 5 yanık; Kristal: 1 altın.
- Kart yükseltmesi +8 fiş, en fazla 3 seviye. Altın bedeli 3/5/7 veya 1 hamle. Hamleyle güçlenmek düşman saldırısını tetikler ve son hamleye izin verilmez.
- Her raund yeniden karışan 52 kart; ilk elde en az bir Çift ve iki farklı tür. Kalan çekimler rastgele, o raundda tekrarsız.
- Kalıcı yükseltmeler kart kimliğine bağlıdır; can, altın ve tılsımlar da raundlar arasında taşınır.
- Yeni sistem ayrı `astral-combat-v2` kayıt anahtarı kullanır. Önceki oyunun `astral-save-v1` kaydı korunur.

`node verify-combat.cjs` çatışma kurallarını ve eğitim izolasyonunu kontrol eder.
`node balance-check.cjs` 100 otomatik stratejik oyunun sonuçlarını verir. Bu bot tüm 1–5 kart alt kümelerini tarar; insan oyuncu kazanma oranını temsil etmez.
