export const TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Moves `cur` towards `goal` with the same feel at any frame rate. */
export const ease = (cur: number, goal: number, rate: number, dt: number) => goal + (cur - goal) * Math.exp(-rate * dt);
export const wrap = (x: number, n: number) => ((x % n) + n) % n;

/** A spring that is stepped in small slices, so a slow frame never makes it explode. */
export class Spring {
  v = 0;
  goal: number;
  constructor(
    public x = 0,
    private stiffness = 120,
    private damping = 1,
  ) {
    this.goal = x;
  }
  step(dt: number) {
    const w = Math.sqrt(this.stiffness);
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 240) {
      const s = Math.min(left, 1 / 240);
      this.v += (this.stiffness * (this.goal - this.x) - 2 * this.damping * w * this.v) * s;
      this.x += this.v * s;
    }
    return this.x;
  }
  jump(x: number) {
    this.x = this.goal = x;
    this.v = 0;
  }
  get still() {
    return Math.abs(this.goal - this.x) < 1e-3 && Math.abs(this.v) < 1e-3;
  }
}
