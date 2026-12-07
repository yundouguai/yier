# Cocos Creator 3.8.8 接入与同步指南

## 1. 首次接入（5 分钟搭建闭环）

在原型仓库根目录执行以下命令，将 `core`、`config/*.json` 与 3.8.8 适配骨架一键同步到你的 Cocos Creator 3.8.8 工程：

```bash
npm run sync:cocos -- /path/to/your-cocos-388-project --init-skeleton
```

同步完成后，在 Cocos Creator 3.8.8 编辑器中打开目标工程：
1. 如需使用 `@yier/core` 别名，在 **项目设置 -> 脚本 -> Import Map** 中指向根目录的 `import-map.json`；
2. 在主场景挂载 `CocosMatchBootstrap`、`CocosBoardView` 与 `AudioSource`；
3. 按 `ASSET_MIGRATION_MANIFEST.md` 逐步替换 7 个 GIF 动图、14 个音效与 26 张程序化贴图。

## 2. 日常“先更新原型，再移植 Cocos”同步流程

1. 在 Web 原型中修改 `src/game/config/*.json` 或 `src/game/core/*.ts`；
2. 本地执行 `npm run lint && npm run verify:cocos-core && npm run sim` 验证；
3. 执行 `npm run sync:cocos -- /path/to/your-cocos-388-project` 单向覆盖共享目录；
4. 若原型新增了 `PresentationEvent` 或 `SfxId`，Cocos 工程编译期会通过 `assertNever` 自动定位需补齐的表现分支。
