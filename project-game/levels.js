"use strict";

const upperDeck = 240;
const lowerDeck = 680;

const campaign = [
  { name: "İki İskele", pre: ["transfer"], post: ["bridge"], tip: "Halka üst yolu açar. Kıvılcım karşıdan yardım eder." },
  { name: "Kargo Kuyusu", pre: ["cargo"], post: ["ferry"], tip: "Üstteki mandal, alttaki boşluğa bir basamak indirir." },
  { name: "Ters Yöndeki Vinç", pre: ["lift"], post: ["crane"], reverse: true, tip: "Kilitli vinç için yukarıdaki basılı pedden güç alın." },
  { name: "Gölge Geçidi", pre: ["cargo", "transfer"], post: ["bridge", "ferry"], tip: "Kapakları, yükleri ve köprüyü doğru sırada kullanın." },
  { name: "Kırık Dişliler", pre: ["transfer", "lift"], post: ["crane"], tip: "Biriniz pedde kalırken diğeriniz hareketli sahanlığa binsin." },
  { name: "Fırtına Vardiyası", pre: ["pulse", "cargo"], post: ["ferry", "crane"], tip: "Kısa güç penceresinde iki çekişi de tamamlayın." },
  { name: "Çifte Hat", pre: ["lift", "pulse"], post: ["switchback", "bridge"], reverse: true, tip: "Üst mandalı açınca Halka bağlı makaraya geri dönsün." },
  { name: "Dönme Dolabın Altı", pre: ["cargo", "lift", "transfer"], post: ["span", "crane"], tip: "İki ayrı hareketli basamağı gererek uzun açıklığı kapatın." },
  { name: "Gece Seferi", pre: ["pulse", "counterlift", "cargo"], post: ["ferry", "span"], reverse: true, tip: "Hareketli asansörden zamanında ayrılın ve yükü karşı kıyıya taşıyın." },
  { name: "Son Makara", pre: ["relay", "counterlift", "pulse"], post: ["span", "switchback", "ferry"], tip: "Kargo, geri dönüş makarası, iki ray ve son feribot." },
];

function makeLevel(spec) {
  const level = { ...spec, platforms: [], gates: [], movers: [], hooks: [], levers: [], signs: [], rooms: [] };
  let x = 0;
  const top = upperDeck;
  const bottom = lowerDeck;
  const floor = (from, to, y) => level.platforms.push({ x: x + from, y, w: to - from, h: 85 });
  const ledge = (from, to, y) => level.platforms.push({ x: x + from, y, w: to - from, h: 21, accent: "copper" });
  const sign = (at, y, text) => level.signs.push({ x: x + at, y, text });
  const gate = (at, deck, signal, name) => level.gates.push({ x: x + at, y: deck - 460, w: 23, h: 460, signal, name });
  const lever = (id, at, y, label, mode = "latch", seconds = 0) =>
    level.levers.push({ id, x: x + at, y, label, mode, seconds });
  const mover = (id, at, y, w, stops, type, speed = 136) => {
    level.movers.push({
      id, x: x + at, y, w, h: type === "shutter" ? 190 : type === "crate" ? 51 : 22,
      stops: stops.map(([to, endY]) => ({ x: x + to, y: endY })),
      accent: "mint", type, speed,
    });
    return id;
  };
  const hook = (id, at, y, name, options = {}) =>
    level.hooks.push({ id, x: options.attached || options.on ? at : x + at, y, name, ...options });
  const drop = (id, signal) => level.movers.find(item => item.id === id).automatic = signal;

  function transfer(id, pulse = false, relay = false) {
    // Lower lane feeds the upper ferry. The high latch in turn releases the lower door.
    const length = relay ? 880 : 730;
    floor(0, 160, top);
    floor(550, length, top);
    floor(0, length, bottom);
    if (pulse) {
      ledge(79, 148, top - 146);
      lever(id + "power", 115, top - 146, "Güç · F", "timer", 4.6);
    }
    if (relay) {
      ledge(40, 118, top - 153);
      lever(id + "power", 79, top - 153, "Mandallı vinç · F");
      const weight = mover(id + "weight", 305, bottom - 190, 75, [[270, bottom - 58]], "crate");
      hook(weight, 111, bottom, "Karşı ağırlık", { signal: id + "power" });
    }
    const ferry = mover(id + "ferry", 477, top - 39, 114, [[327, top - 39]], "ferry");
    hook(ferry, relay ? 367 : 126, bottom, "Üst platform", {
      signal: relay ? id + "weight" : pulse ? id + "power" : undefined,
      window: pulse ? 84 : 110,
    });
    ledge(601, 683, top - 143);
    lever(id + "open", 647, top - 143, "Alt kapı · F");
    gate(length - 86, bottom, id + "open", "Üst mandal");
    if (relay) {
      const shutter = mover(id + "shutter", 779, bottom - 190, 27, [[779, bottom - 395]], "shutter");
      hook(shutter, 739, bottom, "İkinci perde", { signal: id + "open", window: 79 });
      gate(length - 46, top, shutter, "Alt perde");
    }
    sign(99, top - 52, "ÜST HAT");
    sign(130, bottom + 44, "ALT HAT");
    return length;
  }

  function cargo(id) {
    const length = 690;
    floor(0, length, top);
    floor(0, 163, bottom);
    floor(438, length, bottom);
    ledge(142, 250, top - 152);
    lever(id + "drop", 203, top - 152, "Kargoyu indir · F");
    const crate = mover(id + "crate", 265, bottom - 305, 110, [[259, bottom - 73]], "crate", 195);
    drop(crate, id + "drop");
    const shutter = mover(id + "shutter", 567, bottom - 190, 27, [[567, bottom - 397]], "shutter");
    hook(shutter, 505, bottom, "Ağır perde", { signal: crate, window: 69 });
    gate(532, top, shutter, "Alt perdeyi çek");
    sign(112, bottom + 42, "KARGO KUYUSU");
    return length;
  }

  function lift(id, counter) {
    const length = counter ? 870 : 725;
    floor(0, length, top);
    floor(0, 168, bottom);
    floor(counter ? 630 : 530, length, bottom);
    ledge(110, 231, top - 162);
    lever(id + "power", 171, top - 162, "Güç pedi", "hold");
    const car = mover(id + "car", 185, bottom - 9, 109,
      counter ? [[364, bottom - 103], [535, bottom - 51]] : [[417, bottom - 96]], "lift", 120);
    hook(car, 54, 0, "Asansör", { attached: true, signal: id + "power", window: 66, riders: 1 });
    if (counter) {
      const latch = mover(id + "latch", 560, bottom - 283, 25, [[609, bottom - 435]], "shutter");
      hook(latch, 52, 0, "Karşı kilit", { on: car, stage: 1, window: 52 });
      level.hooks.find(item => item.id === car).after = latch;
      gate(677, top, car, "İki kademeli vinç");
    } else {
      gate(490, top, car, "Alt asansör");
    }
    sign(105, bottom + 43, "YÜK ASANSÖRÜ");
    return length;
  }

  function shared(type, id) {
    const length = type === "switchback" ? 1370 : type === "span" ? 1300 : type === "crane" ? 1080 : 1020;
    floor(0, 396, bottom);
    const far = type === "switchback" ? 1117 : type === "span" ? 1085 : type === "crane" ? 894 : 820;
    floor(far, length, bottom);
    ledge(186, 295, bottom - 152);
    lever(id + "launch", 240, bottom - 152, "Ray kilidi · F");
    if (type === "switchback") {
      const first = mover(id + "first", 443, bottom + 14, 116, [[505, bottom - 38]], "lift", 140);
      const second = mover(id + "second", 678, bottom + 25, 122, [[722, bottom - 91]], "lift", 145);
      const last = mover(id + "last", 1063, bottom + 15, 114, [[891, bottom - 20]], "ferry", 146);
      hook(first, 346, bottom, "Çift makarayı kaldır", { signal: id + "launch", window: 86 });
      drop(second, first);
      hook(last, 57, 0, "Geri dönüş makarası", { on: first, signal: id + "return", window: 68 });
      ledge(780, 866, bottom - 246);
      lever(id + "return", 822, bottom - 246, "Geri dönüş mandalı · F");
      sign(560, bottom - 120, "İKİNCİ ÇEKİŞ BURADA");
      gate(far + 91, bottom, last, "Geri dönüş makarası");
    } else if (type === "bridge") {
      const bridge = mover(id + "bridge", 680, bottom - 29, 124, [[536, bottom - 29]], "ferry");
      hook(bridge, 346, bottom, "Köprü tahtası", { signal: id + "launch", window: 84 });
    } else if (type === "span") {
      const first = mover(id + "first", 603, bottom - 43, 115, [[515, bottom - 43]], "ferry");
      const second = mover(id + "second", 919, bottom - 40, 133, [[782, bottom - 40]], "ferry");
      hook(first, 347, bottom, "İlk ray", { signal: id + "launch", window: 83 });
      hook(second, 61, 0, "İkinci ray", { on: first, signal: first, window: 76 });
    } else {
      const stops = type === "crane" ? [[602, bottom - 52], [783, bottom - 35]] : [[720, bottom - 22]];
      const car = mover(id + "car", 419, bottom - 14, 117, stops, "ferry", 126);
      hook(car, 58, 0, type === "crane" ? "Vinç arabası" : "İki kişilik feribot", {
        attached: true, signal: id + "launch", window: 85, riders: 2,
        after: type === "crane" ? id + "mast" : undefined,
      });
      if (type === "crane") {
        ledge(638, 719, bottom - 230);
        lever(id + "mast", 685, bottom - 230, "Üst makara · F");
        gate(far + 88, bottom, car, "Vinç arabası");
      }
    }
    sign(340, bottom + 41, "ORTAK İSKELE");
    return length;
  }

  for (const [index, type] of spec.pre.entries()) {
    const id = "a" + index;
    const length = type === "cargo" ? cargo(id)
      : type === "lift" || type === "counterlift" ? lift(id, type === "counterlift")
      : transfer(id, type === "pulse", type === "relay");
    level.rooms.push({ x, length, type, id, split: true });
    x += length;
  }
  floor(0, 48, top);
  floor(0, 330, bottom);
  level.meeting = { x: x + 155, y: bottom, w: 330 };
  sign(166, bottom - 93, "BULUŞMA İSKELESİ");
  gate(303, bottom, "joined", "İki oyuncu");
  x += 330;
  for (const [index, type] of spec.post.entries()) {
    const id = "b" + index;
    const length = shared(type, id);
    level.rooms.push({ x, length, type, id });
    x += length;
  }

  floor(0, 260, bottom);
  level.exit = { x: x + 154, y: bottom };
  level.width = x + 260;
  level.spawns = [{ x: 43, y: top }, { x: 43, y: bottom }];
  level.direction = spec.reverse ? -1 : 1;
  if (spec.reverse) {
    const mirrorRect = object => { object.x = level.width - object.x - object.w; };
    [...level.platforms, ...level.gates, ...level.movers].forEach(mirrorRect);
    level.movers.forEach(item => item.stops.forEach(stop => { stop.x = level.width - stop.x - item.w; }));
    [...level.levers, ...level.signs, ...level.spawns, level.meeting, level.exit]
      .forEach(point => { point.x = level.width - point.x; });
    for (const item of level.hooks) {
      item.x = item.attached || item.on ? level.movers.find(body => body.id === (item.on ?? item.id)).w - item.x : level.width - item.x;
    }
  }
  return level;
}
