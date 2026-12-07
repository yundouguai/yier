// Cocos Creator 3.8.8 共享核心边界校验脚本
// 用法: node scripts/verify-cocos-core.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const coreDir = path.join(rootDir, 'src/game/core');
const cfgDir = path.join(rootDir, 'src/game/config');

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '');
}

const FORBIDDEN = [
  { re: /\bTHREE\b|from\s+['"]three['"]/, label: 'Three.js 依赖' },
  { re: /\b(window|document|HTMLElement|HTMLCanvasElement|localStorage|AudioContext)\b/, label: '浏览器 DOM/WebAudio API' },
  { re: /\bconst\s+enum\b/, label: 'const enum（Cocos 3.8 isolatedModules 禁止）' },
  { re: /\bexport\s*=/, label: 'export =（Cocos 3.8 禁止）' },
  { re: /from\s+['"][^'"]+\.ts['"]/, label: '导入路径携带 .ts 后缀（Cocos 3.8 禁止）' },
  { re: /from\s+['"]node:/, label: 'Node 内置模块（Cocos 3.8 不支持）' },
  { re: /from\s+['"]\.\.\//, label: '禁止越界导入 core/ 外部目录（会导致 Cocos 同步后断链）' },
];

const errors = [];

// 1. 校验 src/game/core/*.ts 零引擎耦合与 Cocos 3.8.8 语法红线
const coreFiles = fs.readdirSync(coreDir).filter((f) => f.endsWith('.ts')).sort();
for (const fn of coreFiles) {
  const fp = path.join(coreDir, fn);
  const raw = fs.readFileSync(fp, 'utf-8');
  const code = stripComments(raw);

  for (const rule of FORBIDDEN) {
    const m = code.match(rule.re);
    if (m) {
      errors.push(`[core/${fn}] 违反 Cocos 3.8.8 红线 (${rule.label}): ${m[0]}`);
    }
  }

  // 检查相对导入均存在对应文件
  for (const m of raw.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
    const spec = m[1];
    const base = path.resolve(path.dirname(fp), spec);
    const candidates = [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')];
    if (!candidates.some((c) => fs.existsSync(c) && fs.statSync(c).isFile())) {
      errors.push(`[core/${fn}] 无法解析相对导入: ${spec}`);
    }
  }
}

// 2. 校验 src/game/config/*.json 格式完整
const jsonFiles = fs.readdirSync(cfgDir).filter((f) => f.endsWith('.json')).sort();
for (const fn of jsonFiles) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(cfgDir, fn), 'utf-8'));
    if (!data || typeof data !== 'object') {
      errors.push(`[config/${fn}] 根节点必须为 JSON 对象`);
    }
  } catch (e) {
    errors.push(`[config/${fn}] JSON 解析失败: ${e.message}`);
  }
}

if (errors.length > 0) {
  console.error('❌ Cocos Creator 3.8.8 核心边界校验失败：');
  for (const e of errors) console.error('  -', e);
  process.exit(1);
}

console.log(`✅ Cocos Creator 3.8.8 核心边界校验通过：${coreFiles.length} 个 core 模块 + ${jsonFiles.length} 份 JSON 配置。`);
