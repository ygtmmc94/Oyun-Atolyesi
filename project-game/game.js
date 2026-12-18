"use strict";

const canvas = document.querySelector("#scene");
const ctx = canvas.getContext("2d");
const game = document.querySelector(".game");
const objective = document.querySelector("#objective");
const finish = document.querySelector("#finish");
const sound = document.querySelector("#sound");
const { width, height } = canvas;

const levelPicker = document.querySelector("#level");
const next = document.querySelector("#next");
const controls = [
  { left: "KeyA", right: "KeyD", jump: "KeyW", action: "KeyF", color: "#e7984e" },
  { left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp", action: "KeyK", color: "#65a894" },
];

const held = new Set();
const pressed = new Set();
let levelIndex = 0;
let station;
let state;
let audio;
let muted = false;
const complete = new Set();

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const approach = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const center = player => player.x + player.w / 2;
const feet = player => player.y + player.h;
const near = (player, point, x, y) => Math.abs(center(player) - point.x) <= x && Math.abs(feet(player) - point.y) <= y;
const courseX = x => station.direction === 1 ? x : station.width - x;
const worldX = x => courseX(x);
const chapter = () => String(levelIndex + 1).padStart(2, "0");
const byId = id => state.movers.get(id);

function playerAt(point, index) {
  return {
    x: point.x - 11.5, y: point.y - 36, w: 23, h: 36,
    vx: 0, vy: 0, grounded: false, facing: station.direction,
    jumps: 0, baseJumpAvailable: false, grace: 0, buffer: 0, support: null,
    ability: index === 0 ? "doubleJump" : "chain", controls: controls[index],
  };
}

function setObjective(message) {
  if (objective.textContent !== message) objective.textContent = message;
}

function saveProgress() {
  try {
    localStorage.setItem("iki-uc-campaign", JSON.stringify({ current: levelIndex, complete: [...complete] }));
  } catch {
    // Local file browsing can disable storage.
  }
}

function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem("iki-uc-campaign") || "{}");
    for (const number of saved.complete ?? []) {
      if (Number.isInteger(number) && campaign[number]) complete.add(number);
    }
    if (Number.isInteger(saved.current) && campaign[saved.current]) levelIndex = saved.current;
  } catch {
    // An old or disabled save starts at the first chapter.
  }
}

function updatePicker() {
  levelPicker.replaceChildren();
  campaign.forEach((level, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = (index + 1) + ". " + level.name + (complete.has(index) ? " ✓" : "");
    levelPicker.append(option);
  });
  levelPicker.value = String(levelIndex);
}

function loadLevel(index = levelIndex) {
  levelIndex = clamp(index, 0, campaign.length - 1);
  station = makeLevel(campaign[levelIndex]);
  state = {
    players: station.spawns.map(playerAt),
    movers: new Map(station.movers.map(item => [item.id, { ...item, stage: 0 }])),
    signals: new Map(), arrived: [false, false], merged: false, split: 1,
    gateOpen: new Set(), tether: null, won: false, elapsed: 0, particles: [],
    cameras: station.spawns.map(spawn => ({ x: spawn.x, y: spawn.y })),
    sharedX: station.meeting.x, sharedY: station.meeting.y, sharedScale: 1,
    checkpointIndex: -1, reachedRooms: [-1, -1], flashUntil: 0, instruction: "",
  };
  setCheckpoint(station.spawns);
  held.clear();
  pressed.clear();
  finish.hidden = true;
  game.classList.remove("shared");
  document.querySelector("#chapter").textContent = "BÖLÜM " + chapter() + " / " + campaign.length;
  document.querySelector("#level-name").textContent = station.name;
  document.querySelector("#tip").textContent = station.tip;
  updatePicker();
  updateObjective();
  saveProgress();
}

function setCheckpoint(spawns) {
  state.checkpoint = {
    spawns,
    movers: [...state.movers.values()].map(({ id, x, y, stage }) => ({ id, x, y, stage })),
    signals: [...state.signals].filter(([, signal]) => signal === true),
    merged: state.merged, checkpointIndex: state.checkpointIndex,
  };
}

function restoreCheckpoint(message = "Kontrol noktasına dönüldü.") {
  if (state.won) return;
  const checkpoint = state.checkpoint;
  state.players = checkpoint.spawns.map(playerAt);
  state.cameras = checkpoint.spawns.map(spawn => ({ x: spawn.x, y: spawn.y }));
  if (checkpoint.merged) {
    state.sharedX = (checkpoint.spawns[0].x + checkpoint.spawns[1].x) / 2;
    state.sharedY = checkpoint.spawns[0].y;
  }
  for (const item of checkpoint.movers) Object.assign(byId(item.id), item);
  state.signals = new Map(checkpoint.signals);
  state.merged = checkpoint.merged;
  state.arrived = checkpoint.merged ? [true, true] : [false, false];
  state.checkpointIndex = checkpoint.checkpointIndex;
  state.reachedRooms = [checkpoint.checkpointIndex, checkpoint.checkpointIndex];
  state.split = checkpoint.merged ? 0 : 1;
  state.gateOpen.clear();
  state.tether = null;
  state.particles = [];
  state.instruction = message;
  state.flashUntil = state.elapsed + 1.7;
  game.classList.toggle("shared", state.merged);
  held.clear();
  pressed.clear();
  playTone(125, 0.23, "triangle");
  updateObjective();
}

function updateObjective() {
  if (state.elapsed < state.flashUntil) return setObjective(state.instruction);
  if (!state.merged) {
    const here = state.arrived.filter(Boolean).length;
    setObjective(here
      ? (state.arrived[0] ? "Kıvılcım hazır. Halka buluşma iskelesine gelsin." : "Halka hazır. Kıvılcım buluşma iskelesine gelsin.")
      : "Birbirinize yol açın · Buluşma 0/2");
  } else {
    setObjective("Aynı çıkışa ulaşın.");
  }
}

function playTone(frequency, duration = 0.16, type = "sine") {
  if (muted || !audio || audio.state !== "running") return;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  const time = audio.currentTime;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, time);
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.75, time + duration);
  volume.gain.setValueAtTime(0.045, time);
  volume.gain.exponentialRampToValueAtTime(0.001, time + duration);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start(time);
  oscillator.stop(time + duration);
}

function unlockSound() {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume().catch(() => {});
}

const gameKeys = new Set(["KeyA", "KeyD", "KeyW", "KeyF", "ArrowLeft", "ArrowRight", "ArrowUp", "KeyK", "KeyR", "KeyT"]);
window.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || !gameKeys.has(event.code)) return;
  if (event.target?.tagName === "SELECT") return;
  event.preventDefault();
  if (event.repeat) return;
  unlockSound();
  if (event.code === "KeyR") return loadLevel();
  if (event.code === "KeyT") return restoreCheckpoint();
  held.add(event.code);
  pressed.add(event.code);
});
window.addEventListener("keyup", event => held.delete(event.code));
window.addEventListener("blur", () => {
  held.clear();
  pressed.clear();
  if (state) state.tether = null;
});
levelPicker.addEventListener("change", () => {
  loadLevel(Number(levelPicker.value));
  levelPicker.blur();
});
document.querySelector("#restart").addEventListener("click", () => loadLevel());
document.querySelector("#checkpoint").addEventListener("click", () => restoreCheckpoint());
document.querySelector("#replay").addEventListener("click", () => loadLevel());
next.addEventListener("click", () => {
  if (levelIndex < campaign.length - 1) loadLevel(levelIndex + 1);
});
sound.addEventListener("click", () => {
  muted = !muted;
  sound.textContent = muted ? "Ses kapalı" : "Ses açık";
  sound.setAttribute("aria-pressed", String(muted));
  unlockSound();
});

function sparks(x, y, color, count, star = false) {
  for (let i = 0; i < count; i++) {
    state.particles.push({ x, y, color, star, vx: Math.random() * 135 - 67, vy: -30 - Math.random() * 105, life: 0.25 + Math.random() * 0.35 });
  }
}

function jump(player) {
  const fromGround = player.grounded || (player.grace > 0 && player.baseJumpAvailable);
  if (!fromGround && (player.ability !== "doubleJump" || player.jumps !== 0)) return;
  player.vy = fromGround ? -630 : -602;
  player.grounded = false;
  player.grace = 0;
  player.baseJumpAvailable = false;
  player.buffer = 0;
  if (!fromGround) player.jumps++;
  sparks(center(player), feet(player), player.controls.color, fromGround ? 5 : 13, !fromGround);
  playTone(fromGround ? 260 : 470, 0.17, "triangle");
}

function movePlayer(player, solids, dt) {
  const { left, right, jump: jumpKey } = player.controls;
  const direction = Number(held.has(right)) - Number(held.has(left));
  if (direction) player.facing = direction;
  player.vx = approach(player.vx, 265 * direction, direction ? 27 : 34, dt);
  player.grace = player.grounded ? 0.10 : Math.max(0, player.grace - dt);
  player.buffer = pressed.has(jumpKey) ? 0.13 : Math.max(0, player.buffer - dt);
  if (player.buffer > 0) jump(player);
  player.vy = Math.min(870, player.vy + 1690 * dt);

  const previousX = player.x;
  player.x = clamp(player.x + player.vx * dt, 0, station.width - player.w);
  for (const solid of solids) {
    if (!overlaps(player, solid)) continue;
    if (previousX + player.w <= solid.x + 0.01) player.x = solid.x - player.w;
    else if (previousX >= solid.x + solid.w - 0.01) player.x = solid.x + solid.w;
    else continue;
    player.vx = 0;
  }

  const previousY = player.y;
  player.y += player.vy * dt;
  player.grounded = false;
  player.support = null;
  for (const solid of solids) {
    if (!overlaps(player, solid)) continue;
    if (player.vy >= 0 && previousY + player.h <= solid.y + 0.02) {
      if (player.vy > 315) sparks(center(player), solid.y, "#e9c88b", 5);
      player.y = solid.y - player.h;
      player.grounded = true;
      player.baseJumpAvailable = true;
      player.jumps = 0;
      player.support = solid;
    } else if (player.vy < 0 && previousY >= solid.y + solid.h - 0.02) {
      player.y = solid.y + solid.h;
    } else {
      continue;
    }
    player.vy = 0;
  }
}

function signalActive(id) {
  if (!id) return true;
  if (id === "joined") return state.merged;
  const mover = byId(id);
  if (mover) return mover.stage >= mover.stops.length;
  const value = state.signals.get(id);
  if (value === true || (Number.isFinite(value) && value > state.elapsed)) return true;
  const lever = station.levers.find(item => item.id === id);
  return lever?.mode === "hold" && state.players[0].grounded && near(state.players[0], lever, 28, 12);
}

function leverUnderPlayer() {
  const player = state.players[0];
  return player.grounded && station.levers.find(lever => lever.mode !== "hold" && near(player, lever, 35, 14));
}

function hookPoint(hook) {
  if (!hook.on && !hook.attached) return hook;
  const surface = byId(hook.on ?? hook.id);
  return { x: surface.x + hook.x, y: surface.y + hook.y };
}

function hookStatus(hook) {
  const target = byId(hook.id);
  if (target.stage === target.stops.length || (hook.stage !== undefined && byId(hook.on).stage !== hook.stage)) return "done";
  if (!signalActive(hook.signal) || (target.stage > 0 && hook.after && !signalActive(hook.after))) return "locked";
  if (hook.riders && state.players.filter(player => player.grounded && player.support === target).length < hook.riders) return "riders";
  return "ready";
}

function nearbyHooks() {
  const player = state.players[1];
  return station.hooks.filter(hook => near(player, hookPoint(hook), hook.window ?? 72, 34))
    .sort((a, b) => Number(hookStatus(b) === "ready") - Number(hookStatus(a) === "ready") ||
      Math.abs(hookPoint(a).x - center(player)) - Math.abs(hookPoint(b).x - center(player)));
}

function moveRail(body, dt) {
  const stop = body.stops[body.stage];
  if (!stop) return;
  const dx = stop.x - body.x;
  const dy = stop.y - body.y;
  const distance = Math.hypot(dx, dy);
  const ratio = distance ? Math.min(1, body.speed * dt / distance) : 1;
  body.x += dx * ratio;
  body.y += dy * ratio;
  for (const player of state.players) {
    if (player.grounded && player.support === body) {
      player.x += dx * ratio;
      player.y += dy * ratio;
    }
  }
  if (ratio === 1) {
    body.stage++;
    body.x = stop.x;
    body.y = stop.y;
    playTone(350, 0.23, "triangle");
    sparks(body.x + body.w / 2, body.y, "#b9ce86", 11);
  }
}

function updateMachinery(dt) {
  const lever = leverUnderPlayer();
  if (lever && pressed.has("KeyF") && (lever.mode === "timer" || !signalActive(lever.id))) {
    state.signals.set(lever.id, lever.mode === "timer" ? state.elapsed + lever.seconds : true);
    sparks(lever.x, lever.y - 8, "#f3b54c", 10, true);
    playTone(555, 0.23, "triangle");
  }

  const crab = state.players[1];
  if (!held.has("KeyK")) state.tether = null;
  else {
    const nearby = nearbyHooks();
    const candidate = state.tether?.hook;
    if (!candidate || !nearby.includes(candidate) || hookStatus(candidate) !== "ready") {
      const ready = nearby.find(item => hookStatus(item) === "ready");
      if (ready) state.tether = { hook: ready, cast: 0, player: crab, target: byId(ready.id) };
      else state.tether = null;
    }
    const tether = state.tether;
    if (tether) {
      tether.cast = Math.min(1, tether.cast + dt * 8);
      if (tether.cast === 1) moveRail(tether.target, dt);
    }
  }
  for (const body of state.movers.values()) {
    if (body.automatic && signalActive(body.automatic)) moveRail(body, dt);
  }
}

function checkpointRooms() {
  for (const [index, player] of state.players.entries()) {
    if (!player.grounded) continue;
    const x = courseX(center(player));
    const deck = state.merged || index === 1 ? lowerDeck : upperDeck;
    if (Math.abs(feet(player) - deck) > 12) continue;
    const roomIndex = station.rooms.findLastIndex((room, roomIndex) =>
      roomIndex > state.reachedRooms[index] && Boolean(room.split) !== state.merged &&
      x >= room.x + 39 && x < room.x + 150);
    if (roomIndex >= 0) state.reachedRooms[index] = roomIndex;
  }
  const common = Math.min(...state.reachedRooms);
  if (common <= state.checkpointIndex) return;
  state.checkpointIndex = common;
  const x = station.rooms[common].x;
  setCheckpoint([
    { x: worldX(x + 63), y: state.merged ? lowerDeck : upperDeck },
    { x: worldX(x + 95), y: lowerDeck },
  ]);
}

function meetingAndExit() {
  const meeting = station.meeting;
  if (!state.merged) {
    state.arrived = state.arrived.map((arrived, index) => arrived ||
      (state.players[index].grounded && near(state.players[index], meeting, meeting.w / 2 - 12, 34)));
    if (state.arrived.every(Boolean)) {
      state.merged = true;
      state.sharedX = meeting.x;
      state.sharedY = meeting.y;
      game.classList.add("shared");
      state.checkpointIndex = station.pre.length - 1;
      state.reachedRooms = [state.checkpointIndex, state.checkpointIndex];
      setCheckpoint([{ x: meeting.x - 37, y: meeting.y }, { x: meeting.x + 37, y: meeting.y }]);
      sparks(meeting.x, meeting.y - 24, "#fae5a6", 22, true);
      playTone(515, 0.32, "triangle");
    }
  }

  if (state.merged && state.players.every(player => player.grounded && near(player, station.exit, 61, 26))) {
    state.won = true;
    complete.add(levelIndex);
    saveProgress();
    updatePicker();
    setObjective("Bölüm tamamlandı.");
    document.querySelector("#finish-chapter").textContent = "BÖLÜM " + chapter() + " / " + campaign.length;
    document.querySelector("#finish-title").textContent = levelIndex === campaign.length - 1 ? "Son makara kapandı!" : "Birlikte başardınız.";
    next.hidden = levelIndex === campaign.length - 1;
    finish.hidden = false;
    playTone(675, 0.45, "triangle");
  }
}

function tick(dt) {
  if (state.won) return;
  state.elapsed += dt;
  updateMachinery(dt);
  state.gateOpen = new Set(station.gates.filter(gate => signalActive(gate.signal) ||
    state.players.some(player => overlaps(player, gate))));
  const solids = [...station.platforms, ...state.movers.values(), ...station.gates.filter(gate => !state.gateOpen.has(gate))];
  for (const player of state.players) movePlayer(player, solids, dt);
  const [first, second] = state.players;
  if (state.players.some(player => player.y > lowerDeck + 176) ||
      (!state.merged && courseX(center(first)) < courseX(station.meeting.x) - 150 && feet(first) > upperDeck + 150)) {
    restoreCheckpoint("Düştünüz. İkiniz de son kontrol noktasındasınız.");
    return;
  }

  meetingAndExit();
  checkpointRooms();
  if (!state.won) updateObjective();

  state.players.forEach((player, i) => {
    const camera = state.cameras[i];
    camera.x = approach(camera.x, center(player) + player.facing * 87, 5, dt);
    camera.y = approach(camera.y, feet(player), 4.3, dt);
  });
  state.sharedX = approach(state.sharedX, (center(first) + center(second)) / 2, 4.3, dt);
  state.sharedY = approach(state.sharedY, (feet(first) + feet(second)) / 2, 4.3, dt);
  const sharedScale = Math.min(1310 / (Math.abs(first.x - second.x) + 290), 520 / (Math.abs(first.y - second.y) + 220));
  state.sharedScale = approach(state.sharedScale, clamp(sharedScale, 0.31, 1.12), 3.6, dt);
  if (state.merged) state.split = Math.max(0, state.split - dt * 2.1);
  state.particles = state.particles.filter(particle => {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 240 * dt;
    return particle.life > 0;
  });
}

function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function line(x1, y1, x2, y2, color, weight = 1) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke();
}

function circle(x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

const ink = "#39281e";
const cream = "#fff0c6";
const carnival = new Image();
carnival.src = "assets/gelgit-panayiri.jpg";

function backdrop(x, w, camera, lift) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#f4d58c");
  sky.addColorStop(0.55, "#ffe8b1");
  sky.addColorStop(1, "#5b9e92");
  rect(x, 0, w, height, sky);
  if (carnival.naturalWidth) {
    const ratio = carnival.naturalWidth / carnival.naturalHeight;
    const imageWidth = Math.max(w * 1.1, (height + 82) * ratio);
    const imageHeight = imageWidth / ratio;
    const pan = clamp(camera / station.width, 0, 1);
    ctx.drawImage(carnival, x - (imageWidth - w) * (0.13 + pan * 0.74),
      -(imageHeight - height) * 0.32 + lift * 0.06, imageWidth, imageHeight);
  }
  rect(x, 0, w, height, "#f0c48212");
}

function paint(path, fill, weight = 2) {
  ctx.fillStyle = fill;
  ctx.fill(path);
  if (weight) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = weight;
    ctx.stroke(path);
  }
}

function oval(x, y, rx, ry, fill, weight = 2, angle = 0) {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  paint(path, fill, weight);
}

function panel(x, y, w, h, radius, fill, weight = 2) {
  const path = new Path2D();
  path.roundRect(x, y, w, h, radius);
  paint(path, fill, weight);
}

function paintShape(shape, fill, weight = 2) {
  paint(new Path2D(shape), fill, weight);
}

function ring(x, y, radius, color, weight = 1) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke();
}

function drawPlatform({ x, y, w, h, accent }) {
  const edge = accent === "copper" ? "#f3b54c" : accent === "mint" ? "#79c1a7" : "#f1d39a";
  const side = accent === "mint" ? "#43877a" : "#9d6341";
  if (h > 48) {
    rect(x + 1, y, w - 2, h, "#a76e4b");
    for (let post = x + 8; post < x + w - 6; post += 59) {
      const panelWidth = Math.min(49, x + w - post - 5);
      rect(post, y + 16, panelWidth, h - 17, "#bb8857");
      line(post, y + 15, post, y + h, ink, 2);
      if (panelWidth > 18) {
        line(post + 6, y + 28, post + 8, y + Math.min(h - 4, 130), "#e9ba7c", 2);
        line(post + panelWidth - 3, y + 38, post + 7, y + Math.min(h - 5, 106), "#865138", 3);
      }
    }
    line(x, y, x, y + h, ink, 2.5);
    line(x + w, y, x + w, y + h, ink, 2.5);
  }
  const deck = Math.min(h, 23);
  panel(x, y, w, deck, 3, side, 3);
  panel(x, y, w, 9, 3, edge, 2);
  for (let slat = x + 11; slat < x + w - 5; slat += 27) {
    line(slat + 9, y + 1, slat + 6, y + 8, "#674530", 1.25);
    circle(slat, y + 15, 1.5, "#3d2a20");
    line(slat + 5, y + 14, slat + 15, y + 13, "#f3d19f7f", 1);
  }
}

function label(text, x, y, color = ink, size = 12) {
  ctx.font = "900 " + size + "px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function sign(x, y, text, color) {
  const size = Math.max(86, text.length * 7.4 + 24);
  panel(x - size / 2 + 2, y - 17, size, 29, 7, "#68432f4c", 0);
  panel(x - size / 2, y - 20, size, 29, 8, cream);
  circle(x - size / 2 + 6, y - 5, 1.8, color);
  circle(x + size / 2 - 6, y - 5, 1.8, color);
  label(text, x, y - 1, color, 12);
}

function flagpole(x, y, color) {
  line(x, y + 38, x, y, ink, 3);
  oval(x, y, 3, 3, "#f4bf60", 1.2);
  const ripple = Math.sin(state.elapsed * 5 + x * 0.1) * 3;
  const pennant = new Path2D();
  pennant.moveTo(x, y + 4);
  pennant.quadraticCurveTo(x + 12, y - 1 + ripple, x + 29, y + 7);
  pennant.quadraticCurveTo(x + 12, y + 17 + ripple, x, y + 19);
  pennant.closePath();
  paint(pennant, color, 1.5);
}

function drawFixtures(left, right) {
  const visible = (x, margin = 140) => x >= left - margin && x <= right + margin;
  for (const marker of station.signs) {
    if (visible(marker.x)) sign(marker.x, marker.y, marker.text, "#59402e");
  }
  for (const room of station.rooms) {
    const x = worldX(room.x + 37);
    if (visible(x)) flagpole(x, lowerDeck - 38, room.split ? "#69ad93" : "#da7453");
  }
  for (const gate of station.gates) {
    if (!visible(gate.x)) continue;
    const open = state.gateOpen.has(gate);
    if (!open) {
      panel(gate.x, gate.y, gate.w, gate.h, 2, "#b58757", 3);
      for (let y = gate.y + 19; y < gate.y + gate.h - 10; y += 27) {
        line(gate.x + 3, y + 11, gate.x + gate.w - 3, y - 3, ink, 4.5);
        line(gate.x + 3, y + 10, gate.x + gate.w - 3, y - 4, "#eed497", 2);
      }
    }
    panel(gate.x - 4, gate.y + gate.h - 37, gate.w + 8, 20, 4, "#bf8a59");
    oval(gate.x + gate.w / 2, gate.y + gate.h - 27, 5, 5, open ? "#a0cd7a" : "#e77f58", 1.5);
    if (!open) sign(gate.x, gate.y + gate.h - 53, gate.name, "#86422f");
  }
  for (const lever of station.levers) {
    if (!visible(lever.x)) continue;
    const active = signalActive(lever.id);
    const color = active ? "#8bbd69" : "#de8a4f";
    panel(lever.x - 24, lever.y - 6, 48, 7, 3, "#8a5536");
    panel(lever.x - 19, lever.y - (active ? 10 : 14), 38, 6, 2, color, 1.6);
    sign(lever.x, lever.y - 52, lever.label, "#833b29");
    if (lever.mode === "timer" && active) {
      const remaining = (state.signals.get(lever.id) - state.elapsed) / lever.seconds;
      panel(lever.x - 29, lever.y - 22, 58, 6, 2, "#895038", 1.2);
      rect(lever.x - 28, lever.y - 21, 56 * remaining, 4, "#d5e18b");
    }
  }
  for (const body of state.movers.values()) {
    if (!visible(body.x, 430)) continue;
    ctx.save();
    ctx.setLineDash([6, 7]);
    let previous = station.movers.find(item => item.id === body.id);
    for (const stop of body.stops) {
      line(previous.x + body.w / 2, previous.y + 7, stop.x + body.w / 2, stop.y + 7, "#60462db3", 2.6);
      previous = stop;
    }
    ctx.restore();
    if (body.type === "crate") {
      panel(body.x, body.y, body.w, body.h, 2, "#bf8b53", 2.8);
      line(body.x + 5, body.y + body.h - 4, body.x + body.w - 5, body.y + 4, "#785136", 5);
      panel(body.x, body.y, body.w, 7, 2, "#e7ad6b", 1.6);
    } else {
      drawPlatform(body);
    }
  }
  for (const hook of station.hooks) {
    const point = hookPoint(hook);
    if (!visible(point.x)) continue;
    const status = hookStatus(hook);
    const ready = status === "ready";
    const color = ready ? "#4d9c79" : "#98694a";
    oval(point.x, point.y - 12, 8, 9, cream, 2.6);
    ring(point.x, point.y - 12, 4, color, 1.9);
    if (status === "done") continue;
    if (state.tether?.hook === hook) {
      const body = byId(hook.id);
      const endpoint = body.stops[body.stage];
      if (endpoint) {
        const start = body.stops[body.stage - 1] ?? station.movers.find(item => item.id === body.id);
        const total = Math.hypot(endpoint.x - start.x, endpoint.y - start.y);
        const remaining = Math.hypot(endpoint.x - body.x, endpoint.y - body.y);
        panel(point.x - 19, point.y - 29, 38, 6, 2, "#694e32", 1.5);
        rect(point.x - 18, point.y - 28, total ? 36 * (1 - remaining / total) : 36, 4, "#c3da93");
      }
    }
    const player = state.players[1];
    if (near(player, point, (hook.window ?? 72) + 40, 52)) {
      const requirement = status === "locked" ? "güç bekliyor" : status === "riders" ? "ikisi de binsin" : "K";
      sign(point.x, point.y - 52, hook.name + " · " + requirement, ready ? "#205851" : "#833b29");
    }
  }
  if (state.tether) drawTether(state.tether);

  const meeting = station.meeting;
  if (visible(meeting.x, meeting.w / 2) && !state.merged) {
    panel(meeting.x - meeting.w / 2 + 16, meeting.y - 4, meeting.w - 32, 7, 3, "#dfb559", 1.4);
    for (const [index, offset] of [-34, 34].entries()) {
      oval(meeting.x + offset, meeting.y - 47, 15, 14, state.arrived[index] ? "#a7ca7f" : cream);
      label(state.arrived[index] ? "✓" : (index === 0 ? "K" : "H"), meeting.x + offset, meeting.y - 42);
    }
  }
  const exit = station.exit;
  if (visible(exit.x)) {
    sign(exit.x, exit.y - 112, "ÇIKIŞ", "#205851");
    panel(exit.x - 46, exit.y - 92, 92, 94, 32, "#944f38", 3);
    panel(exit.x - 37, exit.y - 84, 74, 88, 26, "#efbd72", 2.5);
    panel(exit.x - 27, exit.y - 72, 54, 74, 18, "#4e9777");
    line(exit.x, exit.y - 71, exit.x, exit.y, ink, 1.8);
    oval(exit.x - 10, exit.y - 38, 3, 4, cream, 1.4);
    oval(exit.x + 10, exit.y - 38, 3, 4, cream, 1.4);
  }
}

function drawTether({ player, hook, cast }) {
  const ring = hookPoint(hook);
  const handX = center(player) + Math.sign(ring.x - center(player)) * 18;
  const handY = player.y + 19;
  const endX = handX + (ring.x - handX) * cast;
  const endY = handY + (ring.y - 12 - handY) * cast;
  const length = Math.hypot(endX - handX, endY - handY);
  const angle = Math.atan2(endY - handY, endX - handX);
  line(handX, handY, endX, endY, ink, 2.6);
  for (let i = 4; i < length; i += 8) {
    const progress = i / length;
    oval(handX + (endX - handX) * progress, handY + (endY - handY) * progress,
      4.8, i % 2 ? 2.2 : 3.1, "#e5ba69", 1.3, angle);
  }
  oval(endX, endY, 4, 4, "#e4af63", 1.4);
}

function drawFirefly(player, stride) {
  // Wings, abdomen, and boots have different rhythms so the pose stays readable at rest.
  const flutter = Math.sin(state.elapsed * (player.grounded ? 9 : 24)) * 0.19;
  oval(-10, 11, 5.1, 10.2, "#eaecc8", 1.4, -0.55 + flutter);
  oval(-11, 19, 4.6, 8.1, "#faf0c7", 1.4, -1.03 - flutter);
  oval(-9, 23, 8, 6.1, "#f4b446", 1.8, -0.25);
  oval(-12.5, 23, 2.4, 2.7, "#ffe497", 0);
  oval(-1, 19, 8, 10.1, "#d76240", 2);
  line(-4, 25, -7 + stride * 4, 33, ink, 2.8);
  line(4, 25, 5 - stride * 4, 33, ink, 2.8);
  oval(-5 + stride * 4, 34, 5.8, 3.5, "#ae4d36", 1.6, -0.12);
  oval(7 - stride * 4, 34, 6.2, 3.7, "#e17842", 1.7, -0.12);
  oval(3, 7, 11.3, 10.3, "#f3af54", 2.1, -0.13);
  line(-4, 1, -8, -8, ink, 1.8);
  line(2, -1, 2, -10, ink, 1.8);
  oval(-8, -8, 2.5, 2.4, "#e59449", 1.4);
  oval(2, -10, 2.3, 2.3, "#f1bc5b", 1.3);
  oval(4.5, 5.5, 3.6, 4.7, cream, 1.3);
  oval(10.7, 5, 3.4, 4.5, cream, 1.2);
  oval(5.6, 6.4, 1.4, 2.1, ink, 0);
  oval(11.5, 5.8, 1.4, 2.1, ink, 0);
  ctx.beginPath();
  ctx.moveTo(3, 12);
  ctx.quadraticCurveTo(7, 16, 11, 11);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = ink;
  ctx.stroke();
  if (!player.grounded && player.jumps && player.vy < -60) {
    const length = 6 + Math.sin(state.elapsed * 43) * 2;
    oval(-5, 39 + length / 2, 3.1, length, "#ef8044", 1.4, 0.26);
    oval(6, 38 + length / 2, 3.2, length - 0.6, "#ffbe57", 1.4, -0.18);
  }
}

function drawCrab(stride, pulling) {
  line(-8, 25, -14 + stride * 4, 33, ink, 3);
  line(-5, 26, -8 - stride * 3, 35, ink, 3.2);
  line(7, 25, 12 - stride * 4, 34, ink, 3.2);
  oval(0, 21, 15, 11.7, "#6ba891", 2.2);
  oval(-8, 22, 6, 6, "#d49d58", 1.8);
  ring(-8, 22, 3.1, ink, 1.35);
  line(-8, 18, -8, 25, ink, 1.2);
  line(2, 10, 4, 3, ink, 2.4);
  line(9, 11, 11, 4, ink, 2.4);
  oval(4, 3, 4.7, 4.5, cream, 1.6);
  oval(11, 4, 4.4, 4.4, cream, 1.6);
  oval(5.2, 3.7, 1.7, pulling ? 1 : 2, ink, 0);
  oval(12.2, 4.6, 1.7, pulling ? 1 : 2, ink, 0);
  paintShape("M -6 9 Q 2 -4 12 -2 L 10 0 Q 2 1 1 7 L 7 7 L 7 10 Z", "#e7b15f", 1.4);
  ctx.beginPath();
  ctx.moveTo(4, 17);
  ctx.quadraticCurveTo(8, 20, 12, 16);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.save();
  ctx.translate(pulling ? 8 : 3, pulling ? -1 : stride * -2);
  paintShape("M 8 21 Q 12 18 14 17 C 11 12 14 7 20 7 L 19 13 L 24 10 C 28 14 24 20 19 20 Q 15 25 11 26 Z", "#e2a25a", 1.9);
  ctx.restore();
  oval(-13, 24 + stride * 2, 4.5, 3.2, "#e4aa61", 1.6);
}

function drawPlayer(player, index) {
  const { x, y, facing } = player;
  const pulling = state.tether?.player === player;
  const direction = pulling ? Math.sign(hookPoint(state.tether.hook).x - center(player)) || facing : facing;
  const stride = player.grounded ? Math.sin(state.elapsed * 24 + index) * clamp(Math.abs(player.vx) / 85, 0, 1) : 0;
  const breath = Math.sin(state.elapsed * 4 + index) * 0.045;
  const airborne = player.grounded ? 0 : clamp(player.vy / 750, -0.14, 0.14);
  const crab = player.ability === "chain";
  if (player.grounded) oval(center(player), feet(player) + 1, 17, 3.5, "#37291d55", 0);

  ctx.save();
  ctx.translate(x + player.w / 2, y + 34);
  ctx.scale(direction * (1 - breath), 1 + breath - airborne);
  ctx.rotate(pulling ? -0.11 : stride * 0.035 + airborne * 0.55);
  ctx.translate(0, -34);
  if (crab) drawCrab(stride, pulling);
  else drawFirefly(player, stride);
  ctx.restore();
}

function drawWater(left, right, bottom) {
  const waterline = lowerDeck + 129;
  if (bottom < waterline) return;
  const offset = (state.elapsed * 15) % 72;
  rect(left, waterline + 7, right - left, bottom - waterline, "#3e9389a6");
  ctx.beginPath();
  for (let x = Math.floor(left / 72) * 72 - 72 + offset; x < right + 72; x += 72) {
    ctx.moveTo(x, waterline);
    ctx.quadraticCurveTo(x + 15, waterline - 10, x + 28, waterline + 1);
    ctx.quadraticCurveTo(x + 43, waterline + 11, x + 65, waterline - 2);
  }
  ctx.strokeStyle = "#f2dea9ad";
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawScene(left, viewport, camera, cameraY, scale) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, 0, viewport, height);
  ctx.clip();
  backdrop(left, viewport, camera, clamp((lowerDeck - cameraY) * 0.28, 0, 110));
  ctx.translate(left + viewport / 2 - camera * scale, 427 - cameraY * scale);
  ctx.scale(scale, scale);
  const span = viewport / scale / 2;
  drawWater(camera - span, camera + span, cameraY + (height - 427) / scale);
  for (const platform of station.platforms) {
    if (platform.x + platform.w >= camera - span && platform.x <= camera + span) drawPlatform(platform);
  }
  drawFixtures(camera - span, camera + span);
  state.players.forEach(drawPlayer);
  const sceneOpacity = ctx.globalAlpha;
  for (const particle of state.particles) {
    ctx.globalAlpha = sceneOpacity * clamp(particle.life * 3, 0, 1);
    if (particle.star) {
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.life * 8);
      paintShape("M 0 -4 Q 1 -1 4 0 Q 1 1 0 4 Q -1 1 -4 0 Q -1 -1 0 -4 Z", particle.color, 0.8);
      ctx.restore();
    } else {
      oval(particle.x, particle.y, 2.5, 2.1, "#f5daa2", 0.7);
    }
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(left, 0, viewport, height);
  ctx.clip();
  const vignette = ctx.createRadialGradient(left + viewport / 2, height * 0.53, height * 0.24, left + viewport / 2, height * 0.53, Math.hypot(viewport / 2, height / 2));
  vignette.addColorStop(0, "transparent");
  vignette.addColorStop(1, "#55301e4a");
  rect(left, 0, viewport, height, vignette);
  ctx.restore();
}

function render() {
  const split = state.split;
  if (split < 1) drawScene(0, width, state.sharedX, state.sharedY, state.sharedScale);
  if (split > 0) {
    ctx.globalAlpha = split;
    drawScene(0, width / 2, state.cameras[0].x, state.cameras[0].y, 1.12);
    drawScene(width / 2, width / 2, state.cameras[1].x, state.cameras[1].y, 1.12);
    line(width / 2, 0, width / 2, height, "#39271e", 6);
    line(width / 2, 0, width / 2, height, "#ffdd97", 2);
    ctx.globalAlpha = 1;
  }
}

readProgress();
loadLevel();
let previous = performance.now();
let accumulated = 0;
const step = 1 / 120;
function frame(now) {
  accumulated += Math.min((now - previous) / 1000, 0.05);
  previous = now;
  while (accumulated >= step) {
    tick(step);
    pressed.clear();
    accumulated -= step;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
