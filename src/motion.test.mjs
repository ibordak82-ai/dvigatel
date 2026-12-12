import { test } from "node:test";
import assert from "node:assert/strict";
import { state, L, deck, crown } from "./motion.mjs";
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9);
test("slider-crank linkage and phase continuity across two revolutions", () => {
  for (let i = 0; i < 4; i++)
    for (let a = 0; a <= 720; a++) {
      const f = state(a, i);
      near(Math.hypot(f.z, f.pin - f.y), L);
      near(f.z + L * Math.sin(f.tilt), 0);
      near(f.y + L * Math.cos(f.tilt), f.pin);
      near(f.gas + f.pin + crown, deck);
      assert.ok(f.gas > 0.22);
      near(f.pin, state(a + 360, i).pin);
      assert.deepEqual(f, state(a + 720, i));
    }
});
test("firing order 1-3-4-2 and opposed pairs", () => {
  const firing = [];
  for (let a = 360; a < 1080; a += 180)
    firing.push([1, 2, 3, 4].find((i) => state(a, i - 1).phase === 360));
  assert.deepEqual(firing, [1, 3, 4, 2]);
  for (let a = 0; a < 720; a++) {
    const f = [0, 1, 2, 3].map((i) => state(a, i));
    near(f[0].pin, f[3].pin);
    near(f[1].pin, f[2].pin);
    near(f[0].y, -f[1].y);
    assert.equal(new Set(f.map((s) => s.stroke)).size, 4);
  }
  near(state(0, 0).pin - state(180, 0).pin, 2);
});
test("no overlap and peak lift in the middle of the right strokes", () => {
  for (let a = 0; a <= 720; a++) {
    const [intake, exhaust] = state(a, 0).lift;
    assert.equal(intake > 1e-10, a > 0 && a < 180);
    assert.equal(exhaust > 1e-10, a > 540 && a < 720);
  }
  near(state(90, 0).lift[0], 0.245);
  near(state(630, 0).lift[1], 0.245);
});
