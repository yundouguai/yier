import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const getArg = (flag) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? path.resolve(args[idx + 1]) : null;
};

const backendDir = getArg('--backend');
const cocosDir = getArg('--cocos');

execFileSync(process.execPath, [path.join(rootDir, 'scripts/compile-tables.mjs')], { stdio: 'inherit' });

const bundleSrc = path.join(rootDir, 'src/game/config/game-tables.bundle.json');
const tsSrc = path.join(rootDir, 'src/game/config/generated-tables.ts');
const bundle = JSON.parse(fs.readFileSync(bundleSrc, 'utf-8'));

if (backendDir) {
  const dst = path.join(backendDir, 'packages/game-config');
  fs.mkdirSync(dst, { recursive: true });
  fs.copyFileSync(bundleSrc, path.join(dst, 'game-tables.bundle.json'));
  fs.copyFileSync(tsSrc, path.join(dst, 'generated-tables.ts'));
  console.log(`✅ 已同步至后端 -> ${dst} (configHash=${bundle.configHash})`);
}

if (cocosDir) {
  const resDst = path.join(cocosDir, 'assets/resources/config');
  const tsDst = path.join(cocosDir, 'assets/scripts/shared/game-config');
  fs.mkdirSync(resDst, { recursive: true });
  fs.mkdirSync(tsDst, { recursive: true });
  fs.copyFileSync(bundleSrc, path.join(resDst, 'game-tables.bundle.json'));
  fs.copyFileSync(tsSrc, path.join(tsDst, 'generated-tables.ts'));
  console.log(`✅ 已同步至 Cocos 3.8.8 -> ${cocosDir} (configHash=${bundle.configHash})`);
}
