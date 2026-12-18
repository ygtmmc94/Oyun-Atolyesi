"use strict";

const palette3D = {
  ink: [0.24, 0.15, 0.10],
  seam: [0.43, 0.31, 0.20],
  frame: [0.62, 0.43, 0.27],
  floor: [0.87, 0.63, 0.37],
  amberFloor: [0.99, 0.73, 0.36],
  mintFloor: [0.56, 0.77, 0.58],
  meetFloor: [0.97, 0.78, 0.51],
  amber: [1, 0.66, 0.30],
  mint: [0.37, 0.77, 0.62],
  violet: [0.76, 0.46, 0.63],
  cyan: [0.28, 0.72, 0.74],
  cream: [1, 0.94, 0.73],
  coral: [0.93, 0.36, 0.22],
  plum: [0.40, 0.20, 0.31],
};

const subtract3D = (a, b) => a.map((value, index) => value - b[index]);
const add3D = (a, b) => a.map((value, index) => value + b[index]);
const scale3D = (p, amount) => p.map(value => value * amount);
const dot3D = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
const vectorLength = p => Math.hypot(...p);
const normalize3D = p => scale3D(p, 1 / (vectorLength(p) || 1));
const cross3D = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const tint3D = (color, factor) => color.map(component => component * factor);

class SceneMesh {
  constructor() { this.data = []; this.outline = []; }

  tri(a, b, c, normal, color, glow) {
    for (const vertex of [a, b, c]) this.data.push(...vertex, ...normal, ...color, glow);
  }

  quad(a, b, c, d, normal, color, glow = 0) {
    this.tri(a, b, c, normal, color, glow);
    this.tri(a, c, d, normal, color, glow);
  }

  box(x, y, z, w, h, d, color, glow = 0) {
    const l = x - w / 2, r = x + w / 2, n = z - d / 2, f = z + d / 2;
    const a = [l, y, n], b = [r, y, n], c = [r, y, f], e = [l, y, f];
    const aa = [l, y + h, n], bb = [r, y + h, n], cc = [r, y + h, f], ee = [l, y + h, f];
    this.quad(aa, bb, cc, ee, [0, 1, 0], color, glow);
    this.quad(a, e, c, b, [0, -1, 0], color, glow);
    this.quad(a, b, bb, aa, [0, 0, -1], color, glow);
    this.quad(c, e, ee, cc, [0, 0, 1], color, glow);
    this.quad(e, a, aa, ee, [-1, 0, 0], color, glow);
    this.quad(b, c, cc, bb, [1, 0, 0], color, glow);
  }

  ring(x, y, z, inner, outer, color, glow = 0, count = 22) {
    const at = (angle, radius) => [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2, b = (i + 1) / count * Math.PI * 2;
      this.quad(at(a, inner), at(a, outer), at(b, outer), at(b, inner), [0, 1, 0], color, glow);
    }
  }

  rod(a, b, radius, color, glow = 0, count = 5) {
    const along = normalize3D(subtract3D(b, a));
    const u = normalize3D(cross3D(along, Math.abs(along[1]) > 0.85 ? [1, 0, 0] : [0, 1, 0]));
    const v = cross3D(along, u);
    const normalAt = t => add3D(scale3D(u, Math.cos(t)), scale3D(v, Math.sin(t)));
    for (let i = 0; i < count; i++) {
      const n1 = normalAt(i * Math.PI * 2 / count), n2 = normalAt((i + 1) * Math.PI * 2 / count);
      const off1 = scale3D(n1, radius), off2 = scale3D(n2, radius);
      this.quad(add3D(a, off1), add3D(b, off1), add3D(b, off2), add3D(a, off2), normalize3D(add3D(n1, n2)), color, glow);
    }
  }

  jewel(x, y, z, sx, sy, sz, color, glow = 0, count = 8, outlined = false) {
    const vertex = (row, column) => {
      const elevation = Math.PI * (row / 4 - 0.5);
      const angle = Math.PI * 2 * column / count;
      const normal = [Math.cos(elevation) * Math.cos(angle), Math.sin(elevation), Math.cos(elevation) * Math.sin(angle)];
      return { pos: [x + normal[0] * sx, y + normal[1] * sy, z + normal[2] * sz], normal };
    };
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < count; j++) {
        const [a, b, c, d] = [vertex(i, j), vertex(i, j + 1), vertex(i + 1, j + 1), vertex(i + 1, j)];
        const normal = normalize3D(add3D(a.normal, c.normal));
        this.quad(a.pos, d.pos, c.pos, b.pos, normal, color, glow);
        if (outlined) {
          for (const { pos, normal: n } of [a, d, c, a, c, b]) {
            this.outline.push(...add3D(pos, scale3D(n, 0.028)), ...normal, ...palette3D.ink, 0);
          }
        }
      }
    }
  }
}

function makeGPU(canvas) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true });
  if (!gl) return null;
  const vertexCode = `
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec3 tint;
    attribute float emission;
    uniform vec3 focus;
    uniform vec3 right;
    uniform vec3 up;
    uniform vec3 toward;
    uniform vec2 spread;
    uniform float inking;
    varying vec3 shade;
    void main() {
      vec3 relative = position - focus;
      gl_Position = vec4(dot(relative, right)/spread.x, dot(relative, up)/spread.y, -dot(relative, toward)/112.0, 1.0);
      float lambert = max(dot(normal, normalize(vec3(-0.38, 0.82, 0.53))), 0.0);
      float value = lambert > 0.71 ? 1.01 : (lambert > 0.27 ? 0.84 : 0.67);
      vec3 wash = vec3(0.045, 0.020, 0.0) * (1.0 - lambert);
      shade = mix(tint * (value + emission * 0.55) + wash, tint, inking);
    }
  `;
  const fragmentCode = `
    precision mediump float;
    varying vec3 shade;
    void main() { gl_FragColor = vec4(shade, 1.0); }
  `;
  function shader(type, code) {
    const value = gl.createShader(type);
    gl.shaderSource(value, code);
    gl.compileShader(value);
    if (!gl.getShaderParameter(value, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(value));
    return value;
  }
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexCode));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragmentCode));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const staticBuffer = gl.createBuffer();
  const dynamicBuffer = gl.createBuffer();
  const attributes = [["position", 3, 0], ["normal", 3, 12], ["tint", 3, 24], ["emission", 1, 36]]
    .map(([name, size, offset]) => [gl.getAttribLocation(program, name), size, offset]);
  for (const [location] of attributes) gl.enableVertexAttribArray(location);
  const bind = buffer => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [location, size, offset] of attributes) gl.vertexAttribPointer(location, size, gl.FLOAT, false, 40, offset);
  };
  const uniforms = Object.fromEntries(["focus", "right", "up", "toward", "spread", "inking"].map(name => [name, gl.getUniformLocation(program, name)]));
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);
  let uploaded = null;
  return (base, vertices, views, solidCount) => {
    if (base !== uploaded) {
      gl.bindBuffer(gl.ARRAY_BUFFER, staticBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, base, gl.STATIC_DRAW);
      uploaded = base;
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, dynamicBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
    for (const view of views) {
      gl.viewport(view.x, 0, view.w, view.h);
      for (const name of ["focus", "right", "up", "toward"]) gl.uniform3fv(uniforms[name], view[name]);
      gl.uniform2f(uniforms.spread, view.halfWidth, view.halfHeight);
      gl.uniform1f(uniforms.inking, 0);
      bind(staticBuffer);
      gl.drawArrays(gl.TRIANGLES, 0, base.length / 10);
      bind(dynamicBuffer);
      if (vertices.length > solidCount * 10) {
        gl.uniform1f(uniforms.inking, 1);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.FRONT);
        gl.drawArrays(gl.TRIANGLES, solidCount, vertices.length / 10 - solidCount);
        gl.disable(gl.CULL_FACE);
      }
      gl.uniform1f(uniforms.inking, 0);
      gl.drawArrays(gl.TRIANGLES, 0, solidCount);
    }
  };
}

const toward = normalize3D([-0.16, 0.78, 0.63]);
const right3D = normalize3D(cross3D([0, 1, 0], toward));
const up3D = cross3D(toward, right3D);

function viewOf(x, width, height, focus, halfWidth) {
  return { x, w: width, h: height, focus, halfWidth, halfHeight: halfWidth * height / width, toward, right: right3D, up: up3D };
}

function screenOf(view, point) {
  const relative = subtract3D(point, view.focus);
  return {
    x: view.x + view.w * (0.5 + dot3D(relative, view.right) / (2 * view.halfWidth)),
    y: view.h * (0.5 - dot3D(relative, view.up) / (2 * view.halfHeight)),
  };
}

function staticMesh(level) {
  const scene = new SceneMesh();
  const p = palette3D;
  for (const tile of level.solids) {
    const top = top3D(tile);
    const color = tile.color === "amber" ? p.amberFloor : tile.color === "mint" ? p.mintFloor
      : tile.color === "meet" ? p.meetFloor : p.floor;
    scene.box(tile.x, tile.y, tile.z, tile.w, tile.h - 0.094, tile.d, p.ink);
    scene.box(tile.x, tile.y + 0.087, tile.z, tile.w + 0.018, tile.h - 0.18, tile.d + 0.018, p.frame);
    const boards = Math.max(2, Math.ceil(tile.w / 0.61));
    const plank = tile.w / boards;
    for (let index = 0; index < boards; index++) {
      const x = tile.x - tile.w / 2 + plank * (index + 0.5);
      const shade = 0.92 + (index % 5) * 0.025;
      scene.box(x, top - 0.087, tile.z, plank - 0.028, 0.086, tile.d - 0.115, tint3D(color, shade));
      if (index % 3 === 1) {
        for (const side of [-1, 1]) {
          scene.box(x, top + 0.002, tile.z + side * (tile.d / 2 - 0.21), 0.048, 0.009, 0.05, p.seam);
        }
      }
    }
    const accent = tile.color === "amber" ? p.amber : tile.color === "mint" ? p.mint : p.cream;
    for (const side of [-1, 1]) {
      scene.box(tile.x, top - 0.034, tile.z + side * (tile.d / 2 - 0.087), tile.w - 0.054, 0.047, 0.108, p.ink);
      scene.box(tile.x, top - 0.016, tile.z + side * (tile.d / 2 - 0.17), tile.w - 0.28, 0.031, 0.037, accent, 0.06);
    }
    for (const side of [-1, 1]) {
      scene.box(tile.x + side * (tile.w / 2 - 0.042), top - 0.037, tile.z,
        0.095, 0.047, tile.d - 0.06, p.ink);
    }
    if (top < 0.1) {
      for (let x = tile.x - tile.w / 2 + 0.53; x < tile.x + tile.w / 2 - 0.34; x += 2.38) {
        const postZ = tile.z + tile.d / 2 - 0.43;
        scene.box(x, -2.82, postZ, 0.31, 2.54, 0.38, p.seam);
        scene.box(x - 0.02, -2.79, postZ + 0.198, 0.084, 2.48, 0.024, p.frame);
        scene.box(x, -0.81, postZ, 0.37, 0.105, 0.45, p.ink);
        scene.box(x, -0.78, postZ, 0.375, 0.058, 0.46, p.cream);
      }
    }
  }
  for (const room of level.rooms) {
    const row = room.z - 3.87 * room.turn;
    const x = room.origin + 0.31;
    scene.rod([x, -0.02, row], [x, 1.23, row], 0.032, p.ink);
    scene.jewel(x, 1.25, row, 0.049, 0.055, 0.049, p.amber, 0, 6);
    scene.tri([x, 1.16, row], [x + 0.52, 0.99, row], [x, 0.91, row], [0, 0, 1], p.coral, 0.06);
  }
  for (const body of level.movers) {
    if (body.kind === "crate" || body.kind === "screen") continue;
    let previous = body;
    for (const stop of body.stops) {
      scene.rod([previous.x, previous.y - 0.39, previous.z], [stop.x, stop.y - 0.39, stop.z], 0.042, p.mint, 0.13);
      scene.ring(stop.x, stop.y - 0.405, stop.z, 0.2, 0.32, p.mint, 0.24);
      for (const dx of [-1, 1]) {
        for (const dz of [-1, 1]) {
          const x = stop.x + dx * (body.w / 2 + 0.035);
          const y = stop.y + body.h + 0.021;
          const z = stop.z + dz * (body.d / 2 + 0.035);
          scene.box(x - dx * 0.19, y, z, 0.39, 0.026, 0.029, p.mint, 0.34);
          scene.box(x, y, z - dz * 0.19, 0.029, 0.026, 0.39, p.mint, 0.34);
        }
      }
      previous = stop;
    }
  }
  const exit = level.exit;
  for (const offset of [-1.34, 1.34]) {
    scene.box(exit.x, 0, exit.z + offset, 0.35, 2.16, 0.28, p.ink);
    scene.box(exit.x - 0.181, 0.31, exit.z + offset, 0.028, 1.26, 0.095, p.mint, 0.28);
  }
  scene.box(exit.x, 1.98, exit.z, 0.41, 0.22, 2.95, p.ink);
  scene.box(exit.x - 0.215, 2.03, exit.z, 0.022, 0.06, 2.3, p.mint, 0.3);
  scene.ring(exit.x, 0.018, exit.z, 0.98, 1.07, p.mint, 0.3, 6);
  const meet = level.meet;
  scene.ring(meet.x, 0.023, meet.z, 1.62, 1.72, p.violet, 0.28, 12);
  return scene.data;
}

function machineMesh(scene, world, visible = () => true) {
  const p = palette3D;
  for (const body of world.movers.values()) {
    if (!visible(body)) continue;
    scene.box(body.x, body.y, body.z, body.w, body.h, body.d, p.ink);
    const color = body.kind === "crate" ? p.violet : body.kind === "screen" ? p.coral : p.mint;
    scene.box(body.x, top3D(body) - 0.066, body.z, body.w - 0.07, 0.07, body.d - 0.07, color, 0.11);
    if (body.kind === "crate") {
      for (const edge of [-1, 1]) {
        scene.box(body.x + edge * 0.25, body.y + 0.19, body.z, 0.08, 0.45, body.d + 0.012, p.violet, 0.13);
        scene.box(body.x, body.y + 0.21, body.z + edge * 0.25, body.w + 0.012, 0.055, 0.06, p.cream);
      }
      scene.ring(body.x, top3D(body) + 0.013, body.z, 0.12, 0.25, p.cream, 0.1, 6);
    } else {
      for (const edge of [-1, 1]) scene.box(body.x, body.y + 0.1, body.z + edge * (body.d / 2 + 0.01), body.w * 0.74, 0.055, 0.026, color, 0.16);
    }
  }
  for (const gate of world.level.barriers) {
    if (!visible(gate)) continue;
    const open = world.gateOpen(gate);
    const color = open ? p.mint : p.coral;
    if (!open) {
      const h = gate.h;
      for (let offset = -gate.d / 2 + 0.25; offset < gate.d / 2; offset += 0.45) {
        scene.box(gate.x, gate.y + 0.025, gate.z + offset, 0.26, h, 0.075, p.frame);
        scene.box(gate.x - 0.133, 1.03, gate.z + offset, 0.018, 0.069, 0.08, p.coral, 0.26);
      }
      scene.box(gate.x, gate.y + h - 0.17, gate.z, 0.32, 0.17, gate.d, p.ink);
    }
    scene.box(gate.x, 0.015, gate.z, 0.27, 0.024, gate.d, color, 0.17);
  }
  for (const console of world.level.panels) {
    if (!visible(console)) continue;
    const color = world.active(console.id) ? p.mint : p.amber;
    scene.ring(console.x, console.y + 0.025, console.z, 0.62, 0.68, color, 0.24, 8);
    scene.box(console.x, console.y + 0.028, console.z, 0.44, 0.11, 0.42, p.ink);
    scene.box(console.x, console.y + 0.141, console.z, 0.42, 0.037, 0.37, color, 0.24);
  }
  for (const pad of world.level.pads) {
    if (!visible(pad)) continue;
    const color = world.active(pad.id) ? p.mint : p.violet;
    scene.ring(pad.x, pad.y + 0.031, pad.z, 0, 0.51, p.ink, 0, 8);
    scene.ring(pad.x, pad.y + 0.041, pad.z, 0.54, 0.73, color, 0.3, 8);
  }
  for (const link of world.level.links) {
    const color = p[link.color];
    const active = world.active(link.signal);
    const t = world.elapsed * 0.9;
    for (const point of [link.from, link.to]) {
    if (!visible(point)) continue;
      scene.ring(point.x, point.y + 0.017, point.z, 0, 0.737, p.ink, 0, 12);
      scene.ring(point.x, point.y + 0.027, point.z, 0.61, 0.725, active ? color : p.frame, active ? 0.32 : 0, 12);
      scene.ring(point.x, point.y + 0.033, point.z, 0.25, 0.39 + 0.04 * Math.cos(t * 8), active ? color : p.frame, active ? 0.24 : 0, 8);
      for (const side of [-1, 1]) {
        scene.box(point.x, point.y + 0.04, point.z + side * 0.73, 0.14, 0.54, 0.15, p.frame);
        scene.box(point.x, point.y + 0.58, point.z + side * 0.73, 0.13, 0.075, 0.13, active ? color : p.frame, 0.27);
      }
    }
  }
  for (const socket of world.level.sockets) {
    const point = world.socketPoint(socket);
    if (!visible(point)) continue;
    const status = world.socketStatus(socket);
    const color = status === "ready" ? p.mint : p.frame;
    scene.ring(point.x, point.y + 0.028, point.z, 0.29, 0.35, color, 0.18, 8);
    if (status === "done") continue;
    scene.box(point.x, point.y + 0.021, point.z, 0.099, 0.2, 0.12, p.ink);
    scene.jewel(point.x, point.y + 0.24, point.z, 0.12, 0.108, 0.125, color, 0.28, 6);
  }
}

function puzzleProps(scene, world, visible = () => true) {
  const p = palette3D;
  for (const pad of world.level.pads) {
    if (!visible(pad)) continue;
    if (!world.level.fields.some(piece => piece.signal === pad.id)) continue;
    const z = pad.z + (pad.z > 0 ? 0.77 : -0.77);
    const live = world.active(pad.id);
    scene.box(pad.x - 0.04, 0.01, z, 0.62, 0.55, 0.37, p.plum);
    scene.box(pad.x - 0.04, 0.52, z, 0.67, 0.12, 0.42, p.amber);
    scene.rod([pad.x - 0.28, 0.36, z], [pad.x + 0.35, 0.36, z], 0.145, p.ink, 0, 10);
    scene.jewel(pad.x + 0.375, 0.36, z, 0.062, 0.116, 0.119, live ? p.mint : p.violet, live ? 0.36 : 0.08, 8, true);
  }
  for (const piece of world.level.fields) {
    if (!visible(piece)) continue;
    if (world.active(piece.signal)) {
      scene.box(piece.x, piece.y, piece.z, piece.w, piece.h, piece.d, p.plum);
      scene.box(piece.x, -0.05, piece.z, piece.w - 0.04, 0.054, piece.d - 0.035, [0.53, 0.87, 0.65], 0.24);
      for (let x = piece.x - piece.w / 2 + 0.21; x < piece.x + piece.w / 2 - 0.14; x += 0.39) {
        scene.box(x, 0.008, piece.z, 0.02, 0.008, piece.d - 0.12, p.cream, 0.15);
      }
      for (const side of [-1, 1]) {
        scene.box(piece.x, 0.018, piece.z + side * (piece.d / 2 - 0.055), piece.w - 0.11, 0.012, 0.063, p.violet, 0.27);
      }
    } else {
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
        const x = piece.x + dx * (piece.w / 2 - 0.022);
        const z = piece.z + dz * (piece.d / 2 - 0.022);
        scene.rod([x, 0.012, z], [x - dx * 0.46, 0.012, z], 0.019, p.plum, 0.08);
        scene.rod([x, 0.012, z], [x, 0.012, z - dz * 0.46], 0.019, p.plum, 0.08);
      }
    }
  }
  for (const target of world.level.targets) {
    if (!visible(target)) continue;
    const active = world.active(target.id);
    const openForShot = world.active(target.require);
    if (target.kind === "burst" && active) continue;
    const { x, y, z } = target;
    const color = target.kind === "portal" ? (active ? p.mint : p.violet) : p.coral;
    scene.rod([x + 0.12, 0.02, z], [x + 0.12, y, z], 0.058, p.seam);
    scene.rod([x - 0.055, y, z], [x + 0.16, y, z], 0.45, p.ink, 0, 12);
    scene.jewel(x - 0.065, y, z, 0.081, 0.405, 0.405, openForShot || active ? color : p.frame, 0.13, 12, true);
    if (target.kind === "burst") {
      scene.rod([x - 0.151, y + 0.31, z - 0.14], [x - 0.151, y + 0.04, z + 0.03], 0.026, p.ink);
      scene.rod([x - 0.151, y + 0.04, z + 0.03], [x - 0.151, y - 0.18, z - 0.19], 0.025, p.ink);
      scene.rod([x - 0.151, y + 0.06, z + 0.013], [x - 0.151, y - 0.122, z + 0.25], 0.022, p.ink);
    } else {
      scene.jewel(x - 0.144, y, z, 0.028, 0.18, 0.18, p.cream, 0.18, 8);
    }
  }
  for (const anchor of world.level.swings) {
    if (!visible({ ...anchor, y: anchor.y / 2, h: 5, d: 3.2 })) continue;
    const { x, y, z } = anchor;
    const crest = world.swing?.anchor === anchor && world.swing.angle > 0.68 ? p.amber : p.mint;
    scene.rod([x, y + 0.25, z - 1.56], [x, y + 0.25, z + 1.56], 0.095, p.ink);
    for (const offset of [-1.55, 1.55]) {
      scene.rod([x, -2.4, z + offset], [x, y + 0.27, z + offset], 0.078, p.seam);
      scene.rod([x + 0.035, -2.35, z + offset], [x + 0.035, y + 0.25, z + offset], 0.035, p.amber);
    }
    scene.jewel(x, y + 0.039, z, 0.226, 0.213, 0.222, crest, 0.31, 10, true);
    scene.ring(anchor.launch.x, anchor.launch.y + 0.023, anchor.launch.z, 0.43, 0.54, p.mint, 0.23, 10);
    if (world.swing?.anchor === anchor) {
      const pilot = world.pilots[1];
      scene.rod([x, y, z], [pilot.x, pilot.y + 0.59, pilot.z], 0.034, p.ink);
      scene.rod([x + 0.02, y, z], [pilot.x + 0.02, pilot.y + 0.59, pilot.z], 0.019, crest, 0.23);
    }
  }
  for (const shot of world.shots) {
    const color = shot.kind === "burst" ? p.amber : p.violet;
    const pick = progress => ["x", "y", "z"].map(axis =>
      shot.origin[axis] + (shot.target[axis] - shot.origin[axis]) * progress);
    const tip = pick(shot.progress);
    const tail = pick(Math.max(0, shot.progress - 0.23));
    if (shot.progress > 0.002) scene.rod(tail, tip, 0.046, color, 0.31, 6);
    scene.jewel(...tip, 0.103, 0.11, 0.106, color, 0.29, 7, true);
  }
  for (const puff of world.puffs) {
    if (!visible(puff)) continue;
    const color = puff.kind === "burst" ? p.amber : p.violet;
    const amount = 1 - puff.life / (puff.kind === "burst" ? 0.65 : 0.42);
    for (let i = 0; i < 7; i++) {
      const angle = i / 7 * Math.PI * 2;
      const radius = 0.25 + amount * 1.05;
      const size = Math.max(0.026, (1 - amount) * 0.14);
      scene.jewel(puff.x - amount * 0.2, puff.y + Math.sin(angle) * radius + amount * 0.25,
        puff.z + Math.cos(angle) * radius, size, size, size, i % 2 ? p.cream : color, 0.23, 6, true);
    }
  }
}

function pilotMesh(scene, pilot, world) {
  const p = palette3D;
  const color = pilot.index === 0 ? p.amber : p.mint;
  const rot = pilot.face - 0.23;
  const speed = Math.min(1, Math.hypot(pilot.vx, pilot.vz) / 3.5);
  const bounce = Math.sin(world.elapsed * 15 + pilot.index * 2) * speed;
  const squash = pilot.grounded ? 1 + bounce * 0.075 : 1 + clamp3D(pilot.vy, -4, 4) * 0.022;
  const at = (x, y, z) => {
    const width = 1.08 / Math.sqrt(squash);
    return [pilot.x + width * (x * Math.cos(rot) + z * Math.sin(rot)), pilot.y + y * squash,
      pilot.z + width * (z * Math.cos(rot) - x * Math.sin(rot))];
  };
  const solids = world.solids;
  const solid = solids.filter(block => footprint(pilot, block) && top3D(block) <= pilot.y + 0.025)
    .reduce((top, block) => Math.max(top, top3D(block)), -3.39);
  if (solid > -3.3) scene.ring(pilot.x, solid + 0.018, pilot.z, 0, 0.31, p.seam, 0, 14);
  if (!pilot.grounded) {
    scene.ring(pilot.x, solid + 0.024, pilot.z, 0.35, 0.4, color, 0.22, 12);
    if (pilot.y - solid > 0.48) scene.rod([pilot.x, solid + 0.05, pilot.z], [pilot.x, pilot.y - 0.06, pilot.z], 0.012, p.seam, 0.03, 4);
  }
  if (pilot.index === 0) {
    const flap = 0.025 * Math.sin(world.elapsed * (pilot.grounded ? 10 : 37));
    scene.jewel(...at(0, 0.325, -0.105), 0.23, 0.217, 0.275, p.coral, 0, 10, true);
    for (const sign of [-1, 1]) {
      scene.jewel(...at(sign * 0.205, 0.49 + flap, -0.199), 0.119, 0.067, 0.21, p.cream, 0.045, 8, true);
    }
    scene.jewel(...at(0, 0.648, 0.078), 0.285, 0.26, 0.248, p.amber, 0, 12, true);
    scene.jewel(...at(0, 0.36, -0.355), 0.102, 0.087, 0.089, p.cream, 0.26, 8);
    scene.rod(at(-0.077, 0.55, 0.302), at(0.01, 0.523, 0.314), 0.013, p.ink);
    scene.rod(at(0.01, 0.523, 0.314), at(0.088, 0.559, 0.306), 0.013, p.ink);
    for (const sign of [-1, 1]) {
      scene.jewel(...at(sign * 0.105, 0.69, 0.282), 0.094, 0.111, 0.035, p.cream, 0.05, 8);
      scene.jewel(...at(sign * 0.105 + 0.022, 0.676, 0.311), 0.041, 0.057, 0.02, p.ink, 0, 8);
      scene.jewel(...at(sign * 0.18, 0.584, 0.262), 0.039, 0.024, 0.019, p.coral, 0, 6);
      scene.rod(at(sign * 0.116, 0.807, 0.018), at(sign * 0.192, 1.01, -0.02), 0.021, p.ink);
      scene.jewel(...at(sign * 0.192, 1.01, -0.02), 0.047, 0.049, 0.05, p.amber, 0.055, 8, true);
      scene.rod(at(sign * 0.13, 0.24, 0.038), at(sign * 0.147, 0.12, 0.044 + sign * 0.105 * bounce), 0.022, p.ink);
      scene.jewel(...at(sign * 0.147, 0.092, 0.084 + sign * 0.105 * bounce), 0.108, 0.081, 0.147, p.coral, 0, 8, true);
      if (!pilot.grounded && !pilot.airJump && pilot.vy > 0.3) {
        scene.rod(at(sign * 0.147, 0.024, 0.049), at(sign * 0.15, -0.29, -0.047), 0.047, p.coral, 0.38);
        scene.rod(at(sign * 0.147, -0.031, 0.049), at(sign * 0.15, -0.22, -0.026), 0.022, p.cream, 0.33);
      }
    }
  } else {
    const pulling = Boolean(world.tether);
    scene.jewel(...at(0, 0.389, -0.035), 0.325, 0.27, 0.303, p.mint, 0, 12, true);
    scene.jewel(...at(0, 0.389, -0.274), 0.18, 0.17, 0.132, p.amber, 0, 10, true);
    scene.jewel(...at(0, 0.389, -0.384), 0.109, 0.11, 0.058, p.seam);
    scene.rod(at(-0.082, 0.492, 0.252), at(0, 0.456, 0.272), 0.013, p.ink);
    scene.rod(at(0, 0.456, 0.272), at(0.079, 0.485, 0.261), 0.013, p.ink);
    for (const sign of [-1, 1]) {
      scene.rod(at(sign * 0.12, 0.584, 0.07), at(sign * 0.152, 0.764, 0.13), 0.044, p.mint);
      scene.jewel(...at(sign * 0.152, 0.777, 0.142), 0.107, 0.116, 0.102, p.cream, 0.045, 10, true);
      scene.jewel(...at(sign * 0.152 + 0.018, 0.763, 0.232), 0.047, 0.058, 0.019, p.ink, 0, 8);
      const armZ = pulling ? 0.26 : 0.135 + sign * bounce * 0.06;
      scene.rod(at(sign * 0.217, 0.299, 0.038), at(sign * 0.418, 0.36, armZ), 0.056, p.ink);
      scene.jewel(...at(sign * 0.422, 0.388, armZ + 0.018), 0.129, 0.09, 0.105, p.amber, 0, 8, true);
      scene.jewel(...at(sign * 0.372, 0.432, armZ + 0.105), 0.054, 0.055, 0.084, p.amber, 0, 8, true);
      scene.jewel(...at(sign * 0.468, 0.383, armZ + 0.111), 0.06, 0.053, 0.078, p.amber, 0, 8, true);
      scene.rod(at(sign * 0.25, 0.25, -0.082), at(sign * 0.42, 0.048, -0.153 + sign * bounce * 0.078), 0.039, p.ink);
      scene.rod(at(sign * 0.263, 0.231, 0.037), at(sign * 0.429, 0.049, 0.118 - sign * bounce * 0.076), 0.037, p.seam);
    }
  }
  if (pilot.index === 0 && world.level.tools.portal) {
    scene.rod(at(0.26, 0.405, 0.18), at(0.26, 0.405, 0.447), 0.064, p.plum);
    scene.jewel(...at(0.26, 0.41, 0.49), 0.081, 0.074, 0.086, p.violet, 0.26, 7, true);
  }
  if (pilot.index === 1 && world.level.tools.burst) {
    scene.rod(at(-0.27, 0.40, 0.205), at(-0.27, 0.40, 0.478), 0.072, p.seam);
    scene.jewel(...at(-0.27, 0.40, 0.50), 0.075, 0.076, 0.075, p.coral, 0.15, 8, true);
  }
  if (pilot.index === 1 && world.tether?.active && !world.swing) {
    const { socket, cast } = world.tether;
    const point = world.socketPoint(socket);
    const start = at(0, 0.43, 0.281);
    const end = add3D(start, scale3D(subtract3D([point.x, point.y + 0.24, point.z], start), cast));
    const span = subtract3D(end, start);
    const spanLength = vectorLength(span);
    if (spanLength > 0.025) {
      scene.rod(start, end, 0.037, p.ink, 0, 6);
      for (let amount = 0.09; amount < spanLength; amount += 0.15) {
        const from = add3D(start, scale3D(span, amount / spanLength));
        const to = add3D(start, scale3D(span, Math.min(1, (amount + 0.083) / spanLength)));
        scene.rod(from, to, 0.043, p.amber, 0.22, 5);
      }
    }
    scene.jewel(...end, 0.073, 0.073, 0.073, p.amber, 0.05, 8, true);
  }
}

class ChamberRenderer {
  constructor(surface, overlay, map) {
    this.surface = surface;
    try { this.gpu = makeGPU(surface); } catch { this.gpu = null; }
    this.overlay = overlay.getContext("2d");
    this.map = map.getContext("2d");
    this.level = null;
    this.cameras = [];
    this.shared = null;
    this.landingMarks = [null, null];
    this.landingAt = [0, 0];
    surface.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      this.gpu = null;
      if (surface.style) surface.style.visibility = "hidden";
    });
    surface.addEventListener("webglcontextrestored", () => {
      try { this.gpu = makeGPU(surface); } catch { this.gpu = null; }
      if (surface.style) surface.style.visibility = this.gpu ? "" : "hidden";
    });
  }

  resetCamera() {
    this.cameras = [];
    this.shared = null;
    this.landingMarks = [null, null];
    this.landingAt = [0, 0];
  }

  get ready() { return Boolean(this.overlay && this.map); }

  draw(world, overview, dt) {
    const screen = this.surface;
    const ctx = this.overlay;
    if (world.level !== this.level) {
      this.level = world.level;
      this.base = null;
      this.resetCamera();
    }
    if (!this.cameras.length) this.cameras = world.pilots.map(pilot => [pilot.x + 3.22, pilot.y * 0.5, pilot.z]);
    const w = screen.width, h = screen.height;
    const views = [];
    if (overview) {
      const bounds = world.level.bounds;
      views.push(viewOf(0, w, h, [(bounds.minX + bounds.maxX) / 2, 0, 0], Math.max(15, (bounds.maxX - bounds.minX) * 0.562)));
    } else if (world.joined) {
      const [a, b] = world.pilots;
      const desired = [(a.x + b.x) / 2 + 1.06, (a.y + b.y) * 0.31, (a.z + b.z) / 2 - 0.25];
      if (!this.shared) this.shared = desired;
      else this.shared = this.shared.map((axis, index) => smooth3D(axis, desired[index], 4.6, dt));
      views.push(viewOf(0, w, h, this.shared, Math.max(11.65, distanceXZ(a, b) * 0.63 + 4.3)));
    } else {
      for (const [index, pilot] of world.pilots.entries()) {
        const desired = [pilot.x + 3.1, pilot.y * 0.62, pilot.z - 0.08];
        const focus = pilot.transfer > 0.3 ? desired :
          this.cameras[index].map((axis, i) => smooth3D(axis, desired[i], 5.4, dt));
        this.cameras[index] = focus;
        views.push(viewOf(index * w / 2, w / 2, h, focus, 8.15));
      }
    }

    for (const pilot of world.pilots) {
      const index = pilot.index;
      if (pilot.grounded || (index === 1 && world.swing)) {
        this.landingMarks[index] = null;
        this.landingAt[index] = 0;
      } else if (world.elapsed >= this.landingAt[index]) {
        this.landingMarks[index] = world.forecastLanding(pilot);
        this.landingAt[index] = world.elapsed + 0.085;
      }
    }

    ctx.clearRect(0, 0, w, h);
    if (this.gpu) {
      try {
        this.renderGPU(world, views);
      } catch (error) {
        // A failing graphics context must never interrupt movement or the next frame.
        console.warn("3B çizim devre dışı, hafif çizime geçiliyor.", error);
        this.gpu = null;
        if (this.surface.style) this.surface.style.visibility = "hidden";
        this.paintFallback(ctx, views, world);
      }
    } else {
      this.paintFallback(ctx, views, world);
    }
    for (const view of views) this.labels(ctx, view, world, overview, views.length > 1);
    if (views.length > 1) {
      ctx.fillStyle = "#482b20";
      ctx.fillRect(w / 2 - 2, 0, 4, h);
      ctx.fillStyle = "#edd6a0";
      ctx.fillRect(w / 2, 0, 1, h);
    }
    this.drawMap(world);
  }

  renderGPU(world, views) {
    this.base ??= new Float32Array(staticMesh(world.level));
    const scene = new SceneMesh();
    const visible = point => views.some(view => {
      const projected = screenOf(view, [point.x, point.y, point.z]);
      const pad = 50 + Math.max(point.w ?? 0, point.d ?? 0, point.h ?? 0) * view.w / (view.halfWidth * 2);
      return projected.x >= view.x - pad && projected.x <= view.x + view.w + pad &&
        projected.y >= -pad && projected.y <= view.h + pad;
    });
    machineMesh(scene, world, visible);
    puzzleProps(scene, world, visible);
    for (const pilot of world.pilots) {
      if (!visible(pilot)) continue;
      pilotMesh(scene, pilot, world);
      const landing = this.landingMarks[pilot.index];
      if (landing) {
        const color = landing.safe ? (pilot.index === 0 ? palette3D.amber : palette3D.mint) : palette3D.coral;
        scene.ring(landing.x, landing.y + 0.035, landing.z, 0.24, 0.31, color, 0.4, 12);
        scene.ring(landing.x, landing.y + 0.04, landing.z, 0.04, 0.085, color, 0.45, 8);
      }
    }
    const vertices = new Float32Array(scene.data.length + scene.outline.length);
    vertices.set(scene.data);
    vertices.set(scene.outline, scene.data.length);
    this.gpu(this.base, vertices, views, scene.data.length / 10);
  }

  paintFallback(ctx, views, world) {
    const level = world.level;
    const ink = "#4b2e24";
    const colors = {
      amber: ["#ffd493", "#ae754b", "#87523d"],
      mint: ["#a7d3a0", "#6e9974", "#4c7057"],
      meet: ["#f4cf9b", "#b68259", "#88563e"],
      floor: ["#f0be80", "#ad764f", "#80513d"],
      crate: ["#d4a2ba", "#a87293", "#764965"],
      platform: ["#a9d9b1", "#628f75", "#47705a"],
      screen: ["#e79a73", "#b47255", "#864a39"],
      field: ["#c6e6b3", "#83b995", "#5a997e"],
      barrier: ["#e1a08099", "#af6f587f", "#976151a2"],
    };
    const decks = [
      ...level.solids,
      ...level.fields.filter(piece => world.active(piece.signal)).map(piece => ({ ...piece, color: "field" })),
    ];
    const machinery = [
      ...world.movers.values(),
      ...level.barriers.filter(gate => !world.gateOpen(gate)).map(gate => ({ ...gate, kind: "barrier" })),
    ];
    const pads = level.pads.map(pad => ({ ...pad, lit: world.active(pad.id) }));
    const panels = level.panels.map(panel => ({ ...panel, lit: world.active(panel.id) }));
    const links = level.links.flatMap(link => [link.from, link.to].map(point =>
      ({ point, color: world.active(link.signal) ? (link.color === "cyan" ? "#386c62" : "#8e597d") : "#94745e" })));
    const sockets = level.sockets.filter(socket => world.socketStatus(socket) !== "done").map(socket =>
      ({ point: world.socketPoint(socket), ready: world.socketStatus(socket) === "ready" }));
    const targets = level.targets.filter(target => target.kind !== "burst" || !world.active(target.id));

    for (const view of views) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(view.x, 0, view.w, view.h);
      ctx.clip();

      const project = (x, y, z) => screenOf(view, [x, y, z]);
      const valid = (point, pad = 35) => point.x >= view.x - pad && point.x <= view.x + view.w + pad &&
        point.y >= -pad && point.y <= view.h + pad;
      const visible = (body, extra = 0.65) => valid(project(body.x, body.y + (body.h ?? 0) * 0.5, body.z),
        (Math.max(body.w ?? 0, body.d ?? 0, body.h ?? 0) * 0.62 + extra) * view.w / (view.halfWidth * 2));
      const depth = body => body.x * view.toward[0] + body.z * view.toward[2] + body.y * view.toward[1];

      const polygon = (points, fill, edge = ink, weight = 1.35) => {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (weight) {
          ctx.strokeStyle = edge;
          ctx.lineWidth = weight;
          ctx.stroke();
        }
      };
      const line = (a, b, color, width = 1.1) => {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      };
      const spot = (point, radius, color, fill = null) => {
        ctx.beginPath();
        ctx.ellipse(point.x, point.y, radius, radius * 0.56, -0.11, 0, Math.PI * 2);
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fill();
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.55;
        ctx.stroke();
      };
      const scale = view.w / (view.halfWidth * 2);
      const box = (body, kind, planks = false) => {
        if (!visible(body)) return;
        const c = colors[kind] ?? colors.floor;
        const minX = body.x - body.w / 2, maxX = body.x + body.w / 2;
        const minZ = body.z - body.d / 2, maxZ = body.z + body.d / 2;
        const bottom = body.y, top = bottom + body.h;
        const a = project(minX, top, minZ), b = project(maxX, top, minZ);
        const d = project(minX, top, maxZ), e = project(maxX, top, maxZ);
        const base = project(minX, bottom, maxZ);
        polygon([a, d, base, project(minX, bottom, minZ)], c[2]);
        polygon([d, e, project(maxX, bottom, maxZ), base], c[1]);
        polygon([a, b, e, d], c[0]);
        if (planks) {
          const count = Math.min(13, Math.ceil(body.w / 0.7));
          for (let i = 1; i < count; i++) {
            const x = minX + i * body.w / count;
            line(project(x, top, minZ), project(x, top, maxZ), "#8a624188", 0.65);
          }
        }
      };

      for (const deck of decks.filter(body => visible(body)).sort((a, b) => depth(a) - depth(b))) {
        box(deck, deck.color, true);
      }

      for (const item of world.level.movers) {
        if (item.kind !== "platform") continue;
        const last = item.stops.at(-1);
        if (!visible(last)) continue;
        line(project(item.x, item.y + 0.17, item.z), project(last.x, last.y + 0.17, last.z), "#387d6e9f", 1.5);
        spot(project(last.x, last.y + 0.18, last.z), 0.44 * scale, "#417b69");
      }
      for (const item of machinery.filter(body => visible(body)).sort((a, b) => depth(a) - depth(b))) box(item, item.kind);
      for (const item of links) {
        if (visible(item.point)) spot(project(item.point.x, item.point.y + 0.035, item.point.z), 0.62 * scale, item.color, "#f6e1a7b7");
      }
      for (const pad of pads) {
        if (visible(pad)) spot(project(pad.x, pad.y + 0.045, pad.z), 0.58 * scale, pad.lit ? "#347f58" : "#825275", "#ebd2adba");
      }
      for (const panel of panels) {
        if (!visible(panel)) continue;
        const point = project(panel.x, panel.y + 0.055, panel.z);
        spot(point, 0.46 * scale, ink, panel.lit ? "#a2d0a2" : "#e7aa61");
        spot(project(panel.x, panel.y + 0.125, panel.z), 0.21 * scale, ink, "#f8e3b6");
      }
      for (const { point, ready } of sockets) {
        if (visible(point)) spot(project(point.x, point.y + 0.09, point.z), 0.27 * scale, ready ? "#26795e" : "#8f6b50", "#f2dda5");
      }
      for (const sign of targets) {
        if (!visible(sign)) continue;
        const center = project(sign.x, sign.y, sign.z);
        const hit = world.active(sign.id);
        const color = hit ? "#91bd88" : sign.kind === "portal" ? "#c485a7" : "#ed9a66";
        line(project(sign.x, 0, sign.z), center, ink, 2);
        spot(center, 0.41 * scale, ink, color);
        spot(center, 0.15 * scale, ink, "#fbe7ba");
      }
      for (const anchor of level.swings) {
        if (visible(anchor, 4.5)) {
          const point = project(anchor.x, anchor.y, anchor.z);
          line(project(anchor.x, -1.4, anchor.z + 1.3), project(anchor.x, anchor.y, anchor.z + 1.3), "#855536", 2);
          line(point, project(anchor.x, anchor.y, anchor.z + 1.3), ink, 2.7);
          spot(point, 0.3 * scale, ink, "#93c8a4");
          spot(project(anchor.launch.x, 0.045, anchor.launch.z), 0.48 * scale, "#467a62");
        }
      }
      const exit = level.exit;
      if (visible(exit, 2)) spot(project(exit.x, 0.04, exit.z), 1.09 * scale, "#356c57", "#abd5a09e");
      const meeting = level.meet;
      if (visible(meeting, 2)) spot(project(meeting.x, 0.04, meeting.z), 1.44 * scale, "#98608a");
      for (const shot of world.shots) {
        const pathAt = t => project(...["x", "y", "z"].map(axis => shot.origin[axis] + (shot.target[axis] - shot.origin[axis]) * t));
        const color = shot.kind === "portal" ? "#8b547f" : "#d95634";
        line(pathAt(Math.max(0, shot.progress - 0.2)), pathAt(shot.progress), color, 2.5);
        spot(pathAt(shot.progress), 0.13 * scale, color, "#ffedb6");
      }

      for (const puff of world.puffs) {
        if (!visible(puff)) continue;
        const age = 1 - puff.life / (puff.kind === "burst" ? 0.65 : 0.42);
        for (const direction of [-1, 0, 1]) {
          const point = project(puff.x - age * 0.14, puff.y + age * 0.43, puff.z + age * direction * 0.65);
          spot(point, Math.max(2, scale * (1 - age) * 0.17), ink, puff.kind === "burst" ? "#ffc38a" : "#e4b4db");
        }
      }

      const ellipse = (x, y, rx, ry, fill, width = 1.1) => {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        if (width) { ctx.strokeStyle = ink; ctx.lineWidth = width; ctx.stroke(); }
      };
      for (const pilot of [...world.pilots].sort((a, b) => depth(a) - depth(b))) {
        if (!visible(pilot)) continue;
        const foot = project(pilot.x, pilot.y, pilot.z);
        const altitude = project(pilot.x, pilot.y + 0.88, pilot.z);
        const sprite = Math.max(8, scale * 0.71);
        const isCrab = pilot.index === 1;
        const sway = Math.sin(world.elapsed * 15 + pilot.index * 2) *
          Math.min(1, Math.hypot(pilot.vx, pilot.vz) / 3.5);
        const face = Math.sin(pilot.face) >= 0 ? 1 : -1;
        const landing = this.landingMarks[pilot.index];
        if (landing && !pilot.grounded) spot(project(landing.x, landing.y + 0.025, landing.z), 0.3 * scale, landing.safe ? "#527456" : "#b75845");
        if (pilot.grounded) ellipse(foot.x, foot.y + 2, sprite * 0.41, sprite * 0.14, "#56382760", 0);
        if (isCrab && world.swing) {
          const anchor = world.swing.anchor;
          line(project(anchor.x, anchor.y, anchor.z), { x: foot.x, y: altitude.y + sprite * 0.27 }, ink, 2.3);
        }
        if (isCrab && world.tether?.active) {
          const point = world.socketPoint(world.tether.socket);
          const end = project(point.x, point.y + 0.18, point.z);
          const hand = { x: foot.x + face * sprite * 0.36, y: foot.y - sprite * 0.31 };
          const cast = world.tether.cast;
          line(hand, { x: hand.x + (end.x - hand.x) * cast, y: hand.y + (end.y - hand.y) * cast }, ink, 2.1);
        }
        ellipse(foot.x - sprite * 0.19, foot.y - sprite * 0.03 + sway * 1.2, sprite * 0.19, sprite * 0.11, isCrab ? "#54836b" : "#ca6546");
        ellipse(foot.x + sprite * 0.18, foot.y - sprite * 0.03 - sway * 1.2, sprite * 0.19, sprite * 0.11, isCrab ? "#54836b" : "#ca6546");
        ellipse(foot.x, foot.y - sprite * 0.31, sprite * (isCrab ? 0.43 : 0.28), sprite * 0.27, isCrab ? "#8ec49d" : "#d77a4d");
        if (!isCrab) ellipse(foot.x - face * sprite * 0.31, foot.y - sprite * 0.43, sprite * 0.17, sprite * 0.26, "#fbefd0");
        ellipse(foot.x + face * sprite * 0.08, altitude.y + sprite * 0.11, sprite * (isCrab ? 0.33 : 0.39),
          sprite * 0.29, isCrab ? "#82bb98" : "#edb860");
        for (const side of [-1, 1]) {
          const x = foot.x + face * sprite * 0.12 + side * sprite * 0.13;
          const y = altitude.y + sprite * (isCrab ? -0.05 : 0.09);
          ellipse(x, y, sprite * 0.106, sprite * 0.138, "#fff1cb", 0.8);
          ellipse(x + face * sprite * 0.037, y + sprite * 0.022, sprite * 0.045, sprite * 0.061, ink, 0);
        }
        if (isCrab) ellipse(foot.x + face * sprite * 0.45, foot.y - sprite * 0.39, sprite * 0.15, sprite * 0.11, "#e7a451");
      }
      ctx.restore();
    }
  }

  labels(ctx, view, world, overview, split) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.x, 0, view.w, view.h);
    ctx.clip();
    ctx.font = "700 13px Georgia, serif";
    ctx.textBaseline = "middle";
    const tag = (point, caption, color, occupied) => {
      const { x, y } = screenOf(view, [point.x, point.y, point.z]);
      const w = ctx.measureText(caption).width + 16;
      if (x - w / 2 < view.x + 8 || x + w / 2 > view.x + view.w - 8 || y < 47 || y > view.h - 12) return;
      if (occupied.some(other => Math.abs(x - other.x) < (w + other.w) / 2 + 4 && Math.abs(y - other.y) < 24)) return;
      occupied.push({ x, y, w });
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - w / 2, y - 10, w, 20, 5);
      else ctx.rect(x - w / 2, y - 10, w, 20);
      ctx.fillStyle = "#fbebc8f5";
      ctx.fill();
      ctx.strokeStyle = "#4c2e20";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.fillText(caption, x, y);
    };
    const placed = [];
    for (const pilot of world.pilots) {
      tag({ ...pilot, y: pilot.y + 1.31 }, pilot.index === 0 ? "Kıvılcım" : "Halka",
        pilot.index === 0 ? "#9f3b26" : "#205d4d", placed);
    }
    if (split) {
      ctx.font = "800 12px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = view.x === 0 ? "#9f3b26" : "#205d4d";
      ctx.fillText(view.x === 0 ? "KIVILCIM  /  01" : "HALKA  /  02", view.x + 18, 20);
    }
    const mapPoint = point => overview || distanceXZ({ x: view.focus[0], z: view.focus[2] }, point) < 8.7;
    for (const link of world.level.links) {
      if (overview) {
        const start = screenOf(view, [link.from.x, link.from.y + 0.1, link.from.z]);
        const end = screenOf(view, [link.to.x, link.to.y + 0.1, link.to.z]);
        ctx.strokeStyle = link.color === "cyan" ? "#1a6a60c4" : "#713c77bb";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.quadraticCurveTo((start.x + end.x) / 2, Math.min(start.y, end.y) - 22, end.x, end.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const active = world.active(link.signal);
      const color = active ? (link.color === "cyan" ? "#155e54" : "#703b6f") : "#715348";
      const entrance = link.type !== "players" ? "YÜK GİRİŞİ" : active ? "GİRİŞ · E" : "GİRİŞ · KİLİTLİ";
      const name = link.id === "A" || link.id === "B" ? link.id + " · " : "";
      if (mapPoint(link.from)) {
        const open = active && link.type === "players" && !overview;
        if (open) {
          const { x, y } = screenOf(view, [link.from.x, link.from.y + 0.05, link.from.z]);
          const radius = portalEntryRadius * view.w / (2 * view.halfWidth);
          ctx.beginPath();
          ctx.ellipse(x, y, radius, radius * Math.abs(view.toward[1]), 0, 0, 2 * Math.PI);
          ctx.strokeStyle = color;
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.strokeStyle = "#ffedb9";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([7, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        tag({ ...link.from, y: link.from.y + (open ? 1.95 : 0.89) }, name + entrance, color, placed);
      }
      if (mapPoint(link.to)) tag({ ...link.to, y: link.to.y + 0.72 }, name + (link.type === "players" ? "ÇIKIŞ" : "YÜK ÇIKIŞI"), color, placed);
    }
    for (const panel of world.level.panels) {
      if (!mapPoint(panel)) continue;
      const active = world.active(panel.id);
      tag({ ...panel, y: panel.y + 0.85 }, active ? "✓ " + panel.label : panel.label + " · F", active ? "#205e45" : "#853b2d", placed);
    }
    if (!overview) {
      for (const socket of world.level.sockets) {
        const point = world.socketPoint(socket);
        const status = world.socketStatus(socket);
        if (!mapPoint(point) || status === "done") continue;
        const action = status === "ready" ? " · K" : status === "riders" ? " · 2 kişi" : " · kilitli";
        const busy = distanceXZ(world.pilots[1], point) < 0.94;
        tag({ ...point, y: point.y + (busy ? 2.12 : 0.59) }, socket.label + action, status === "ready" ? "#215e50" : "#76533b", placed);
      }
    }
    const aimPortal = world.level.tools.portal && world.shotTarget("portal");
    const aimBurst = world.level.tools.burst && world.shotTarget("burst");
    for (const target of world.level.targets) {
      if (!mapPoint(target) || (target.kind === "burst" && world.active(target.id))) continue;
      const aimed = target === aimPortal || target === aimBurst;
      const nearby = world.active(target.require);
      tag({ ...target, y: target.y + 0.61 },
        (aimed ? (target.kind === "portal" ? "Q · " : "H · ") : "") + target.label,
        aimed ? "#1f614d" : nearby ? "#733962" : "#85573b", placed);
    }
    for (const anchor of world.level.swings) {
      if (mapPoint(anchor)) tag({ ...anchor, y: anchor.y + 0.37 },
        world.swing?.anchor === anchor && world.swing.angle > 0.69 ? "M · ŞİMDİ BIRAK" : "K · SALINCAK HALKASI", "#215e50", placed);
    }
    for (const pad of world.level.pads) {
      if (mapPoint(pad)) tag({ ...pad, y: pad.y + 0.63 }, pad.label, "#66446a", placed);
    }
    for (const marker of world.level.signs) {
      if (mapPoint(marker) && (overview || marker.label === "BULUŞMA")) tag(marker, marker.label, "#603b28", placed);
    }
    tag({ ...world.level.exit, y: 2.62 }, "ÇIKIŞ", "#225e50", placed);
    if (split) {
      const index = view.x === 0 ? 0 : 1;
      const route = world.level.links[index];
      if (world.arrived[index] || !world.active(route.signal)) {
        ctx.restore();
        return;
      }
      const target = screenOf(view, [route.from.x, route.from.y, route.from.z]);
      if (target.x > view.x + view.w - 58 || target.x < view.x + 58) {
        const onRight = target.x >= view.x + view.w / 2;
        const x = onRight ? view.x + view.w - 8 : view.x + 8;
        const y = clamp3D(target.y - 38, 73, view.h - 26);
        const label = onRight ? route.id + " GEÇİDİ  ›" : "‹  " + route.id + " GEÇİDİ";
        ctx.font = "750 12px system-ui, sans-serif";
        const width = ctx.measureText(label).width + 16;
        ctx.fillStyle = "#ffedc9";
        ctx.fillRect(onRight ? x - width : x, y - 11, width, 22);
        ctx.fillStyle = world.active(route.signal) ? "#225e50" : "#795239";
        ctx.textAlign = onRight ? "right" : "left";
        ctx.fillText(label, x + (onRight ? -8 : 8), y);
      }
    }
    ctx.restore();
  }

  drawMap(world) {
    const ctx = this.map;
    const { width: w, height: h } = ctx.canvas;
    const bounds = world.level.bounds;
    const scale = Math.min((w - 24) / (bounds.maxX - bounds.minX), (h - 16) / (bounds.maxZ - bounds.minZ));
    const x = value => w / 2 + (value - (bounds.minX + bounds.maxX) / 2) * scale;
    const z = value => h / 2 + value * scale;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "#8f673f54";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const item of world.level.links) {
      if (item.type !== "players") continue;
      ctx.strokeStyle = world.active(item.signal) ? "#327f73b8" : "#8f673f76";
      ctx.beginPath();
      ctx.moveTo(x(item.from.x), z(item.from.z));
      ctx.lineTo(x(item.to.x), z(item.to.z));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const tile of world.level.solids) {
      ctx.fillStyle = tile.color === "amber" ? "#c48646" : tile.color === "mint" ? "#62a18a" : "#a98560";
      ctx.fillRect(x(tile.x - tile.w / 2), z(tile.z - tile.d / 2), tile.w * scale, tile.d * scale);
    }
    for (const piece of world.level.fields) {
      ctx.fillStyle = world.active(piece.signal) ? "#6bb898" : "#ae927988";
      ctx.fillRect(x(piece.x - piece.w / 2), z(piece.z - piece.d / 2), piece.w * scale, piece.d * scale);
    }
    ctx.fillStyle = "#b3769c";
    for (const body of world.movers.values()) {
      ctx.fillRect(x(body.x - body.w / 2), z(body.z - body.d / 2), body.w * scale, body.d * scale);
    }
    ctx.fillStyle = "#4d947d";
    ctx.fillRect(x(world.level.exit.x) - 3, z(world.level.exit.z) - 3, 6, 6);
    for (const pilot of world.pilots) {
      ctx.fillStyle = pilot.index === 0 ? "#9f3b26" : "#205d4d";
      ctx.beginPath();
      ctx.arc(x(pilot.x), z(pilot.z), 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#593b2a";
      ctx.stroke();
    }
  }
}
