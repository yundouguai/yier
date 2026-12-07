// 本地策划表热监听脚本：保存 tables/*.csv 即自动编译、同步三仓，并可选触发后端热更接口
// 用法: npm run tables:watch -- --backend ../yier-bubu-backend --cocos ../yier-bubu-cocos [--reload-url http://127.0.0.1:3100/internal/config/reload]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tablesDir = path.join(rootDir, 'tables');
const args = process.argv.slice(2);
const getArg = (flag) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
};

const backendArg = getArg('--backend');
const cocosArg = getArg('--cocos');
const reloadUrl = getArg('--reload-url');
const reloadToken = getArg('--reload-token') || process.env.METRICS_TOKEN || '';

async function syncOnce() {
  const syncArgs = [path.join(rootDir, 'scripts/sync-tables-all.mjs')];
  if (backendArg) syncArgs.push('--backend', backendArg);
  if (cocosArg) syncArgs.push('--cocos', cocosArg);
  try {
    execFileSync(process.execPath, syncArgs, { stdio: 'inherit' });
    if (reloadUrl) {
      const headers = reloadToken ? { Authorization: `Bearer ${reloadToken}` } : {};
      const res = await fetch(reloadUrl, { method: 'POST', headers });
      console.log(`🔄 后端热更响应 (${res.status}):`, await res.text());
    }
  } catch (err) {
    console.error('❌ 自动同步失败（已保留旧配置）:', err.message || err);
  }
}

console.log(`👀 正在监听策划表目录: ${tablesDir}（在 Excel/WPS 中保存 CSV 即自动同步）`);
let timer = null;
fs.watch(tablesDir, (_, filename) => {
  if (!filename || !filename.endsWith('.csv')) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    console.log(`\n📝 检测到 ${filename} 变更，开始编译并同步...`);
    void syncOnce();
  }, 300);
});
