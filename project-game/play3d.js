"use strict";

const byName = id => document.getElementById(id);
const renderer = new ChamberRenderer(byName("scene"), byName("labels"), byName("map"));
const picker = byName("level");
const objective = byName("objective");
const done = new Set();
const keys = new Set();
const taps = new Set();
const gameKeys3D = new Set([
  "KeyW", "KeyA", "KeyS", "KeyD", "Space", "KeyF",
  "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight", "KeyM", "ShiftRight", "KeyK",
  "KeyV", "KeyT", "KeyR", "KeyQ", "KeyH", "KeyE",
]);

let world;
let roomIndex = 0;
let overview = false;
let audio3D;
let audioUnavailable = false;
let muted3D = false;
let noticeUntil = 0;
let message = "";
let hudDirty = true;
let demo = null;

function getSave() {
  try {
    const data = JSON.parse(localStorage.getItem("iki-uc-3d") || "{}");
    if (Number.isInteger(data.current) && chambers[data.current]) roomIndex = data.current;
    for (const item of data.done ?? []) if (Number.isInteger(item) && chambers[item]) done.add(item);
  } catch {
    // Local file browsing can disable storage.
  }
}

function save3D() {
  if (demo) return;
  try {
    localStorage.setItem("iki-uc-3d", JSON.stringify({ current: roomIndex, done: [...done] }));
  } catch {
    // The current session stays playable without local storage.
  }
}

const title3D = () => "ODA " + String(roomIndex + 1).padStart(2, "0") + " / " + chambers.length;

function updatePicker3D() {
  picker.replaceChildren();
  chambers.forEach((room, index) => {
    const item = document.createElement("option");
    item.value = String(index);
    item.textContent = (index + 1) + ". " + room.name + (done.has(index) ? " ✓" : "");
    picker.append(item);
  });
  picker.value = String(roomIndex);
}

function setOverview(on) {
  overview = on;
  hudDirty = true;
  byName("overview").setAttribute("aria-pressed", String(overview));
  if (overview) keys.clear();
}

function load3D(index = roomIndex, watching = false) {
  demo = watching ? { paused: false, flash: new Map() } : null;
  byName("guide").hidden = !watching;
  byName("demo").textContent = watching ? "Yeniden izle" : "7. odayı izle";
  byName("pause").textContent = "Duraklat";
  byName("pressed").textContent = "—";
  roomIndex = index;
  world = new ChamberWorld(buildChamber(chambers[index]));
  if (watching) demo.route = roomSevenKeys(world, caption => { byName("step").textContent = caption; });
  keys.clear();
  taps.clear();
  noticeUntil = 0;
  byName("finish").hidden = true;
  byName("chapter").textContent = title3D();
  byName("level-name").textContent = world.level.name;
  byName("tip").textContent = world.level.hint;
  byName("portal-control").hidden = !world.level.targets.some(target => target.kind === "portal");
  byName("swing-control").hidden = !world.level.tools.swing;
  byName("burst-control").hidden = !world.level.tools.burst;
  setOverview(false);
  updatePicker3D();
  updateMessage();
  save3D();
}

function setMessage(text, time = 1.8) {
  message = text;
  hudDirty = true;
  noticeUntil = world.elapsed + time;
}

function portalHint(link) {
  const signal = link.signal;
  if (signal === "links") {
    if (!world.active("upper")) return world.level.pads.some(pad => pad.id === "power")
      ? "Kıvılcım üst pedde kalsın, Halka K’yi tutsun." : "Halka K ile rayı çeksin.";
    return world.level.remoteStart ? "Üst pedden Q veya karşı konsoldan F." : "Karşı konsolda F’ye basın.";
  }
  if (/receiver$|delivered$/.test(signal)) {
    const power = signal.replace(/(receiver|delivered)$/, "power");
    const pad = world.level.pads.some(item => item.id === power);
    return world.active(power) ? "Halka, kasayı K ile yük girişine çeksin."
      : pad ? "Kıvılcım kargo pedinde kalsın." : "Kıvılcım üst konsolda F’ye bassın.";
  }
  const source = [...world.level.panels, ...world.level.pads, ...world.level.targets].find(item => item.id === signal);
  return source ? source.label + " bekleniyor." : "Bağlı mekanizmayı tamamla.";
}

function updateMessage() {
  hudDirty = false;
  const count = world.arrived.filter(Boolean).length;
  const hook = world.tether?.finished ? undefined
    : world.tether?.socket ?? world.nearbySockets().find(socket => world.socketStatus(socket) !== "done");
  const readyPortal = world.level.tools.portal && world.shotTarget("portal");
  const readyBurst = world.level.tools.burst && world.shotTarget("burst");
  const console = world.level.panels.find(panel => world.pilotOn(world.pilots[0], panel, 1.1) && !world.active(panel.id));
  let action = "";
  if (hook) {
    const status = world.socketStatus(hook);
    const car = world.movers.get(hook.id);
    const power = car.stage > 0 && hook.after ? hook.after : hook.require;
    const supply = [...world.level.panels, ...world.level.pads].find(item => item.id === power);
    action = status === "ready" ? "Halka · K’yi tut · " + hook.label
      : status === "riders" ? "Halka · İkiniz de taşıyıcıya binin."
      : supply ? "Halka · " + supply.label + " bekleniyor." : "";
  }
  if (console && world.active(console.require)) action = "Kıvılcım · F · " + console.label;
  if (readyPortal) action = "Kıvılcım · Q · " + readyPortal.label;
  if (readyBurst) action = "Halka · H · " + readyBurst.label;
  if (world.swingCandidate() && !world.swing) action = "Halka · Üst halkaya K ile tutun.";
  if (world.swing) action = world.swing.angle >= 0.69 && world.swing.speed > 0.1
    ? "Halka · Şimdi M ile bırak!"
    : "Halka · K basılıyken sağa pompala.";
  const timer = world.level.panels.find(panel => panel.mode === "timer" && world.active(panel.id));
  if (timer && !world.active(timer.id.replace(/power$/, "delivered"))) {
    const power = world.flags.get(timer.id);
    action = power === "armed" ? "Kargo gücü hazır · Halka makarada K’yi tutsun."
      : "Halka · " + Math.max(0, power - world.elapsed).toFixed(1).replace(".", ",") + " sn · K’yi tut";
  }
  if (!world.joined && world.level.pads.some(pad => pad.id === "power")) {
    if (!world.active("upper")) {
      action = world.active("power") ? "Kıvılcım pedde kalsın · Halka makarada K’yi tutsun."
        : "Kıvılcım çift zıplayıp üst güç pedine çıksın.";
    } else if (world.shots.some(shot => shot.target.id === "links")) {
      action = "A ve B geçitleri bağlanıyor…";
    } else if (!world.active("links") && !console && !readyPortal) {
      action = "Kıvılcım rayı geçip karşıdaki F konsolunu açsın.";
    } else if (world.active("links")) {
      action = world.arrived[0] ? "Halka sağdaki B girişine yürüsün."
        : world.arrived[1] ? "Kıvılcım raydan atlayıp sağdaki A girişine ulaşsın."
        : "Kıvılcım raydan A’ya, Halka sağa doğru B’ye gitsin.";
    }
  }
  const portals = world.pilots.map(pilot => world.nearbyPortal(pilot));
  const ready = portals.map(portal => portal && world.active(portal.signal));
  const canCross = ready.some(Boolean);
  const cross = byName("cross");
  cross.hidden = !canCross || overview || world.won || Boolean(demo);
  if (canCross) {
    const name = ready.every(Boolean) ? "İkisi de" : ready[0] ? "Kıvılcım" : "Halka";
    action = name + " geçebilir · Girişe yürü veya E’yi tut.";
  } else if (portals.some(Boolean) && !action) action = "Portal kilitli · " + portalHint(portals.find(Boolean));
  const status = world.won ? "Oda tamamlandı."
    : overview ? "Oda planı · Oynamaya dönmek için V"
    : world.elapsed < noticeUntil ? message
    : !world.joined ? (action ? action + "  |  " : "") + "Buluşma " + count + "/2"
    : action || "Çıkışa birlikte ulaşın.";
  if (objective.textContent !== status) objective.textContent = status;
}

function enableAudio3D() {
  if (muted3D || audioUnavailable || !window.AudioContext) return;
  try {
    audio3D ??= new AudioContext();
    if (audio3D.state === "suspended") audio3D.resume().catch(() => {});
  } catch {
    audioUnavailable = true;
  }
}

function tone3D(frequency, length = 0.19) {
  if (muted3D || audioUnavailable || audio3D?.state !== "running") return;
  try {
    const tone = audio3D.createOscillator();
    const gain = audio3D.createGain();
    const now = audio3D.currentTime;
    tone.type = "triangle";
    tone.frequency.setValueAtTime(frequency, now);
    tone.frequency.exponentialRampToValueAtTime(frequency * 0.78, now + length);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + length);
    tone.connect(gain).connect(audio3D.destination);
    tone.start(now);
    tone.stop(now + length);
  } catch {
    audioUnavailable = true;
  }
}

function consumeEvents() {
  const notes = { jump: 265, boost: 493, transfer: 604, rail: 348, lever: 520, meet: 674, win: 783, swing: 420, shot: 615, portal: 713, burst: 155 };
  for (const event of world.events) {
    if (notes[event.type]) tone3D(notes[event.type]);
    if (event.type === "lever") setMessage("Konsol çalıştı.", 0.85);
    if (event.type === "lockedControl") {
      const supply = world.level.pads.find(pad => pad.id === event.requires);
      setMessage(supply?.type === "second" ? "Halka ara güç pedinde kaldığında F ile aç." : "Konsolun güç kaynağını aç.", 1.4);
    }
    if (event.type === "blockedRail") setMessage("Ray bekliyor. Yolundan çekilince devam eder.", 1.5);
    if (event.type === "blockedTransfer") setMessage("Yük üzerindeysen in, alıcıdaysan kenara çekil.", 1.5);
    if (["fall", "reset"].includes(event.type)) {
      tone3D(147);
      if (event.type === "reset") keys.clear();
      taps.clear();
      // Snap the camera without rebuilding the entire set after each fall.
      renderer.resetCamera();
      setMessage(event.type === "reset" ? "Kontrol noktasına dönüldü." : "İkiniz de son güvenli platformdasınız.");
    }
    if (event.type === "noShot" && event.kind === "portal" && world.level.remoteStart && world.joined) {
      setMessage(world.active("r0delivered") ? "Kasa karşıda. Yeşil oyuncu girişine yürü."
        : "Kargo geçidi için üst konsolda F, ardından makarada K.");
    } else if (event.type === "noShot" && event.kind === "portal" && world.level.remoteStart) {
      setMessage(world.active("links") ? "A ve B açık · Girişte E’ye bas."
        : !world.active("upper") ? "Önce üst pedde kalın ve K ile rayı çekin."
        : "Üst pedden Q veya karşı konsoldan F ile geçitleri açın.");
    } else if (event.type === "noShot") setMessage(event.kind === "portal"
      ? (world.level.targets.some(target => target.kind === "portal")
        ? "Kıvılcım · Açık görüş hattından geçit alıcısına dön."
        : "Bu odada geçit, bağlı konsol veya yük alıcısıyla açılır.")
      : "Halka · Açılabilir çatlak mühre dön.");
    if (event.type === "portalLocked") setMessage("Portal kilitli · " + portalHint(event.link));
    if (event.type === "portalMiss") {
      const byCargo = world.level.links.some(link => link.type !== "players" &&
        world.pilots.some(pilot => distanceXZ(pilot, link.from) < 1.2));
      setMessage(byCargo ? "Bu halka kasa için. Yanındaki oyuncu girişine git."
        : "Giriş uzakta · E’yi basılı tutup girişe yaklaş.", 0.9);
    }
    if (event.type === "portal") setMessage(world.level.remoteStart
      ? "A ve B açık · Kıvılcım raydan A’ya, Halka sağa doğru B’ye gitsin." : "Geçit bağlantısı kuruldu.", 1.15);
    if (event.type === "transfer") {
      setMessage(event.pilot === undefined ? "Kasa karşıda · Oyuncu girişi açıldı."
        : (event.pilot === 0 ? "Kıvılcım" : "Halka") + " karşıya geçti.", 0.85);
    }
    if (event.type === "burst") setMessage("Çatlak mühür açıldı.", 1.1);
    if (event.type === "meet") setMessage("Buluştunuz. Çıkış yolu açıldı.");
    if (event.type === "checkpoint") setMessage("Kontrol noktası kaydedildi.");
    if (event.type === "win") {
      hudDirty = true;
      if (!demo) done.add(roomIndex);
      save3D();
      updatePicker3D();
      byName("finish-chapter").textContent = title3D();
      byName("finish-title").textContent = demo ? "7. oda gösterimi tamamlandı." :
        roomIndex === chambers.length - 1 ? "Atölyeyi tamamladınız." : "Oda tamamlandı.";
      byName("next").hidden = roomIndex >= chambers.length - 1;
      byName("finish").hidden = false;
    }
  }
}

function checkpoint3D() {
  if (world.won) return;
  takeControl();
  setOverview(false);
  world.restore();
  consumeEvents();
  updateMessage();
}

function takeControl() {
  if (!demo || world.won) return;
  demo = null;
  keys.clear();
  taps.clear();
  byName("guide").hidden = true;
  byName("demo").textContent = "7. odayı izle";
  save3D();
}

function demoInput() {
  const next = demo.route.next();
  if (next.done) throw Error("Çıkışa ulaşılamadı");
  const held = new Set(next.value);
  for (const code of held) {
    if (!keys.has(code)) taps.add(code);
    demo.flash.set(code, world.elapsed + 0.18);
  }
  keys.clear();
  for (const code of held) keys.add(code);
  const names = { ArrowRight: "→", ArrowLeft: "←", ArrowUp: "↑", ArrowDown: "↓", Space: "Boşluk" };
  for (const [code, end] of demo.flash) if (end < world.elapsed) demo.flash.delete(code);
  const label = [...demo.flash.keys()].map(code => names[code] || code.slice(3)).join(" + ") || "—";
  if (byName("pressed").textContent !== label) byName("pressed").textContent = label;
}

byName("demo").addEventListener("click", () => load3D(6, true));
byName("cross").addEventListener("click", () => {
  if (!demo && !overview && !world.won) taps.add("KeyE");
});
byName("take").addEventListener("click", takeControl);
byName("pause").addEventListener("click", () => {
  if (!demo) return;
  demo.paused = !demo.paused;
  byName("pause").textContent = demo.paused ? "Sürdür" : "Duraklat";
});

window.addEventListener("keydown", event => {
  if (event.metaKey || event.ctrlKey || event.altKey || !gameKeys3D.has(event.code) || event.target?.tagName === "SELECT") return;
  if (event.code === "Space" && event.target?.tagName === "BUTTON" && world.won) return;
  event.preventDefault();
  if (event.repeat) return;
  enableAudio3D();
  if (event.code === "KeyV") return setOverview(!overview);
  if (event.code === "KeyT") return checkpoint3D();
  if (event.code === "KeyR") return load3D();
  if (overview) return;
  takeControl();
  keys.add(event.code);
  taps.add(event.code);
});
window.addEventListener("keyup", event => { if (!demo) keys.delete(event.code); });
window.addEventListener("blur", () => {
  if (demo) return;
  keys.clear();
  taps.clear();
});

picker.addEventListener("change", () => {
  load3D(Number(picker.value));
  picker.blur();
});
byName("overview").addEventListener("click", () => setOverview(!overview));
byName("checkpoint").addEventListener("click", checkpoint3D);
byName("restart").addEventListener("click", () => load3D());
byName("replay").addEventListener("click", () => load3D());
byName("next").addEventListener("click", () => { if (chambers[roomIndex + 1]) load3D(roomIndex + 1); });
byName("sound").addEventListener("click", () => {
  muted3D = !muted3D;
  byName("sound").textContent = muted3D ? "Ses kapalı" : "Ses açık";
  byName("sound").setAttribute("aria-pressed", String(muted3D));
  enableAudio3D();
});

function axis3D(positive, negative) {
  return Number(keys.has(positive)) - Number(keys.has(negative));
}

function input3D() {
  return [
    { x: axis3D("KeyD", "KeyA"), z: axis3D("KeyS", "KeyW"), jump: taps.has("Space"), action: taps.has("KeyF"), portal: taps.has("KeyQ"), usePortal: taps.has("KeyE"), portalHeld: keys.has("KeyE") },
    { x: axis3D("ArrowRight", "ArrowLeft"), z: axis3D("ArrowDown", "ArrowUp"),
      jump: taps.has("KeyM") || taps.has("ShiftRight"), action: keys.has("KeyK"), burst: taps.has("KeyH") },
  ];
}

getSave();
if (window.location?.hash === "#izle-7") load3D(6, true);
else load3D();
window.addEventListener("hashchange", () => {
  if (window.location.hash === "#izle-7") load3D(6, true);
});
let previous3D = performance.now();
let accumulated3D = 0;
let nextHudAt = 0;
let nextDrawAt = 0;
let drawFailureReported = false;
function animation3D(now) {
  requestAnimationFrame(animation3D);
  const dt = Math.max(0, Math.min((now - previous3D) / 1000, 0.1));
  previous3D = now;
  if (overview || world.won || demo?.paused) {
    accumulated3D = 0;
    taps.clear();
  } else {
    accumulated3D += dt;
    while (accumulated3D >= worldStep) {
      if (demo) {
        try { demoInput(); }
        catch (error) {
          byName("step").textContent = "Gösterim durdu · " + error.message;
          demo.paused = true;
          break;
        }
      }
      world.tick(input3D());
      taps.clear();
      accumulated3D -= worldStep;
      consumeEvents();
      if (world.won) break;
    }
  }

  if (hudDirty || now >= nextHudAt) {
    updateMessage();
    nextHudAt = now + 75;
  }
  if (now < nextDrawAt || !renderer.ready) return;
  try {
    renderer.draw(world, overview, dt);
    drawFailureReported = false;
  } catch (error) {
    if (!drawFailureReported) {
      console.warn("Görüntü karesi çizilemedi, oyun devam ediyor.", error);
      drawFailureReported = true;
    }
    nextDrawAt = now + 240;
  }
}
requestAnimationFrame(animation3D);
