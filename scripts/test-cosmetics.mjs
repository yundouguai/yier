import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { SOURCE, compileCatalog, checkFiles, writeFiles } from './compile-cosmetics.mjs';
import { runSync, syncPlan, mergeCosmeticsAttributes } from './sync-cosmetics.mjs';
function cleanupTemporary(directory) {
  const root = fs.realpathSync(os.tmpdir());
  const resolved = fs.realpathSync(directory);
  assert.equal(path.dirname(resolved), root, 'Cleanup must remain in the intended temporary parent');
  assert.match(path.basename(resolved), /^cosmetics-(p0|generated)-/);
  fs.rmSync(resolved, { recursive: true, force: true });
}
const source = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
const mutate = fn => { const copy = structuredClone(source); fn(copy); return copy; };
const compile = value => compileCatalog(value || source);
const first = data => data.directory.items[0];
const set = data => data.directory.items.find(item => item.kind === 'set');
const accessory = data => data.directory.items.find(item => item.slot === 'glasses');
function rejects(name, change, expected) {
  test(name, () => assert.throws(() => compile(mutate(change)), expected));
}

test('three scopes, independent Chroma items and pure deterministic relation generation', () => {
  const files = compile(); const bundle = JSON.parse(files['cosmetics.bundle.json']);
  assert.deepEqual(new Set(bundle.items.map(item => item.scope)), new Set(['yier','bubu','universal']));
  assert.equal(bundle.items.length, 18);
  assert.match(bundle.configHash, /^[a-f0-9]{64}$/);
  assert.ok(bundle.items.every(item => item.testFixture && item.status === 'draft'));
  const mint = bundle.items.find(item => item.itemId === 'test_universal_mint_hat');
  const coral = bundle.items.find(item => item.itemId === 'test_universal_coral_hat');
  assert.equal(mint.geometryId, coral.geometryId); assert.notEqual(mint.itemId, coral.itemId);
  const relations = JSON.parse(files['cosmetics.relations.json']);
  assert.deepEqual(relations.memberSets[mint.itemId], ['test_universal_mint_set']);
  assert.equal(relations.setMembers.test_universal_mint_set.length, 3);
  assert.deepEqual(compile(), files);
  assert.equal(JSON.parse(files['cosmetics.budget-report.json']).status, 'unverified');
  assert.equal(JSON.parse(files['cosmetics.budget-report.json']).visual.V1, 'pending-no-reference-images');
});
test('hash changes with resource or configuration content, not JSON object order', () => {
  const hash = files => JSON.parse(files['cosmetics.bundle.json']).configHash;
  assert.notEqual(hash(compile()), hash(compile(mutate(data => first(data).name += ' changed'))));
  assert.notEqual(hash(compile()), hash(compile(mutate(data => data.assetManifests[0].completionNotes += ' changed'))));
  assert.equal(hash(compile()), hash(compile({assetManifests: source.assetManifests, directory: source.directory})));
});
test('rare lightweight accessories can require four and complex accessories six', () => {
  for (const fragments of [4,6]) compile(mutate(data => Object.assign(accessory(data), {rarity:'collector', requiredFragments:fragments})));
});
rejects('empty set', data => set(data).members = [], /empty set/);
rejects('duplicate set member', data => set(data).members.push(set(data).members[0]), /duplicate set members/);
rejects('nested set', data => set(data).members[0] = data.directory.items.filter(item => item.kind === 'set')[1].itemId, /nested member/);
rejects('missing set member', data => set(data).members[0] = 'missing', /missing or nested/);
rejects('duplicate member collection', data => { const copy=structuredClone(set(data)); copy.itemId='duplicate_set'; data.directory.items.push(copy); }, /duplicate member collection/);
rejects('overlapping set members', data => { const member=structuredClone(first(data)); member.itemId='second_hat'; data.directory.items.push(member); set(data).members.push(member.itemId); }, /conflicting member slot/);
rejects('member must cover parent adaptation', data => { const parent=data.directory.items.find(item=>item.itemId==='test_universal_mint_set'); parent.members[0]='test_yier_mint_hat'; }, /member adaptation/);
rejects('set occupied slots must equal actual union', data => set(data).occupiedSlots.pop(), /set slots/);
rejects('duplicate item IDs', data => data.directory.items.push(first(data)), /duplicate item/);
rejects('wish cannot bypass limited channels', data => first(data).channels=['BOSS_PICKUP'], /wish missing/);
rejects('wish requires support for HELP even while reward feature is off', data => first(data).channels=first(data).channels.filter(v=>v!=='HELP'), /HELP/);
rejects('fixture cannot be made available', data => first(data).status='available', /fixture cannot/);
rejects('no available item without actual budget and visual release gate', data => { first(data).testFixture=false; first(data).status='available'; }, /real build-budget/);
rejects('production rejects fixtures', data => data.directory.environment='production', /fixture prohibited/);
test('production CLI intent rejects development directory', () => assert.throws(() => compileCatalog(source,{production:true}), /production directory/));
rejects('no self-declared budget pass', data => data.assetManifests[0].budgetStatus='verified', /cannot certify/);
rejects('no fabricated visual acceptance', data => data.assetManifests[0].visualStatus='accepted', /visualStatus/);
rejects('missing body or variant adaptation', data => data.assetManifests[0].adaptations.pop(), /missing adaptation/);
rejects('both manifestation variants required', data => first(data).variants=['original'], /original and plush/);
rejects('manifest links geometry/chroma exactly', data => data.assetManifests[0].chromaId='different', /mismatch/);
rejects('duplicate manifest IDs', data => data.assetManifests.push(data.assetManifests[0]), /duplicate manifest/);
rejects('unknown/old inventory field', data => first(data).quantity=3, /unknown field quantity/);
rejects('unknown directory field', data => data.directory.stock={}, /unknown field stock/);
rejects('invalid identifier', data => first(data).itemId='../bad', /invalid ID/);
rejects('identifier over 100 characters', data => first(data).themeId='a'.repeat(101), /invalid ID/);
rejects('unknown material series', data => first(data).materialSeries='bespoke', /invalid value/);
rejects('invalid acquisition window', data => { first(data).availabilityStartsAt=2; first(data).availabilityEndsAt=1; }, /acquisition window/);
rejects('noninteger timestamp', data => first(data).availabilityStartsAt=1.5, /timestamp/);
rejects('negative resource capability', data => first(data).minResourceCapabilityVersion=-1, /capability/);
rejects('accessories cannot require five', data => accessory(data).requiredFragments=5, /accessory/);
rejects('rare main part requires six', data => first(data).rarity='rare', /main part/);
rejects('family scope covers all three characters', data => first(data).characters.pop(), /scope must cover/);
rejects('rewarded help cannot be enabled without approval', data => data.directory.features.rewardedHelp=true, /platform approval/);

test('sync requires both explicit absolute targets and explicit single mode; stale check cannot mutate', () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(),'cosmetics-p0-'));
  const backend = path.join(temporary,'backend'); const cocos = path.join(temporary,'cocos');
  fs.mkdirSync(path.join(backend,'packages'),{recursive:true}); fs.mkdirSync(path.join(cocos,'assets'),{recursive:true});
  const args = ['--backend',backend,'--cocos',cocos];
  try {
    assert.throws(()=>syncPlan([],compile()), /Required/);
    assert.throws(()=>syncPlan([...args],compile()), /Required/);
    assert.throws(()=>syncPlan(['--backend',backend,'--dry-run'],compile()), /Required/);
    assert.throws(()=>syncPlan([...args,'--check','--write'],compile()), /exactly one/);
    assert.throws(()=>syncPlan(['--backend','relative','--cocos',cocos,'--dry-run'],compile()), /absolute/);
    const dry = runSync([...args,'--dry-run']);
    assert.equal(dry.targets.length,3);
    assert.equal(fs.existsSync(path.join(backend,'packages/game-config')),false);
    assert.throws(()=>runSync([...args,'--check']), /stale or missing/);
    assert.equal(fs.existsSync(path.join(backend,'packages/game-config')),false);
    runSync([...args,'--write']); runSync([...args,'--check']);
    const bundle=JSON.parse(fs.readFileSync(path.join(backend,'packages/game-config/cosmetics.bundle.json'),'utf8'));
    assert.equal(bundle.configHash,dry.configHash);
    assert.equal(fs.existsSync(path.join(cocos,'assets/resources')),false);
    fs.appendFileSync(path.join(backend,'packages/game-config/generated-cosmetics.ts'),'stale');
    assert.throws(()=>runSync([...args,'--check']), /stale or missing/);
  } finally { cleanupTemporary(temporary); }
});
test('generated file checks detect stale artifacts', () => {
 const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'cosmetics-generated-'));
 try { const files=compile(); writeFiles(temporary,files); checkFiles(temporary,files); fs.writeFileSync(path.join(temporary,'cosmetics.bundle.json'),'{}'); assert.throws(()=>checkFiles(temporary,files),/stale or missing/); }
 finally { cleanupTemporary(temporary); }
});


test('attributes preserve existing content, merge missing narrow rules, stay idempotent and reject conflicts', () => {
  const existing = '# Preserve local rules\r\n*.txt text eol=crlf\r\n';
  const patterns = ['cosmetics.*.json', 'generated-cosmetics.ts'];
  const merged = mergeCosmeticsAttributes(existing, patterns);
  assert.ok(merged.startsWith(existing));
  assert.equal(mergeCosmeticsAttributes(merged, patterns), merged);
  const crlf = merged.replace(/\r?\n/g, '\r\n');
  assert.equal(mergeCosmeticsAttributes(crlf, patterns), crlf);
  const partial = 'generated-cosmetics.ts text eol=lf\n';
  const completed = mergeCosmeticsAttributes(partial, patterns);
  assert.equal(completed.split('generated-cosmetics.ts').length - 1, 1);
  assert.equal(mergeCosmeticsAttributes(completed, patterns), completed);
  const complete = patterns.map(pattern => `${pattern} text eol=lf`).join('\n');
  assert.equal(mergeCosmeticsAttributes(complete, patterns), complete);
  assert.throws(() => mergeCosmeticsAttributes('cosmetics.*.json text eol=crlf\n', patterns), /Conflicting/);
  assert.throws(() => mergeCosmeticsAttributes('cosmetics.*.json -text\n', patterns), /Conflicting/);
  assert.throws(() => mergeCosmeticsAttributes('cosmetics.*.json text eol=lf\ncosmetics.*.json text eol=lf\n', patterns), /Duplicate/);
  assert.throws(() => mergeCosmeticsAttributes(merged.replace('text eol=lf', 'text eol=crlf'), patterns), /Conflicting/);
});

test('actual Git autocrlf checkout preserves generated LF and sync check after CRLF attributes round-trip', () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'cosmetics-p0-'));
  const backend = path.join(temporary, 'backend'); const cocos = path.join(temporary, 'cocos');
  fs.mkdirSync(path.join(backend, 'packages/game-config'), { recursive: true });
  fs.mkdirSync(path.join(cocos, 'assets/scripts/shared/game-config'), { recursive: true });
  fs.writeFileSync(path.join(backend, 'packages/game-config/.gitattributes'), '# Existing backend policy\r\n*.txt text eol=crlf\r\n');
  const args = ['--backend', backend, '--cocos', cocos];
  const git = (root, values) => execFileSync('git', ['-c', 'core.autocrlf=true', '-c', 'core.excludesFile=', ...values], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    runSync([...args, '--write']); runSync([...args, '--check']);
    const first = fs.readFileSync(path.join(backend, 'packages/game-config/.gitattributes'), 'utf8');
    runSync([...args, '--write']);
    assert.equal(fs.readFileSync(path.join(backend, 'packages/game-config/.gitattributes'), 'utf8'), first);
    for (const root of [backend, cocos]) {
      git(root, ['init', '--quiet']); git(root, ['add', '--', '.']);
      git(root, ['checkout-index', '--force', '--all']);
    }
    const { plan } = syncPlan([...args, '--check'], compile());
    for (const entry of plan) {
      const attributesFile = path.join(entry.directory, '.gitattributes');
      fs.writeFileSync(attributesFile, fs.readFileSync(attributesFile, 'utf8').replace(/\r?\n/g, '\r\n'));
      for (const name of Object.keys(entry.files).filter(name => name !== '.gitattributes')) assert.equal(fs.readFileSync(path.join(entry.directory, name), 'utf8').includes('\r'), false);
    }
    runSync([...args, '--check']);
    assert.ok(fs.readFileSync(path.join(backend, 'packages/game-config/.gitattributes'), 'utf8').startsWith('# Existing backend policy\r\n*.txt text eol=crlf\r\n'));
    fs.writeFileSync(path.join(cocos, 'assets/cosmetics-config/.gitattributes'), 'cosmetics.*.json text eol=crlf\n');
    assert.throws(() => runSync([...args, '--write']), /Conflicting/);
    assert.equal(fs.readFileSync(path.join(backend, 'packages/game-config/.gitattributes'), 'utf8').includes('eol=crlf'), true);
  } finally { cleanupTemporary(temporary); }
});
