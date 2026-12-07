/**
 * 确定性伪随机数生成器（Mulberry32）
 * 零外部依赖，兼容 Vite 与 Cocos Creator 3.8.8（ES2015 / isolatedModules）。
 */

export interface IRng {
  /** 返回 [0, 1) 区间浮点数，等价于 Math.random() */
  next(): number;
  /** 返回 [min, max] 闭区间整数 */
  int(min: number, max: number): number;
  /** 掷 1~6 骰子 */
  rollDie(): number;
  /** 按概率 p 返回布尔值 */
  chance(p: number): boolean;
  /** 从非空数组等概率随机选取一项 */
  pick<T>(items: readonly T[]): T;
  /** 按权重表随机选取键名 */
  pickWeighted<K extends string>(
    weights: Record<K, number>,
    order: readonly K[],
    exclude?: ReadonlySet<K> | null,
  ): K;
  /** 派生子随机源（用于子系统独立随机流） */
  fork(salt: number): IRng;
  /** 获取初始种子 */
  getSeed(): number;
  /** 获取已调用次数（用于回放校验） */
  getCallCount(): number;
}

export class SeededRNG implements IRng {
  private readonly initialSeed: number;
  private state: number;
  private calls = 0;

  constructor(seed?: number) {
    const s =
      typeof seed === 'number' && Number.isFinite(seed)
        ? seed >>> 0
        : ((Date.now() ^ ((Math.random() * 0xffffffff) >>> 0)) >>> 0);
    this.initialSeed = s === 0 ? 0x6d2b79f5 : s;
    this.state = this.initialSeed;
  }

  public next(): number {
    this.calls += 1;
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public int(min: number, max: number): number {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    if (hi <= lo) return lo;
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  public rollDie(): number {
    return this.int(1, 6);
  }

  public chance(p: number): boolean {
    if (p <= 0) return false;
    if (p >= 1) return true;
    return this.next() < p;
  }

  public pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error('SeededRNG.pick called with empty array');
    }
    return items[Math.floor(this.next() * items.length)];
  }

  public pickWeighted<K extends string>(
    weights: Record<K, number>,
    order: readonly K[],
    exclude?: ReadonlySet<K> | null,
  ): K {
    const cands: K[] = [];
    let total = 0;
    for (let i = 0; i < order.length; i++) {
      const k = order[i];
      if (exclude && exclude.has(k)) continue;
      const w = weights[k];
      if (w > 0) {
        cands.push(k);
        total += w;
      }
    }
    if (cands.length === 0) {
      return order[0];
    }
    let r = this.next() * total;
    for (let i = 0; i < cands.length; i++) {
      const k = cands[i];
      r -= weights[k];
      if (r <= 0) return k;
    }
    return cands[cands.length - 1];
  }

  public fork(salt: number): IRng {
    const mixed = (this.initialSeed ^ Math.imul(salt | 0, 0x9e3779b1) ^ this.calls) >>> 0;
    return new SeededRNG(mixed);
  }

  public getSeed(): number {
    return this.initialSeed;
  }

  public getCallCount(): number {
    return this.calls;
  }
}

export function createRng(seed?: number): IRng {
  return new SeededRNG(seed);
}
