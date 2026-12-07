# Cocos Creator 3.8.8 资产迁移清单（P2）

> 本文档由原型代码自动梳理，用于指导美术、动效与音频团队将 Web 原型中的程序化纹理、WebAudio 合成音效及 GIF 动图平滑替换为 Cocos Creator 3.8.8 原生资源。

## 1. 动图 GIF 替换清单（共 7 项）

Cocos Creator 3.8.8 不原生支持 `.gif` 动图播放，需转为 **SpriteFrame 序列帧图集** 或 **Spine 动画**：

| 原型文件 | 静态 WebP 备选 | Cocos 3.8.8 建议格式 | 
| ----- | ----- | ----- | 
| `public/assets/bubu_gift_box.gif` | `public/assets/bubu_gift_box.webp` | SpriteFrame 序列帧图集（AutoAtlas）或 Spine 4.2 | 
| `public/assets/item_missile.gif` | `public/assets/item_missile.webp` | SpriteFrame 序列帧图集（AutoAtlas）或 Spine 4.2 | 
| `public/assets/item_refuel.gif` | `public/assets/item_refuel.webp` | SpriteFrame 序列帧图集（AutoAtlas）或 Spine 4.2 | 
| `public/assets/item_shield.gif` | `public/assets/item_shield.webp` | SpriteFrame 序列帧图集（AutoAtlas）或 Spine 4.2 | 
| `public/assets/item_sixDie.gif` | `public/assets/item_sixDie.webp` | SpriteFrame 序列帧图集（AutoAtlas）或 Spine 4.2 | 
| `public/assets/item_twinDice.gif` | `public/assets/item_twinDice.webp` | SpriteFrame 序列帧图集（AutoAtlas）或 Spine 4.2 | 
| `public/assets/yier_gift_box.gif` | `public/assets/yier_gift_box.webp` | SpriteFrame 序列帧图集（AutoAtlas）或 Spine 4.2 | 

## 2. 语义化音效映射表（共 14 项）

所有逻辑层音效均已通过 `IAudioPort.play(sfxId)` 解耦，Cocos 端实现 `CocosAudioPort` 按下表加载 `AudioClip` 即可：

| SfxId | 用途说明 | Cocos 建议资源路径 | 
| ----- | ----- | ----- | 
| `beep` | UI/提示通用短音效 | `audio/sfx/beep.ogg` | 
| `roll` | 掷骰子摇晃与落地音 | `audio/sfx/roll.ogg` | 
| `hop` | 棋子单步跳跃音（按步数升调） | `audio/sfx/hop.ogg` | 
| `capture` | 踩踏吃子撞击音 | `audio/sfx/capture.ogg` | 
| `win` | 对局胜利号角 | `audio/sfx/win.ogg` | 
| `your_turn` | 轮到玩家行动提示音 | `audio/sfx/your_turn.ogg` | 
| `weather_wind` | 天气事件：微风环境脉冲 | `audio/sfx/weather_wind.ogg` | 
| `weather_rain` | 天气事件：细雨环境脉冲 | `audio/sfx/weather_rain.ogg` | 
| `weather_snow` | 天气事件：飘雪环境脉冲 | `audio/sfx/weather_snow.ogg` | 
| `lantern_good` | 吉祥灯笼触发音效 | `audio/sfx/lantern_good.ogg` | 
| `lantern_random` | 奇遇灯笼触发音效 | `audio/sfx/lantern_random.ogg` | 
| `boat_poem_chime` | 护城河游船诗句风铃音 | `audio/sfx/boat_poem_chime.ogg` | 
| `shield_break` | 护盾破碎音效 | `audio/sfx/shield_break.ogg` | 
| `kill_streak` | 连杀播报音效/语音 | `audio/sfx/kill_streak.ogg` | 

## 3. Canvas2D 程序化纹理烘焙清单（共 26 项）

`src/game/textures.ts` 中的以下程序化纹理依赖浏览器 `CanvasRenderingContext2D`，在 Cocos 3.8.8 中建议导出为静态 PNG 贴图并纳入 AutoAtlas：

| 工厂函数 | 建议 Cocos 贴图键名 | 
| ----- | ----- | 
| `createGrassTexture` | `textures/grass.png` | 
| `createMoatTexture` | `textures/moat.png` | 
| `createRiverbedTexture` | `textures/riverbed.png` | 
| `createShoreEarthTexture` | `textures/shoreearth.png` | 
| `createBrickBankTexture` | `textures/brickbank.png` | 
| `createStoneDeckTexture` | `textures/stonedeck.png` | 
| `createWallBrickTexture` | `textures/wallbrick.png` | 
| `createCourtyardGrassTexture` | `textures/courtyardgrass.png` | 
| `createHardwoodFrameTexture` | `textures/hardwoodframe.png` | 
| `createAncientTileTexture` | `textures/ancienttile.png` | 
| `createCellMedallionTexture` | `textures/cellmedallion.png` | 
| `createGoalTriangleTexture` | `textures/goaltriangle.png` | 
| `createDiceAltarTexture` | `textures/dicealtar.png` | 
| `createStartPadTexture` | `textures/startpad.png` | 
| `createHeadFaceTexture` | `textures/headface.png` | 
| `createDiceFaceTexture` | `textures/diceface.png` | 
| `createNumberBadgeTexture` | `textures/numberbadge.png` | 
| `createGatePlaqueTexture` | `textures/gateplaque.png` | 
| `createWakeTexture` | `textures/wake.png` | 
| `createWaterNormalTexture` | `textures/waternormal.png` | 
| `createHullFoamTexture` | `textures/hullfoam.png` | 
| `createPropellerDiscTexture` | `textures/propellerdisc.png` | 
| `createLandingPadTexture` | `textures/landingpad.png` | 
| `createCrossDangerTexture` | `textures/crossdanger.png` | 
| `createShopMedallionTexture` | `textures/shopmedallion.png` | 
| `createFlightTakeoffTexture` | `textures/flighttakeoff.png` | 
