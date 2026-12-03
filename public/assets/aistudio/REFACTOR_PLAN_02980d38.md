# 一二布布 3D 飞行棋 —— 代码拆分方案（v3 评审修订版）

> 状态：评审完成，执行中 | 基线：当前工作区快照（实际行数见下表）
> 本文档自包含，已根据实际代码结构与当前运行环境修订。

---

## 0. 计划评审结论与修订要点（v2 → v3）

对 v2 方案与当前源码逐行核对后，发现以下 5 处必须修正的问题，已纳入本版方案：

1. **基线行数与方法定位漂移修正**：
   - 实际代码已增长至 `FlightChessEngine.ts` **14,366 行**、`world.ts` **8,116 行**、`GameHUD.tsx` **3,170 行**（原计划记为 13,600 / 7,500 / 3,000）。
   - 原计划阶段 3 误记 `slideDefendersToHuddle` 为 ~1,000 行；实际 `slideDefendersToHuddle` 仅 33 行（L8525–8557），真正的大方法块为 `relayout`(L6856–7062)、`runSameColorAndFlightForStack`(L8558–8856)、`performMove`(L8857–9458) 与 `stepFrame`(L10304–13953，~3,650 行)。
2. **入口路径与模块解析冲突修正**：
   - 原计划把 `FlightChessEngine.ts` 移入 `src/game/engine/FlightChessEngine.ts`，但同时约定 `src/App.tsx` 不动（`App.tsx` 导入 `./game/FlightChessEngine`）。修订：**`src/game/FlightChessEngine.ts` 保留在原路径**，子模块放在 `src/game/engine/*`。
   - `src/game/world.ts` 拆分为 `src/game/world/*` 后，必须**删除原 `src/game/world.ts`**，仅保留 `src/game/world/index.ts`（否则 TS/Vite 的 `./world` 解析会优先命中旧 `world.ts`）。`world/index.ts` 保持原全部公共导出，确保 `FlightChessEngine.ts` 与 `pieces.ts` 零改导入。
3. **阶段 1/2 遗漏大块补全**：
   - `FlightChessEngine.ts` 中 `L3774–4660`（近 900 行的奇遇灯笼事件动画与执行：`animateBearEventReaction`、`fleeFromBeesBackward`、`glideWithWind`、`glideSwapPositions`、`triggerMysteryEvent`、`checkMysteryLanternLanding`）原计划未覆盖，统一归入 `engine/lantern-events.ts`。
   - `setBearFace` / `resetBearRig` / `applyCheekSquishDeform` / `applyGoalCheerIdle` / `animateSilkRibbon`（~300 行）归入 `engine/bear-rig.ts`。
   - `fireMissile` / `spawnMochaRecoilFx` / `attachCreamSplat` 等攻击/特效逻辑归入对应模块（特效进 `effects.ts`，道具选择与攻击/购买流程可保留编排或按需拆出）。
4. **GameHUD 拆分粒度补齐**：
   - 原计划仅列 7 个子组件，若将底部大骰子与行动操作区（~480 行）、右上角顶栏与规则弹窗（~520 行）、烟花合作小游戏 + 蜂蜜罐引导 + 全局奇遇浮窗（~450 行）继续留在 `GameHUD.tsx`，主壳仍会超过 1,400 行。本版补齐 `TopBarControls.tsx`、`ActionDock.tsx`、`RulesModal.tsx`、`EventOverlays.tsx`，使 `GameHUD.tsx` 真正收缩至 ~350–450 行。
5. **回归闸门适配当前环境（无 `.git` / 无 `madge` / 无 Chromium）**：
   - G1：`npx tsc --noEmit`（`npm run lint`）零错误。
   - G2：拆分前后关键方法与总代码量守恒核对（记录至 `REFACTOR_NOTES.md`）。
   - G3：静态 import 图扫描脚本断言**零循环依赖**且 `engine/*` 仅 type-only 引用 `engine/types.ts`（不依赖 `madge`）。
   - G4：`npm run build`（`vite build`）成功。
   - G5：开发服务器端口 3000 HTTP 200 可访问性验证。

---

## 1. 背景与目标

| 文件 | 实际行数 | 问题 |
|---|---|---|
| `src/game/FlightChessEngine.ts` | 14,366 | 上帝类；`stepFrame()` 单方法 3,650 行，事件/AI/特效全堆叠 |
| `src/game/world.ts` | 8,116 | `buildAncientWorld()` 单函数 7,200+ 行，局部变量跨块共享 |
| `src/components/GameHUD.tsx` | 3,170 | 单文件巨型 React 组件，UI 区块耦合 |
| 其余文件 | <1,550 | 健康，保持不变 |

**非目标**：不改变任何游戏逻辑、数值、表现与交互；不引入额外状态管理库或第三方依赖。

---

## 2. 目标结构

```
src/
├─ App.tsx                        (~539 行，不动)
├─ components/
│  ├─ GameHUD.tsx                 (收缩为布局壳与状态汇总，~350 行)
│  ├─ hud/                        ★ 新增
│  │  ├─ TalentSvg.tsx            (renderTalentSvg 剪出)
│  │  ├─ PlayerPanel.tsx          (左侧玩家列表 + 天赋/礼物任务抽屉)
│  │  ├─ ToastQueue.tsx           (连踩播报 / 礼盒任务弹窗 / Splash / 顶部队列)
│  │  ├─ ActionDock.tsx           (底部回合归属 + 行动药丸 + 3D 骰子交互区)
│  │  ├─ ItemTray.tsx             (己方道具卡栏)
│  │  ├─ EmoteBar.tsx             (快捷表情栏)
│  │  ├─ TopBarControls.tsx       (右上角天色/视角/规则/声音/设置下拉)
│  │  ├─ RulesModal.tsx           (游戏规则说明弹窗)
│  │  ├─ ShopPanel.tsx            (15 秒道具商店三选一弹窗)
│  │  └─ EventOverlays.tsx        (蜂蜜罐引导 / 烟花小游戏面板 / 全局奇遇 / 问号横幅)
│  └─ (SetupModal / Overlays / ItemIcon / CharacterAvatar 不动)
└─ game/
   ├─ constants.ts / pieces.ts / textures.ts / audio.ts   (不动)
   ├─ FlightChessEngine.ts        (保留原路径，收缩为编排核心 ~4,000 行)
   ├─ world/                      ★ 替换原 world.ts
   │  ├─ types.ts                 (全部 WorldRefs / *Anim / WorldBuilder 类型)
   │  ├─ contract.ts              (跨块共享坐标/尺寸/方位常量契约)
   │  ├─ shared.ts                (rnd / moat 曲线 / mat / 摇摇车公共 builder)
   │  ├─ terrain.ts               (地形 / 护城河 / 桥 / 城墙 / 石道)
   │  ├─ buildings.ts             (牌桌 / 商店立柱 / 城门 / 民居 / 茶馆 / 牌匾)
   │  ├─ board-ring.ts            (52 格环道 / 起点坪 / 终点道 / 航线飘带)
   │  ├─ decorations.ts           (爱心树 / 树林 / 柳树 / 荷花 / 灯笼 / 篝火)
   │  ├─ props.ts                 (蜂蜜树 / 画舫 / 游鱼 / 鸭子 / 飞鸟 / 兔子 / 烟花台)
   │  ├─ maps/ancient_city.ts     (古城完整世界组装)
   │  └─ index.ts                 (导出类型、常量、buildWorldByMapId)
   └─ engine/                     ★ 新增
      ├─ types.ts                 ★ EngineCtx 接口定义（type-only 依赖源）
      ├─ gm-commands.ts           (GM 控骰 / 赐道具 / 传送 / 时段 / 自动对战)
      ├─ camera-rig.ts            (相机目标、视角模式、updateCameraRig)
      ├─ effects.ts               (护盾破碎 / 撞击 / 奶油派 / 蜂群 / 风 / 星 / 烟花等特效)
      ├─ ai-brain.ts              (模拟评估 / 威胁度 / AI 选子 / 选商店 / 道具决策)
      ├─ honey-pot.ts             (蜂蜜罐网格、高亮、选格、放置与踩中结算)
      ├─ fireworks.ts             (烟花合作小游戏骰台、掷骰与结算)
      ├─ lantern-events.ts        (灯笼布置、轮次控时、奇遇抽取与 4 类事件动画)
      ├─ quests.ts                (礼物任务进度、连踩击杀与记仇追踪)
      ├─ timeofday.ts             (昼夜切换与光照平滑插值)
      ├─ emotes.ts                (气泡台词、开场天赋气泡、AI 表情反应)
      ├─ bear-rig.ts              (熊表情、复位、脸颊挤压、欢呼与丝带摆动)
      ├─ huddle.ts                (起飞坪/格内堆叠布阵、盾牌让位与 relayout)
      └─ anim/                    (stepFrame 拆出的每帧动画更新器)
         ├─ stage0-story.ts       (Stage0 偷吃跑酷 & Stage1 钓鱼/打水漂剧情)
         ├─ board-pieces.ts       (棋子待机呼吸/欢呼/皇冠蝴蝶结/奶油派/护盾泡泡)
         ├─ world-life.ts         (灯笼/树/柳枝/花瓣/蜜蜂/荷花/烟花/摇摇车)
         ├─ critters-boats.ts     (鱼/鸭/兔/鸟/画舫/诗词气泡/小船花瓣)
         └─ fx-particles.ts       (灯笼爆散/事件特效粒子/骰子微动/昼夜混合)
```

---

## 3. 模块解耦约定（强制）

1. **严格单向依赖**：
   `FlightChessEngine.ts` ──import──▶ `engine/*` ──import type──▶ `engine/types.ts`
   - `engine/types.ts` 只含接口与类型定义，**零运行时代码**。
   - `engine/*` 之间禁止互相 import；如确需访问兄弟能力，通过 `ctx` 方法或由 `FlightChessEngine.ts` 编排。
   - `world/*` 内由 `maps/ancient_city.ts` 与 `index.ts` 向下引用各子构建器，`shared.ts` / `contract.ts` / `types.ts` 作为底层无向上依赖。
   - `components/hud/*` 为纯展示/受控子组件，只依赖 `constants.ts` / `CharacterAvatar` / `ItemIcon` / `TalentSvg`，不反向引用 `GameHUD.tsx`。
2. **禁止顺手改逻辑**：搬迁代码时保持游戏数值、公式、时序、动画曲线完全一致；仅做 `this.xxx` → `ctx.xxx` 的机械改写与必要的类型接口补充，发现的潜在问题记录到 `REFACTOR_NOTES.md`。
3. **保留引擎方法转发层**：`FlightChessEngine.ts` 保留各拆出方法的签名与转发调用，确保内部与外部调用点零断裂。

---

## 4. 阶段执行计划

- **阶段 0（基线建档）**：更新计划文档，创建 `REFACTOR_NOTES.md` 记录原始基线行数与待查事项。
- **阶段 1（引擎叶子模块）**：抽出 `engine/types.ts`、`gm-commands.ts`、`camera-rig.ts`、`effects.ts`、`ai-brain.ts`。
- **阶段 2（引擎子系统）**：抽出 `honey-pot.ts`、`fireworks.ts`、`lantern-events.ts`、`quests.ts`、`timeofday.ts`、`emotes.ts`、`bear-rig.ts`。
- **阶段 3（引擎巨型方法攻坚）**：抽出 `huddle.ts`（含 `relayout` / `getShieldHuddlePlanForTile` / `slideDefendersToHuddle`）与 `anim/*`（拆分 3,650 行 `stepFrame` 为 5 个高内聚每帧更新器）。
- **阶段 4（world.ts 拆分）**：建立 `world/types.ts`、`world/contract.ts`、`world/shared.ts`，按地形/建筑/环道/装饰/道具拆分至 `world/*.ts` 与 `world/maps/ancient_city.ts`，删除原 `world.ts`。
- **阶段 5（GameHUD 拆分）**：抽出 `TalentSvg` 与 9 个 `components/hud/*` 子组件，将 `GameHUD.tsx` 收缩为 ~350–450 行布局壳。
- **阶段 6（全量回归验证）**：执行 `npx tsc --noEmit`、静态循环依赖检查、`npm run build` 及本地 dev server 验证。
