import { sys } from 'cc';
import type { IStoragePort } from '../core/ports';

/** Cocos Creator 3.8.8 本地存储端口实现（兼容 Web / 微信小游戏 / iOS / Android / HarmonyOS Next） */
export class CocosStoragePort implements IStoragePort {
  public getItem(key: string): string | null {
    return sys.localStorage.getItem(key);
  }

  public setItem(key: string, value: string): void {
    sys.localStorage.setItem(key, value);
  }

  public removeItem(key: string): void {
    sys.localStorage.removeItem(key);
  }
}
