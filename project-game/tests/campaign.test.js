const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const events = {};
const methods = new Proxy({}, {
  get(target, name) {
    if (name in target) return target[name];
    return (...args) => {
      if (name.startsWith("create")) return { addColorStop() {} };
      if (["arc", "fillRect", "lineTo", "moveTo", "rect", "scale", "translate"].includes(name)) {
        assert(args.every(Number.isFinite), String(name) + " received non-finite coordinates");
      }
    };
  },
});
const field = () => ({
  classList: { add() {}, remove() {}, toggle() {} }, addEventListener(type, fn) { this[type] = fn; }, replaceChildren() {},
  append() {}, blur() {}, getContext() { return methods; },
  width: 1440, height: 650,
});
const fields = {};
const storage = {};
const context = vm.createContext({
  document: { querySelector(selector) { return fields[selector] ??= field(); }, createElement: field },
  window: { addEventListener(type, callback) { events[type] = callback; } },
  localStorage: { getItem(key) { return storage[key]; }, setItem(key, value) { storage[key] = value; } },
  Path2D: class {
    ellipse(...args) { assert(args.every(Number.isFinite)); assert(args[2] >= 0 && args[3] >= 0); }
    roundRect(...args) { assert(args.every(Number.isFinite)); }
    moveTo() {}
    quadraticCurveTo() {}
    closePath() {}
  },
  Image: class { naturalWidth = 1774; naturalHeight = 887; },
  performance, requestAnimationFrame() {}, console, assert,
  send(type, code) { events[type]({ code, preventDefault() {} }); },
});
for (const file of ["levels.js", "game.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context, { filename: file });
}
vm.runInContext(`
let trail = "";
const key = (code, down = true) => send(down ? "keydown" : "keyup", code);
function advance(count = 1) {
  for (let i = 0; i < count; i++) { tick(1 / 120); pressed.clear(); }
}
function tap(code) { key(code); advance(); key(code, false); }
const player = i => state.players[i];
const xOf = i => courseX(center(player(i)));
const yOf = i => feet(player(i));
const details = () => trail + " " + state.players.map((p, i) => [Math.round(xOf(i)), Math.round(yOf(i)), p.grounded])
  .map(p => p.join(",")).join(" / ") + " " + state.instruction;
function clearWalk(i) {
  key(controls[i].left, false);
  key(controls[i].right, false);
}
function aim(i, destination) {
  const delta = destination - xOf(i);
  if (Math.abs(delta) < 8) return clearWalk(i);
  const code = (delta > 0) === (station.direction > 0) ? controls[i].right : controls[i].left;
  key(code === controls[i].right ? controls[i].left : controls[i].right, false);
  if (!held.has(code)) key(code);
}
function go(i, destination, settle = 17) {
  for (let frame = 0; frame < 440 && !state.won && Math.abs(xOf(i) - destination) > 8; frame++) {
    aim(i, destination);
    advance();
  }
  clearWalk(i);
  advance(settle);
  assert(state.won || Math.abs(xOf(i) - destination) < 16, "walk to " + destination + " · " + details());
}
function hop(i, destination, footline, options = {}) {
  const { boost, delay = 0 } = options;
  assert(player(i).grounded, "must take off from a platform " + details());
  if (delay === 0) aim(i, destination);
  tap(controls[i].jump);
  for (let frame = 1; frame < 200; frame++) {
    if (frame >= delay) aim(i, destination);
    if (frame === 39 && boost) tap(controls[i].jump);
    advance();
    if (player(i).grounded && frame >= 12) break;
  }
  clearWalk(i);
  advance(17);
  assert(Math.abs(yOf(i) - footline) < 2 && player(i).grounded,
    "land on " + footline + " at " + destination + " · " + details());
}
function latch(x, y) {
  go(0, x);
  assert.equal(yOf(0), y, "latch height " + details());
  tap("KeyF");
}
function pull(id, expected, limit = 650) {
  key("KeyK");
  for (let frame = 0; frame < limit && byId(id).stage < expected; frame++) advance();
  key("KeyK", false);
  advance(5);
  assert.equal(byId(id).stage, expected, "pull " + id + " · " + details());
}
function high(i, x, y) { hop(i, x, y, { boost: true, delay: 46 }); }

function preRoom(room) {
  const { x, type, id, length } = room;
  trail = station.name + " / " + type;
  go(0, x + (type === "relay" ? 20 : 46));
  go(1, x + 48);
  if (["transfer", "pulse", "relay"].includes(type)) {
    if (type === "pulse") {
      high(0, x + 113, upperDeck - 146);
      go(1, x + 125);
      latch(x + 115, upperDeck - 146);
      pull(id + "ferry", 1);
      go(0, x + 146);
      if (!player(0).grounded || yOf(0) !== upperDeck) {
        go(0, x + 68, 46);
      }
    } else if (type === "relay") {
      high(0, x + 80, upperDeck - 153);
      latch(x + 79, upperDeck - 153);
      go(1, x + 111);
      pull(id + "weight", 1);
      go(1, x + 221);
      hop(1, x + 306, lowerDeck - 58);
      hop(1, x + 367, lowerDeck);
      pull(id + "ferry", 1);
      go(0, x + 146, 68);
    } else {
      go(1, x + 126);
      pull(id + "ferry", 1);
    }
    go(0, x + 149);
    hop(0, x + 375, upperDeck - 39, { boost: true });
    go(0, x + 426);
    hop(0, x + 574, upperDeck);
    high(0, x + 646, upperDeck - 143);
    latch(x + 647, upperDeck - 143);
    if (type === "relay") {
      go(1, x + 742);
      pull(id + "shutter", 1);
    }
  } else if (type === "cargo") {
    go(0, x + 107);
    high(0, x + 199, upperDeck - 152);
    latch(x + 203, upperDeck - 152);
    advance(190);
    go(1, x + 151);
    hop(1, x + 274, lowerDeck - 73);
    go(1, x + 348);
    hop(1, x + 460, lowerDeck);
    go(1, x + 505);
    pull(id + "shutter", 1);
  } else {
    go(0, x + 75);
    high(0, x + 172, upperDeck - 162);
    go(0, x + 171);
    go(1, x + 155);
    hop(1, x + 239, lowerDeck - 9);
    pull(id + "car", type === "counterlift" ? 2 : 1);
    const destination = type === "counterlift" ? x + 670 : x + 561;
    hop(1, destination, lowerDeck);
  }
  go(0, x + length - 21, 82);
  go(1, x + length - 17, 40);
  render();
}

function postRoom(room) {
  const { x, type, id, length } = room;
  trail = station.name + " / " + type;
  go(0, x + 149);
  go(1, x + 343);
  high(0, x + 237, lowerDeck - 152);
  latch(x + 240, lowerDeck - 152);
  go(0, x + 354, 95);
  if (type === "switchback") {
    pull(id + "first", 1);
    advance(180);
    assert(signalActive(id + "second"));
    for (const i of [0, 1]) {
      go(i, x + 384);
      hop(i, x + 550, lowerDeck - 38, { boost: i === 0 });
      go(i, x + 607);
      hop(i, x + 745, lowerDeck - 91, { boost: i === 0 });
    }
    go(0, x + 747);
    high(0, x + 822, lowerDeck - 246);
    latch(x + 822, lowerDeck - 246);
    go(0, x + 754, 87);
    hop(1, x + 572, lowerDeck - 38);
    pull(id + "last", 1);
    go(1, x + 607);
    hop(1, x + 744, lowerDeck - 91);
    for (const i of [0, 1]) {
      go(i, x + 815);
      hop(i, x + 939, lowerDeck - 20);
      go(i, x + 986);
      hop(i, x + 1139, lowerDeck);
    }
  } else if (type === "ferry" || type === "crane") {
    for (const i of [0, 1]) hop(i, x + 476, lowerDeck - 14);
    if (type === "ferry") {
      pull(id + "car", 1);
      for (const i of [0, 1]) hop(i, x + 863, lowerDeck);
    } else {
      pull(id + "car", 1);
      go(0, x + 612);
      high(0, x + 682, lowerDeck - 230);
      latch(x + 685, lowerDeck - 230);
      go(0, x + 615, 88);
      assert.equal(player(0).support, byId(id + "car"), details());
      pull(id + "car", 2);
      for (const i of [0, 1]) hop(i, x + 925, lowerDeck);
    }
  } else {
    const isSpan = type === "span";
    pull(id + (isSpan ? "first" : "bridge"), 1);
    for (const i of [0, 1]) {
      go(i, x + 387);
      hop(i, x + (isSpan ? 552 : 556), lowerDeck - (isSpan ? 43 : 29), { boost: i === 0 });
    }
    if (isSpan) {
      go(1, x + 576);
      pull(id + "second", 1);
      for (const i of [0, 1]) {
        go(i, x + 620);
        hop(i, x + 803, lowerDeck - 40, { boost: i === 0 });
        go(i, x + 902);
        hop(i, x + 1093, lowerDeck, { boost: i === 0 });
      }
    } else {
      for (const i of [0, 1]) {
        go(i, x + 648);
        hop(i, x + 830, lowerDeck, { boost: i === 0 });
      }
    }
  }
  go(0, x + length - 20);
  go(1, x + length - 17);
  render();
}

function play(index) {
  loadLevel(index);
  advance(10);
  render();
  assert.equal(state.split, 1);
  for (const room of station.rooms.filter(item => item.split)) preRoom(room);
  trail = station.name + " / rendezvous";
  const meeting = courseX(station.meeting.x);
  go(1, meeting + 77);
  assert(state.arrived[1] && !state.merged, details());
  go(0, meeting - 75, 120);
  assert(state.arrived[0] && state.merged, details());
  // The characters are over 150 pixels apart with staggered arrivals.
  assert(Math.abs(xOf(0) - xOf(1)) > 115, details());
  tap("KeyT");
  assert(state.merged && state.arrived.every(Boolean) && state.split === 0);
  advance(5);
  for (const room of station.rooms.filter(item => !item.split)) postRoom(room);
  trail = station.name + " / exit";
  const exit = courseX(station.exit.x);
  go(0, exit);
  assert(!state.won);
  go(1, exit - 16);
  assert(state.won && complete.has(index), details());
  console.log(chapter() + " " + station.name + " passed");
}

for (let index = 0; index < campaign.length; index++) play(index);
assert.equal(complete.size, 10);
`, context);

vm.runInContext(`
  loadLevel(0);
  advance(10);
  preRoom(station.rooms[0]);
  const docking = courseX(station.meeting.x);
  go(1, docking + 65);
  assert.deepEqual(state.arrived, [false, true]);
  go(1, docking - 185);
  assert(!near(player(1), station.meeting, 153, 34));
  assert(state.arrived[1] && !state.merged);
  go(0, docking + 54, 100);
  assert(state.merged && state.arrived.every(Boolean));
  assert.equal(state.checkpoint.merged, true);

  loadLevel(1);
  advance(10);
  go(0, 106);
  go(1, 82);
  high(0, 199, upperDeck - 152);
  latch(203, upperDeck - 152);
  advance(220);
  assert.equal(byId("a0crate").stage, 1);
  key("ArrowRight");
  advance(125);
  key("ArrowRight", false);
  assert.match(state.instruction, /Düştünüz/);
  assert.equal(byId("a0crate").stage, 0);
  assert.equal(signalActive("a0drop"), false);
  assert(state.players.every(p => p.grounded));
  assert.ok(levelPicker.value === "1");
  assert.equal(complete.size, 10);
  assert.equal(localStorage.getItem("iki-uc-campaign").includes('"complete"'), true);
  console.log("Independent rendezvous, fall recovery, and campaign persistence passed.");
`, context);
