import type { Game } from "./game";
import type { Pad } from "../shared/motion";
export function snapshot(g: Game) {
  return {
    pos: g.pos.toArray(),
    pad: g.pads[0],
    phase: g.phase,
    score: g.score,
    sets: g.sets,
    rally: g.rally,
    server: g.server,
    winner: g.winner,
    point: g.point,
  };
}
export function mirror(p: Pad) {
  return { ...p, x: -p.x, roll: -p.roll };
}
export function sync(g: Game, s: ReturnType<typeof snapshot>) {
  g.pos.set(-s.pos[0], s.pos[1], -s.pos[2]);
  g.pads[1] = mirror(s.pad);
  g.score = [...s.score].reverse();
  g.sets = [...s.sets].reverse();
  g.phase = s.phase;
  g.rally = s.rally;
  g.server = 1 - s.server;
  g.winner = s.winner < 0 ? -1 : 1 - s.winner;
  g.point = 1 - s.point;
}
