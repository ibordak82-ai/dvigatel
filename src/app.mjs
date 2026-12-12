import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { studio, composite } from "./studio.mjs";
import { build } from "./engine.mjs";
import { wrap } from "./motion.mjs";
import { icon, data, cycle, help } from "./content.mjs";
const $ = (q) => document.querySelector(q),
  all = (q) => [...document.querySelectorAll(q)],
  on = (q, f) => $(q).addEventListener("click", f);
all("[data-i]").forEach((n) => (n.innerHTML = icon(n.dataset.i)));
const canvas = $("#engine"),
  space = $("#space");
let renderer;
try {
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
} catch (e) {
  $("#loading").textContent =
    "Для модели нужен WebGL 2. Включите аппаратное ускорение в браузере.";
  throw e;
}
const supportsEffects = renderer.extensions.has("EXT_color_buffer_float");
const graphics = { enhanced: false, glow: 0.45, shadows: 0.65 };
function pixelRatio() {
  const budget = graphics.enhanced ? 3600000 : 2400000;
  return Math.min(
    graphics.enhanced ? Math.max(devicePixelRatio, 1.35) : devicePixelRatio,
    graphics.enhanced ? 2 : 1.75,
    Math.max(1, Math.sqrt(budget / (innerWidth * innerHeight))),
  );
}
renderer.setPixelRatio(pixelRatio());
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(29, 1, 0.45, 125);
scene.environment = studio(renderer);
scene.environmentIntensity = 0.89;
const drawScene = composite(renderer, scene, camera, graphics, supportsEffects);
function sun(col, i, x, y, z) {
  const s = new T.DirectionalLight(col, i);
  s.position.set(x, y, z);
  scene.add(s);
  return s;
}
const key = sun(0xfff8ef, 2.72, -6, 12, 8);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, {
  left: -11,
  right: 11,
  top: 12,
  bottom: -9,
  near: 0.5,
  far: 37,
});
key.shadow.normalBias = 0.022;
key.shadow.bias = -0.00017;
key.shadow.radius = 2;
const rim = sun(0x8bbaff, 3.1, 4, 6, -6);
const fill = sun(0xcfe7ff, 0.91, 5, 2, 6);
const model = build(scene),
  controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.14;
controls.minDistance = 1.8;
controls.maxDistance = 160;
let w,
  h,
  distance,
  dirty = true,
  playing = false,
  a = 471,
  speed = 1,
  mode = "cut",
  k = 0,
  target = 0,
  selected = "",
  showTags = true;
let tween = null,
  time = 0,
  solo = "";
const hidden = new Set(),
  reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;

const graphicsPanel = $("#graphicsPanel");
const enhancedMode = $("[name=quality][value=enhanced]");
const graphicsKey = "motorika.graphics";
if (!supportsEffects) {
  enhancedMode.disabled = true;
  $("#qualityHint").textContent =
    "Браузер не поддерживает улучшенные эффекты WebGL на этом устройстве.";
} else {
  try {
    const saved = JSON.parse(localStorage.getItem(graphicsKey));
    enhancedMode.checked = saved?.enhanced === true;
    for (const name of ["glow", "shadows"]) {
      if (Number.isFinite(saved?.[name]))
        $("#" + name).value = saved[name] * 100;
    }
  } catch {
    // Storage may be blocked, including when opening the standalone HTML file.
  }
}
function applyGraphics() {
  const enhanced = supportsEffects && enhancedMode.checked;
  if (enhanced !== graphics.enhanced) model.setFinish(enhanced);
  graphics.enhanced = enhanced;
  for (const name of ["glow", "shadows"]) {
    const slider = $("#" + name);
    const value = slider.valueAsNumber;
    graphics[name] = value / 100;
    slider.style.setProperty("--level", value + "%");
    slider.setAttribute("aria-valuetext", value + "%");
    $("#" + name + "Value").textContent = value + "%";
  }
  $("#effects").hidden = !enhanced;
  $("#qualityHint").hidden = enhanced;
  $("#graphics").classList.toggle("enhanced", enhanced);
  space.classList.toggle("enhanced", enhanced);
  key.color.setHex(enhanced ? 0xffdfbc : 0xfff8ef);
  key.intensity = enhanced ? 3.6 : 2.72;
  rim.color.setHex(enhanced ? 0x589fff : 0x8bbaff);
  rim.intensity = enhanced ? 6.2 : 3.1;
  fill.intensity = enhanced ? 0.48 : 0.91;
  scene.environmentIntensity = enhanced ? 0.61 : 0.89;
  renderer.toneMappingExposure = enhanced ? 0.94 : 1.02;
  if (renderer.getPixelRatio() !== pixelRatio())
    renderer.setPixelRatio(pixelRatio());
  dirty = true;
}
applyGraphics();
graphicsPanel.addEventListener("input", applyGraphics);
graphicsPanel.addEventListener("change", () => {
  try {
    localStorage.setItem(graphicsKey, JSON.stringify(graphics));
  } catch {
    // The current tab can still use the selected quality.
  }
});
function showGraphics(open) {
  graphicsPanel.hidden = !open;
  $("#graphics").setAttribute("aria-expanded", String(open));
  if (open) graphicsPanel.querySelector("input:checked").focus();
  else $("#graphics").focus();
}
on("#graphics", () => showGraphics(graphicsPanel.hidden));
on("#closeGraphics", () => showGraphics(false));
document.addEventListener("pointerdown", (event) => {
  if (
    !graphicsPanel.hidden &&
    !event.target.closest("#graphics, #graphicsPanel")
  )
    showGraphics(false);
});
const ref = new T.Vector3(-0.66, 0.383, 1).normalize();
const center = () =>
  solo
    ? new T.Vector3()
    : new T.Vector3(-0.33 + target * 0.93, 1.88 + target * 1.02, 0);
const span = {
  piston: [3.85, 3.6],
  rod: [4.86, 3.9],
  valve: [3.46, 3.56],
  plug: [2.61, 2],
  crank: [7.3, 13],
  fly: [6.1, 6.1],
  head: [6.4, 13.5],
  cover: [7.4, 13.5],
  cam: [6.7, 13],
  pan: [6.7, 13.5],
  exhaust: [8.23, 12],
  inlet: [6.4, 13],
  block: [10.2, 14.2],
  timing: [10.34, 7.48],
};
function reset(instant = false) {
  const dir =
    solo === "fly"
      ? new T.Vector3(1, 0.35, 0.48).normalize()
      : solo === "timing"
        ? new T.Vector3(-1, 0.16, 0.55).normalize()
        : solo === "exhaust"
          ? new T.Vector3(0.68, 0.26, -1).normalize()
          : target && !solo
            ? new T.Vector3(-0.87, 0.59, 1).normalize()
            : ref;
  const c = center(),
    pos = dir
      .clone()
      .multiplyScalar(
        solo
          ? Math.max(span[solo][0], span[solo][1] / camera.aspect) * 1.94
          : distance * (1 + target * 0.78),
      )
      .add(c);
  if (instant || reduced) {
    controls.target.copy(c);
    camera.position.copy(pos);
    tween = null;
    controls.update();
  } else
    tween = {
      from: camera.position.clone(),
      to: pos,
      c: controls.target.clone(),
      end: c,
      t: performance.now(),
    };
  dirty = true;
}
function resize() {
  w = space.clientWidth;
  h = space.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h;
  distance = Math.max(24.45, 30.9 / camera.aspect);
  if (w <= 800 && innerHeight > 560)
    distance = Math.max(25.3, 28.8 / camera.aspect);
  camera.updateProjectionMatrix();
  renderer.setDrawingBufferSize(w, h, pixelRatio());
  reset(true);
}
new ResizeObserver(resize).observe(space);
resize();
controls.addEventListener("change", () => (dirty = true));
controls.addEventListener("start", () => (tween = null));
function zoom(v) {
  tween = null;
  const d = camera.position.sub(controls.target);
  d.setLength(
    T.MathUtils.clamp(
      d.length() * v,
      controls.minDistance,
      controls.maxDistance,
    ),
  );
  camera.position.add(controls.target);
  controls.update();
  dirty = true;
}
on("#plus", () => zoom(0.82));
on("#minus", () => zoom(1 / 0.82));
on("#home", () => reset());
on("#tags", () => {
  showTags = !showTags;
  $("#tags").setAttribute("aria-pressed", String(showTags));
  dirty = true;
});
const labels = $("#labels"),
  leaders = $("#leaders");
let labelView;
const labelKey = (id) => ({ pulley: "timing", rearPan: "pan" })[id] || id;
const layouts = {
  rear: [
    ["exhaust", -1, -0.053],
    ["fly", -1, 0.045],
    ["timing", 1, -0.04],
    ["block", 1, 0.021],
    ["rearPan", 1, 0.043],
  ],
  cut: [
    ["timing", -1, 0.115],
    ["crank", -1, 0.029],
    ["valve", 1, -0.063],
    ["piston", 1, 0.034],
    ["pan", 1, 0.047],
  ],
  full: [
    ["timing", -1, 0.115],
    ["pulley", -1, 0.045],
    ["cover", 1, -0.06],
    ["inlet", 1, 0],
    ["pan", 1, 0.036],
  ],
  explode: [
    ["timing", -1, -0.02],
    ["rod", -1, 0],
    ["cover", 1, -0.017],
    ["piston", 1, 0.02],
    ["pan", 1, 0.016],
  ],
};
function makeLabels(view = mode) {
  labelView = view;
  labels.replaceChildren();
  leaders.replaceChildren();
  for (const [id] of layouts[view]) {
    const b = document.createElement("button");
    b.textContent = id === "pulley" ? "Шкив коленвала" : data[labelKey(id)][0];
    b.onclick = () => detail(labelKey(id));
    labels.append(b);
    leaders.insertAdjacentHTML("beforeend", '<g><path/><circle r="4.7"/></g>');
  }
}
function markers() {
  const small = w <= 800 && innerHeight > 560;
  const ratio = (distance * (1 + target * 0.72)) / controls.getDistance();
  const dir = camera.position.clone().sub(controls.target).normalize();
  const view = dir.z < 0 && mode !== "explode" ? "rear" : mode;
  if (view !== labelView) makeLabels(view);
  const draw =
    Math.abs(dir.y) < 0.8 &&
    Math.abs(dir.z) > 0.42 &&
    !solo &&
    showTags &&
    ratio < 1.46 &&
    ratio > 0.57 &&
    !selected &&
    $("#panel").hidden &&
    Math.abs(k - target) < 0.08;
  labels.hidden = !draw;
  leaders.style.display = draw ? "" : "none";
  if (!draw) return;
  const used = [];

  layouts[view].forEach(([id, side, offset], i) => {
    const b = labels.children[i],
      g = leaders.children[i];
    const p = model.tags[id].getWorldPosition(new T.Vector3()).project(camera);
    const x = (p.x + 1) * w * 0.5,
      y = (1 - p.y) * h * 0.5;
    function hide() {
      b.hidden = true;
      g.style.display = "none";
    }
    if (
      hidden.has(labelKey(id)) ||
      x < 0 ||
      x > w ||
      y < 0 ||
      y > h ||
      p.z > 1 ||
      (small && i === 4)
    )
      return hide();
    b.hidden = false;
    const bw = b.offsetWidth,
      bh = b.offsetHeight;
    const delta = Math.min(h * 0.705, w * 0.34) * ratio;
    const px =
      side === 1
        ? Math.min(w * 0.5 + delta, (small ? w - 9 : w - 94) - bw)
        : Math.max(w * 0.5 - delta - bw, small ? 9 : 27);
    let py = T.MathUtils.clamp(y + offset * h, bh * 0.5 + 6, h - bh * 0.5 - 7);
    if (small) {
      py =
        i === 0
          ? Math.max(21, h / 2 - w * 0.44)
          : i === 1
            ? h - 66
            : i === 2
              ? Math.max(21, h / 2 - w * 0.47)
              : h - 66;
      if (h < 1.04 * w && i % 2 === 1) return hide();
    } else if (i === 0 && side === -1 && px < $(".intro").offsetWidth + 50)
      py = Math.max(py, $(".intro").offsetHeight + $(".intro").offsetTop + 33);
    const end = side === 1 ? px : px + bw,
      edge =
        end - side * Math.min(Math.abs(end - x) * 0.46, Math.abs(py - y) + 18);
    if (
      (!small &&
        (side * (end - x) < 20 ||
          (side === -1 &&
            py < $(".intro").offsetHeight + $(".intro").offsetTop + 18 &&
            px < $(".intro").offsetWidth + 30))) ||
      used.some(([s, t]) => s === side && Math.abs(t - py) < bh + 6)
    )
      return hide();
    used.push([side, py]);
    b.style.transform = "translate(" + px + "px," + (py - bh / 2) + "px)";
    g.style.display = "";
    g.firstChild.setAttribute(
      "d",
      "M" + x + " " + y + " L" + edge + " " + py + " H" + end,
    );
    g.lastChild.setAttribute("cx", x);
    g.lastChild.setAttribute("cy", y);
  });
}
const axis = $("#axis");
function compass() {
  const inv = camera.quaternion.clone().invert();
  axis.innerHTML =
    ["X", "Y", "Z"]
      .map((n, i) => {
        const v = new T.Vector3().setComponent(i, 1).applyQuaternion(inv),
          c = ["#fa7476", "#6bdbad", "#679eff"][i],
          x = 31 * v.x,
          y = -31 * v.y;
        return (
          '<path stroke="' +
          c +
          '" stroke-width="1.8" d="M0 0L' +
          x +
          " " +
          y +
          '"/><circle fill="' +
          c +
          '" cx="' +
          x +
          '" cy="' +
          y +
          '" r="3"/><text x="' +
          x * 1.32 +
          '" y="' +
          (y * 1.32 + 4) +
          '" fill="' +
          c +
          '" text-anchor="middle">' +
          n +
          "</text>"
        );
      })
      .join("") + '<circle r="3.8" fill="#c1cbd8"/>';
}
function setMode(value) {
  if (solo) exitSolo(false);
  mode = value;
  target = +(mode === "explode");
  all("nav button").forEach((b) => {
    b.classList.toggle("on", b.dataset.mode === mode);
    b.setAttribute("aria-pressed", b.dataset.mode === mode);
  });
  closePanel();
  makeLabels();
  reset();
}
all("nav button").forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
const strokes = all(".strokes button"),
  range = $("#angle");
let previous = -1;
function timeline() {
  const v = Math.floor(a);
  if (previous === v) return;
  previous = v;
  range.value = v;
  $("output").textContent = v + "°";
  const index = Math.min(3, Math.floor(v / 180));
  strokes.forEach((b, i) => b.classList.toggle("active", i === index));
  range.style.setProperty(
    "--color",
    strokes[index].style.getPropertyValue("--c"),
  );
}
function play(v) {
  if (v) time = performance.now();
  playing = v;
  $("#play i").innerHTML = icon(v ? "pause" : "play");
  $("#play").title = (v ? "Пауза" : "Запустить") + " (Пробел)";
  $("#play").setAttribute("aria-label", v ? "Пауза" : "Запустить");
}
function seek(value) {
  play(false);
  a = value;
  dirty = true;
  timeline();
}
range.oninput = () => seek(+range.value);
on("#prev", () => seek(wrap(Math.round(a) - 5)));
on("#next", () => seek(wrap(Math.round(a) + 5)));
on("#play", () => play(!playing));
strokes.forEach((b, i) => (b.onclick = () => seek(90 + i * 180)));
const rates = $("#rates");
function speedMenu(flag) {
  rates.hidden = !flag;
  $("#rate").setAttribute("aria-expanded", String(flag));
}
for (const val of [0.25, 0.5, 1, 1.5, 2, 4]) {
  const b = document.createElement("button");
  b.textContent = String(val).replace(".", ",") + "×";
  b.classList.toggle("on", val === 1);
  b.onclick = () => {
    speed = val;
    $("#rate span").textContent = b.textContent;
    all("#rates button").forEach((e) => e.classList.toggle("on", e === b));
    speedMenu(false);
  };
  rates.append(b);
}
on("#rate", () => speedMenu(rates.hidden));
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".speed")) speedMenu(false);
});
const panel = $("#panel"),
  body = $("#panelBody");
function openPanel(title) {
  $("#panel h2").textContent = title;
  panel.hidden = false;
  $(".intro").hidden = true;
  body.replaceChildren();
  dirty = true;
}
function closePanel() {
  panel.hidden = true;
  $(".intro").hidden = false;
  selected = "";
  dirty = true;
}
function button(title, action, cls = "") {
  const b = document.createElement("button");
  b.textContent = title;
  b.className = cls;
  b.onclick = action;
  body.append(b);
}
function viewPart(id) {
  closePanel();
  solo = id;
  $("#inspect").hidden = false;
  $(".intro").hidden = true;
  $("#inspect strong").textContent =
    {
      piston: "Поршень",
      rod: "Шатун",
      plug: "Свеча зажигания",
      valve: "Клапаны цилиндра",
    }[id] || data[id][0];
  reset(true);
}
function exitSolo(move = true) {
  solo = "";
  $("#inspect").hidden = true;
  $(".intro").hidden = false;
  if (move) reset(true);
}
on("#return", () => exitSolo());
function detail(id) {
  if (["inlet", "cover"].includes(id) && mode === "cut") setMode("full");
  if (
    ["cam", "plug", "valve", "piston", "rod", "gas", "crank"].includes(id) &&
    mode === "full"
  )
    setMode("cut");
  if (id === "gas" && mode === "explode") setMode("cut");
  hidden.delete(id);
  if (id === "gas") hidden.delete("piston");
  selected = id;
  const [name, info, sub] = data[id];
  openPanel(name);
  body.innerHTML = "<strong>" + sub + "</strong><p>" + info + "</p>";
  if (id !== "gas")
    button("Рассмотреть отдельно", () => viewPart(id), "primary");
  button(
    "Скрыть на модели",
    () => {
      hidden.add(id);
      closePanel();
    },
    "back",
  );
  button("Все детали", layers, "back");
  panel.scrollTop = 0;
}
function layers() {
  selected = "";
  openPanel("Слои модели");
  for (const [id, [name]] of Object.entries(data)) {
    const row = document.createElement("div");
    row.className = "row";
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => detail(id);
    const e = document.createElement("button");
    function refresh() {
      const flag = hidden.has(id);
      row.classList.toggle("off", flag);
      e.innerHTML = "<i>" + icon(flag ? "off" : "eye") + "</i>";
      e.title = (flag ? "Показать " : "Скрыть ") + name;
      e.setAttribute("aria-label", e.title);
      dirty = true;
    }
    e.onclick = () => {
      if (hidden.has(id)) hidden.delete(id);
      else hidden.add(id);
      refresh();
    };
    refresh();
    row.append(b, e);
    body.append(row);
  }
  button(
    "Показать все слои",
    () => {
      hidden.clear();
      layers();
    },
    "back",
  );
}
on("#layers", layers);
on("#closePanel", closePanel);
const ray = new T.Raycaster();
let start;
canvas.addEventListener("pointerdown", (e) => {
  start = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null;
});
canvas.addEventListener("pointerup", (e) => {
  if (
    solo ||
    !start ||
    Math.hypot(start[0] - e.clientX, start[1] - e.clientY) > 5
  )
    return;
  const rect = canvas.getBoundingClientRect();
  ray.setFromCamera(
    new T.Vector2(
      ((e.clientX - rect.left) / w) * 2 - 1,
      1 - ((e.clientY - rect.top) / h) * 2,
    ),
    camera,
  );
  const hit = ray.intersectObjects(
    model.objects.filter((o) => o.visible),
    false,
  )[0];
  if (hit) detail(hit.object.userData.key);
  else closePanel();
});
const modal = $("#modal");
function show(title, html) {
  play(false);
  $("#modal h2").textContent = title;
  $("#contents").innerHTML = html;
  modal.showModal();
  modal.scrollTop = 0;
}
on("#guide", () => show("Четырёхтактный цикл", cycle));
on("#cycle", () => $("#guide").click());
on("#help", () => show("Управление", help));
on("#closeModal", () => modal.close());
modal.onclick = (e) => {
  const b = modal.getBoundingClientRect();
  if (
    e.target === modal &&
    (e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom)
  )
    modal.close();
};
$("#screen").hidden = !document.fullscreenEnabled;
on("#screen", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    show(
      "Полный экран",
      "<p>Браузер ограничил полноэкранный режим. Откройте файл в отдельной вкладке.</p>",
    );
  }
});
document.addEventListener("fullscreenchange", () => {
  const b = $("#screen");
  b.querySelector("i").innerHTML = icon(
    document.fullscreenElement ? "shrink" : "expand",
  );
  b.title = document.fullscreenElement ? "Свернуть" : "На весь экран";
  b.setAttribute("aria-label", b.title);
});
document.addEventListener("keydown", (e) => {
  if (modal.open || e.ctrlKey || e.altKey || e.metaKey) return;
  if (!graphicsPanel.hidden) {
    if (e.code === "Escape") showGraphics(false);
    if (e.code === "Escape" || graphicsPanel.contains(e.target)) return;
  }
  if (e.code === "Escape") {
    if (solo) exitSolo();
    closePanel();
    speedMenu(false);
    return;
  }
  if (e.code === "Space") {
    if (
      e.target.closest("button") &&
      e.target.matches(":focus-visible") &&
      e.target.id !== "play"
    )
      return;
    e.preventDefault();
    play(!playing);
    return;
  }
  const q = {
    KeyR: "home",
    KeyL: "tags",
    Equal: "plus",
    Minus: "minus",
    ArrowLeft: "prev",
    ArrowRight: "next",
  }[e.code];
  if (q) {
    e.preventDefault();
    $("#" + q).click();
  }
});
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, (now - time) / 1000);
  time = now;
  if (playing) {
    a = wrap(a + Math.max(0, dt) * 90 * speed);
    dirty = true;
  }
  if (tween) {
    const u = Math.min(1, (now - tween.t) / 530),
      f = u * u * (3 - 2 * u);
    camera.position.lerpVectors(tween.from, tween.to, f);
    controls.target.lerpVectors(tween.c, tween.end, f);
    if (u === 1) tween = null;
    dirty = true;
  }
  if (k !== target) {
    k = reduced ? target : k + (target - k) * (1 - Math.exp(-dt * 7));
    if (Math.abs(k - target) < 0.002) k = target;
    dirty = true;
  }
  controls.update();
  if (!dirty) return;
  dirty = false;
  timeline();
  model.update(a, k, mode === "full" || k > 0.04, hidden, selected, solo);
  drawScene();
  markers();
  compass();
  $("#loading").hidden = true;
}
setMode("cut");
reset(true);
document.fonts.ready.then(() => (dirty = true));
requestAnimationFrame(frame);
