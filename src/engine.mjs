import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { state, L, deck, rad } from "./motion.mjs";
const pi = Math.PI,
  tau = pi * 2,
  cos = Math.cos,
  sin = Math.sin;
const steel = (color, metalness = 0.82, roughness = 0.32) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
const silver = steel(0xd4dce3, 0.86, 0.26),
  alu = steel(0xb8c1cc, 0.72, 0.38),
  chrome = steel(0xe2e7ec, 0.96, 0.19),
  cast = steel(0x566170, 0.74, 0.42),
  iron = steel(0x353944),
  black = steel(0x181d26, 0.55, 0.36),
  rubber = steel(0x10141b, 0.18, 0.57),
  blue = steel(0x1255b7, 0.45, 0.34),
  cobalt = steel(0x287cf5, 0.54, 0.29),
  brass = steel(0xca8743, 0.77, 0.29),
  copper = steel(0xbd663d, 0.74, 0.31),
  white = steel(0xf6f6ee, 0.16, 0.24);
const geom = new Map();
function brushedMetal() {
  // A narrow strip tiled around each cylinder keeps the machining marks
  // attached to the part as it turns. Mipmaps soften them at a distance.
  const width = 64,
    height = 128;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const grain = 211 + 26 * Math.sin(35.7 * y) + 9 * Math.cos(5.2 * y);
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x);
      pixels[i + 1] = grain + 8 * Math.sin(x * 2.3 + y * 11.7);
      pixels[i + 3] = 255;
    }
  }
  const map = new T.DataTexture(pixels, width, height);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}
function badge(p) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 160;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#112036";
  ctx.fillRect(0, 0, 1024, 160);
  ctx.fillStyle = "#e3edfa";
  ctx.font = "italic bold 110px Arial";
  ctx.textAlign = "right";
  ctx.fillText("DOHC   16V", 940, 120);
  ctx.transform(1, 0, -0.45, 1, 78, 0);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ["#356bdc", "#5995fc", "#a9c9ff"][i];
    ctx.fillRect(i * 56, 28, 40, 104);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  box(p, silver, 0, 6.394, 1.646, 4.382, 0.726, 0.083, 0.04);
  mesh(
    p,
    new T.PlaneGeometry(4.318, 0.669),
    new T.MeshStandardMaterial({ map, metalness: 0.22, roughness: 0.45 }),
    0,
    6.394,
    1.692,
  );
}
function cache(k, f) {
  if (!geom.has(k)) geom.set(k, f());
  return geom.get(k);
}
function place(o, p, x = 0, y = 0, z = 0) {
  p.add(o);
  o.position.set(x, y, z);
  return o;
}
function group(p, ...xyz) {
  return place(new T.Group(), p, ...xyz);
}
function mesh(p, g, m, ...xyz) {
  return place(new T.Mesh(g, m), p, ...xyz);
}
function box(p, m, x, y, z, w, h, d, b = 0) {
  const g = b
    ? cache([w, h, d, b].join(), () => new RoundedBoxGeometry(w, h, d, 1, b))
    : cache("b", () => new T.BoxGeometry());
  const o = mesh(p, g, m, x, y, z);
  if (!b) o.scale.set(w, h, d);
  return o;
}
function axis(o, a) {
  if (a === "x") o.rotation.z = -pi / 2;
  if (a === "z") o.rotation.x = pi / 2;
  return o;
}
function cyl(p, m, x, y, z, r, h, a = "y", n = 48, rt = r) {
  const g = cache(
    "c" + n + ":" + rt / r,
    () => new T.CylinderGeometry(rt / r, 1, 1, n),
  );
  const o = mesh(p, g, m, x, y, z);
  o.scale.set(r, h, r);
  return axis(o, a);
}
function hoop(p, m, x, y, z, r, t, a = "y", n = 60) {
  const o = mesh(
    p,
    cache("h" + [r, t, n], () => new T.TorusGeometry(r, t, 8, n)),
    m,
    x,
    y,
    z,
  );
  if (a === "x") o.rotation.y = pi / 2;
  if (a === "y") o.rotation.x = pi / 2;
  return o;
}
function bolt(p, x, y, z, size = 0.105, a = "y", dir = 1, m = silver) {
  const g = axis(group(p, x, y, z), a);
  cyl(g, iron, 0, 0, 0, size * 1.26, size * 0.33, "y", 20);
  cyl(g, m, 0, dir * size * 0.44, 0, size, size * 0.8, "y", 6);
  cyl(g, black, 0, dir * size * 0.855, 0, size * 0.47, size * 0.05, "y", 6);
}
function spline(points) {
  return new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
}
const lining = steel(0x25252b, 0.2, 0.88);
lining.side = T.BackSide;
function runner(parent, material, points, radius) {
  const path = spline(points);
  const bore = radius - 0.055;
  mesh(parent, new T.TubeGeometry(path, 44, radius, 28), material);
  mesh(parent, new T.TubeGeometry(path, 44, bore, 28), lining);
  const rim = mesh(
    parent,
    cache("port" + radius, () => new T.RingGeometry(bore, radius, 28)),
    material,
    ...points[0],
  );
  if (points[0][2] > 0) rim.rotation.y = pi;
}
// The four runners meet in two rows above a tapered collector.
export function exhaustOutlet(parent) {
  const outlet = group(parent, 0, 0, -2.86);
  cyl(outlet, cast, 0, 1.58, 0, 0.61, 0.72, "y", 48, 0.89);
  cyl(outlet, iron, 0, 1.9, 0, 0.91, 0.14);
  hoop(outlet, alu, 0, 1.96, 0, 0.89, 0.032);
  hoop(outlet, iron, 0, 1.24, 0, 0.61, 0.042);

  const elbow = new T.CubicBezierCurve3(
    new T.Vector3(0, 1.24, 0),
    new T.Vector3(0, 0.577, 0),
    new T.Vector3(0.537, 0.04, 0),
    new T.Vector3(1.2, 0.04, 0),
  );
  const bend = new T.CurvePath();
  bend.add(elbow);
  bend.add(new T.LineCurve3(elbow.v3, new T.Vector3(3.35, 0.04, 0)));
  const radius = 0.61,
    bore = 0.51;
  mesh(outlet, new T.TubeGeometry(bend, 48, radius, 48), cast);
  mesh(outlet, new T.TubeGeometry(bend, 48, bore, 48), lining);

  const end = group(outlet, ...bend.getPoint(1).toArray());
  mesh(end, new T.RingGeometry(bore, radius, 48), alu).rotation.y = pi / 2;
  hoop(end, silver, -0.025, 0, 0, radius, 0.032, "x");
  hoop(end, iron, -0.31, 0, 0, radius, 0.035, "x");
  mesh(
    end,
    new T.CylinderGeometry(0.66, 0.66, 0.18, 48, 1, true),
    alu,
    -0.17,
  ).rotation.z = pi / 2;
  for (const x of [-0.26, -0.08]) hoop(end, silver, x, 0, 0, 0.63, 0.036, "x");
}
function profile(p, m, points, x, length, b = 0.025) {
  const shape = new T.Shape(points.map((v) => new T.Vector2(...v)));
  const g = cache(
    "profile" + [...points, length, b],
    () =>
      new T.ExtrudeGeometry(shape, {
        depth: length,
        bevelEnabled: b > 0,
        bevelSize: b,
        bevelThickness: b,
        bevelSegments: 2,
      }),
  );
  const o = mesh(p, g, m, x - length / 2, 0, 0);
  o.rotation.y = pi / 2;
  return o;
}
function radial(n, f) {
  for (let i = 0; i < n; i++) f((i * tau) / n, i);
}
const sides = [-1, 1],
  pitch = 2.43,
  camY = 6.33,
  camZ = 1.035;
const camber = 0.38;
function piston(p) {
  mesh(
    p,
    cache(
      "skirt",
      () => new T.CylinderGeometry(0.985, 0.985, 0.92, 88, 1, true),
    ),
    alu,
    0,
    -0.09,
    0,
  );
  const inside = cache("pistonInner", () => {
    const m = cast.clone();
    m.side = T.BackSide;
    return m;
  });
  mesh(
    p,
    cache(
      "inside",
      () => new T.CylinderGeometry(0.856, 0.916, 0.917, 80, 1, true),
    ),
    inside,
    0,
    -0.09,
    0,
  );
  for (const s of sides)
    box(p, alu, s * 0.545, 0.015, 0, 0.275, 0.747, 0.551, 0.08);
  mesh(
    p,
    cache("skirtEdge", () => new T.RingGeometry(0.914, 0.984, 88)),
    alu,
    0,
    -0.548,
    0,
  ).rotation.x = pi / 2;
  hoop(p, silver, 0, -0.544, 0, 0.968, 0.015);
  for (const s of sides) {
    mesh(
      p,
      cache(
        "shoe" + s,
        () =>
          new T.CylinderGeometry(
            0.986,
            0.986,
            0.518,
            36,
            1,
            true,
            (s > 0 ? 0 : pi) - 0.582,
            1.164,
          ),
      ),
      cast,
      0,
      -0.206,
      0,
    );
    for (let i = 0; i < 3; i++)
      mesh(
        p,
        cache(
          "groove" + s,
          () =>
            new T.CylinderGeometry(
              0.987,
              0.987,
              0.015,
              36,
              1,
              true,
              (s > 0 ? 0 : pi) - 0.554,
              1.108,
            ),
        ),
        iron,
        0,
        -0.316 + 0.11 * i,
        0,
      );
  }
  cyl(p, silver, 0, 0.478, 0, 0.987, 0.25, "y", 88);
  for (let i = 0; i < 3; i++) {
    const h = 0.564 - i * 0.125;
    cyl(p, black, 0, h, 0, 0.993, 0.079, "y", 80);
    cyl(p, i === 2 ? brass : chrome, 0, h, 0, 0.998, 0.04, "y", 80);
  }
  const cap = cache("pistonCap", () => {
    const shape = new T.Shape();
    shape.absarc(0, 0, 0.978, 0, tau, false);
    for (const s of sides)
      for (const t of sides) {
        const hole = new T.Path();
        hole.absarc(s * 0.388, t * 0.423, 0.292, 0, tau, true);
        shape.holes.push(hole);
      }
    const geo = new T.ExtrudeGeometry(shape, {
      depth: 0.064,
      bevelSize: 0.009,
      bevelThickness: 0.01,
      bevelSegments: 2,
      curveSegments: 40,
    });
    return geo.rotateX(-pi / 2);
  });
  mesh(p, cap, alu, 0, 0.606, 0);
  for (const s of sides)
    for (const t of sides)
      cyl(p, cast, s * 0.388, 0.612, t * 0.423, 0.298, 0.018);
  hoop(p, silver, 0, 0.679, 0, 0.934, 0.004);
  cyl(p, cast, 0, 0.681, 0, 0.204, 0.003);
  cyl(p, iron, 0, 0, 0, 0.258, 1.984, "x");
  cyl(p, silver, 0, 0, 0, 0.196, 1.995, "x");
  cyl(p, black, 0, 0, 0, 0.124, 2, "x");
  for (const s of sides) {
    hoop(p, chrome, s * 0.991, 0, 0, 0.22, 0.018, "x");
    for (let i = 0; i < 5; i++) {
      const a = s * (0.21 + 0.13 * i);
      const o = group(p);
      o.rotation.y = a;
      cyl(o, iron, 0, 0.202, 0.986, 0.026, 0.008, "z", 12);
    }
  }
}
function rod(p) {
  profile(
    p,
    alu,
    [
      [-0.35, 0.3],
      [-0.215, 0.75],
      [-0.14, 2.72],
      [-0.22, 3],
      [0.22, 3],
      [0.14, 2.72],
      [0.215, 0.75],
      [0.35, 0.3],
    ],
    0,
    0.37,
  );
  for (const s of sides) {
    profile(
      p,
      cast,
      [
        [-0.17, 0.58],
        [-0.072, 2.77],
        [0.072, 2.77],
        [0.17, 0.58],
      ],
      s * 0.204,
      0.018,
      0.012,
    );
    box(p, silver, 0, 1.64, 0.201 * s, 0.46, 2.28, 0.075, 0.033).rotation.x =
      -s * 0.043;
    cyl(p, silver, s * 0.239, 0, 0, 0.426, 0.073, "x");
    hoop(p, iron, s * 0.28, 0, 0, 0.36, 0.018, "x");
    box(p, alu, 0, -0.028, s * 0.436, 0.478, 0.45, 0.19, 0.042);
    bolt(p, 0, -0.27, s * 0.423, 0.109, "y", -1);
  }
  cyl(p, silver, 0, L, 0, 0.316, 0.45, "x");
  cyl(p, alu, 0, 0, 0, 0.51, 0.5, "x");
  box(p, iron, 0, -0.052, 0, 0.5, 0.039, 1.074);
}
function crankThrow(p) {
  cyl(p, chrome, 0, 1, 0, 0.34, 0.92, "x");
  for (const s of sides) {
    const a = s * 0.679;
    cyl(p, chrome, s * 0.322, 1, 0, 0.398, 0.065, "x");
    profile(
      p,
      cast,
      [
        [-0.36, 1.19],
        [-0.43, 0.82],
        [-0.48, 0.14],
        [-0.88, -0.82],
        [-0.7, -1.14],
        [-0.38, -1.29],
        [0.38, -1.29],
        [0.7, -1.14],
        [0.88, -0.82],
        [0.48, 0.14],
        [0.43, 0.82],
        [0.36, 1.19],
      ],
      a,
      0.535,
      0.052,
    );
    cyl(p, cast, a, 1, 0, 0.41, 0.61, "x");
    cyl(p, iron, a + s * 0.32, 1, 0, 0.21, 0.025, "x");
    cyl(p, chrome, s * 1.092, 0, 0, 0.452, 0.34, "x");
    cyl(p, iron, s * 0.994, 0, 0, 0.485, 0.048, "x");
    for (const z of sides)
      cyl(p, iron, a + s * 0.296, -0.864, z * 0.443, 0.102, 0.07, "x", 20);
  }
}
function wheel(p, r, w, n, fly = false) {
  const t = fly ? 0.076 : 0.063;
  cyl(p, iron, 0, 0, 0, r - t, w, "x", 96);
  cyl(p, alu, 0, 0, 0, r - 0.114, w + 0.06, "x", 96);
  cyl(p, black, 0, 0, 0, r * 0.79, w + 0.073, "x", 88);
  cyl(p, cast, 0, 0, 0, r * 0.74, w + 0.08, "x", 80);
  for (const s of sides) {
    hoop(p, chrome, s * (w / 2 + 0.03), 0, 0, r - 0.119, 0.027, "x", 96);
    hoop(p, iron, s * (w / 2 + 0.045), 0, 0, r * 0.729, 0.029, "x");
  }
  radial(n, (a) => {
    box(
      p,
      fly ? alu : cast,
      0,
      (r - t) * cos(a),
      (r - t) * sin(a),
      w + 0.014,
      t * 2.18,
      (3.36 * r) / n,
    ).rotation.x = a;
  });
  radial(fly ? 10 : 6, (a) => {
    const y = cos(a) * r * 0.515,
      z = sin(a) * r * 0.515;
    cyl(p, silver, 0, y, z, r * 0.154, w + 0.095, "x", 32);
    cyl(p, black, 0, y, z, r * 0.138, w + 0.1, "x", 32);
    cyl(p, iron, 0, y, z, r * 0.109, w + 0.103, "x", 32);
    if (fly) bolt(p, 0.5 * w + 0.06, y * 0.62, z * 0.62, 0.091, "x");
  });
  cyl(p, iron, 0, 0, 0, 0.31, w + 0.14, "x");
  cyl(p, chrome, 0, 0, 0, 0.25, w + 0.19, "x");
  for (const s of sides) bolt(p, s * (w / 2 + 0.102), 0, 0, 0.172, "x", s);
}
function belt(p) {
  const r = 0.963,
    r0 = r / 2,
    d = Math.hypot(camY, camZ);
  const a = Math.asin(camZ / d) + Math.asin((r - r0) / d);
  const path = [];
  function arc(y, z, R, from, to, n) {
    for (let i = 0; i <= n; i++) {
      const b = from + ((to - from) * i) / n;
      path.push(new T.Vector3(0, y + cos(b) * R, z + sin(b) * R));
    }
  }
  arc(camY, camZ, r, 0, pi / 2 + a, 30);
  arc(0, 0, r0, pi / 2 + a, pi * 1.5 - a, 40);
  arc(camY, -camZ, r, pi * 1.5 - a, tau, 30);
  const line = new T.CurvePath();
  for (let i = 0; i < path.length; i++)
    line.add(new T.LineCurve3(path[i], path[(i + 1) % path.length]));
  const n = Math.round(line.getLength() / 0.13);
  const links = [];
  for (let i = 0; i < n; i++) {
    const link = group(p);
    box(link, rubber, 0, 0, 0, 0.435, 0.093, 0.142);
    box(link, cast, 0, 0.048, 0, 0.397, 0.016, 0.078);
    box(link, black, 0, -0.063, 0, 0.36, 0.047, 0.068);
    links.push(link);
  }
  return (ang) => {
    const f = (((ang * rad * r0) / line.getLength()) * n) % 1;
    links.forEach((o, i) => {
      const u = (i + f) / n,
        v = line.getPoint(u),
        v2 = line.getPoint((u + 0.0005) % 1);
      o.position.copy(v);
      o.rotation.x = Math.atan2(v.y - v2.y, v2.z - v.z);
    });
  };
}
function sleeve(p, x, front) {
  const start = front ? -pi / 2 : pi / 2;
  for (const [r, m, side] of [
    [1.009, cast, T.BackSide],
    [1.099, alu, T.FrontSide],
  ]) {
    const mat = cache("s" + side, () => {
      const c = m.clone();
      c.side = side;
      return c;
    });
    mesh(
      p,
      cache(
        "liner" + [r, start],
        () => new T.CylinderGeometry(r, r, 3.53, 48, 1, true, start, pi),
      ),
      mat,
      x,
      3.155,
      0,
    );
  }
  for (const s of sides)
    box(p, silver, x + s * 1.053, 3.157, 0, 0.09, 3.53, 0.025);
}
function head(p, x) {
  cyl(p, silver, x, 5.04, 0, 0.995, 0.15);
  for (const s of sides) {
    cyl(p, cast, x, 5.14, s * 1.08, 0.26, 0.56, "z");
    box(p, blue, x, 5.195, s * 1.37, 1.47, 0.548, 0.13, 0.061);
    for (const dx of sides)
      bolt(p, x + 0.57 * dx, 5.21, s * 1.46, 0.088, "z", s);
  }
}
function plug(p) {
  cyl(p, brass, 0, 5.106, 0, 0.136, 0.37);
  cyl(p, silver, 0, 5.41, 0, 0.208, 0.28, "y", 6);
  cyl(p, white, 0, 5.865, 0, 0.139, 0.712);
  for (let i = 0; i < 5; i++)
    hoop(p, white, 0, 5.79 + 0.08 * i, 0, 0.135, 0.034);
  cyl(p, chrome, 0, 6.244, 0, 0.079, 0.18);
  cyl(p, black, 0, 6.51, 0, 0.211, 0.434);
  cyl(p, iron, 0, 6.768, 0, 0.273, 0.122);
  box(p, rubber, 0, 6.845, 0, 0.43, 0.19, 0.57, 0.06);
}
function valve(p, s, dx) {
  const support = group(p, dx, 4.997, 0.484 * s);
  support.rotation.x = s * camber;
  const valve = group(support);
  cyl(valve, silver, 0, 0, 0, 0.318, 0.079, "y", 32, 0.286);
  cyl(valve, chrome, 0, 0.115, 0, 0.284, 0.167, "y", 32, 0.06);
  cyl(valve, chrome, 0, 0.73, 0, 0.062, 1.17, "y", 18);
  cyl(support, brass, 0, 0.431, 0, 0.107, 0.403);
  cyl(support, iron, 0, 0.547, 0, 0.211, 0.083);
  cyl(valve, silver, 0, 1.123, 0, 0.226, 0.073);
  cyl(valve, cast, 0, 1.202, 0, 0.213, 0.103);
  const spring = group(support, 0, 0.566, 0);
  const points = [];
  for (let i = 0; i <= 90; i++)
    points.push([
      0.159 * cos((i * pi) / 7.5),
      i * 0.0057,
      0.159 * sin((i * pi) / 7.5),
    ]);
  mesh(spring, new T.TubeGeometry(spline(points), 100, 0.035, 14), brass);
  return (lift) => {
    valve.position.y = -lift;
    spring.scale.y = 1 - lift / 0.513;
  };
}
function cam(p, s) {
  cyl(p, chrome, 0, 0, 0, 0.148, 10.58, "x");
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * pitch,
      phase = state(0, i).phase;
    for (const dx of sides) {
      const lobe = group(p, x + dx * 0.385, 0, 0);
      lobe.rotation.x =
        pi + s * camber + ((phase - (s === 1 ? 90 : 630)) * rad) / 2;
      const points = [];
      radial(52, (a) => {
        const r =
          0.214 + 0.245 * Math.max(0, cos(a * 2)) ** 2 * (cos(a) > 0 ? 1 : 0);
        points.push([r * sin(a), r * cos(a)]);
      });
      profile(lobe, silver, points, 0, 0.285, 0.022);
      cyl(lobe, iron, 0, 0, 0, 0.205, 0.34, "x");
    }
  }
  for (let i = -2; i <= 2; i++)
    cyl(p, brass, i * pitch, 0, 0, 0.215, 0.377, "x");
}
function gasMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { phase: { value: 0 } },
    vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 varying vec3 v;uniform float phase;
 float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z);}
 void main(){
 vec3 p=v*vec3(3.,4.,3.)+vec3(phase*.009,phase*.035,0.);
 float f=noise(p)*.57+noise(p*2.2)*.27+noise(p*5.1)*.12+noise(p*10.)*.06;
 float y=v.y+.5;
 float a=.48+.41*f-.18*y;
 vec3 c=vec3(.006,.11,.77);
 if(phase>=540.){c=vec3(.036,.327,.33);a*=.53;}
 else if(phase>=360.){
 float t=clamp((f+.24*y-.18)*1.36,0.,1.);
 c=mix(vec3(.98,.014,.0001),vec3(1.52,.45,.005),t*t);
 a=(.62+.53*f)*(1.-smoothstep(447.,565.,phase)*.65);
 if(phase<379.)c+=vec3(.08,.25,.62)*(379.-phase)/19.;
 }else if(phase>=180.){c=vec3(.19,.04,.57);a*=.95;}
 gl_FragColor=vec4(c,a*(.76+.24*smoothstep(.02,.18,y)));
 }`,
  });
}
// The model hierarchy drives both the assembled pose and the exploded view.
export function build(scene) {
  const tree = new T.Group(),
    poses = [],
    parts = {},
    tags = {},
    moving = [],
    gases = [];
  const part = (
    key,
    parent = tree,
    x = 0,
    y = 0,
    z = 0,
    offset = [0, 0, 0],
    mode = "all",
  ) => {
    const o = group(parent, x, y, z);
    o.userData.key = key;
    o.userData.mode = mode;
    (parts[key] ??= []).push(o);
    const rest = o.position.clone(),
      delta = new T.Vector3(...offset);
    if (delta.lengthSq())
      poses.push((k) => o.position.copy(rest).addScaledVector(delta, k));
    return o;
  };
  function tag(key, p, ...xyz) {
    tags[key] = group(p, ...xyz);
  }
  const block = part("block", tree, 0, 0, 0, [0, 0, -2.75]),
    front = part("block", block, 0, 0, 0, [4.28, -0.51, 6.55], "closed");
  const rear = part("block", block);
  const pan = part("pan", tree, 0, 0, 0, [0, -2.3, 0]);
  const top = part("head", tree, 0, 0, 0, [0, 1.69, -2.75]),
    skj = part("head", top, 0, 0, 0, [0, 0, 5.5], "closed");
  const cover = part("cover", tree, 0, 0, 0, [0, 4.54, 0], "closed");
  const crank = part("crank", tree, 0, 0, 0, [0, -1.15, 0]);
  const fly = part("fly", crank, 5.49, 0, 0, [2.26, 0, 0]);
  wheel(fly, 2.155, 0.583, 110, true);
  for (const d of sides) {
    cyl(fly, cast, d * 0.337, 0, 0, 0.774, 0.105, "x");
    hoop(fly, silver, d * 0.39, 0, 0, 0.731, 0.035, "x");
    radial(8, (a) =>
      bolt(fly, d * 0.395, 0.54 * cos(a), 0.54 * sin(a), 0.093, "x", d),
    );
  }
  cyl(crank, iron, 5.097, 0, 0, 0.456, 0.623, "x");
  cyl(crank, chrome, -5.145, 0, 0, 0.37, 1.29, "x");
  const drive = part("timing", tree, 0, 0, 0, [-2.16, 0, 0]);
  const crankWheel = group(drive, -5.455, 0, 0);
  wheel(crankWheel, 0.443, 0.357, 22);
  cyl(crankWheel, iron, -0.385, 0, 0, 0.952, 0.316, "x");
  for (let i = 0; i < 5; i++)
    cyl(crankWheel, cast, -0.25 - i * 0.068, 0, 0, 1.009, 0.033, "x", 84);
  cyl(crankWheel, black, -0.549, 0, 0, 0.821, 0.039, "x");
  hoop(crankWheel, chrome, -0.572, 0, 0, 0.874, 0.035, "x");
  cyl(crankWheel, cast, -0.588, 0, 0, 0.579, 0.119, "x");
  radial(6, (a) =>
    bolt(crankWheel, -0.653, 0.432 * sin(a), 0.432 * cos(a), 0.086, "x", -1),
  );
  bolt(crankWheel, -0.689, 0, 0, 0.238, "x", -1);
  const updateBelt = belt(group(drive, -5.455, 0, 0));
  const cams = [],
    timers = [];
  for (const s of sides) {
    const shaft = part("cam", tree, 0, camY, s * camZ, [0, 3.14, s * 0.524]);
    cam(shaft, s);
    cams.push(shaft);
    const gear = group(drive, -5.455, camY, s * camZ);
    wheel(gear, 0.924, 0.36, 44);
    timers.push(gear);
    if (s === 1) {
      tag("cam", tree, -1.7, camY, camZ);
      tag("timing", drive, -5.7, camY, camZ);
    }
  }
  const exhaust = part("exhaust", tree, 0, 0, 0, [0, 0, -4.37]);
  const inlet = part("inlet", tree, 0, 0, 0, [4.94, -0.3, 5.73], "closed");
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * pitch;
    const pin = part("piston", tree, x, 0, 0, [0, 1.2, 0]),
      p = group(pin);
    piston(p);
    const r = part("rod", tree, x, 0, 0),
      q = group(r);
    rod(q);
    const w = group(crank, x, 0, 0);
    w.rotation.x = state(0, i).phase * rad;
    crankThrow(w);
    const v = part("valve", tree, x, 0, 0, [0, 2.19, 0]);
    const valves = sides.map((s) => sides.map((dx) => valve(v, s, dx * 0.385)));
    const spark = part("plug", tree, x, 0, 0, [0, 3.18, 0]);
    plug(spark);
    head(top, x);
    sleeve(rear, x, false);
    sleeve(front, x, true);
    const m = gasMaterial(),
      gas = cyl(scene, m, x, 0, 0, 0.996, 1, "y", 60);
    const light = place(
      new T.PointLight(0xff7b28, 0, 2.6, 1.45),
      scene,
      x,
      4.47,
      0.62,
    );
    gases.push({ gas, light });
    moving.push((a) => {
      const f = state(a, i);
      p.position.y = f.pin;
      q.position.set(0, f.y, f.z);
      q.rotation.x = f.tilt;
      valves.forEach((pair, j) => pair.forEach((set) => set(f.lift[1 - j])));
      gas.position.y = deck - f.gas / 2;
      gas.scale.y = f.gas;
      m.uniforms.phase.value = f.phase;
      light.position.y = deck - f.gas * 0.7;
      const burn = f.stroke === 2;
      light.color.setHex(burn ? 0xff741c : 0x239cff);
      light.intensity = burn
        ? 1.03 * (1 - (f.phase - 360) / 210)
        : f.stroke === 3
          ? 0
          : 0.47;
    });
    if (i === 3) {
      tag("piston", p, 0.11, 0.16, 0.943);
      tag("valve", v, 0.38, 5.74, 0.82);
    }
    if (i === 0) {
      tag("crank", tree, x + 0.62, -0.29, 0.53);
      tag("rod", q, 0, 1.45, 0.18);
    }
    if (i === 2) tag("plug", spark, 0, 6.74, 0);
    const portX = Math.sign(x) * 0.35;
    const portZ = -2.86 + (i === 0 || i === 3 ? 0.35 : -0.35);
    runner(
      exhaust,
      copper,
      [
        [x, 5.16, -1.41],
        [x, 5.16, -2.128],
        [x * 0.94, 4.89, -2.67],
        [x * 0.65, 3.68, portZ],
        [portX + x * 0.072, 2.55, portZ],
        [portX, 2.14, portZ],
        [portX, 1.83, portZ],
      ],
      0.329,
    );
    for (const z of [-1.67, -1.82])
      hoop(exhaust, brass, x, 5.16, z, 0.324, 0.034, "z");
    runner(
      inlet,
      iron,
      [
        [x, 5.17, 1.41],
        [x, 5.17, 2.03],
        [x, 4.741, 2.611],
        [x, 3.21, 2.437],
        [x, 2.85, 2.118],
      ],
      0.394,
    );
    for (const z of [1.62, 1.98])
      hoop(inlet, alu, x, 5.17, z, 0.393, 0.045, "z");
  }
  exhaustOutlet(exhaust);
  box(inlet, cast, 0, 2.88, 2.051, 8.93, 1.217, 1.247, 0.37);
  for (let i = -5; i <= 5; i++)
    box(inlet, iron, 0.737 * i, 2.94, 2.055, 0.088, 1.251, 1.297, 0.341);
  cyl(inlet, alu, 4.792, 2.872, 2.051, 0.485, 1.012, "x");
  hoop(inlet, silver, 5.245, 2.872, 2.051, 0.47, 0.077, "x");
  for (const s of sides) {
    const side = s === 1 ? front : rear;
    for (let j = -3; j <= 3; j += 2) {
      const x = (j * pitch) / 2;
      const cap = group(side, x, -0.043, s * 1.72);
      cyl(cap, iron, 0, 0, 0, 0.425, 0.108, "z");
      cyl(cap, alu, 0, 0, 0, 0.39, 0.122, "z");
      cyl(cap, cast, 0, 0, 0, 0.337, 0.135, "z");
      bolt(cap, 0, 0, s * 0.083, 0.126, "z", s);
      for (const t of sides)
        box(
          side,
          cast,
          x + t * 0.539,
          -0.052,
          s * 1.696,
          0.105,
          2.45,
          0.161,
          0.034,
        ).rotation.z = -0.408 * t;
    }
    box(side, blue, 0, 3.15, s * 1.245, 10.012, 3.601, 0.271, 0.093);
    box(side, cast, 0, 0.073, s * 1.565, 10.166, 2.688, 0.283, 0.098);
    for (const h of [1.36, 1.57, 4.695, 4.874]) {
      box(
        side,
        h > 4.8 ? silver : cast,
        0,
        h,
        s * 1.338,
        10.158,
        0.132,
        0.337,
        0.036,
      );
    }
    for (let i = -4; i <= 4; i++) {
      box(
        side,
        blue,
        (i * pitch) / 2,
        3.119,
        s * 1.369,
        0.106,
        3.19,
        0.157,
        0.039,
      );
      box(
        side,
        cast,
        (i * pitch) / 2,
        0.013,
        s * 1.709,
        0.155,
        2.65,
        0.156,
        0.043,
      );
      bolt(side, (i * pitch) / 2, 1.316, s * 1.538, 0.088, "z", s);
    }
    const h = s === 1 ? skj : top;
    box(h, cast, 0, 5.18, s * 1.23, 10.235, 0.493, 0.266, 0.048);
    box(h, black, 0, 4.952, s * 0.69, 10.169, 0.06, 1.38);
    box(h, blue, 0, 5.479, s * 1.361, 10.263, 0.139, 0.251, 0.044);
    box(h, alu, 0, 5.392, s * 1.368, 10.271, 0.044, 0.234);
    box(cover, blue, 0, 6.308, s * 0.924, 10.14, 1.753, 1.391, 0.268);
    box(cover, cobalt, 0, 7.148, s * 0.928, 9.947, 0.139, 1.081, 0.062);
    box(cover, black, 0, 5.591, s * 1.523, 10.26, 0.104, 0.278, 0.028);
    for (const t of sides)
      box(cover, silver, 0, 7.222, s * 0.93 + 0.339 * t, 9.51, 0.026, 0.063);
    for (let i = -4; i <= 4; i++)
      bolt(cover, (i * pitch) / 2, 7.143, s * 1.403, 0.083);
  }
  badge(cover);
  for (const s of sides) {
    for (let j = 0; j < 4; j++)
      box(
        cover,
        cobalt,
        s * 3.516,
        6.069 + 0.22 * j,
        1.631,
        2.31,
        0.072,
        0.084,
        0.031,
      );
    for (let j = -4; j <= 4; j++) {
      bolt(cover, 1.18 * j, 5.795, s * 1.626, 0.098, "z", s);
      bolt(s === 1 ? front : rear, 1.19 * j, -1.055, s * 1.794, 0.116, "z", s);
    }
    box(cover, blue, 0, 6.874, s * 1.617, 9.74, 0.061, 0.038, 0.019);
    box(cover, blue, 0, 5.903, s * 1.617, 9.74, 0.061, 0.038, 0.019);
  }
  box(cover, blue, 0, 6.919, 0, 9.938, 0.355, 1.315, 0.134);
  cyl(cover, black, -3.592, 7.262, -0.645, 0.478, 0.228);
  radial(
    18,
    (a) =>
      (box(
        cover,
        iron,
        -3.592 + 0.478 * cos(a),
        7.26,
        -0.645 + 0.478 * sin(a),
        0.077,
        0.211,
        0.088,
      ).rotation.y = -a),
  );
  hoop(cover, brass, -3.592, 7.38, -0.645, 0.317, 0.034);
  for (let i = -2; i <= 2; i++) {
    const x = i * pitch,
      edge = Math.abs(i) === 2;
    for (const s of sides) {
      const side = s === 1 ? front : rear;
      box(side, blue, x, 3.133, s * 0.634, 0.228, 3.533, 1.253, 0.041);
      box(side, alu, x, 3.133, s * 0.142, 0.199, 3.522, 0.27, 0.024);
      box(side, blue, x, 3.122, s * 0.079, 0.102, 3.267, 0.161, 0.02);
      box(side, cast, x, 0.069, s * 1.139, 0.237, 2.659, 0.721, 0.062);
      if (edge) {
        box(side, cast, x, 0.064, s * 0.576, 0.259, 2.59, 1.125, 0.042);
        for (const z of [0.42, 1.19])
          for (const y of [-0.96, 1.085, 2.003, 4.272])
            bolt(
              side,
              x + Math.sign(i) * 0.156,
              y,
              s * z,
              0.129,
              "x",
              Math.sign(i),
            );
      }
      const h = s === 1 ? skj : top;
      box(h, alu, x, 5.205, s * 0.68, 0.296, 0.462, 1.364, 0.041);
      const bridge = part("cam", tree, x, 0, s * camZ, [0, 3.42, s * 0.524]);
      box(bridge, cast, 0, 5.884, 0, 0.276, 0.802, 0.63, 0.073);
      cyl(bridge, alu, 0, camY, 0, 0.343, 0.305, "x");
      box(bridge, alu, 0, camY, 0, 0.318, 0.217, 1.046, 0.054);
      for (const t of sides) bolt(bridge, 0, 6.475, 0.409 * t, 0.091);
      bolt(block, x, 4.698, s * 0.116, 0.076, "z", s);
    }
    if (edge) box(top, alu, x, 5.195, 0, 0.396, 0.433, 2.993, 0.041);
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * pitch;
    const cap = group(block, x, 0, 0);
    cyl(cap, cast, 0, 0, 0, 0.624, 0.285, "x");
    box(cap, cast, 0, -0.263, 0, 0.369, 0.612, 1.937, 0.127);
    box(cap, iron, 0, -0.086, 0, 0.395, 0.039, 2.054);
    for (const s of sides) {
      box(cap, cast, 0, -0.324, s * 0.986, 0.39, 0.626, 0.382, 0.058);
      bolt(cap, 0, -0.67, s * 0.98, 0.134, "y", -1);
    }
  }
  for (const y of [-1.31, -1.475, -1.656]) {
    const d = y === -1.475;
    for (const s of sides) {
      box(
        pan,
        d ? rubber : alu,
        0,
        y,
        s * 1.77,
        10.379,
        d ? 0.115 : 0.19,
        0.36,
        0.047,
      );
      box(
        pan,
        d ? rubber : alu,
        s * 4.996,
        y,
        0,
        0.364,
        d ? 0.115 : 0.19,
        3.31,
        0.047,
      );
    }
  }
  for (let i = -7; i <= 7; i++)
    for (const s of sides)
      bolt(pan, i * 0.699, -1.76, s * 1.773, 0.112, "y", -1);
  box(pan, black, 0, -1.677, 0, 9.739, 0.039, 3.24, 0.016);
  for (let j = -4; j <= 4; j++)
    box(pan, iron, j * 1.047, -1.557, 0, 0.087, 0.231, 3.33, 0.025);
  box(pan, cast, 0, -1.897, 0, 10.12, 0.441, 3.552, 0.137);
  box(pan, iron, 1.217, -2.197, 0, 7.132, 0.777, 3.363, 0.24);
  for (let i = 0; i < 15; i++)
    box(pan, cast, -1.862 + 0.44 * i, -2.301, 0, 0.107, 0.667, 3.426, 0.049);
  bolt(pan, -1.56, -2.363, 1.717, 0.173, "z", 1, brass);
  tag("block", block, -4.17, 2.9, -1.49);
  tag("pan", pan, 2.89, -2, 1.8);
  tag("pulley", drive, -6.17, 0, 0);
  tag("fly", tree, 5.49, 0, -1.88);
  tag("cover", cover, 2.51, 7.2, 1);
  tag("inlet", inlet, -3.51, 3.1, 2.59);
  tag("head", top, 3.2, 5.37, 1.44);
  tag("exhaust", exhaust, 3.23, 4.28, -2.61);
  tag("rearPan", pan, -3.2, -1.93, -1.73);
  // Batch repeated pieces while keeping their moving local coordinate systems.
  const bins = new Map();
  tree.traverse((o) => {
    if (!o.isMesh) return;
    let par = o;
    while (!par.userData.key) par = par.parent;
    o.userData.first = par === parts[par.userData.key][0];
    const { key, mode } = par.userData;
    const id = [key, mode, o.geometry.id, o.material.id].join("/");
    if (!bins.has(id)) bins.set(id, { key, mode, items: [] });
    bins.get(id).items.push(o);
  });
  const batches = [];
  const machined = [];
  for (const { key, mode, items } of bins.values()) {
    const { geometry, material } = items[0];
    const obj = new T.InstancedMesh(geometry, material.clone(), items.length);
    if (
      (geometry.type === "CylinderGeometry" ||
        geometry.type === "TubeGeometry") &&
      [silver, alu, chrome, cast, copper].includes(material)
    )
      machined.push(obj.material);
    obj.userData.key = key;
    obj.frustumCulled = false;
    obj.castShadow = obj.receiveShadow = true;
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(obj);
    batches.push({
      obj,
      key,
      mode,
      items,
      single: items.filter((o) => o.userData.first),
    });
  }
  let finish;
  function setFinish(enhanced) {
    if (enhanced) finish ??= brushedMetal();
    for (const material of machined) {
      material.roughnessMap = enhanced ? finish : null;
      material.needsUpdate = true;
    }
  }
  const original = new T.Color(0);
  let lastAngle;
  const centers = {
    piston: [-3.645, 3, 0],
    rod: [-3.645, 1.5, 0],
    valve: [-3.645, 5.55, 0],
    plug: [-3.645, 5.9, 0],
    crank: [0, 0, 0],
    cam: [0, 6.25, 0],
    pan: [0, -1.93, 0],
    head: [0, 5.2, 0],
    fly: [5.49, 0, 0],
    cover: [0, 6.4, 0],
    exhaust: [0, 2.15, -2.5],
    inlet: [0, 4, 2.07],
    block: [0, 1.77, 0],
    timing: [-5.5, 3.17, 0],
  };
  function update(a, k, closed, hidden, selected, solo) {
    if (solo) {
      k = 0;
      closed = true;
      const f = state(a, 0);
      centers.piston[1] = f.pin;
      centers.rod[1] = (f.pin + f.y) * 0.5;
      centers.rod[2] = f.z * 0.5;
    }
    if (a !== lastAngle) {
      crank.rotation.x = crankWheel.rotation.x = a * rad;
      for (const o of [...cams, ...timers]) o.rotation.x = (a * rad) / 2;
      updateBelt(a);
      moving.forEach((fn) => fn(a));
      lastAngle = a;
    }
    poses.forEach((fn) => fn(k));
    tree.updateMatrixWorld(true);
    for (const { obj, items, single, key, mode } of batches) {
      obj.visible =
        (!solo || solo === key) &&
        !hidden.has(key) &&
        (mode !== "closed" || closed);
      if (!obj.visible) continue;
      if (key === selected) {
        obj.material.emissive.setHex(0x0757c3);
        obj.material.emissiveIntensity = 0.62;
      } else obj.material.emissive.copy(original);
      const shown = ["piston", "rod", "plug", "valve"].includes(solo)
        ? single
        : items;
      obj.count = shown.length;
      if (solo) obj.position.fromArray(centers[key]).negate();
      else obj.position.set(0, 0, 0);
      shown.forEach((o, i) => obj.setMatrixAt(i, o.matrixWorld));
      obj.instanceMatrix.needsUpdate = true;
      obj.boundingSphere = null;
    }
    for (const { gas, light } of gases)
      gas.visible = light.visible =
        !solo && !hidden.has("gas") && !hidden.has("piston") && k < 0.03;
  }
  return {
    update,
    setFinish,
    tags,
    objects: batches.map((b) => b.obj),
    count: tree.getObjectsByProperty("isMesh", true).length,
  };
}
