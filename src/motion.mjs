export const R = 1,
  L = 3.05,
  deck = 4.96,
  crown = 0.68,
  rad = Math.PI / 180;
export const wrap = (a) => ((a % 720) + 720) % 720;
export const order = [1, 3, 4, 2];
export function state(angle, index) {
  const phase = wrap(angle - order.indexOf(index + 1) * 180);
  const a = phase * rad;
  const z = R * Math.sin(a),
    y = R * Math.cos(a);
  const pin = y + Math.sqrt(L * L - z * z);
  return {
    phase,
    stroke: Math.floor(phase / 180),
    z,
    y,
    pin,
    gas: deck - pin - crown,
    tilt: -Math.asin(z / L),
    lift: [0, 3].map((k) =>
      Math.floor(phase / 180) === k ? 0.245 * Math.sin(a) ** 2 : 0,
    ),
  };
}
