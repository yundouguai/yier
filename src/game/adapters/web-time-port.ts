import type { ITimePort } from '../core/ports';

export class WebTimePort implements ITimePort {
  public nowMs(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  public setTimeout(fn: () => void, ms: number): number {
    return window.setTimeout(fn, ms);
  }

  public clearTimeout(handle: number): void {
    window.clearTimeout(handle);
  }
}

export function createWebTimePort(): ITimePort {
  return new WebTimePort();
}
