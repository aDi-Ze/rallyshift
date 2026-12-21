import assert from "node:assert/strict";
import { Game } from "./game";
const g = new Game();
g.pads[0].power = 0.6;
for (let j = 0; j < 250; j++) g.tick();
assert(g.rally >= 1, "AI must return serve");
g.score = [10, 10];
g.award(0);
assert.equal(g.sets[0], 0);
g.award(0);
assert.equal(g.sets[0], 1);
for (const k of ["table", "net", "bat"]) {
  const a = new Game("Online");
  a.phase = "live";
  a.last = 1;
  a.pos.set(0, 0.1, 0.4);
  if (k == "table") {
    a.vel.y = -40;
    a.tick();
    assert(a.vel.y > 0);
  } else if (k == "net") {
    a.pos.z = -0.06;
    a.vel.z = 40;
    a.tick();
    assert(a.vel.z < 0);
  } else {
    a.bounce = 1;
    a.pads[0].power = 0.9;
    a.pos.z = 1.19;
    a.vel.z = 45;
    a.tick();
    assert(a.vel.z < 0);
  }
}
