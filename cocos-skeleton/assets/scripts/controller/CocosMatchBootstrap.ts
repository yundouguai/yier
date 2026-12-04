import { _decorator, AudioSource, Component, JsonAsset, resources } from 'cc';
import { CocosAudioPort } from '../adapters/CocosAudioPort';
import { CocosStoragePort } from '../adapters/CocosStoragePort';
import { CocosTimePort } from '../adapters/CocosTimePort';
import { CocosBoardView } from './CocosBoardView';
import { CocosEventPlayer } from './CocosEventPlayer';
import { MatchSession, parseReplayLog } from '../core';
import type { GameCommand, SeatConfig } from '../core';

const { ccclass, property } = _decorator;

/**
 * Cocos Creator 3.8.8 启动入口骨架
 * 1. 从 resources/config/* 异步加载与 Web 原型完全一致的 JSON 配置表；
 * 2. 装配 Cocos 平台端口（Audio / Storage / Time）、MatchSession 与 CocosEventPlayer；
 * 3. 提供统一 dispatch(GameCommand) 入口与跨端回放 stateHash 一致性校验。
 */
@ccclass('CocosMatchBootstrap')
export class CocosMatchBootstrap extends Component {
  @property(CocosBoardView)
  public boardView: CocosBoardView | null = null;

  @property(AudioSource)
  public sfxSource: AudioSource | null = null;

  public audioPort: CocosAudioPort | null = null;
  public storagePort: CocosStoragePort | null = null;
  public timePort: CocosTimePort | null = null;
  public eventPlayer: CocosEventPlayer | null = null;
  public session: MatchSession | null = null;

  protected async start(): Promise<void> {
    this.storagePort = new CocosStoragePort();
    this.timePort = new CocosTimePort(this);
    if (this.sfxSource) {
      this.audioPort = new CocosAudioPort(this.sfxSource, {});
    }
    if (this.boardView && this.audioPort) {
      this.eventPlayer = new CocosEventPlayer(this.boardView, this.audioPort);
    }

    const [board, characters] = await Promise.all([
      this.loadJson('config/board'),
      this.loadJson('config/characters'),
    ]);

    const defaultSeats = (characters.DEFAULT_SEATS as SeatConfig[] | undefined) ?? [
      { on: true, char: 'yier', type: 'human' },
      { on: true, char: 'bubu', type: 'ai', personality: 'vengeful' },
      { on: true, char: 'caomei', type: 'ai', personality: 'rusher' },
      { on: true, char: 'mocha', type: 'ai', personality: 'tactician' },
    ];

    this.session = new MatchSession({
      seats: defaultSeats,
      homeEnd: typeof board.HOME_END === 'number' ? board.HOME_END : 56,
      flightFrom: typeof board.FLIGHT_FROM === 'number' ? board.FLIGHT_FROM : 18,
      flightStep: typeof board.FLIGHT_STEP === 'number' ? board.FLIGHT_STEP : 12,
    });

    await this.dispatchAndPlay({ type: 'START_MATCH' });
  }

  /** Cocos UI 按钮统一调用此入口派发 GameCommand，并驱动 CocosEventPlayer 播放 3D 动画 */
  public async dispatchAndPlay(cmd: GameCommand): Promise<void> {
    if (!this.session) return;
    const result = this.session.dispatch(cmd);
    if (this.eventPlayer && result.events.length > 0) {
      await this.eventPlayer.playBatch(result.events);
    }
  }

  /** 校验 Web 原型导出的回放 JSON：在 Cocos 3.8.8 端无渲染重放并核对终局 stateHash */
  public verifyReplayConsistency(rawJson: string): { finalStateHash: string; matched: boolean | null } {
    const log = parseReplayLog(rawJson);
    return MatchSession.replay(log);
  }

  private loadJson(path: string): Promise<Record<string, unknown>> {
    return new Promise((resolve, reject) => {
      resources.load(path, JsonAsset, (err, asset) => {
        if (err || !asset) {
          reject(err ?? new Error(`Failed to load JsonAsset: ${path}`));
          return;
        }
        resolve(asset.json as Record<string, unknown>);
      });
    });
  }
}
