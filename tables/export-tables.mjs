#!/usr/bin/env node
/**
 * 策划表一键编译与导出脚本（位于 tables/ 目录）
 * 用法：
 *   node export-tables.mjs
 *   node export-tables.mjs --backend ../../yier-bubu-backend --cocos ../../yier-bubu-cocos
 *   node export-tables.mjs --reload-url http://127.0.0.1:3100/internal/config/reload
 *
 * 默认行为：
 *   1. 编译并强校验 tables/T01..T08.csv -> 更新原型 src/game/config/；
 *   2. 同步导出一份到 tables/dist/（方便直接查看或热更上传）；
 *   3. 自动检测同级目录 ../yier-bubu-backend 与 ../yier-bubu-cocos，若存在则自动同步；
 *   4. 若传入 --reload-url，则自动调用后端热更接口立即生效。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const tablesDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(tablesDir, '..');
const args = process.argv.slice(2);

const getArg = (flag) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
};

const defaultBackend = path.resolve(repoRoot, '../yier-bubu-backend');
const defaultCocos = path.resolve(repoRoot, '../yier-bubu-cocos');

const backendArg = getArg('--backend') || (fs.existsSync(defaultBackend) ? defaultBackend : null);
const cocosArg = getArg('--cocos') || (fs.existsSync(defaultCocos) ? defaultCocos : null);
const reloadUrl = getArg('--reload-url');
const reloadToken = getArg('--reload-token') || process.env.METRICS_TOKEN || '';

// 1. 编译并同步到已检测到的后端 / Cocos 目录
const syncArgs = [path.join(repoRoot, 'scripts/sync-tables-all.mjs')];
if (backendArg) syncArgs.push('--backend', backendArg);
if (cocosArg) syncArgs.push('--cocos', cocosArg);

execFileSync(process.execPath, syncArgs, { stdio: 'inherit' });

// 2. 同时导出一份到 tables/dist/ 便于快速取用或上传热更
const distDir = path.join(tablesDir, 'dist');
fs.mkdirSync(distDir, { recursive: true });
const bundleSrc = path.join(repoRoot, 'src/game/config/game-tables.bundle.json');
const tsSrc = path.join(repoRoot, 'src/game/config/generated-tables.ts');
fs.copyFileSync(bundleSrc, path.join(distDir, 'game-tables.bundle.json'));
fs.copyFileSync(tsSrc, path.join(distDir, 'generated-tables.ts'));

const bundle = JSON.parse(fs.readFileSync(bundleSrc, 'utf-8'));
console.log(`📦 已导出副本至: ${distDir} (configHash=${bundle.configHash})`);

// 3. 可选触发后端热更新
if (reloadUrl) {
  const headers = reloadToken ? { Authorization: `Bearer ${reloadToken}` } : {};
  const res = await fetch(reloadUrl, { method: 'POST', headers });
  console.log(`🔄 后端热更响应 (${res.status}):`, await res.text());
}
