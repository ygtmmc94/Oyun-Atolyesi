"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { chambers, buildChamber } = require("../chambers.js");
const { ChamberWorld } = require("../world3d.js");
const blank = () => ({ x: 0, z: 0, jump: false, action: false });

function keyboardPlayer() {
  const elements = new Map();
  const handlers = new Map();
  const down = new Set();
  let runFrame;
  let now = 0;
  const create = () => ({
    getContext: () => null, setAttribute() {}, addEventListener() {}, replaceChildren() {}, append() {},
  });
  const page = vm.createContext({
    console,
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, create());
        return elements.get(id);
      },
      createElement: create,
    },
    window: { addEventListener(name, handler) { handlers.set(name, handler); } },
    localStorage: { getItem: () => null, setItem() {} },
    performance: { now: () => now },
    requestAnimationFrame(callback) { runFrame = callback; },
  });
  for (const file of ["chambers.js", "world3d.js", "render3d.js", "oda7.js", "play3d.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), page, { filename: file });
  }
  const press = (type, code) => handlers.get(type)({ code, preventDefault() {} });
  const bindings = [
    [["KeyD", "KeyA", "KeyS", "KeyW"], ["Space", "KeyF", "KeyQ", null]],
    [["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"], ["KeyM", "KeyK", null, "KeyH"]],
  ];
  return {
    load(index) {
      for (const code of down) press("keyup", code);
      down.clear();
      return vm.runInContext("load3D(" + index + "); world", page);
    },
    tick(input) {
      const next = new Set();
      for (const [index, { x, z, jump, action, portal, burst }] of input.entries()) {
        const [directions, skills] = bindings[index];
        [x > 0, x < 0, z > 0, z < 0].forEach((held, i) => { if (held) next.add(directions[i]); });
        [jump, action, portal, burst].forEach((held, i) => { if (held && skills[i]) next.add(skills[i]); });
      }
      for (const code of down) {
        if (!next.has(code)) {
          press("keyup", code);
          down.delete(code);
        }
      }
      for (const code of next) {
        if (!down.has(code)) {
          press("keydown", code);
          down.add(code);
        }
      }
      now += 1000 / 120 + 0.00001;
      runFrame(now);
    },
    checkpoint() {
      press("keydown", "KeyT");
      press("keyup", "KeyT");
      down.clear();
    },
  };
}

const keyboard = keyboardPlayer();

function run(index, alternate = false) {
  const world = alternate ? keyboard.load(index) : new ChamberWorld(buildChamber(chambers[index]));
  const pilot = i => world.pilots[i];
  const buttons = [blank(), blank()];
  let stage = "spawn";
  let falls = 0;
  const trace = () => stage + " · " + world.pilots.map(p =>
    [p.x, p.y, p.z].map(n => n.toFixed(2)).join(",")).join(" / ");
  function advance(ticks = 1) {
    while (ticks--) {
      if (alternate) keyboard.tick(buttons);
      else world.tick(buttons);
      for (const event of world.events) if (event.type === "fall") falls++;
      buttons.forEach(input => { input.jump = false; });
      buttons[0].action = false;
      buttons[0].portal = false;
      buttons[1].burst = false;
    }
  }
  function aim(i, x, z) {
    const dx = x - pilot(i).x;
    const dz = z - pilot(i).z;
    const length = Math.hypot(dx, dz);
    buttons[i].x = length > 0.13 && Math.abs(dx / length) > 0.385 ? Math.sign(dx) : 0;
    buttons[i].z = length > 0.13 && Math.abs(dz / length) > 0.385 ? Math.sign(dz) : 0;
  }
  function stop(i, settle = 18) {
    buttons[i].x = buttons[i].z = 0;
    advance(settle);
  }
  function go(i, x, z, options = {}) {
    let limit = options.limit ?? 350;
    while (!world.won && limit-- && Math.hypot(pilot(i).x - x, pilot(i).z - z) > 0.16) {
      aim(i, x, z);
      advance();
      if (options.transfer && pilot(i).transfer > 0.3) break;
    }
    stop(i, options.settle ?? 18);
    assert(world.won || options.transfer || Math.hypot(pilot(i).x - x, pilot(i).z - z) < 0.38,
      "Walk to " + [x, z] + " · " + trace());
  }
  function hop(i, x, z, y, { double = false, delay = 0 } = {}) {
    assert(pilot(i).grounded, "Jump start · " + trace());
    if (!delay) aim(i, x, z);
    buttons[i].jump = true;
    for (let frame = 0; frame < 175; frame++) {
      if (frame >= delay) aim(i, x, z);
      if (double && frame === 39) buttons[i].jump = true;
      advance();
      if (frame > 18 && pilot(i).grounded) break;
    }
    stop(i);
    assert(pilot(i).grounded && Math.abs(pilot(i).y - y) < 0.05,
      "Land at elevation " + y + " toward " + [x, z] + " · " + trace());
  }
  function operate(id) {
    const panel = world.level.panels.find(item => item.id === id);
    go(0, panel.x, panel.z);
    buttons[0].action = true;
    advance();
    assert(world.active(id), "Panel " + id + " · " + trace());
  }
  function pull(id, goal = 1, timeout = 850) {
    const body = world.movers.get(id);
    buttons[1].action = true;
    for (let t = 0; t < timeout && body.stage !== goal; t++) advance();
    buttons[1].action = false;
    advance(5);
    assert.equal(body.stage, goal, "Pull " + id + " · " + trace());
  }
  function there(i, link) {
    go(i, link.from.x, link.from.z, { transfer: true });
    assert(Math.hypot(pilot(i).x - link.to.x, pilot(i).z - link.to.z) < 0.32,
      "Transfer " + link.id + " · " + trace());
    advance(15);
  }

  function shoot(i, kind, targetId) {
    buttons[i].x = 1;
    advance(3);
    buttons[i].x = 0;
    assert.equal(world.shotTarget(kind)?.id, targetId, "Aim " + targetId + " · " + trace());
    buttons[i][kind] = true;
    advance(105);
    assert(world.active(targetId), "Hit " + targetId + " · " + trace());
  }

  const side = world.level.side ?? 1;
  const a = -6.2 * side;
  const b = 6.2 * side;
  advance(12);
  stage = chambers[index].start;
  if (stage === "drop") {
    go(0, 3.52, a);
    hop(0, 5.55, a, 1.6, { double: true, delay: 45 });
    operate("drop");
    advance(180);
    go(1, 4.62, b);
    hop(1, 6.82, b, 0.43);
    go(1, 7.9, b);
    hop(1, 10.3, b, 0);
    go(1, 10.65, b);
    pull("screen");
  } else {
    go(1, 3.5, b);
    if (stage === "hold") {
      go(0, 2.45, a + 0.0);
      hop(0, 2.45, a - side * 2.27, 1.49, { double: true, delay: 45 });
    }
    pull("upper");
    if (stage === "hold") go(0, 2.45, a + side * 0.38, { settle: 80 });
    go(0, 4.62, a + side * 0.35);
    hop(0, 7.2, a + side * 0.35, 0.57);
    go(0, 8.57, a + side * 0.35);
    hop(0, 11.53, a, 1.66, { double: true });
    operate("links");
  }

  stage = "Arrival through separate gates";
  const first = alternate ? 0 : 1;
  const portals = ["A", "B"].map(id => world.level.links.find(link => link.id === id));
  there(first, portals[first]);
  assert(world.arrived[first] && !world.joined, trace());
  go(first, 29.3, first === 0 ? -2.3 : 2.3);
  there(1 - first, portals[1 - first]);
  assert(world.joined && world.arrived.every(Boolean), trace());

  for (const room of world.level.rooms) {
    const { origin: x, z, turn, endZ, type, id } = room;
    stage = type + " / " + id;
    go(0, x + 0.62, z);
    go(1, x + 0.62, z + 0.9 * turn);
    assert.equal(world.checkpoint.room, Number(id.slice(1)), "Correct shared checkpoint · " + trace());
    if (alternate) {
      keyboard.checkpoint();
      advance(8);
      assert(world.joined && pilot(0).grounded && pilot(1).grounded);
    }
    const control = world.level.panels.find(item => item.id === id + "power");
    const hold = type === "cargoHold" && world.level.pads.find(item => item.id === id + "power");
    const socket = world.level.sockets.find(item => item.id.startsWith(id) && !item.recall);
    const cargo = ["cargo", "cargoHold", "timed", "redirect"].includes(type);
    const field = ["field", "reserve"].includes(type);
    if (cargo || field || ["span", "remote"].includes(type)) {
      go(1, socket.x, socket.z);
      assert.equal(world.socketStatus(socket), "locked");
    }
    const station = control || hold;
    if (station) {
      go(0, x + 0.58, station.z);
      hop(0, station.x, station.z, station.y, { double: true, delay: 49 });
    }
    if (control) operate(id + "power");

    if (type === "remote") {
      assert(!world.active(id + "portal") && !world.shotTarget("portal"));
      pull(id + "mask");
      shoot(0, "portal", id + "portal");
      go(0, x + 2.14, z, { settle: 85 });
      const link = world.level.links.find(item => item.id === id + "Q");
      for (const i of [0, 1]) there(i, link);
    } else if (type === "swing") {
      const anchor = world.level.swings.find(item => item.id === id + "swing");
      go(1, anchor.launch.x - 0.07, anchor.launch.z);
      buttons[1].action = true;
      buttons[1].x = 1;
      for (let t = 0; t < 220 && (!world.swing || world.swing.angle < 0.78); t++) advance();
      assert(world.swing?.angle >= 0.78, "Swing forward · " + trace());
      if (index === 7) buttons[1].action = false;
      else buttons[1].jump = true;
      advance();
      buttons[1].action = false;
      assert(!world.swing && pilot(1).momentum > 0);
      for (let frame = 0; frame < 100 && !pilot(1).grounded; frame++) {
        aim(1, x + 13.32, anchor.z);
        advance();
      }
      stop(1);
      assert(pilot(1).grounded && pilot(1).x > anchor.shore, "Swing to the far shore · " + trace());
      const pad = world.level.pads.find(item => item.id === id + "arrival");
      go(1, pad.x, pad.z);
      assert(world.active(id + "arrival"));
      there(0, world.level.links.find(item => item.id === id + "S"));
    } else if (field) {
      assert(!world.active(id + "generator"));
      const fieldPieces = world.level.fields.filter(item => item.id.startsWith(id));
      assert(fieldPieces.every(piece => !world.solids.includes(piece)));
      pull(id + "cell");
      assert(world.active(id + "generator"));
      for (const piece of fieldPieces) {
        assert.equal(world.solids.includes(piece), type !== "reserve" || !piece.id.endsWith("c"));
      }
      go(0, x + 2.14, z, { settle: 85 });
      if (type === "reserve") {
        const relay = world.level.panels.find(item => item.id === id + "reserve");
        const pedal = world.level.pads.find(item => item.id === id + "relayPad");
        go(0, x + 3.8, z - 1.42 * turn);
        go(0, x + 8.1, z - 1.42 * turn);
        go(0, relay.x, relay.z);
        buttons[0].action = true;
        advance();
        assert(!world.active(relay.id), "Intermediate console needs Halka on the pedal");
        go(1, x + 3.8, z - 1.42 * turn);
        go(1, x + 8.1, z - 1.42 * turn);
        go(1, pedal.x, pedal.z);
        assert(world.active(pedal.id));
        operate(relay.id);
        assert(fieldPieces.every(piece => world.solids.includes(piece)));
        for (const i of [0, 1]) {
          go(i, x + 8.1, endZ + 0.36 * turn);
          go(i, x + 13.3, endZ + 0.59 * turn);
        }
      } else {
        for (const i of [0, 1]) {
          go(i, x + 3.8, z - 1.42 * turn);
          go(i, x + 8.1, z - 1.42 * turn);
          go(i, x + 8.1, endZ + 0.36 * turn);
          go(i, x + 13.3, endZ + 0.59 * turn);
        }
      }
    } else if (type === "burst") {
      shoot(0, "portal", id + "portal");
      buttons[1].x = 1;
      advance(3);
      buttons[1].x = 0;
      assert.equal(world.shotTarget("burst"), undefined, "Cannot bypass the firing balcony");
      go(0, x + 2.14, z, { settle: 85 });
      const balcony = world.level.links.find(item => item.id === id + "P");
      for (const i of [0, 1]) there(i, balcony);
      assert(!world.active(id + "sealB"));
      shoot(1, "burst", id + "sealA");
      shoot(1, "burst", id + "sealB");
      const exit = world.level.links.find(item => item.id === id + "F");
      for (const i of [0, 1]) there(i, exit);
    } else if (cargo) {
      if (hold) {
        const body = world.movers.get(id + "cargo");
        buttons[1].action = true;
        advance(36);
        assert(body.x > x + 1.45);
        go(0, x + 3.17, hold.z);
        const pausedX = body.x;
        advance(40);
        assert(!world.active(hold.id) && body.x === pausedX && body.stage === 0,
          "Leaving the pressure pad must pause cargo without undoing progress");
        go(0, hold.x, hold.z);
        assert(world.active(hold.id));
      }
      if (type === "timed") {
        const body = world.movers.get(id + "cargo");
        advance(720);
        assert.equal(world.flags.get(id + "power"), "armed", "Moving to the winch must not spend the timer");
        assert(!world.active(id + "delivered"), "Arming F alone cannot open the transfer gate");
        buttons[1].action = true;
        advance(46);
        buttons[1].action = false;
        assert(body.x > x + 1.6 && body.stage === 0, trace());
        advance(520);
        const stoppedAt = body.x;
        assert(!world.active(id + "power"));
        buttons[1].action = true;
        advance(29);
        buttons[1].action = false;
        assert.equal(body.x, stoppedAt);
        operate(id + "power");
      }
      pull(id + "cargo");
      assert(world.active(id + "delivered"), trace());
      go(0, x + 2.14, z, { settle: 85 });
      const link = world.level.links.find(item => item.id === id + "G");
      there(0, link);
      there(1, link);
      if (type === "redirect") {
        assert(!world.active(id + "receiver"));
        const follow = world.level.sockets.find(item => item.id === id + "cargo" && item.stage === 1);
        go(1, follow.x, follow.z);
        pull(id + "cargo", 2);
      }
      assert(world.active(id + "receiver"), trace());
    } else if (type === "span") {
      if (index === 6 && alternate) {
        buttons[1].action = true;
        advance(250);
        assert.equal(world.movers.get(id + "one").stage, 1);
      } else {
        pull(id + "one");
      }
      go(0, x + 2.14, z, { settle: 85 });
      for (const i of [0, 1]) {
        go(i, x + 4.18, z - 1.48 * turn);
        hop(i, x + 6.2, z - 1.48 * turn, 0.72);
      }
      pull(id + "two");
      for (const i of [0, 1]) {
        go(i, x + 7.1, z - 0.52 * turn);
        hop(i, x + 9.22, z + 0.53 * turn, 0.57);
        go(i, x + 10.55, z + 0.64 * turn);
        hop(i, x + 12.58, endZ, 0);
      }
    } else {
      go(0, x + 2.14, z, { settle: 85 });
      const car = world.movers.get(id + "car");
      for (const i of [1, 0]) {
        go(i, x + 3.48, car.z);
        hop(i, x + 5.26, car.z, 0.43);
        if (i === 1) assert.equal(world.socketStatus(socket), "riders");
      }
      if (index === 1 && type === "ride") {
        const departure = world.level.movers.find(item => item.id === car.id);
        buttons[1].action = true;
        advance(77);
        buttons[1].action = false;
        assert(car.x > departure.x + 0.75 && car.stage === 0);
        for (const i of [0, 1]) hop(i, x + 3.73, car.z, 0);
        const returnSocket = world.level.sockets.find(item => item.id === car.id && item.recall);
        go(1, returnSocket.x, returnSocket.z);
        buttons[1].action = true;
        advance(170);
        buttons[1].action = false;
        assert.equal(car.x, departure.x);
        assert.equal(car.z, departure.z);
        for (const i of [1, 0]) {
          go(i, x + 3.48, car.z);
          hop(i, x + 5.26, car.z, 0.43);
        }
      }
      pull(car.id);
      if (type === "crane") {
        assert.equal(world.socketStatus(socket), "locked");
        const mast = world.level.panels.find(item => item.id === id + "mast");
        hop(0, mast.x, mast.z, mast.y, { double: true, delay: 35 });
        operate(mast.id);
        hop(0, car.x, car.z, 0.70);
        pull(car.id, 2);
      }
      for (const i of [0, 1]) go(i, x + 14.1, endZ, { settle: 70 });
    }
    for (const i of [0, 1]) go(i, room.end - 0.24, endZ);
  }

  stage = "Exit";
  go(0, world.level.exit.x, world.level.exit.z - 0.58);
  assert(!world.won, trace());
  go(1, world.level.exit.x, world.level.exit.z + 0.58);
  assert(world.won, trace());
  assert.equal(falls, 0, "Verified route should not need a reset · " + trace());
  return world;
}

for (const [index, chamber] of chambers.entries()) {
  run(index);
  run(index, true);
  console.log(String(index + 1).padStart(2, "0") + " " + chamber.name + " · both arrivals and checkpoint replay passed");
}

// Exercise a checkpoint captured after the faster pilot activates the next room early.
{
  const level = buildChamber(chambers[0]);
  const room = level.rooms[0];
  const world = new ChamberWorld({
    ...level,
    start: [{ ...room.entry, z: -0.6 }, { ...room.entry, z: 0.6 }],
  });
  world.joined = true;
  world.flags.set("r0power", true);
  const cargo = world.movers.get("r0cargo");
  cargo.x += 0.45;
  world.tick([blank(), blank()]);
  assert.equal(world.checkpoint.room, 0);
  assert(world.active("r0power"));
  world.restore();
  assert(world.joined && world.arrived.every(Boolean));
  assert(!world.active("r0power"));
  assert.equal(cargo.x, level.movers.find(item => item.id === cargo.id).x);
  const [spark, crab] = world.pilots;
  assert(spark.grounded && spark.support, "Checkpoint restores a grounded player immediately");
  assert(world.forecastLanding({ ...spark, grounded: false, y: spark.y + 0.2 })?.safe);
  crab.x = room.origin + 6.8;
  crab.y = -2.9;
  crab.grounded = false;
  assert.equal(world.forecastLanding(crab)?.safe, false);
  for (let frame = 0; frame < 120; frame++) {
    world.tick([blank(), blank()]);
    if (world.events.some(event => event.type === "fall")) break;
  }
  assert(world.events.some(event => event.type === "fall"));
  assert(world.joined && world.pilots.every(pilot => pilot.x === room.entry.x));
  console.log("Asynchronous rendezvous, unused-room checkpoint, fall recovery, timed relay, and carrier recall passed.");
}

// Press early, lose contact briefly, finish without accidentally selecting the recall eye.
{
  const level = buildChamber(chambers[0]);
  const world = new ChamberWorld({
    ...level,
    links: [],
    sockets: [
      { id: "short", x: 2.5, z: 6.2, y: 0, label: "Rail", require: "armed" },
      { id: "short", x: 2.5, z: 6.2, y: 0, label: "Recall", recall: true },
    ],
    movers: [{
      id: "short", x: 4.4, z: 0, y: 0, w: 0.68, d: 0.63, h: 0.38,
      speed: 2.1, kind: "platform", stops: [{ x: 5.52, y: 0, z: 0 }],
    }],
    start: [{ x: 1.6, z: -6.2, y: 0 }, { x: 3.95, z: 6.2, y: 0 }],
  });
  const rail = world.movers.get("short");
  const tick = (count, hold = true) => {
    for (let t = 0; t < count; t++) world.tick([blank(), { ...blank(), action: hold }]);
  };
  tick(3);
  assert(world.tether && !world.tether.active);
  assert.equal(rail.x, 4.4);
  world.flags.set("armed", true);
  tick(19);
  const line = world.tether;
  assert(line.active && rail.x > 4.4);
  const paused = rail.x;
  world.pilots[1].y = 0.85;
  world.pilots[1].grounded = false;
  tick(7);
  assert.equal(world.tether, line);
  assert.equal(rail.x, paused);
  world.pilots[1].y = 0;
  tick(100);
  assert.equal(world.tether, line);
  assert(world.tether.finished);
  assert.equal(rail.x, 5.52);
  tick(155);
  assert.equal(rail.x, 5.52, "A held K must not acquire recall after finishing");
  tick(1, false);
  tick(155);
  assert.equal(rail.x, 4.4);
  console.log("Early hold, brief loss of contact, and deliberate recall passed.");
}

assert.equal(buildChamber(chambers[1]).tools.portal, false);
assert.equal(buildChamber(chambers[2]).tools.portal, true);
assert.equal(buildChamber(chambers[4]).tools.swing, false);
assert.equal(buildChamber(chambers[5]).tools.swing, true);
assert.equal(buildChamber(chambers[8]).tools.burst, false);
assert.equal(buildChamber(chambers[9]).tools.burst, true);

// An early F must not erase earlier progress when the suspended step meets a player.
{
  const level = buildChamber(chambers[1]);
  const lever = level.panels.find(item => item.id === "drop");
  const step = level.movers.find(item => item.id === "step");
  const groundUnderStep = { x: step.x, z: step.z, y: -0.48, w: 4.3, d: 3.9, h: 0.48 };
  const world = new ChamberWorld({ ...level, solids: [...level.solids, groundUnderStep],
    start: [lever, { x: step.x, z: step.z, y: 0 }] });
  world.tick([blank(), blank()]);
  world.tick([{ ...blank(), action: true }, blank()]);
  let blockedAt;
  for (let i = 0; i < 190; i++) {
    world.tick([blank(), blank()]);
    if (world.events.some(event => event.type === "blockedRail")) {
      blockedAt = world.movers.get("step").y;
      break;
    }
  }
  assert(Number.isFinite(blockedAt));
  const moving = world.movers.get("step");
  for (let i = 0; i < 24; i++) world.tick([blank(), blank()]);
  assert.equal(moving.y, blockedAt);
  assert(world.active("drop"));
  const startX = world.pilots[1].x;
  for (let i = 0; i < 45; i++) world.tick([blank(), { ...blank(), x: 1 }]);
  assert(world.pilots[1].x > startX + 1.5, "A paused rail keeps movement available");
  for (let i = 0; i < 85; i++) world.tick([blank(), blank()]);
  assert(moving.cleared, "The suspended step should continue lowering after the player moves");
  console.log("F over an occupied drop zone pauses safely and resumes without a reset.");
}

// Shipment waits for a rider to step off the crate before transferring.
{
  const level = buildChamber(chambers[4]);
  const link = level.links.find(item => item.type === "r0cargo");
  const world = new ChamberWorld(level);
  const body = world.movers.get(link.type);
  Object.assign(body, { x: link.from.x, y: link.from.y + 0.025, z: link.from.z, stage: 1 });
  Object.assign(world.pilots[0], { x: body.x, y: body.y + body.h, z: body.z, grounded: true, support: body });
  world.tick([blank(), blank()]);
  assert(!world.active("r0delivered") && world.events.some(event => event.type === "blockedTransfer"));
  for (let i = 0; i < 45; i++) world.tick([{ ...blank(), z: -1 }, blank()]);
  assert(world.active("r0delivered"));
  assert.equal(body.x, link.to.x);
  assert(world.pilots[0].x < link.to.x, "Cargo transfer must not carry a player");
  console.log("Occupied cargo waits, then transfers once its rider steps off.");
}

const layouts = new Set();
for (const chamber of chambers) {
  const level = buildChamber(chamber);
  const layout = level.rooms.map(room => room.type).join("/");
  assert(!layouts.has(layout), chamber.name + " repeats an entire puzzle sequence");
  layouts.add(layout);
  const signals = new Set(["joined",
    ...[...level.panels, ...level.movers, ...level.pads, ...level.targets].map(item => item.id),
    ...level.links.filter(link => link.type !== "players").flatMap(link => [
      link.signal, link.signal.replace(/first$/, "delivered"),
    ]),
  ]);
  for (const item of [...level.panels, ...level.movers, ...level.sockets, ...level.links, ...level.barriers, ...level.fields, ...level.targets]) {
    for (const key of ["require", "automatic", "after", "signal", "on"]) {
      assert(!item[key] || signals.has(item[key]), chamber.name + " references unknown signal " + item[key]);
    }
  }
  for (const room of level.rooms) {
    assert(level.barriers.some(gate => gate.x > room.origin && gate.x < room.end), chamber.name + " has an ungated puzzle");
  }
}
console.log("All ten puzzle sequences are distinct and their progress dependencies resolve.");

// Exercise every portal from its boundary, including the gate state and landing.
let playerPortals = 0;
let cargoPortals = 0;
for (const chamber of chambers) {
  const level = buildChamber(chamber);
  for (const link of level.links) {
    const describe = chamber.name + " / " + link.id;
    if (link.type !== "players") {
      const world = new ChamberWorld(level);
      const body = world.movers.get(link.type);
      Object.assign(body, { x: link.from.x, y: link.from.y + 0.025, z: link.from.z, stage: 1 });
      world.tick([blank(), blank()]);
      assert.equal(body.x, link.to.x, describe + " cargo arrival x");
      assert.equal(body.z, link.to.z, describe + " cargo arrival z");
      assert(world.solids.some(solid => solid !== body && Math.abs(solid.y + solid.h - link.to.y) < 0.05 &&
        Math.abs(solid.x - body.x) < solid.w / 2 && Math.abs(solid.z - body.z) < solid.d / 2), describe + " cargo support");
      assert(world.active(link.signal), describe + " cargo port activated");
      cargoPortals++;
      continue;
    }
    for (const index of [0, 1]) {
      const world = new ChamberWorld(level);
      const pilot = world.pilots[index];
      Object.assign(pilot, link.from);
      const input = [blank(), blank()];
      input[index].usePortal = true;
      world.tick(input);
      assert.equal(pilot.transfer, 0, describe + " stays locked");
      assert(world.events.some(event => event.type === "portalLocked"), describe + " reports locked state");
      const gate = world.movers.get(link.signal);
      if (gate) gate.cleared = true;
      else world.flags.set(link.signal, true);

      // E works just outside the automatic ring instead of requiring a jump into its center.
      pilot.x = link.from.x - 1.46;
      world.tick(input);
      assert(pilot.transfer > 0, describe + " E at the edge");
      assert.equal(pilot.x, link.to.x, describe + " correct destination");
      assert.equal(pilot.z, link.to.z, describe + " correct destination");
      for (let frame = 0; frame < 10; frame++) {
        world.tick(index === 0 ? [{ x: 1, z: 1 }, blank()] : [blank(), { x: 1, z: 1 }]);
      }
      assert(pilot.grounded && pilot.x === link.to.x && pilot.z === link.to.z,
        describe + " safe landing while original direction is still held");

      // Automatic crossing also works at the edge of the ring, with no key required.
      pilot.transfer = 0;
      Object.assign(pilot, { ...link.from, x: link.from.x - 0.78 });
      world.tick([blank(), blank()]);
      assert(pilot.transfer > 0, describe + " automatic entry at the edge");
    }
    playerPortals++;
  }
}
console.log("Portal audit: " + playerPortals + " player portals, " + cargoPortals + " cargo portals; all checked.");

// Room 7 approaches from the deck, with movement maintained through the crossing.
{
  const level = buildChamber(chambers[6]);
  for (const [id, actor] of [["A", 0], ["B", 1], ["r0G", 0], ["r0G", 1]]) {
    const link = level.links.find(item => item.id === id);
    for (const mode of ["jump", "offset", "early E", "wait for unlock"]) {
      const start = { ...link.from, x: link.from.x - 2.1 };
      if (mode === "offset") start.z += 1;
      if (mode === "early E") start.z -= 1.42;
      const world = new ChamberWorld({ ...level, start: level.start.map((p, i) => i === actor ? start : p) });
      const p = world.pilots[actor];
      const description = [id, actor, mode].join(" / ");
      assert(p.grounded, description + " starts on deck");
      let crossed = 0;
      for (let tick = 0; tick < 128; tick++) {
        if (tick === (mode === "wait for unlock" ? 90 : 0)) world.flags.set(link.signal, true);
        const input = [blank(), blank()];
        input[actor] = { x: crossed ? 0 : 1, jump: tick === 0 && mode === "jump",
          usePortal: tick === 0 && mode === "early E", portalHeld: mode === "early E" };
        world.tick(input);
        if (mode === "wait for unlock" && tick < 90) assert(p.grounded && p.x <= link.from.x, description);
        if (world.events.some(event => event.type === "transfer" && event.pilot === actor)) crossed++;
        assert(!world.events.some(event => event.type === "fall"), description);
      }
      assert.equal(crossed, 1, description);
      assert(p.grounded && p.x === link.to.x && p.z === link.to.z, description + " safe landing");
    }
  }
  console.log("Room 7 jump, off-center, held E and delayed unlock approaches passed at A, B and cargo.");
}
