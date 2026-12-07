import { Component, game } from 'cc';
import type { ITimePort } from '../core/ports';

/** Cocos Creator 3.8.8 定时与时钟端口实现（基于 Component.scheduleOnce，随节点销毁自动清理） */
export class CocosTimePort implements ITimePort {
  private readonly host: Component;
  private nextHandle = 1;
  private readonly callbacks = new Map<number, () => void>();

  constructor(host: Component) {
    this.host = host;
  }

  public nowMs(): number {
    return game.totalTime;
  }

  public setTimeout(fn: () => void, ms: number): number {
    const handle = this.nextHandle++;
    const wrapped = (): void => {
      this.callbacks.delete(handle);
      fn();
    };
    this.callbacks.set(handle, wrapped);
    this.host.scheduleOnce(wrapped, Math.max(0, ms) / 1000);
    return handle;
  }

  public clearTimeout(handle: number): void {
    const wrapped = this.callbacks.get(handle);
    if (wrapped) {
      this.host.unschedule(wrapped);
      this.callbacks.delete(handle);
    }
  }
}
