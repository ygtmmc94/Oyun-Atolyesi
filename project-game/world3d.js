"use strict";

const worldStep = 1 / 120;
const pilotRadius = 0.28;
const pilotHeight = 0.88;
const gravity3D = 19;
const poweredPullSeconds = 4;
const portalEntryRadius = 1.15;
const portalInteractRadius = 1.85;
const portalHeight = 2.15;

const distanceXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp3D = (n, low, high) => Math.min(high, Math.max(low, n));
const smooth3D = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const top3D = body => body.y + body.h;

function blocksShot(start, end, body) {
  let first = 0;
  let last = 1;
  for (const [axis, low, high] of [
    ["x", body.x - body.w / 2, body.x + body.w / 2],
    ["y", body.y, top3D(body)],
    ["z", body.z - body.d / 2, body.z + body.d / 2],
  ]) {
    const delta = end[axis] - start[axis];
    if (Math.abs(delta) < 0.0001) {
      if (start[axis] < low || start[axis] > high) return false;
      continue;
    }
    const a = (low - start[axis]) / delta;
    const b = (high - start[axis]) / delta;
    first = Math.max(first, Math.min(a, b));
    last = Math.min(last, Math.max(a, b));
    if (first > last) return false;
  }
  return first > 0.005 && first < 0.965;
}
const footprint = (p, box, margin = 0) =>
  Math.abs(p.x - box.x) < box.w / 2 + margin && Math.abs(p.z - box.z) < box.d / 2 + margin;

function newPilot(point, index) {
  return { ...point, index, vx: 0, vy: 0, vz: 0, grounded: false, support: null, grace: 0,
    airJump: index === 0, intentX: 0, intentZ: 0, buffer: 0, face: Math.PI / 2, transfer: 0, momentum: 0 };
}

class ChamberWorld {
  constructor(level) {
    this.level = level;
    this.pilots = level.start.map(newPilot);
    this.movers = new Map(level.movers.map(body => [body.id, { ...body, stage: 0, cleared: false }]));
    this.flags = new Map();
    this.arrived = [false, false];
    this.reached = [-1, -1];
    this.joined = false;
    this.won = false;
    this.tether = null;
    this.hookMemory = null;
    this.swing = null;
    this.swingLock = false;
    this.shots = [];
    this.puffs = [];
    this.obstructed = new Set();
    this.elapsed = 0;
    this.events = [];
    this.groundSpawns();
    this.checkpoint = this.snapshot(level.start, -1);
  }

  groundSpawns() {
    const solids = this.solids;
    for (const pilot of this.pilots) {
      const support = solids.find(box => Math.abs(top3D(box) - pilot.y) < 0.001 && footprint(pilot, box));
      if (support) Object.assign(pilot, { grounded: true, support });
    }
  }

  snapshot(spawns, room) {
    const untouched = id => {
      const match = /^r(\d+)/.exec(id);
      return match && Number(match[1]) >= Math.max(0, room);
    };
    return {
      spawns,
      room,
      joined: this.joined,
      movers: this.level.movers.map(original => {
        const body = untouched(original.id) ? { ...original, stage: 0, cleared: false } : this.movers.get(original.id);
        return { id: body.id, x: body.x, y: body.y, z: body.z, stage: body.stage, cleared: body.cleared };
      }),
      flags: [...this.flags].filter(([id, value]) => value === true && !untouched(id)),
    };
  }

  restore(reason = "reset") {
    const saved = this.checkpoint;
    this.pilots = saved.spawns.map(newPilot);
    for (const body of saved.movers) Object.assign(this.movers.get(body.id), body);
    this.flags = new Map(saved.flags);
    this.arrived = saved.joined ? [true, true] : [false, false];
    this.reached = [saved.room, saved.room];
    this.joined = saved.joined;
    this.won = false;
    this.tether = null;
    this.hookMemory = null;
    this.swing = null;
    this.swingLock = false;
    this.shots = [];
    this.puffs = [];
    this.obstructed.clear();
    this.groundSpawns();
    this.events.push({ type: reason });
  }

  pilotOn(pilot, point, radius = 0.84) {
    return pilot.grounded && Math.abs(pilot.y - point.y) < 0.24 && distanceXZ(pilot, point) <= radius;
  }

  active(id) {
    if (!id) return true;
    if (id === "joined") return this.joined;
    const object = this.movers.get(id);
    if (object) return object.cleared;
    const flag = this.flags.get(id);
    if (flag === true || flag === "armed" || (typeof flag === "number" && flag > this.elapsed)) return true;
    const pad = this.level.pads.find(item => item.id === id);
    if (!pad) return false;
    if (pad.type === "secondLatch") return false;
    if (pad.type === "cargo") return [...this.movers.values()].some(body =>
      body.kind === "crate" && Math.abs(body.y - pad.y) < 0.23 && distanceXZ(body, pad) <= pad.radius * 0.65);
    return this.pilots.some(pilot =>
      (pad.type !== "first" || pilot.index === 0) &&
      (pad.type !== "second" || pilot.index === 1) &&
      (this.pilotOn(pilot, pad, pad.radius) || (pad.deck && pilot.grounded && pilot.support === pad.deck)));
  }

  gateOpen(gate) {
    return this.active(gate.signal);
  }

  intersects(pilot, box, padding = pilotRadius) {
    return pilot.y < top3D(box) - 0.0001 && pilot.y + pilotHeight > box.y + 0.0001 && footprint(pilot, box, padding);
  }

  get solids() {
    return [...this.level.solids, ...this.movers.values(),
      ...(this.level.fields ?? []).filter(piece => this.active(piece.signal)),
      ...this.level.barriers.filter(gate => !this.gateOpen(gate))];
  }

  socketPoint(socket) {
    if (!socket.on) return socket;
    const body = this.movers.get(socket.on);
    return { x: body.x + socket.x, z: body.z + socket.z, y: top3D(body) + socket.y };
  }

  socketStatus(socket) {
    const body = this.movers.get(socket.id);
    if (socket.recall) {
      const base = this.level.movers.find(item => item.id === socket.id);
      return body.x === base.x && body.y === base.y && body.z === base.z ? "done" : "ready";
    }
    if (body.stage >= body.stops.length || (socket.stage !== undefined && socket.stage !== body.stage)) return "done";
    if (!this.active(socket.require) || (body.stage > 0 && !this.active(socket.after))) return "locked";
    if (socket.riders && this.pilots.filter(pilot => pilot.grounded &&
      (pilot.support === body || (pilot.index === 0 && pilot.x >= socket.far && Math.abs(pilot.y) < 0.14))).length < socket.riders) {
      return "riders";
    }
    return "ready";
  }

  inHookRange(socket, retained = false) {
    const pilot = this.pilots[1];
    const point = this.socketPoint(socket);
    const tolerance = retained ? 0.42 : 0;
    const range = (socket.range ?? (socket.on ? 2.04 : 1.68)) + tolerance;
    return Math.abs(pilot.y - point.y) <= 0.36 + tolerance * 0.3 && distanceXZ(pilot, point) <= range &&
      (pilot.grounded || pilot.grace > 0 || (pilot.y >= point.y - 0.08 && Math.abs(pilot.vy) < 0.85));
  }

  nearbySockets() {
    const pilot = this.pilots[1];
    return this.level.sockets.filter(socket => this.inHookRange(socket))
      .sort((a, b) => Number(this.socketStatus(b) === "ready") - Number(this.socketStatus(a) === "ready") ||
        Number(Boolean(a.recall)) - Number(Boolean(b.recall)) ||
        distanceXZ(pilot, this.socketPoint(a)) - distanceXZ(pilot, this.socketPoint(b)));
  }

  railHook(held, dt) {
    if (!held || this.swing) {
      if (this.tether && !this.tether.finished) this.hookMemory = { ...this.tether, until: this.elapsed + 0.42 };
      this.tether = null;
      return;
    }
    let bound = this.tether;
    if (bound?.finished) {
      if (this.inHookRange(bound.socket, true)) return;
      const next = this.nearbySockets().find(socket => !socket.recall && this.socketStatus(socket) === "ready");
      if (!next) return;
      this.tether = bound = { socket: next, cast: 0, active: true, finished: false };
    }
    if (bound && !this.inHookRange(bound.socket, true)) {
      bound.active = false;
      const next = this.nearbySockets().find(socket => !socket.recall && this.socketStatus(socket) === "ready");
      if (!next) return;
      this.tether = { socket: next, cast: 0, active: true, finished: false };
    }
    if (!bound) {
      const socket = this.nearbySockets().find(candidate => this.socketStatus(candidate) !== "done");
      if (!socket) return;
      const memory = this.hookMemory;
      const cast = memory?.socket === socket && memory.until >= this.elapsed ? memory.cast : 0;
      this.tether = { socket, cast, active: false, finished: false };
    }
    const tether = this.tether;
    const status = this.socketStatus(tether.socket);
    tether.finished = status === "done";
    tether.active = status === "ready";
    if (!tether.active) return;
    tether.cast = Math.min(1, tether.cast + dt * 11);
    if (tether.cast === 1) {
      const power = tether.socket.require;
      if (this.flags.get(power) === "armed") this.flags.set(power, this.elapsed + poweredPullSeconds);
      this.moveObject(this.movers.get(tether.socket.id), dt, tether.socket.recall);
    }
  }

  swingCandidate() {
    if (!this.level.tools?.swing) return null;
    const crab = this.pilots[1];
    return (this.level.swings ?? []).find(anchor =>
      distanceXZ(crab, anchor.launch) <= 1.15 && crab.y >= -0.16 && crab.y < 1.47);
  }

  swingStep(input, dt) {
    const crab = this.pilots[1];
    if (!input.action) this.swingLock = false;
    if (!this.swing && input.action && !this.swingLock && !this.tether) {
      const anchor = this.swingCandidate();
      if (anchor) {
        this.swing = {
          anchor,
          angle: clamp3D(Math.atan2(crab.x - anchor.x, anchor.y - crab.y - 0.57), -1.03, -0.32),
          speed: Math.max(0.16, crab.vx * 0.12),
        };
        crab.grounded = false;
        crab.grace = 0;
        crab.support = null;
        this.events.push({ type: "swing" });
      }
    }
    if (!this.swing) return false;
    const swing = this.swing;
    const { anchor } = swing;
    const dx = input.x || 0;
    if (!input.action || input.jump) {
      crab.vx = clamp3D(anchor.rope * Math.cos(swing.angle) * swing.speed, -6.1, 6.1);
      crab.vy = clamp3D(anchor.rope * Math.sin(swing.angle) * swing.speed + (input.jump ? 0.95 : 0), -4.2, 4.35);
      crab.vz = 0;
      crab.momentum = 0.28;
      crab.buffer = 0;
      this.swing = null;
      this.swingLock = input.action;
      return true;
    }

    swing.speed = clamp3D(swing.speed + dt *
      (dx * 4.2 - gravity3D / anchor.rope * Math.sin(swing.angle) - swing.speed * 0.32), -2.2, 2.2);
    swing.angle += swing.speed * dt;
    if (Math.abs(swing.angle) > 1.035) {
      swing.angle = clamp3D(swing.angle, -1.035, 1.035);
      swing.speed *= -0.38;
    }
    crab.x = anchor.x + anchor.rope * Math.sin(swing.angle);
    crab.z = anchor.z;
    crab.y = anchor.y - anchor.rope * Math.cos(swing.angle) - 0.57;
    crab.vx = 0;
    crab.vy = 0;
    crab.vz = 0;
    crab.face = dx < 0 ? -Math.PI / 2 : Math.PI / 2;
    return true;
  }

  shotTarget(kind) {
    const pilot = this.pilots[kind === "portal" ? 0 : 1];
    const origin = { x: pilot.x, y: pilot.y + 0.63, z: pilot.z };
    const solids = this.solids;
    const range = kind === "portal" ? 12.2 : 10.35;
    const closest = (this.level.targets ?? []).filter(target =>
      target.kind === kind && this.active(target.require) && !this.active(target.id) &&
      (!target.perch || (Math.abs(pilot.y - target.perch.y) < 0.26 && footprint(pilot, target.perch))) &&
      !this.shots.some(shot => shot.target === target)).map(target => {
      const dx = target.x - pilot.x;
      const dz = target.z - pilot.z;
      const distance = Math.hypot(dx, dz);
      const facing = (Math.sin(pilot.face) * dx + Math.cos(pilot.face) * dz) / (distance || 1);
      return { target, distance, facing };
    }).filter(item => item.distance <= range && (item.facing > 0.31 || (item.target.autoPad && this.active(item.target.autoPad))) &&
      !solids.some(body => body.signal !== item.target.id && blocksShot(origin, item.target, body)))
      .sort((a, b) => (b.facing - a.facing) * 2.5 + (a.distance - b.distance) * 0.13)[0];
    return closest?.target;
  }

  shoot(kind) {
    if (!this.level.tools?.[kind] || (kind === "burst" && this.swing)) return;
    const target = this.shotTarget(kind);
    if (!target) {
      this.events.push({ type: "noShot", kind });
      return;
    }
    const pilot = this.pilots[kind === "portal" ? 0 : 1];
    const origin = { x: pilot.x, y: pilot.y + 0.63, z: pilot.z };
    this.shots.push({ origin, target, kind, progress: 0, duration: 0.11 + distanceXZ(pilot, target) / 26 });
    this.events.push({ type: "shot" });
  }

  stepShots(input, dt) {
    if (input[0].portal) this.shoot("portal");
    if (input[1].burst) this.shoot("burst");
    for (const shot of this.shots) {
      shot.progress = Math.min(1, shot.progress + dt / shot.duration);
      if (shot.progress !== 1) continue;
      if (!this.active(shot.target.require)) continue;
      this.flags.set(shot.target.id, true);
      this.puffs.push({ ...shot.target, life: shot.kind === "burst" ? 0.65 : 0.42 });
      this.events.push({ type: shot.kind === "burst" ? "burst" : "portal" });
    }
    this.shots = this.shots.filter(shot => shot.progress < 1);
    this.puffs = this.puffs.filter(puff => (puff.life -= dt) > 0);
  }

  moveObject(body, dt, recall = false) {
    const goal = recall ? this.level.movers.find(item => item.id === body.id) : body.stops[body.stage];
    if (!goal) return;
    const dx = goal.x - body.x, dy = goal.y - body.y, dz = goal.z - body.z;
    const distance = Math.hypot(dx, dy, dz);
    const fraction = distance ? Math.min(1, body.speed * dt / distance) : 1;
    const start = { x: body.x, y: body.y, z: body.z };
    const before = this.pilots.map(({ x, y, z }) => ({ x, y, z }));
    const obstacles = this.solids.filter(box => box !== body);
    const moved = [dx * fraction, dy * fraction, dz * fraction];
    const pause = () => {
      Object.assign(body, start);
      this.pilots.forEach((pilot, index) => Object.assign(pilot, before[index]));
      if (!this.obstructed.has(body.id)) this.events.push({ type: "blockedRail" });
      this.obstructed.add(body.id);
    };
    body.x += moved[0];
    body.y += moved[1];
    body.z += moved[2];
    for (const [index, player] of this.pilots.entries()) {
      if (player.grounded && player.support === body) {
        player.x += moved[0];
        player.y += moved[1];
        player.z += moved[2];
      } else if (this.intersects(player, body)) {
        if (dy < -0.001 && player.y + pilotHeight < body.y + 0.2) return pause();
        if (Math.abs(dx) >= Math.abs(dz) && Math.abs(dx) > 0.001) {
          player.x = body.x + Math.sign(dx) * (body.w / 2 + pilotRadius + 0.005);
        } else if (Math.abs(dz) > 0.001) {
          player.z = body.z + Math.sign(dz) * (body.d / 2 + pilotRadius + 0.005);
        } else {
          player.x = body.x + (Math.sign(player.x - body.x) || 1) * (body.w / 2 + pilotRadius + 0.005);
        }
      } else {
        continue;
      }
      if (obstacles.some(box => this.intersects(player, box) && !this.intersects(before[index], box))) return pause();
    }
    this.obstructed.delete(body.id);
    if (fraction === 1) {
      Object.assign(body, { x: goal.x, y: goal.y, z: goal.z, stage: recall ? 0 : body.stage + 1 });
      if (!recall && body.stage >= body.stops.length) body.cleared = true;
      this.events.push({ type: "rail" });
    }
  }

  machinery(input, dt) {
    const spark = this.pilots[0];
    if (input[0].action) {
      const control = this.level.panels.find(panel => this.pilotOn(spark, panel, 1.08));
      if (control && !this.active(control.require)) {
        this.events.push({ type: "lockedControl", requires: control.require });
      } else if (control && (control.mode === "timer" || !this.active(control.id))) {
        this.flags.set(control.id, control.mode === "timer" ? "armed" : true);
        this.events.push({ type: "lever" });
      }
    }

    this.railHook(input[1].action && !this.swingLock, dt);
    for (const body of this.movers.values()) {
      if (body.automatic && this.active(body.automatic)) this.moveObject(body, dt);
    }
    for (const link of this.level.links) {
      if (link.type === "players") continue;
      const body = this.movers.get(link.type);
      const relay = link.signal.replace(/first$/, "");
      if (body.stage !== 1 || this.flags.has(relay + "delivered") || distanceXZ(body, link.from) > 0.055) continue;
      const arrival = { ...body, x: link.to.x, y: link.to.y + 0.025, z: link.to.z };
      if (this.pilots.some(pilot => pilot.support === body || this.intersects(pilot, arrival))) {
        if (!this.obstructed.has(body.id)) this.events.push({ type: "blockedTransfer" });
        this.obstructed.add(body.id);
        continue;
      }
      this.obstructed.delete(body.id);
      this.flags.set(link.signal, true);
      Object.assign(body, arrival);
      this.flags.set(relay + "delivered", true);
      this.events.push({ type: "transfer" });
    }
  }

  movePilot(pilot, input, solids, dt) {
    const arriving = pilot.transfer > 0.30;
    const dx = arriving ? 0 : input.x || 0;
    const dz = arriving ? 0 : input.z || 0;
    pilot.intentX = dx;
    pilot.intentZ = dz;
    const length = Math.max(1, Math.hypot(dx, dz));
    if (dx || dz) pilot.face = Math.atan2(dx, dz);
    const steering = pilot.momentum > 0 ? 3.1 : 20;
    pilot.vx = smooth3D(pilot.vx, dx * 5.8 / length, dx || pilot.momentum > 0 ? steering : 26, dt);
    pilot.vz = smooth3D(pilot.vz, dz * 5.8 / length, dz || pilot.momentum > 0 ? steering : 26, dt);
    pilot.momentum = Math.max(0, pilot.momentum - dt);
    pilot.grace = pilot.grounded ? 0.10 : Math.max(0, pilot.grace - dt);
    pilot.buffer = input.jump && !arriving ? 0.115 : Math.max(0, pilot.buffer - dt);
    if (pilot.buffer && (pilot.grounded || pilot.grace || pilot.airJump)) {
      const boost = !pilot.grounded && !pilot.grace;
      pilot.vy = boost ? 6.03 : 6.55;
      pilot.grace = 0;
      pilot.buffer = 0;
      if (boost) pilot.airJump = false;
      pilot.grounded = false;
      pilot.support = null;
      this.events.push({ type: boost ? "boost" : "jump", pilot: pilot.index, x: pilot.x, y: pilot.y, z: pilot.z });
    }

    for (const [axis, velocity, size] of [["x", "vx", "w"], ["z", "vz", "d"]]) {
      const previous = pilot[axis];
      const proposed = previous + pilot[velocity] * dt;
      const direction = Math.sign(proposed - previous);
      if (!direction) continue;
      pilot[axis] = proposed;
      for (const box of solids) {
        if (!this.intersects(pilot, box)) continue;
        const edge = box[axis] - direction * (box[size] / 2 + pilotRadius);
        if (direction * (previous - edge) > 0.0001) continue;
        pilot[axis] = edge;
        pilot[velocity] = 0;
      }
    }

    const beforeY = pilot.y;
    pilot.vy = Math.max(-12, pilot.vy - gravity3D * dt);
    let nextY = beforeY + pilot.vy * dt;
    let support = null;
    if (pilot.vy <= 0) {
      for (const box of solids) {
        const top = top3D(box);
        if (beforeY < top - 0.0002 || nextY > top || !footprint(pilot, box, pilotRadius * 0.86)) continue;
        nextY = top;
        support = box;
      }
      if (support) {
        pilot.vy = 0;
        pilot.airJump = pilot.index === 0;
      }
    } else {
      for (const box of solids) {
        const ceiling = box.y - pilotHeight;
        if (beforeY > ceiling + 0.0002 || nextY < ceiling || !footprint(pilot, box, pilotRadius * 0.86)) continue;
        nextY = ceiling;
        pilot.vy = 0;
      }
    }
    pilot.y = nextY;
    pilot.grounded = Boolean(support);
    pilot.support = support;
    pilot.transfer = Math.max(0, pilot.transfer - dt);
  }

  forecastLanding(pilot) {
    if (pilot.grounded || (pilot.index === 1 && this.swing)) return null;
    const forecast = { ...pilot, buffer: 0 };
    const input = { x: pilot.intentX, z: pilot.intentZ };
    const solid = this.solids;
    for (let i = 0; i < 95; i++) {
      this.movePilot(forecast, input, solid, 1 / 60);
      if (forecast.grounded) return { x: forecast.x, y: forecast.y, z: forecast.z, safe: true };
      if (forecast.y < -3.42) return { x: forecast.x, y: -3.42, z: forecast.z, safe: false };
    }
    return null;
  }

  nearbyPortal(pilot, radius = portalInteractRadius) {
    if (pilot.transfer || (pilot.index === 1 && this.swing)) return undefined;
    return this.level.links.find(link => link.type === "players" &&
      pilot.y >= link.from.y - 0.18 && pilot.y <= link.from.y + (pilot.grounded ? 0.48 : portalHeight) &&
      distanceXZ(pilot, link.from) <= radius);
  }

  links(usePortal, held, dt = worldStep) {
    let inRange = false;
    for (const pilot of this.pilots) {
      const link = this.nearbyPortal(pilot);
      if (!link) continue;
      inRange = true;
      const inside = distanceXZ(pilot, link.from) <= portalEntryRadius;
      if (!this.active(link.signal)) {
        if (usePortal) this.events.push({ type: "portalLocked", link });
        // Stop forward motion at a closed ring on the edge of a deck.
        // The player can still back out or move sideways to the controls.
        if (inside && pilot.vx > 0 && pilot.x >= link.from.x && pilot.x - pilot.vx * dt <= link.from.x + 0.0001) {
          pilot.x = link.from.x;
          pilot.vx = 0;
        }
        continue;
      }
      if (!inside && !usePortal && !held) continue;
      Object.assign(pilot, link.to, { vx: 0, vy: 0, vz: 0, grace: 0, buffer: 0, momentum: 0,
        transfer: 0.46, support: null, grounded: false, airJump: pilot.index === 0 });
      this.events.push({ type: "transfer", pilot: pilot.index, link });
    }
    if (usePortal && !inRange && !this.pilots.some(pilot => pilot.transfer)) this.events.push({ type: "portalMiss" });
  }

  progress() {
    for (const pad of this.level.pads) {
      if (pad.type === "secondLatch" && !this.active(pad.id) && this.pilotOn(this.pilots[1], pad, pad.radius)) {
        this.flags.set(pad.id, true);
        this.events.push({ type: "lever" });
      }
    }
    if (!this.joined) {
      for (const pilot of this.pilots) {
        if (pilot.grounded && footprint(pilot, this.level.meet) && Math.abs(pilot.y - this.level.meet.y) < 0.22) {
          this.arrived[pilot.index] = true;
        }
      }
      if (this.arrived.every(Boolean)) {
        this.joined = true;
        const { x, y, z } = this.level.meet;
        this.checkpoint = this.snapshot([{ x, y, z: z - 1.1 }, { x, y, z: z + 1.1 }], -1);
        this.events.push({ type: "meet" });
      }
    }
    if (!this.joined) return;
    for (const pilot of this.pilots) {
      if (!pilot.grounded || Math.abs(pilot.y) > 0.2) continue;
      const room = this.level.rooms.findIndex(room => pilot.x >= room.origin + 0.35 && pilot.x <= room.origin + 3.7 &&
        Math.abs(pilot.z - room.z) <= 4.1);
      this.reached[pilot.index] = Math.max(this.reached[pilot.index], room);
    }
    const common = Math.min(...this.reached);
    const completeRoom = room => this.level.barriers.filter(gate => gate.x > room.origin && gate.x < room.end)
      .every(gate => this.active(gate.signal));
    if (common > this.checkpoint.room && this.level.rooms.slice(0, common).every(completeRoom)) {
      const point = this.level.rooms[common].entry;
      this.checkpoint = this.snapshot([{ ...point, z: point.z - 0.9 }, { ...point, z: point.z + 0.9 }], common);
      this.events.push({ type: "checkpoint" });
    }
    if (this.pilots.every(pilot => pilot.grounded && footprint(pilot, this.level.exit) && Math.abs(pilot.y) < 0.2) &&
        this.level.rooms.every(completeRoom)) {
      this.won = true;
      this.events.push({ type: "win" });
    }
  }

  tick(input, dt = worldStep) {
    this.events = [];
    if (this.won) return;
    this.elapsed += dt;
    // Acquire the overhead ring before rail sockets so releasing a swing cannot select a winch.
    const swinging = this.swingStep(input[1], dt);
    this.machinery(input, dt);
    const solids = this.solids;
    this.movePilot(this.pilots[0], input[0], solids, dt);
    if (!this.swing) this.movePilot(this.pilots[1], swinging ? { ...input[1], jump: false } : input[1], solids, dt);
    this.stepShots(input, dt);
    if (this.pilots.some(pilot => pilot.y < -3.65 || pilot.x < this.level.bounds.minX - 1 || pilot.x > this.level.bounds.maxX + 1 ||
        pilot.z < this.level.bounds.minZ - 1 || pilot.z > this.level.bounds.maxZ + 1)) {
      this.restore("fall");
      return;
    }
    this.links(input.some(pilot => pilot.usePortal), input.some(pilot => pilot.portalHeld), dt);
    this.progress();
  }
}

if (typeof module === "object") module.exports = { ChamberWorld, worldStep };
