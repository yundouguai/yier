// 原型 -> Cocos Creator 3.8.8 一键单向同步脚本
// 用法: node scripts/sync-to-cocos.mjs <cocos项目根目录> [--init-skeleton]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const initSkeleton = args.includes('--init-skeleton');
const targetArg = args.find((a) => !a.startsWith('--'));

if (!targetArg) {
  console.error('用法: npm run sync:cocos -- <Cocos项目根目录> [--init-skeleton]');
  process.exit(1);
}

const targetRoot = path.resolve(targetArg);

// Step 1: 同步前强制执行 Cocos 3.8.8 核心边界校验
execFileSync(process.execPath, [path.join(rootDir, 'scripts/verify-cocos-core.mjs')], {
  stdio: 'inherit',
});

function copyDir(src, dst, filterFn = () => true) {
  fs.mkdirSync(dst, { recursive: true });
  let count = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      count += copyDir(s, d, filterFn);
    } else if (filterFn(entry.name)) {
      fs.copyFileSync(s, d);
      count += 1;
    }
  }
  return count;
}

// Step 2: 同步纯 TS 核心代码至 assets/scripts/core/
const coreCopied = copyDir(
  path.join(rootDir, 'src/game/core'),
  path.join(targetRoot, 'assets/scripts/core'),
  (name) => name.endsWith('.ts'),
);

// Step 3: 同步 JSON 配置至 assets/resources/config/（供 resources.load JsonAsset 热更加载）
const jsonCopied = copyDir(
  path.join(rootDir, 'src/game/config'),
  path.join(targetRoot, 'assets/resources/config'),
  (name) => name.endsWith('.json'),
);

// Step 4: 生成 Cocos 3.8.8 同步常量桥接文件 assets/scripts/config/generated-config.ts
const genCfgDir = path.join(targetRoot, 'assets/scripts/config');
fs.mkdirSync(genCfgDir, { recursive: true });
const boardJson = fs.readFileSync(path.join(rootDir, 'src/game/config/board.json'), 'utf-8').trim();
const charsJson = fs.readFileSync(path.join(rootDir, 'src/game/config/characters.json'), 'utf-8').trim();
const itemsJson = fs.readFileSync(path.join(rootDir, 'src/game/config/items.json'), 'utf-8').trim();
const lanternsJson = fs.readFileSync(path.join(rootDir, 'src/game/config/lanterns.json'), 'utf-8').trim();

const generatedTs = `/* eslint-disable */
// 本文件由 yier 原型 scripts/sync-to-cocos.mjs 自动生成，请勿手工修改。
// 如需热更配置，请在运行时用 resources.load('config/...', JsonAsset) 覆盖。

export const GENERATED_BOARD_CONFIG = ${boardJson} as const;
export const GENERATED_CHARACTERS_CONFIG = ${charsJson} as const;
export const GENERATED_ITEMS_CONFIG = ${itemsJson} as const;
export const GENERATED_LANTERNS_CONFIG = ${lanternsJson} as const;
`;
fs.writeFileSync(path.join(genCfgDir, 'generated-config.ts'), generatedTs, 'utf-8');

// Step 5: 可选初始化 Cocos 3.8.8 适配骨架
let skelCopied = 0;
if (initSkeleton) {
  skelCopied = copyDir(
    path.join(rootDir, 'cocos-skeleton/assets'),
    path.join(targetRoot, 'assets'),
  );
  const importMapSrc = path.join(rootDir, 'cocos-skeleton/import-map.json');
  const importMapDst = path.join(targetRoot, 'import-map.json');
  if (fs.existsSync(importMapSrc) && !fs.existsSync(importMapDst)) {
    fs.copyFileSync(importMapSrc, importMapDst);
  }
}

console.log(
  `✅ 同步完成 -> ${targetRoot}\n` +
    `   - core TS 模块: ${coreCopied} 个 -> assets/scripts/core/\n` +
    `   - JSON 配置表: ${jsonCopied} 份 -> assets/resources/config/\n` +
    `   - 同步桥接文件: assets/scripts/config/generated-config.ts\n` +
    (initSkeleton ? `   - 3.8.8 骨架文件: ${skelCopied} 个\n` : ''),
);
