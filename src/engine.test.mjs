import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, Raycaster, Vector3 } from "three";
import { exhaustOutlet } from "./engine.mjs";

test("the exhaust lip surrounds an open bore with a visible inner wall", () => {
  const outlet = new Group();
  exhaustOutlet(outlet);
  outlet.updateMatrixWorld();
  const mouth = new Vector3(3.35, 0.04, -2.86);
  const axial = new Vector3(-1, 0, 0);
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const radial = new Vector3(0, Math.sin(angle), Math.cos(angle));
    const rim = mouth.clone().addScaledVector(radial, 0.56);
    const front = new Raycaster(rim.addScaledVector(axial, -1), axial);
    assert.ok(Math.abs(front.intersectObject(outlet)[0]?.distance - 1) < 0.01);

    // Look through the centre at an angle, as in the rear three-quarter view.
    const direction = axial.clone().add(radial).normalize();
    const eye = mouth.clone().addScaledVector(direction, -2);
    const [hit] = new Raycaster(eye, direction).intersectObject(outlet);
    assert.ok(hit && hit.distance > 2.69 && hit.distance < 2.75);
  }
});
