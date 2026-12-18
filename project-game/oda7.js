"use strict";

// Each yield is one physics step of held keys. Only play3d.js advances the game.
function* roomSevenKeys(game, show) {
  const [bee, crab] = game.pilots;
  const [cargo, span] = game.level.rooms;
  const wait = function* (ticks, ...keys) {
    for (let i = 0; i < ticks; i++) yield keys;
  };
  const steer = (pilot, x, z) => {
    const dx = x - pilot.x, dz = z - pilot.z;
    const distance = Math.hypot(dx, dz);
    const keys = [];
    if (distance > 0.14) {
      if (Math.abs(dx) > 0.385 * distance)
        keys.push(pilot.index ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : (dx > 0 ? "KeyD" : "KeyA"));
      if (Math.abs(dz) > 0.385 * distance)
        keys.push(pilot.index ? (dz > 0 ? "ArrowDown" : "ArrowUp") : (dz > 0 ? "KeyS" : "KeyW"));
    }
    return keys;
  };
  function* until(check, keys, limit = 360) {
    for (let tick = 0; !check(); tick++) {
      if (tick >= limit || game.events.some(event => event.type === "fall")) throw Error("Hedefe ulaşılamadı");
      yield keys(tick);
    }
  }
  function* walk(p, x, z, settle = 20) {
    yield* until(() => Math.hypot(x - p.x, z - p.z) <= 0.16, () => steer(p, x, z));
    yield* wait(settle);
  }
  function* jump(p, x, z, double = false, delay = 0) {
    let started = false;
    yield* until(() => started && p.grounded, tick => {
      started = true;
      const keys = tick < delay ? [] : steer(p, x, z);
      if (!tick || (double && tick === 39)) keys.push(p.index ? "KeyM" : "Space");
      return keys;
    }, 180);
    yield* wait(22);
  }
  function* pull(id) {
    yield* until(() => game.active(id), () => ["KeyK"]);
    yield* wait(40);
  }
  function* enter(p, id) {
    const gate = game.level.links.find(link => link.id === id);
    yield* until(() => p.transfer > 0, () => {
      const keys = steer(p, gate.from.x, gate.from.z);
      if (id === "B" && gate.from.x - p.x < 2.6) keys.push("KeyE");
      return keys;
    });
    yield* wait(60);
  }
  function* consoleAt(room) {
    const panel = game.level.panels.find(item => item.id === room.id + "power");
    yield* walk(bee, room.entry.x, panel.z);
    yield* jump(bee, panel.x, panel.z, true, 47);
    yield* wait(18, "KeyF");
    yield* wait(36);
  }
  function* approach(room) {
    yield* walk(bee, room.entry.x, room.z);
    yield* walk(crab, room.entry.x, room.z + 0.9 * room.turn);
    const socket = game.level.sockets.find(item => item.id.startsWith(room.id));
    yield* walk(crab, socket.x, socket.z);
  }

  show("1 / 6   Kıvılcım üst güç pedine çift zıplıyor.");
  yield* wait(120);
  const pad = game.level.pads.find(item => item.id === "power");
  yield* walk(bee, pad.x, bee.z);
  yield* jump(bee, pad.x, pad.z, true, 44);
  show("2 / 6   Halka K’yi tutup rayı çekiyor. Kıvılcım pedde kalıyor.");
  yield* wait(38);
  yield* pull("upper");
  show("3 / 6   Kıvılcım Q ile A ve B geçitlerini açıyor.");
  yield* wait(36);
  yield* wait(14, "KeyQ");
  yield* until(() => game.active("links"), () => []);
  yield* wait(55);
  show("3 / 6   Halka B girişine yaklaşırken E’yi basılı tutuyor.");
  yield* enter(crab, "B");
  show("3 / 6   Kıvılcım raydan atlayıp A halkasına yürüyerek geçiyor.");
  yield* walk(bee, pad.x, 5.85, 80);
  yield* walk(bee, 4.62, 5.85);
  yield* jump(bee, 7.2, 5.85);
  yield* walk(bee, 8.57, 5.85);
  yield* jump(bee, 11.53, 6.2, true);
  yield* enter(bee, "A");
  show("4 / 6   Buluştular. Halka makaraya, Kıvılcım zamanlı konsola gidiyor.");
  yield* wait(60);
  yield* approach(cargo);
  yield* consoleAt(cargo);
  show("4 / 6   F ile güç hazır. K çekişi başlatıyor, kasa yük geçidine giriyor.");
  yield* wait(44);
  yield* pull("r0delivered");
  show("4 / 6   Kasa alıcıda. İkisi de yeşil oyuncu geçidinden geçiyor.");
  yield* walk(bee, cargo.origin + 2.14, cargo.z, 85);
  for (const p of [bee, crab]) yield* enter(p, "r0G");
  for (const p of [bee, crab]) yield* walk(p, cargo.end - 0.24, cargo.endZ);
  show("5 / 6   Çift ray için önce üst konsolda F, sonra ilk makarada K.");
  yield* approach(span);
  yield* consoleAt(span);
  yield* pull("r1one");
  const x = span.origin, z = span.z;
  yield* walk(bee, x + 2.14, z, 85);
  show("5 / 6   İkinci makara hareketli platformun üzerinde.");
  for (const p of [bee, crab]) {
    yield* walk(p, x + 4.18, z - 1.48);
    yield* jump(p, x + 6.2, z - 1.48);
  }
  yield* pull("r1two");
  show("6 / 6   İki ray da hazır. İkisi de çıkışa ulaşmalı.");
  for (const p of [bee, crab]) {
    yield* walk(p, x + 7.1, z - 0.52);
    yield* jump(p, x + 9.22, z + 0.53);
    yield* walk(p, x + 10.55, z + 0.64);
    yield* jump(p, x + 12.58, span.endZ);
    yield* walk(p, span.end - 0.24, span.endZ);
  }
  for (const p of [bee, crab]) yield* walk(p, game.level.exit.x, game.level.exit.z + (p.index ? 0.58 : -0.58));
}
