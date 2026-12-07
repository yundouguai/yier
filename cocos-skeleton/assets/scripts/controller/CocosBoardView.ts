import { _decorator, Component, Node, Vec3 } from 'cc';
import { planeKey } from '../core/types';

const { ccclass, property } = _decorator;

/**
 * Cocos Creator 3.8.8 3D 棋盘锚点与棋子节点注册表
 * 负责将 core 层的逻辑格位（ringIdx 0..51 / home pos 51..56）映射到编辑器中摆放的 3D Node 坐标。
 */
@ccclass('CocosBoardView')
export class CocosBoardView extends Component {
  @property([Node])
  public outerRingAnchors: Node[] = [];

  private readonly pieceNodes = new Map<string, Node>();

  public registerPieceNode(pid: number, idx: number, node: Node): void {
    this.pieceNodes.set(planeKey(pid, idx), node);
  }

  public getPieceNode(pid: number, idx: number): Node | null {
    return this.pieceNodes.get(planeKey(pid, idx)) ?? null;
  }

  public getOuterRingWorldPos(ringIdx: number, out = new Vec3()): Vec3 {
    const anchor = this.outerRingAnchors[ringIdx];
    if (anchor) {
      anchor.getWorldPosition(out);
    }
    return out;
  }
}
