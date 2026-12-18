"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const nodes = new Map();
const listeners = {};
const calls = new Map();
let frame;
let time = 0;
let audioFailure = 0;
let renderWarnings = 0;

const context = new Proxy({}, {
  get(target, key) {
    if (key in target) return target[key];
    return (...args) => {
      calls.set(key, (calls.get(key) ?? 0) + 1);
      if (key === "measureText") return { width: args[0].length * 7 };
      for (const arg of args) if (typeof arg === "number") assert(Number.isFinite(arg), String(key));
    };
  },
});

function element(id) {
  if (!nodes.has(id)) {
    nodes.set(id, {
      width: id === "map" ? 560 : 1440,
      height: id === "map" ? 98 : 650,
      style: {}, hidden: false, textContent: "",
      getContext(type) {
        if (type !== "2d") return null;
        return new Proxy(context, { get: (target, key) => key === "canvas" ? this : target[key] });
      },
      setAttribute(name, value) { this[name] = value; },
      addEventListener(name, callback) { this[name] = callback; },
      replaceChildren() {}, append() {}, blur() {},
    });
  }
  return nodes.get(id);
}

class UnavailableSound {
  state = "running";
  createOscillator() {
    audioFailure++;
    throw new Error("Output device disconnected");
  }
}

const browser = vm.createContext({
  console: { warn() { renderWarnings++; } },
  performance: { now: () => time },
  requestAnimationFrame(callback) { frame = callback; },
  document: { getElementById: element, createElement: () => ({}) },
  window: { AudioContext: UnavailableSound, addEventListener(name, callback) { listeners[name] = callback; } },
  AudioContext: UnavailableSound,
  localStorage: { getItem() { return null; }, setItem() {} },
});
for (const file of ["chambers.js", "world3d.js", "render3d.js", "oda7.js", "play3d.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), browser, { filename: file });
}
const read = expression => vm.runInContext(expression, browser);
const key = (code, down = true) => listeners[down ? "keydown" : "keyup"]({ code, preventDefault() {} });
function frames(count = 1) {
  for (let i = 0; i < count; i++) {
    const pending = frame;
    frame = null;
    assert.equal(typeof pending, "function", "The next animation frame must remain scheduled");
    time += 1000 / 60;
    pending(time);
  }
}

frames();
assert(calls.get("fill") >= 25, "2D renderer should paint the 3D scene");

read(`
load3D(9);
world.joined = true;
const room = world.level.rooms[2];
const panel = world.level.panels.find(item => item.id === room.id + "power");
Object.assign(world.pilots[0], { x: panel.x, y: panel.y, z: panel.z, grounded: true });
Object.assign(world.pilots[1], { x: room.entry.x, y: 0, z: room.entry.z, grounded: true });
const drawNormally = renderer.draw.bind(renderer);
let failedOnce = false;
renderer.draw = (...args) => {
  if (!failedOnce) {
    failedOnce = true;
    throw new Error("Temporary drawing failure");
  }
  return drawNormally(...args);
};
`);
key("KeyF");
frames();
assert.equal(read('world.active("r2power")'), true);
assert.equal(audioFailure, 1);
assert.equal(renderWarnings, 1);
assert.match(element("objective").textContent, /Konsol çalıştı/);
key("KeyF", false);
const aBefore = read("world.pilots[0].z");
const bBefore = read("world.pilots[1].x");
key("KeyS");
key("ArrowRight");
const previousFills = calls.get("fill");
frames(30);
assert(read("world.pilots[0].z") > aBefore + 1.4, "Kıvılcım should move after F even if audio and drawing fail");
assert(read("world.pilots[1].x") > bBefore + 1.1, "Halka should move independently after F");
assert((calls.get("fill") ?? 0) > previousFills, "Rendering should recover automatically");
key("KeyS", false);
key("ArrowRight", false);

// A held direction remains active after an automatic recovery.
read('load3D(0); Object.assign(world.pilots[1], { y: -3.7 });');
key("KeyD");
frames(9);
assert(read("world.pilots[0].x") > 1.75);
key("KeyD", false);
console.log("F, two-player movement, sound failure, frame recovery, and held movement after a fall passed.");

const glCalls = { static: 0, dynamic: 0, draw: 0 };
const gl = new Proxy({
  STATIC_DRAW: 1, DYNAMIC_DRAW: 2,
  createShader: () => ({}), createProgram: () => ({}), createBuffer: () => ({}),
  getShaderParameter: () => true, getProgramParameter: () => true, getAttribLocation: () => 0,
  bufferData(_target, data, usage) {
    assert(data.length > 0);
    glCalls[usage === 1 ? "static" : "dynamic"]++;
  },
  drawArrays(_mode, _start, count) { assert(count > 0); glCalls.draw++; },
}, {
  get(target, name) { return target[name] ?? (() => {}); },
});
const surface = element("gl-check");
surface.getContext = kind => kind === "webgl" ? gl : null;
read(`
const graphics = new ChamberRenderer(byName("gl-check"), byName("labels"), byName("map"));
graphics.draw(world, false, 1 / 60);
graphics.draw(world, false, 1 / 60);
`);
assert.deepEqual(glCalls, { static: 1, dynamic: 2, draw: 12 });
let allowedRestore = false;
surface.webglcontextlost({ preventDefault() { allowedRestore = true; } });
assert(allowedRestore);
assert.equal(read("graphics.gpu"), null);
read("graphics.draw(world, false, 1 / 60)");
surface.webglcontextrestored();
read("graphics.draw(world, false, 1 / 60)");
assert.equal(glCalls.static, 2);
console.log("Static GPU buffers are reused, and drawing switches after simulated context loss.");

read("load3D(6)");
frames(2);
assert.match(element("objective").textContent, /üst güç pedine/);
assert.equal(element("portal-control").hidden, false);
key("KeyF");
key("KeyK");
frames(26);
assert.equal(read('world.active("upper")'), false);
assert.equal(read('world.active("links")'), false);
assert.match(element("objective").textContent, /üst güç pedine/);
key("KeyF", false);
key("KeyK", false);
console.log("Room 7 startup tells both operators why the first winch is locked.");
read(`
  load3D(6);
  const entrance = world.level.links.find(link => link.id === "A");
  Object.assign(world.pilots[0], { ...entrance.from, x: entrance.from.x - 1.46, grounded: true });
`);
key("KeyE");
frames();
assert.match(element("objective").textContent, /Portal kilitli/);
assert.equal(read("world.pilots[0].transfer"), 0);
key("KeyE", false);
read('world.flags.set("links", true)');
key("KeyE");
frames();
key("KeyE", false);
assert.equal(read("world.pilots[0].x"), read("entrance.to.x"));
assert(read("world.pilots[0].transfer > 0"));
console.log("Room 7 E key reports the locked portal and crosses once the gate is open.");

// Zero setup frames before the first jump. Hold K at spawn throughout.
read("load3D(6)");
key("KeyK"); key("Space"); key("KeyS");
frames(2);
assert(read("world.pilots[0].airJump"), "First step must use the ground jump");
key("Space", false);
frames(18);
key("Space"); frames(10); key("Space", false); key("KeyS", false);
frames(136);
assert(read('world.active("power") && world.active("upper")'));
key("KeyK", false);
key("KeyQ"); frames(40); key("KeyQ", false);
assert(read('world.active("links")'));
console.log("First-frame jump, holding K from spawn and remote Q succeeded.");

element("demo").click();
frames(120);
element("pause").click();
const pausedAt = read("world.elapsed");
frames(10);
assert.equal(read("world.elapsed"), pausedAt);
element("pause").click();
let caption = "";
for (let i = 0; i < 3600; i++) {
  frames();
  if (element("step").textContent !== caption) {
    caption = element("step").textContent;
    console.log(read("world.elapsed.toFixed(2)"), caption);
  }
  if (read("world.won || demo.paused")) break;
}
assert(read("world.won"), JSON.stringify(read("world.pilots.map(({x,y,z})=>[x,y,z])")));
assert.equal(read("done.has(6)"), false);
assert.equal(renderWarnings, 1);
assert.equal(element("finish").hidden, false);
console.log("Room 7 real-time input demo completed without a campaign save in", read("world.elapsed.toFixed(2)"), "s");

// Real game handlers with the key held outside the automatic radius, then the mouse alternative.
for (const mode of ["hold", "click"]) {
  read(`load3D(6);
    Object.assign(world.pilots[1], { x: 11.3, z: -4.75 });
    world.flags.set("links", true);`);
  if (mode === "hold") key("KeyE");
  key("ArrowRight");
  frames(23);
  key("ArrowRight", false);
  if (mode === "click") {
    assert.equal(element("cross").hidden, false);
    element("cross").click();
  } else {
    key("KeyE", false);
  }
  frames(10);
  assert(read("world.arrived[1] && !world.arrived[0]"), mode + " crosses B only");
  assert.equal(element("cross").hidden, true);
}
console.log("Holding E before range and clicking the on-screen portal button both crossed B.");
