import type { court } from "./view";
export class Replay {
  frames: number[][] = [];
  cursor = 0;
  record(v: ReturnType<typeof court>) {
    this.frames.push(
      [v.ball, ...v.bats].flatMap((o) => [
        ...o.position.toArray(),
        ...o.quaternion.toArray(),
      ]),
    );
    if (this.frames.length > 105) this.frames.shift();
  }
  play(v: ReturnType<typeof court>) {
    const frame = this.frames[Math.floor(this.cursor)];
    if (!frame) return false;
    this.cursor += 0.42;
    [v.ball, ...v.bats].forEach((o, i) => {
      o.position.fromArray(frame, i * 7);
      o.quaternion.fromArray(frame, i * 7 + 3);
    });
    v.draw(true);
    return true;
  }
}
