"use strict";

const chambers = [
  { name: "Bağlantı Odası", start: "link", modules: ["cargo"], hint: "Önce bağlantıları açın. Aktarım halkasından geçen yük, çıkış pedine iner." },
  { name: "Askıdaki Kasa", start: "drop", modules: ["ride"], hint: "Kıvılcım basamağı indirsin. Taşıyıcı ancak ikiniz de bindikten sonra kalkar." },
  { name: "Uzak Geçit", start: "link", modules: ["remote", "span"], side: -1, hint: "Halka perdeyi çeksin. Kıvılcım işaretli alıcıya dönüp Q ile geçidi açsın." },
  { name: "Açık Devre", start: "hold", modules: ["cargoHold", "ride"], hint: "Kıvılcım üst güç pedinde kalırken Halka kasayı aktarım halkasına çeksin." },
  { name: "Yükün İkinci Adresi", start: "drop", modules: ["redirect", "remote"], side: -1, hint: "Kasayı aktarın, karşıya geçin ve ikinci makaradan alıcıya çekin." },
  { name: "Salıncak İskelesi", start: "link", modules: ["swing", "crane"], hint: "Halka üst halkaya K ile tutunsun. Sağa sallanıp M ile bıraksın ve karşıdaki pedi açsın." },
  { name: "Geçici Bağlantı", start: "hold", remoteStart: true, modules: ["timed", "span"], side: -1, hint: "Kıvılcım üst peddeyken Halka K’yi tutsun. Ray gelince pedden Q ile iki geçidi açın. Buluşmadan sonra F kargoyu hazırlar, K süreyi başlatır." },
  { name: "Işık Yolu", start: "drop", modules: ["field", "redirect", "swing"], hint: "Kıvılcım projektörü açsın. Halka güç hücresini alıcıya çekince yürünebilir yol oluşur." },
  { name: "Yedek Devre", start: "hold", modules: ["crane", "reserve", "timed"], side: -1, hint: "Işık yolunun ikinci yarısı için Halka ara pedde kalsın. Kıvılcım karşısındaki konsolu açsın." },
  { name: "Pat Pat Finali", start: "drop", modules: ["burst", "swing", "field"], hint: "Kıvılcım Q ile atış balkonunu bağlasın. Halka H ile çatlak mühürleri patlatıp köprüyü açsın." },
].map((chamber, index) => ({ ...chamber, number: index + 1 }));

function buildChamber(config) {
  const level = {
    ...config, solids: [], movers: [], panels: [], sockets: [], links: [], pads: [], barriers: [],
    signs: [], rooms: [], targets: [], swings: [], fields: [],
    tools: {
      portal: config.number >= 3,
      swing: config.number >= 6,
      burst: config.number >= 10,
    },
  };
  const side = config.side ?? 1;
  const point = (x, z, y = 0) => ({ x, y, z: z * side });
  const deck = (x, z, w, d, y = 0, color = "floor") => {
    const solid = { ...point(x, z, y - 0.48), w, d, h: 0.48, color };
    level.solids.push(solid);
    return solid;
  };
  const barrier = (x, z, depth, signal, label) =>
    level.barriers.push({ ...point(x, z, -0.12), w: 0.32, d: depth, h: 2.54, signal, label });
  const panel = (id, x, z, y, label, mode = "latch", require) =>
    level.panels.push({ id, ...point(x, z, y), label, mode, require });
  const pad = (id, x, z, y, label, type = "either") =>
    level.pads.push({ id, ...point(x, z, y), label, type, radius: 0.88 });
  const socket = (id, x, z, y, label, options = {}) =>
    level.sockets.push({ id, ...point(x, z, y), label, ...options });
  const moving = (id, x, z, y, w, d, stops, options = {}) => {
    level.movers.push({
      id, ...point(x, z, y), w, d, h: 0.38, speed: 2.8, kind: "platform",
      stops: stops.map(([toX, toZ, toY]) => point(toX, toZ, toY)), ...options,
    });
    return id;
  };
  const link = (id, from, to, signal, color, type = "players") =>
    level.links.push({ id, from: point(...from), to: point(...to), signal, color, type });
  const sign = (x, z, y, label) => level.signs.push({ ...point(x, z, y), label });
  const target = (id, kind, x, z, y, label, require, perch) =>
    level.targets.push({ id, kind, ...point(x, z, y), label, require, perch });
  const field = (id, x, z, w, d, signal) =>
    level.fields.push({ id, ...point(x, z, -0.14), w, d, h: 0.14, signal });

  const a = -6.2;
  const b = 6.2;
  deck(2.5, a, 5, 4.2, 0, "amber");
  deck(2.5, b, 5, 4.2, 0, "mint");
  sign(1.6, a - 1.2, 0.25, "KIVILCIM");
  sign(1.6, b + 1.2, 0.25, "HALKA");
  if (config.start === "drop") {
    deck(8.6, a, 8.8, 4.2, 1.6, "amber");
    deck(12.45, b, 5.9, 4.2, 0, "mint");
    panel("drop", 6.15, a, 1.6, "Askı mandalı");
    moving("step", 7.2, b, 3.6, 2.65, 2.6, [[7.2, b, 0.05]], { automatic: "drop", speed: 3 });
    moving("screen", 12.6, b, -0.05, 0.32, 3.8, [[12.6, b, 3.5]], { h: 2.7, kind: "screen" });
    socket("screen", 10.65, b, 0, "Bağlantı perdesi", { require: "step" });
    link("A", [11.45, a, 1.6], [27, -2.1, 0], "screen", "orchid");
    link("B", [14.5, b, 0], [27, 2.1, 0], "screen", "cyan");
  } else {
    deck(13.05, a, 4.3, 4.2, 1.66, "amber");
    deck(10.07, b, 10.15, 4.2, 0, "mint");
    moving("upper", 12.75, a, 0.19, 2.7, 2.7, [[7.65, a + 0.35, 0.19]], { speed: 3.35 });
    if (config.start === "hold") {
      const powerDeck = deck(2.45, a - 2.28, 2.45, 2.1, 1.49, "amber");
      pad("power", 2.45, a - 2.27, 1.49, "Vinç güç pedi", "first");
      level.pads.at(-1).deck = powerDeck;
    }
    if (config.remoteStart) {
      target("links", "portal", 12.4, a - 1.3, 2.63, "A + B alıcısı", "upper");
      level.targets.at(-1).autoPad = "power";
    }
    socket("upper", 3.5, b, 0, "Üst hattı çek", { range: 2.15, require: config.start === "hold" ? "power" : undefined });
    panel("links", 12.4, a, 1.66, "Geçit bağlantısı", "latch", "upper");
    link("A", [14.48, a, 1.66], [27, -2.1, 0], "links", "orchid");
    link("B", [13.7, b, 0], [27, 2.1, 0], "links", "cyan");
  }

  deck(28.5, 0, 5.7, 8.4, 0, "meet");
  level.start = [point(1.6, a), point(1.6, b)];
  level.meet = { ...point(28.2, 0), w: 4.9, d: 8.1 };
  barrier(30.88, 0, 8.4, "joined", "Buluşma kilidi");
  sign(28.5, 0, 0.27, "BULUŞMA");

  let x = 31.3;
  let route = 0;
  for (const [index, type] of config.modules.entries()) {
    const id = "r" + index;
    const turn = (index % 2 ? -1 : 1);
    const origin = x;
    const z = route;
    const endZ = z + 1.2 * turn;
    deck(x + 2.25, z, 4.5, 8.4);
    if (type !== "swing") {
      deck(x + 2.16, z - 2.65 * turn, 2.4, 2.12, 1.61, "amber");
      if (type === "cargoHold") {
        pad(id + "power", x + 2.14, z - 2.65 * turn, 1.61, "Kargo güç pedi · Üzerinde kal", "first");
      } else {
        const label = type === "timed" ? "Zamanlı besleme"
          : type === "field" || type === "reserve" ? "Işık projektörü" : type === "burst" ? "Atış balkonu" : "Bağlantı konsolu";
        panel(id + "power", x + 2.14, z - 2.65 * turn, 1.61, label, type === "timed" ? "timer" : "latch");
      }
    }
    if (type === "remote") {
      deck(x + 12.2, endZ, 5, 8.4);
      const screen = moving(id + "mask", x + 5.58, z - 1.83 * turn, -0.05, 0.39, 4.58,
        [[x + 5.58, z - 1.83 * turn, 3.66]], { kind: "screen", h: 3.12, speed: 3.1 });
      socket(screen, x + 3.21, z + 1.65 * turn, 0, "Alıcının perdesini aç", { require: id + "power" });
      target(id + "portal", "portal", x + 10.35, z - 1.1 * turn, 1.02, "Uzak geçit alıcısı", screen);
      link(id + "Q", [x + 3.96, z + 0.05 * turn, 0], [x + 10.53, endZ + 0.63 * turn, 0], id + "portal", "orchid");
      barrier(x + 13.45, endZ, 9, id + "portal", "Uzak geçit kilidi");
      sign(x + 1.45, z, 0.22, "Q · GEÇİT ATICI");
      x += 14.7;
    } else if (type === "swing") {
      deck(x + 13.83, endZ, 4.85, 8.4);
      const launch = point(x + 4.1, z + 0.82 * turn);
      level.swings.push({
        id: id + "swing", ...point(x + 7.65, z + 0.82 * turn, 4.78),
        launch, rope: 5.07, shore: x + 11.405,
      });
      pad(id + "arrival", x + 12.87, endZ + 1.32 * turn, 0, "Halka'nın kıyı pedi", "secondLatch");
      link(id + "S", [x + 3.2, z - 1.65 * turn, 0], [x + 12.12, endZ - 0.83 * turn, 0],
        id + "arrival", "cyan");
      barrier(x + 15.18, endZ, 9, id + "arrival", "Salıncak hattı");
      sign(x + 2.7, z + 0.84 * turn, 0.18, "K · TUTUN  /  M · BIRAK");
      x += 16.255;
    } else if (type === "field" || type === "reserve") {
      const generatorZ = z + 2.48 * turn;
      const cell = moving(id + "cell", x + 1.02, generatorZ, 0.025, 0.85, 0.85,
        [[x + 3.98, generatorZ, 0.025]], { h: 0.82, kind: "crate", speed: 2.55 });
      socket(cell, x + 3.08, z + 1.09 * turn, 0, "Güç hücresini çek", { require: id + "power" });
      pad(id + "generator", x + 3.98, generatorZ, 0, "Yol projektörü", "cargo");
      const signal = id + "generator";
      field(id + "a", x + 6.53, z - 1.42 * turn, 4.38, 2.08, signal);
      field(id + "b", x + 8.1, z + 0.31 * turn, 1.24, 3.46, signal);
      const extension = type === "reserve" ? id + "reserve" : signal;
      if (type === "reserve") {
        pad(id + "relayPad", x + 8.1, z - 0.76 * turn, 0, "Halka · Ara güç pedi", "second");
        panel(extension, x + 8.1, z + 1.44 * turn, 0, "İkinci ışık yolu", "latch", id + "relayPad");
      }
      field(id + "c", x + 10.72, endZ + 0.77 * turn, 5.39, 2.06, extension);
      deck(x + 15.38, endZ, 5.03, 8.4);
      barrier(x + 16.16, endZ, 9, extension, "Projektör kilidi");
      sign(x + 0.9, z, 0.22, "IŞIK YOLU");
      x += 17.895;
    } else if (type === "burst") {
      deck(x + 7.62, z + 2.19 * turn, 2.6, 3.03, 0.91, "mint");
      deck(x + 14.21, endZ, 6.3, 8.4);
      target(id + "portal", "portal", x + 7.54, z + 2.1 * turn, 1.76, "Atış balkonu alıcısı", id + "power");
      // Leave room for the shooter to aim without standing in the next portal.
      link(id + "P", [x + 4.02, z + 0.98 * turn, 0], [x + 7.05, z + 1.97 * turn, 0.91], id + "portal", "orchid");
      const perch = { ...point(x + 7.62, z + 2.19 * turn, 0.91), w: 2.6, d: 3.03 };
      target(id + "sealA", "burst", x + 11.9, endZ + 1.03 * turn, 0.91, "Birinci çatlak mühür", id + "portal", perch);
      target(id + "sealB", "burst", x + 13.6, endZ - 1.39 * turn, 1.48, "İkinci çatlak mühür", id + "sealA", perch);
      link(id + "F", [x + 8.34, z + 2.94 * turn, 0.91], [x + 12.05, endZ, 0], id + "sealB", "cyan");
      barrier(x + 14.36, endZ, 9, id + "sealB", "Çatlak mühür kilidi");
      sign(x + 1.13, z, 0.22, "Q · BAĞLA  /  H · PATLAT");
      x += 17.36;
    } else if (["cargo", "cargoHold", "timed", "redirect"].includes(type)) {
      const redirected = type === "redirect";
      deck(x + 10.95, endZ, 5.7, 8.4);
      const receiverX = x + 10.55;
      const receiverZ = endZ + 2.45 * turn;
      const cargoGateX = x + 4.05;
      const cargoGateZ = z + 2.48 * turn;
      const secondX = x + 8.8;
      const secondZ = endZ - 1.9 * turn;
      moving(id + "cargo", x + 1.1, cargoGateZ, 0.025, 0.86, 0.86,
        [[cargoGateX, cargoGateZ, 0.025], ...(redirected ? [[receiverX, receiverZ, 0.025]] : [])],
        { h: 0.86, kind: "crate", speed: 2.65 });
      socket(id + "cargo", x + 3.2, z + 1.25 * turn, 0, "Yükü aktar", { require: id + "power", stage: 0 });
      link(id + "C", [cargoGateX, cargoGateZ, 0], [redirected ? secondX : receiverX, redirected ? secondZ : receiverZ, 0],
        id + "first", "orchid", id + "cargo");
      if (redirected) {
        socket(id + "cargo", secondX + 1.23, secondZ - 0.72 * turn, 0, "Alıcıya çek",
          { require: id + "delivered", stage: 1 });
      }
      pad(id + "receiver", receiverX, receiverZ, 0, "Yük alıcısı", "cargo");
      link(id + "G", [x + 3.88, z - 0.05 * turn, 0], [x + 8.79, endZ + 0.18 * turn, 0],
        redirected ? id + "delivered" : id + "receiver", "cyan");
      barrier(x + 11.7, endZ, 9, id + "receiver", "Yük kilidi");
      sign(x + 0.9, z, 0.22, "AKTARIM");
      x += 13.8;
    } else if (type === "span") {
      const first = moving(id + "one", x + 9.1, z - 1.5 * turn, 0.34, 2.43, 2.65,
        [[x + 6.3, z - 1.48 * turn, 0.34]]);
      const second = moving(id + "two", x + 12.7, z + 1.82 * turn, 0.19, 2.55, 2.62,
        [[x + 9.65, z + 0.53 * turn, 0.19]]);
      socket(first, x + 3.42, z + 1.05 * turn, 0, "İlk ray", { require: id + "power" });
      socket(second, 0, 0, 0, "İkinci ray", { on: first, require: first });
      deck(x + 14.3, endZ, 5.3, 8.4);
      barrier(x + 15.12, endZ, 9, second, "İki ray kilidi");
      sign(x + 0.9, z, 0.22, "ÇİFT RAY");
      x += 16.95;
    } else {
      const crane = type === "crane";
      const far = x + 13.35;
      const start = [x + 5.21, z + 0.38 * turn, 0.05];
      const finish = [x + 12.17, endZ + 0.28 * turn, 0.08];
      const stages = crane ? [[x + 8.85, z + 0.12 * turn, 0.32], finish] : [finish];
      const car = moving(id + "car", ...start, 2.65, 2.65, stages, { speed: 2.2 });
      socket(car, 0, 0, 0, "Taşıyıcı", { on: car, require: id + "power", after: crane ? id + "mast" : undefined, riders: 2, far });
      socket(car, x + 3.15, z + 2.85 * turn, 0, "Taşıyıcıyı geri çağır", { recall: true });
      if (crane) {
        deck(x + 8.95, z - 2.85 * turn, 2.36, 2.28, 1.94, "amber");
        panel(id + "mast", x + 8.95, z - 2.85 * turn, 1.94, "Ara istasyon");
      }
      deck(far + 1.9, endZ, 3.8, 8.4);
      barrier(far + 1.8, endZ, 9, car, "Taşıyıcı kilidi");
      sign(x + 0.9, z, 0.22, crane ? "ARA İSTASYON" : "TAŞIYICI");
      x += 17.15;
    }
    level.rooms.push({
      id, type, origin, z: z * side, turn: turn * side, end: x, endZ: endZ * side,
      entry: point(origin + 0.62, z),
    });
    // The annex changes depth from chamber to chamber, giving the route a visible bend.
    route = endZ;
  }
  deck(x + 2.4, route, 4.8, 8.4, 0, "meet");
  level.exit = { ...point(x + 2.78, route), w: 2.5, d: 4.2 };
  level.bounds = { minX: -1, maxX: x + 5.5, minZ: -11.8, maxZ: 11.8 };
  return level;
}

if (typeof module === "object") module.exports = { chambers, buildChamber };
