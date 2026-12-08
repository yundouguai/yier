import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCE = path.join(ROOT, 'src/game/cosmetics-config/catalog.json');
export const OUTPUT = path.join(ROOT, 'src/game/cosmetics-config/generated');
const slots = ['hat', 'clothes', 'pants', 'glasses', 'bag', 'handheld'];
const characters = { yier: ['yier', 'caomei', 'xiangyu'], bubu: ['bubu', 'mocha', 'haiyan'] };
characters.universal = [...characters.yier, ...characters.bubu];
const variants = ['original', 'plush'];
const channels = ['MATCH_RANK', 'BOSS_PICKUP', 'AD', 'NEW_PLAYER', 'ACHIEVEMENT', 'REDEEM_CODE', 'HELP', 'OPERATIONS'];
const fail = (message) => { throw new Error(message); };
const assert = (condition, message) => { if (!condition) fail(message); };
const object = (value, context) => assert(value && typeof value === 'object' && !Array.isArray(value), `${context}: expected object`);
const text = (value, context) => assert(typeof value === 'string' && value.trim().length > 0, `${context}: expected nonempty string`);
const identifier = (value, context) => assert(typeof value === 'string' && value.length >= 1 && value.length <= 100 && /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(value), `${context}: invalid ID`);
const strict = (value, keys, context) => { object(value, context); for (const key of Object.keys(value)) assert(keys.includes(key), `${context}: unknown field ${key}`); };
const enumValue = (value, values, context) => assert(values.includes(value), `${context}: invalid value ${value}`);
function list(value, values, context, nonempty = true) {
  assert(Array.isArray(value) && (!nonempty || value.length > 0), `${context}: expected ${nonempty ? 'nonempty ' : ''}array`);
  assert(new Set(value).size === value.length, `${context}: duplicates`);
  for (const entry of value) enumValue(entry, values, context);
}
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
const hash = value => crypto.createHash('sha256').update(canonical(value)).digest('hex');

/** Configuration validation does not certify meshes, transport bytes or visual fidelity. */
export function compileCatalog(source, { production = false } = {}) {
  strict(source, ['directory', 'assetManifests'], 'source');
  strict(source.directory, ['contractVersion', 'schemaVersion', 'catalogVersion', 'resourceManifestVersion', 'environment', 'features', 'items'], 'directory');
  const directory = structuredClone(source.directory);
  assert(!('configHash' in directory), 'configHash is generated, never editable');
  assert(directory.contractVersion === 1 && directory.schemaVersion === 1, 'unsupported contract/schema version');
  identifier(directory.catalogVersion, 'catalogVersion'); identifier(directory.resourceManifestVersion, 'resourceManifestVersion');
  enumValue(directory.environment, ['development', 'production'], 'environment');
  if (production) assert(directory.environment === 'production', 'production requires a production directory');
  strict(directory.features, ['cosmetics', 'bossPickup', 'rewardedHelp', 'lowEndFallback'], 'features');
  for (const key of ['cosmetics', 'bossPickup', 'rewardedHelp', 'lowEndFallback']) assert(typeof directory.features[key] === 'boolean', `features.${key}: expected boolean`);
  assert(directory.features.rewardedHelp === false, 'rewardedHelp remains disabled pending platform approval');
  assert(Array.isArray(directory.items) && directory.items.length > 0, 'items: expected nonempty array');
  assert(Array.isArray(source.assetManifests), 'assetManifests: expected array');
  const manifests = new Map();
  for (const manifest of source.assetManifests) {
    object(manifest, 'assetManifest'); identifier(manifest.assetManifestId, 'assetManifestId');
    assert(!manifests.has(manifest.assetManifestId), `duplicate manifest ${manifest.assetManifestId}`);
    identifier(manifest.geometryId, 'manifest.geometryId');
    if (manifest.chromaId !== undefined) identifier(manifest.chromaId, 'manifest.chromaId');
    assert(manifest.budgetStatus === 'unverified', 'P0 cannot certify build budgets; budgetStatus must be unverified');
    assert(manifest.visualStatus === 'pending', 'P0 visualStatus must remain pending');
    assert(Array.isArray(manifest.adaptations), 'manifest.adaptations: expected array');
    const adaptations = new Set();
    for (const adaptation of manifest.adaptations) {
      enumValue(adaptation.bodyType, ['yier', 'bubu'], 'adaptation.bodyType');
      enumValue(adaptation.variant, variants, 'adaptation.variant');
      const key = `${adaptation.bodyType}:${adaptation.variant}`;
      assert(!adaptations.has(key), `duplicate adaptation ${key}`); adaptations.add(key);
      assert(adaptation.status === 'pending', 'P0 adaptation must remain pending');
    }
    manifests.set(manifest.assetManifestId, manifest);
  }
  const items = new Map();
  for (const item of directory.items) {
    strict(item, ['itemId', 'name', 'kind', 'scope', 'rarity', 'status', 'characters', 'variants', 'occupiedSlots', 'slot', 'members', 'requiredFragments', 'wishEligible', 'channels', 'geometryId', 'chromaId', 'assetManifestId', 'testFixture', 'themeId', 'cpThemeId', 'materialSeries', 'footprintId', 'styleActionId', 'availabilityStartsAt', 'availabilityEndsAt', 'minResourceCapabilityVersion'], 'item');
    identifier(item.itemId, 'itemId'); text(item.name, `${item.itemId}.name`); assert(item.name.length <= 100, `${item.itemId}: name too long`);
    for (const field of ['themeId', 'cpThemeId', 'footprintId', 'styleActionId']) if (item[field] !== undefined) identifier(item[field], `${item.itemId}.${field}`);
    if (item.materialSeries !== undefined) enumValue(item.materialSeries, ['standard', 'plush', 'jelly', 'glow'], `${item.itemId}.materialSeries`);
    for (const field of ['availabilityStartsAt', 'availabilityEndsAt']) if (item[field] != null) assert(Number.isInteger(item[field]) && item[field] >= 0 && item[field] <= 8640000000000000 - 28800000, `${item.itemId}.${field}: invalid timestamp`);
    if (item.availabilityStartsAt != null && item.availabilityEndsAt != null) assert(item.availabilityStartsAt < item.availabilityEndsAt, `${item.itemId}: invalid acquisition window`);
    if (item.minResourceCapabilityVersion !== undefined) assert(Number.isInteger(item.minResourceCapabilityVersion) && item.minResourceCapabilityVersion >= 0, `${item.itemId}: invalid capability version`);
    assert(!items.has(item.itemId), `duplicate item ${item.itemId}`); items.set(item.itemId, item);
    enumValue(item.kind, ['part', 'set', 'onepiece'], `${item.itemId}.kind`);
    enumValue(item.scope, Object.keys(characters), `${item.itemId}.scope`);
    enumValue(item.rarity, ['common', 'fine', 'rare', 'collector'], `${item.itemId}.rarity`);
    enumValue(item.status, ['draft', 'available', 'acquisition-stopped', 'resource-fault'], `${item.itemId}.status`);
    list(item.characters, characters[item.scope], `${item.itemId}.characters`);
    assert(item.characters.length === characters[item.scope].length, `${item.itemId}: scope must cover all associated characters`);
    list(item.variants, variants, `${item.itemId}.variants`);
    assert(item.variants.length === 2, `${item.itemId}: original and plush adaptations required`);
    list(item.occupiedSlots, slots, `${item.itemId}.occupiedSlots`);
    list(item.channels, channels, `${item.itemId}.channels`, false);
    assert([4, 5, 6].includes(item.requiredFragments), `${item.itemId}: fragments must be 4/5/6`);
    if (item.kind !== 'part') assert(item.requiredFragments === 6, `${item.itemId}: set/onepiece requires 6 fragments`);
    if (item.kind === 'part') {
      const main = ['hat', 'clothes', 'pants'].includes(item.slot);
      if (main) assert(item.requiredFragments === (['common', 'fine'].includes(item.rarity) ? 5 : 6), `${item.itemId}: main part fragment threshold mismatch`);
      else assert(item.requiredFragments !== 5, `${item.itemId}: accessory requires 4 or 6 fragments`);
    }
    assert(typeof item.wishEligible === 'boolean', `${item.itemId}.wishEligible: expected boolean`);
    if (item.testFixture !== undefined) assert(typeof item.testFixture === 'boolean', `${item.itemId}.testFixture: expected boolean`);
    if (directory.environment === 'production' || production) assert(item.testFixture !== true, `${item.itemId}: test fixture prohibited in production`);
    if (item.testFixture) assert(item.status === 'draft', `${item.itemId}: fixture cannot be published`);
    // Only regular products open the shared wish route. Limited-only sources cannot bypass it.
    if (item.wishEligible) {
      for (const channel of ['MATCH_RANK', 'AD', 'REDEEM_CODE', 'HELP']) assert(item.channels.includes(channel), `${item.itemId}: wish missing regular route ${channel}`);
    }
    if (item.kind === 'part') {
      enumValue(item.slot, slots, `${item.itemId}.slot`);
      assert(item.occupiedSlots.length === 1 && item.occupiedSlots[0] === item.slot, `${item.itemId}: part occupiedSlots must equal slot`);
    } else assert(!('slot' in item), `${item.itemId}: only part has slot`);
    if (item.kind === 'set') assert(Array.isArray(item.members) && item.members.length > 0, `${item.itemId}: empty set members`);
    else assert(!('members' in item), `${item.itemId}: only set has members`);
    if (item.kind === 'onepiece') assert(item.occupiedSlots.length >= 2, `${item.itemId}: onepiece must occupy multiple slots`);
    identifier(item.geometryId, `${item.itemId}.geometryId`); identifier(item.assetManifestId, `${item.itemId}.assetManifestId`);
    if (item.chromaId !== undefined) identifier(item.chromaId, `${item.itemId}.chromaId`);
    const manifest = manifests.get(item.assetManifestId);
    assert(manifest, `${item.itemId}: missing asset manifest`);
    assert(manifest.geometryId === item.geometryId && manifest.chromaId === item.chromaId, `${item.itemId}: manifest geometry/chroma mismatch`);
    for (const character of item.characters) for (const variant of item.variants) {
      const bodyType = characters.yier.includes(character) ? 'yier' : 'bubu';
      assert(manifest.adaptations.some(a => a.bodyType === bodyType && a.variant === variant), `${item.itemId}: missing adaptation ${bodyType}/${variant}`);
    }
    assert(item.status !== 'available', `${item.itemId}: available requires a real build-budget and V1-V4 release gate (not implemented in P0)`);
  }
  const setMembers = {}; const memberSets = {}; const memberSignatures = new Set();
  for (const item of directory.items.filter(item => item.kind === 'set')) {
    assert(new Set(item.members).size === item.members.length, `${item.itemId}: duplicate set members`);
    const signature = canonical([...item.members].sort());
    assert(!memberSignatures.has(signature), `${item.itemId}: duplicate member collection`); memberSignatures.add(signature);
    const occupied = new Set();
    for (const id of item.members) {
      identifier(id, `${item.itemId}.member`);
      const member = items.get(id); assert(member && member.kind !== 'set', `${item.itemId}: missing or nested member ${id}`);
      assert(item.characters.every(c => member.characters.includes(c)) && item.variants.every(v => member.variants.includes(v)), `${item.itemId}: member adaptation does not cover set`);
      for (const slot of member.occupiedSlots) { assert(!occupied.has(slot), `${item.itemId}: conflicting member slot ${slot}`); occupied.add(slot); }
      (memberSets[id] ||= []).push(item.itemId);
    }
    assert(canonical([...occupied].sort()) === canonical([...item.occupiedSlots].sort()), `${item.itemId}: set slots must equal member union`);
    setMembers[item.itemId] = [...item.members];
  }
  const configHash = hash({ directory, assetManifests: source.assetManifests });
  const bundle = { ...directory, configHash };
  const relations = { configHash, setMembers, memberSets };
  const budgetReport = {
    configHash, status: 'unverified', reason: 'No real Cocos build/dependency/pass report or visual evidence supplied; configuration compilation is not asset acceptance.',
    limits: { materialsMin: 1, materialsMax: 2, atlasCount: 1, atlasWidth: 512, atlasHeight: 512, trianglesMax: 2500, coldDependencyBytesMax: 200000 },
    measurementScope: 'complete current body outfit / every legal mix; deduplicated cold-cache dependency closure including source atlas downloads, geometry, material parameters and per-item manifest',
    requiredEvidence: ['buildHash', 'bodyType', 'variant', 'outfitItemIds', 'dependencyEdges', 'files:path/sha256/bytes', 'coldClosureBytes', 'cachedIncrementBytes', 'actualTriangles', 'actualMaterialsAndPasses', 'atlasDimensions', 'decodedBytesAndMipmaps', 'slotUpperBoundsAndWorstSamples', 'scannerVersion'],
    visual: { V1: 'pending-no-reference-images', V2: 'pending', V3: 'pending', V4: 'pending' },
  };
  const json = value => JSON.stringify(value, null, 2) + '\n';
  return {
    'cosmetics.bundle.json': json(bundle),
    'cosmetics.relations.json': json(relations),
    'cosmetics.asset-manifests.json': json({ configHash, resourceManifestVersion: directory.resourceManifestVersion, assetManifests: source.assetManifests }),
    'cosmetics.budget-report.json': json(budgetReport),
    'generated-cosmetics.ts': `// Generated by scripts/compile-cosmetics.mjs; do not edit.\nexport const COSMETICS_CONFIG_HASH = '${configHash}' as const;\nexport const COSMETICS_DIRECTORY = ${JSON.stringify(bundle, null, 2)} as const;\nexport const COSMETICS_RELATIONS = ${JSON.stringify(relations, null, 2)} as const;\nexport type CosmeticsDirectoryData = typeof COSMETICS_DIRECTORY;\n`,
  };
}
export function checkFiles(directory, files) {
  for (const [name, content] of Object.entries(files)) assert(fs.existsSync(path.join(directory, name)) && fs.readFileSync(path.join(directory, name), 'utf8') === content, `stale or missing generated file: ${path.join(directory, name)}`);
}
export function writeFiles(directory, files) {
  fs.mkdirSync(directory, { recursive: true });
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(directory, name), content);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    assert(args.every(arg => ['--check', '--production'].includes(arg)), 'usage: node scripts/compile-cosmetics.mjs [--check] [--production]');
    const files = compileCatalog(JSON.parse(fs.readFileSync(SOURCE, 'utf8')), { production: args.includes('--production') });
    if (args.includes('--check')) checkFiles(OUTPUT, files); else writeFiles(OUTPUT, files);
    console.log(`cosmetics config ${args.includes('--check') ? 'checked' : 'compiled'}: ${JSON.parse(files['cosmetics.bundle.json']).configHash}; budget=unverified; V1-V4=pending`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
