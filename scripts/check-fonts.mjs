#!/usr/bin/env node
/**
 * 商业免费字体白名单门禁检查脚本 (Font Whitelist Gatekeeper)
 * 仅允许使用以下 3 档可免费商用且已本地化部署的字体：
 *   1. 数字/强调：Smiley Sans Oblique (得意黑，OFL 1.1, @chinese-fonts/dyh)
 *   2. 正文/UI：MiSans VF (MiSans，小米免费商用授权, misans)
 *   3. 书法场景：LXGW WenKai (霞鹜文楷，OFL 1.1, lxgw-wenkai-webfont)
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

const ALLOWED_FONT_FAMILIES = new Set([
  'Smiley Sans Oblique',
  'MiSans VF',
  'LXGW WenKai',
]);

const ALLOWED_GENERICS = new Set([
  'sans-serif',
  'serif',
  'inherit',
  'initial',
  'unset',
]);

const REQUIRED_PACKAGES = [
  '@chinese-fonts/dyh',
  'misans',
  'lxgw-wenkai-webfont',
];

const REQUIRED_MAIN_IMPORTS = [
  '@chinese-fonts/dyh/dist/SmileySans-Oblique/result.css',
  'misans/lib/Normal/MiSansVF.min.css',
  'lxgw-wenkai-webfont/lxgwwenkai-regular.css',
  'lxgw-wenkai-webfont/lxgwwenkai-bold.css',
];

const BANNED_FONT_PATTERNS = [
  /PingFang\s*SC/i,
  /Microsoft\s*YaHei/i,
  /STKaiti/i,
  /\bKaiTi\b/i,
  /Songti\s*SC/i,
  /\bSTSong\b/i,
  /\bSimSun\b/i,
  /\bSimHei\b/i,
  /\bFangSong\b/i,
  /Hiragino/i,
  /Heiti\s*SC/i,
  /Source\s*Han/i,
  /Noto\s*(Sans|Serif)/i,
  /AlibabaPuHuiTi/i,
  /\bInter\b/,
  /\bNunito\b/i,
  /\bRoboto\b/i,
  /\bHelvetica\b/i,
  /\bArial\b/i,
  /\bGeorgia\b/i,
  /Times\s*New\s*Roman/i,
  /Segoe\s*UI/i,
  /SF\s*Pro/i,
  /\bsystem-ui\b/i,
  /-apple-system/i,
  /BlinkMacSystemFont/i,
  /\bui-sans-serif\b/i,
  /\bui-serif\b/i,
  /\bui-monospace\b/i,
];

const EXTERNAL_FONT_CDN_PATTERNS = [
  /fonts\.googleapis\.com/i,
  /fonts\.gstatic\.com/i,
  /use\.typekit\.net/i,
  /fonts\.bunny\.net/i,
  /at\.alicdn\.com/i,
];

const violations = [];
let checkedFilesCount = 0;
let verifiedDeclarationsCount = 0;

function addViolation(fileRel, lineNum, rule, detail) {
  violations.push({ file: fileRel, line: lineNum, rule, detail });
}

function validateFontFamilyList(rawList, fileRel, lineNum, contextLabel) {
  const cleaned = rawList.trim();
  if (!cleaned) {
    addViolation(fileRel, lineNum, contextLabel, 'Empty font-family declaration.');
    return;
  }

  const tokens = cleaned
    .split(',')
    .map((part) => part.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);

  if (tokens.length === 0) {
    addViolation(fileRel, lineNum, contextLabel, `Invalid font-family value: ${cleaned}`);
    return;
  }

  for (const token of tokens) {
    if (!ALLOWED_FONT_FAMILIES.has(token) && !ALLOWED_GENERICS.has(token)) {
      addViolation(
        fileRel,
        lineNum,
        contextLabel,
        `Non-whitelisted font family "${token}" in "${cleaned}"`,
      );
      return;
    }
  }
  verifiedDeclarationsCount += 1;
}

function collectFiles(dirAbs, exts) {
  const out = [];
  if (!fs.existsSync(dirAbs)) return out;
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const full = path.join(dirAbs, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      out.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function isCommentLine(trimmed) {
  return (
    trimmed.startsWith('//') ||
    trimmed.startsWith('/*') ||
    trimmed.startsWith('*') ||
    trimmed.startsWith('<!--')
  );
}

// 1. Check package.json dependencies
{
  const pkgPath = path.join(ROOT, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  for (const reqPkg of REQUIRED_PACKAGES) {
    if (!allDeps[reqPkg]) {
      addViolation('package.json', 1, 'font-package', `Missing required commercial-free font package "${reqPkg}".`);
    }
  }
}

// 2. Check src/main.tsx self-hosted CSS imports
{
  const mainPath = path.join(ROOT, 'src/main.tsx');
  const mainContent = fs.readFileSync(mainPath, 'utf8');
  for (const imp of REQUIRED_MAIN_IMPORTS) {
    if (!mainContent.includes(imp)) {
      addViolation('src/main.tsx', 1, 'font-import', `Missing self-hosted font CSS import "${imp}".`);
    }
  }
}

// 3. Check src/index.css @theme font tokens
{
  const cssPath = path.join(ROOT, 'src/index.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');
  for (const token of ['--font-sans', '--font-mono', '--font-serif', '--font-display', '--font-calligraphy']) {
    const m = cssContent.match(new RegExp(`${token}\\s*:\\s*([^;]+);`));
    if (!m) {
      addViolation('src/index.css', 1, 'tailwind-theme', `Missing required @theme font token "${token}".`);
    }
  }
}

// 4. Scan index.html and src/**/*.{ts,tsx,css}
const targetFiles = [
  path.join(ROOT, 'index.html'),
  ...collectFiles(path.join(ROOT, 'src'), ['.ts', '.tsx', '.css']),
];

for (const absFile of targetFiles) {
  checkedFilesCount += 1;
  const rel = path.relative(ROOT, absFile).replace(/\\/g, '/');
  const content = fs.readFileSync(absFile, 'utf8');
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const trimmed = line.trim();

    // External font CDN check
    for (const cdnRe of EXTERNAL_FONT_CDN_PATTERNS) {
      if (cdnRe.test(line)) {
        addViolation(rel, lineNum, 'external-cdn', `External font CDN URL is forbidden: ${trimmed}`);
      }
    }

    if (isCommentLine(trimmed)) return;

    // Strip trailing // comments on code lines for banned pattern checks
    const codeOnly = line.replace(/\/\/.*$/, '');

    // CSS font-family / Tailwind @theme --font-* declarations
    if (rel.endsWith('.css') || rel.endsWith('.html')) {
      const cssFontMatch = codeOnly.match(/(?:font-family|--font-(?:sans|serif|mono|display|calligraphy))\s*:\s*([^;]+);/);
      if (cssFontMatch) {
        validateFontFamilyList(cssFontMatch[1], rel, lineNum, 'css-font-family');
      }
    }

    // JS/TS style.fontFamily = '...' or fontFamily: '...'
    if (rel.endsWith('.ts') || rel.endsWith('.tsx')) {
      const styleAssignMatch = codeOnly.match(/fontFamily\s*[:=]\s*['"`]([^'"`]+)['"`]/);
      if (styleAssignMatch) {
        validateFontFamilyList(styleAssignMatch[1], rel, lineNum, 'js-font-family');
      }

      // JSX fontFamily="..."
      const jsxAttrMatch = codeOnly.match(/fontFamily\s*=\s*"([^"]+)"/);
      if (jsxAttrMatch) {
        validateFontFamilyList(jsxAttrMatch[1], rel, lineNum, 'jsx-font-family');
      }

      // Direct Canvas ctx.font = '...' (must use canvasFont() or whitelisted families)
      const canvasFontMatch = codeOnly.match(/\.font\s*=\s*(['"`])([^'"`]+)\1/);
      if (canvasFontMatch) {
        const fontValue = canvasFontMatch[2];
        const pxSplit = fontValue.match(/\d+(?:\.\d+)?px\s+(.+)$/);
        if (pxSplit) {
          validateFontFamilyList(pxSplit[1], rel, lineNum, 'canvas-font');
        } else {
          addViolation(rel, lineNum, 'canvas-font', `Unrecognized raw canvas font string "${fontValue}". Use canvasFont().`);
        }
      }

      // Tailwind arbitrary font-[...] utility
      const twArbitraryFont = codeOnly.match(/font-\[([^\]]+)\]/);
      if (twArbitraryFont) {
        const inner = twArbitraryFont[1].replace(/_/g, ' ');
        // Only treat as font-family if it isn't a font-weight or font-size like font-[700] or font-[12px]
        if (!/^\d+(px|rem|em|%)?$/.test(inner.trim())) {
          validateFontFamilyList(inner, rel, lineNum, 'tailwind-arbitrary-font');
        }
      }
    }

    // Explicit banned font name scan across all non-comment code lines (excluding fonts.ts itself)
    if (rel !== 'src/game/fonts.ts') {
      for (const bannedRe of BANNED_FONT_PATTERNS) {
        if (bannedRe.test(codeOnly)) {
          addViolation(rel, lineNum, 'banned-font-token', `Forbidden non-whitelisted font reference matched (${bannedRe}): ${trimmed}`);
        }
      }
    }
  });
}

if (violations.length > 0) {
  console.error(`\n[font-gatekeeper] FAILED with ${violations.length} violation(s):\n`);
  for (const v of violations) {
    console.error(`  - ${v.file}:${v.line} [${v.rule}] ${v.detail}`);
  }
  console.error('\nAllowed commercial-free font families:', [...ALLOWED_FONT_FAMILIES].join(', '));
  process.exit(1);
}

console.log(
  `[font-gatekeeper] PASS — checked ${checkedFilesCount} files, verified ${verifiedDeclarationsCount} font declarations against commercial-free whitelist (${[...ALLOWED_FONT_FAMILIES].join(' | ')}).`,
);
