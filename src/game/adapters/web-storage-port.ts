import type { IStoragePort } from '../core/ports';

export class WebStoragePort implements IStoragePort {
  private readonly fallback = new Map<string, string>();

  public getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // Ignore private-mode storage errors
    }
    return this.fallback.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        return;
      }
    } catch {
      // Ignore quota/private-mode errors
    }
    this.fallback.set(key, value);
  }

  public removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return;
      }
    } catch {
      // Ignore
    }
    this.fallback.delete(key);
  }
}

export function createWebStoragePort(): IStoragePort {
  return new WebStoragePort();
}
