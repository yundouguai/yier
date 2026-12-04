import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tablesDir = path.join(rootDir, 'tables');
const cfgDir = path.join(rootDir, 'src/game/config');

function parseCsv(filePath) {
  const raw = fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"' && raw[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\r') { /* ignore */ }
    else if (ch === '\n') {
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }
  if (rows.length < 2) throw new Error(`CSV 表缺少数据行: ${filePath}`);
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((cols, idx) => {
    if (cols.length !== headers.length) throw new Error(`${path.basename(filePath)} 第 ${idx + 2} 行列数不匹配`);
    const obj = {};
    for (let c = 0; c < headers.length; c++) obj[headers[c]] = cols[c].trim();
    return obj;
  });
}

const parseBool = (v, ctx) => { if (v === 'true') return true; if (v === 'false') return false; throw new Error(`${ctx}: 非法布尔值 "${v}"`); };
const parseNum = (v, ctx) => { const n = Number(v); if (!Number.isFinite(n)) throw new Error(`${ctx}: 非法数值 "${v}"`); return n; };
const parseJsonField = (v, ctx) => { try { return JSON.parse(v || '{}'); } catch (e) { throw new Error(`${ctx}: 非法 JSON (${e.message})`); } };

const t01 = parseCsv(path.join(tablesDir, 'T01_GlobalRules.csv'));
const globalRules = {};
for (const r of t01) {
  const ctx = `T01[${r.ruleKey}]`;
  globalRules[r.ruleKey] = r.valueType === 'number' ? parseNum(r.value, ctx) : r.valueType === 'boolean' ? parseBool(r.value, ctx) : r.value;
}

const t02 = parseCsv(path.join(tablesDir, 'T02_BoardLayout.csv'));
if (t02.length !== 52) throw new Error(`T02_BoardLayout 必须为 52 格`);
const boardLayout = t02.map((r) => ({
  ringIdx: parseNum(r.ringIdx, 'T02.ringIdx'),
  quadrant: parseNum(r.quadrant, 'T02.quadrant'),
  tileType: r.tileType,
  colorOwner: parseNum(r.colorOwner, 'T02.colorOwner'),
  canSpawnLantern: parseBool(r.canSpawnLantern, 'T02.canSpawnLantern'),
  canPlaceHoney: parseBool(r.canPlaceHoney, 'T02.canPlaceHoney'),
}));

const t04 = parseCsv(path.join(tablesDir, 'T04_Items.csv'));
const validItemIds = new Set();
const items = t04.map((r) => {
  validItemIds.add(r.itemId);
  return {
    itemId: r.itemId, name: r.name, category: r.category, consumeTiming: r.consumeTiming,
    cancelable: parseBool(r.cancelable, `T04[${r.itemId}].cancelable`),
    targetMinPos: parseNum(r.targetMinPos, `T04[${r.itemId}].targetMinPos`),
    targetMaxPos: parseNum(r.targetMaxPos, `T04[${r.itemId}].targetMaxPos`),
    effectOp: r.effectOp, params: parseJsonField(r.paramsJson, `T04[${r.itemId}].paramsJson`), desc: r.desc,
  };
});

const t03 = parseCsv(path.join(tablesDir, 'T03_CharactersTalents.csv'));
const characters = t03.map((r) => ({
  charId: r.charId, name: r.name, species: r.species, talentId: r.talentId, talentName: r.talentName,
  shortDesc: r.shortDesc, initialCharges: parseNum(r.initialCharges, `T03[${r.charId}].initialCharges`),
  triggerHook: r.triggerHook, effectOp: r.effectOp, params: parseJsonField(r.paramsJson, `T03[${r.charId}].paramsJson`),
}));

const t05 = parseCsv(path.join(tablesDir, 'T05_DropWeights.csv'));
const dropWeights = { gift: {}, shop: {} };
const shopGuaranteeByStage = {};
for (const r of t05) {
  if (r.poolType !== 'gift' && r.poolType !== 'shop') throw new Error(`T05 非法 poolType: ${r.poolType}`);
  const w = {
    sixDie: parseNum(r.sixDie, `T05[${r.poolType}:${r.stage}].sixDie`),
    twinDice: parseNum(r.twinDice, `T05[${r.poolType}:${r.stage}].twinDice`),
    refuel: parseNum(r.refuel, `T05[${r.poolType}:${r.stage}].refuel`),
    shield: parseNum(r.shield, `T05[${r.poolType}:${r.stage}].shield`),
    missile: parseNum(r.missile, `T05[${r.poolType}:${r.stage}].missile`),
  };
  if (Object.values(w).reduce((a, b) => a + b, 0) <= 0) throw new Error(`T05[${r.poolType}:${r.stage}] 权重之和必须大于 0`);
  dropWeights[r.poolType][r.stage] = w;
  if (r.guaranteeItem) {
    if (!validItemIds.has(r.guaranteeItem)) throw new Error(`T05 guaranteeItem 外键不存在: ${r.guaranteeItem}`);
    if (r.poolType === 'shop') shopGuaranteeByStage[r.stage] = r.guaranteeItem;
  }
}

const t06 = parseCsv(path.join(tablesDir, 'T06_LanternEvents.csv'));
const lanternEvents = t06.map((r) => ({
  eventId: r.eventId, name: r.name, theme: r.theme, kind: r.kind,
  weight: parseNum(r.weight, `T06[${r.eventId}].weight`),
  durationRounds: parseNum(r.durationRounds, `T06[${r.eventId}].durationRounds`),
  exclusiveGroup: r.exclusiveGroup || null, shortDesc: r.shortDesc,
}));

const t07 = parseCsv(path.join(tablesDir, 'T07_AiPersonalities.csv'));
const aiPersonalities = t07.map((r) => {
  const prio = r.shopPriorityOrder.split('|').map((s) => s.trim()).filter(Boolean);
  for (const item of prio) {
    if (!validItemIds.has(item)) throw new Error(`T07[${r.personalityId}] 外键不存在: ${item}`);
  }
  return { personalityId: r.personalityId, name: r.name, shopPriorityOrder: prio, desc: r.desc };
});

const t08 = parseCsv(path.join(tablesDir, 'T08_Localization_Sfx.csv'));
const localizationSfx = t08.map((r) => ({ key: r.key, zhCN: r.zhCN, sfxId: r.sfxId, cocosAssetPath: r.cocosAssetPath }));

const payload = {
  schemaVersion: 1,
  globalRules,
  stageRoundBudgets: [
    globalRules.stage0RoundBudget,
    globalRules.stage1RoundBudget,
    globalRules.stage2RoundBudget,
    globalRules.stage3RoundBudget,
  ],
  stageCumTargets: [
    globalRules.stage0RoundBudget,
    globalRules.stage0RoundBudget + globalRules.stage1RoundBudget,
    globalRules.stage0RoundBudget + globalRules.stage1RoundBudget + globalRules.stage2RoundBudget,
    globalRules.stage0RoundBudget + globalRules.stage1RoundBudget + globalRules.stage2RoundBudget + globalRules.stage3RoundBudget,
  ],
  exclusiveGlobalEvents: lanternEvents.filter((e) => e.exclusiveGroup === 'step_global').map((e) => e.eventId),
  boardLayout, characters, items, dropWeights, shopGuaranteeByStage, lanternEvents, aiPersonalities, localizationSfx,
};

const configHash = crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 12);
const bundle = { configHash, ...payload };

fs.writeFileSync(path.join(cfgDir, 'game-tables.bundle.json'), JSON.stringify(bundle, null, 2) + '\n', 'utf-8');

const itemsJsonPath = path.join(cfgDir, 'items.json');
const existingItems = JSON.parse(fs.readFileSync(itemsJsonPath, 'utf-8'));
existingItems.GIFT_QUEST_ITEM_WEIGHTS = dropWeights.gift;
existingItems.SHOP_ITEM_WEIGHTS = dropWeights.shop;
fs.writeFileSync(itemsJsonPath, JSON.stringify(existingItems, null, 2) + '\n', 'utf-8');

const boardJsonPath = path.join(cfgDir, 'board.json');
const existingBoard = JSON.parse(fs.readFileSync(boardJsonPath, 'utf-8'));
existingBoard.HOME_END = globalRules.homeEnd;
existingBoard.FLIGHT_FROM = globalRules.flightFrom;
existingBoard.FLIGHT_STEP = globalRules.flightStep;
fs.writeFileSync(boardJsonPath, JSON.stringify(existingBoard, null, 2) + '\n', 'utf-8');

const generatedTs = `/* eslint-disable */
// 本文件由 yier/scripts/compile-tables.mjs 从 tables/T01..T08.csv 自动编译生成，请勿手工修改。
export const CONFIG_HASH = '${configHash}' as const;

export const GAME_TABLES = ${JSON.stringify(bundle, null, 2)} as const;

export type GameTablesBundle = typeof GAME_TABLES;
`;
fs.writeFileSync(path.join(cfgDir, 'generated-tables.ts'), generatedTs, 'utf-8');
console.log(`✅ 策划表编译通过！configHash=${configHash}`);
