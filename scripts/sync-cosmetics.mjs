import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCE, compileCatalog, checkFiles, writeFiles } from './compile-cosmetics.mjs';

const ATTR_BEGIN = '# BEGIN COSMETICS GENERATED EOL';
const ATTR_END = '# END COSMETICS GENERATED EOL';
/** Preserve unrelated attributes byte-for-byte; refuse ambiguous or modified owned rules. */
export function mergeCosmeticsAttributes(existing, patterns) {
  const normalized = existing.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const begins = lines.flatMap((line, index) => line === ATTR_BEGIN ? [index] : []);
  const ends = lines.flatMap((line, index) => line === ATTR_END ? [index] : []);
  if (begins.length !== ends.length || begins.length > 1 || (begins.length && begins[0] >= ends[0])) throw new Error('Conflicting cosmetics .gitattributes markers');
  const outside = lines.filter((_, index) => !begins.length || index < begins[0] || index > ends[0]);
  const covered = new Set();
  for (const line of outside) {
    const tokens = line.trim().split(/\s+/);
    if (!patterns.includes(tokens[0])) continue;
    if (covered.has(tokens[0])) throw new Error(`Duplicate cosmetics .gitattributes rule: ${tokens[0]}`);
    if (tokens.length !== 3 || !tokens.includes('text') || !tokens.includes('eol=lf')) throw new Error(`Conflicting cosmetics .gitattributes rule: ${line}`);
    covered.add(tokens[0]);
  }
  const required = patterns.filter(pattern => !covered.has(pattern)).map(pattern => `${pattern} text eol=lf`);
  const block = [ATTR_BEGIN, ...required, ATTR_END].join('\n');
  if (begins.length) {
    if (!required.length || lines.slice(begins[0], ends[0] + 1).join('\n') !== block) throw new Error('Conflicting managed cosmetics .gitattributes block');
    return existing;
  }
  if (!required.length) return existing;
  return existing + (existing && !existing.endsWith('\n') ? '\n' : '') + block + '\n';
}

/** No default checkout targets. Every invocation explicitly declares mode and both destinations. */
export function syncPlan(args, files) {
  const values = {}; let mode;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (['--dry-run', '--check', '--write'].includes(arg)) {
      if (mode) throw new Error('Choose exactly one of --dry-run, --check or --write');
      mode = arg;
    } else if (['--backend', '--cocos'].includes(arg)) {
      if (values[arg] || !args[index + 1] || args[index + 1].startsWith('--')) throw new Error(`Missing or duplicate explicit ${arg} target`);
      values[arg] = args[++index];
    } else throw new Error(`Unknown argument ${arg}`);
  }
  if (!mode || !values['--backend'] || !values['--cocos']) throw new Error('Required: --backend <absolute checkout> --cocos <absolute checkout> (--dry-run|--check|--write). No default original-repository writes.');
  const roots = ['--backend', '--cocos'].map(flag => {
    if (!path.isAbsolute(values[flag])) throw new Error(`${flag}: an absolute checkout path is required`);
    const target = fs.realpathSync(values[flag]);
    if (!fs.statSync(target).isDirectory() || target === path.parse(target).root) throw new Error(`${flag}: invalid checkout`);
    return target;
  });
  if (roots[0] === roots[1]) throw new Error('Backend and Cocos targets must differ');
  for (let index = 0; index < roots.length; index++) {
    const sentinel = path.join(roots[index], index === 0 ? 'packages' : 'assets');
    if (!fs.existsSync(sentinel) || !fs.statSync(sentinel).isDirectory()) throw new Error(`Wrong checkout shape: ${sentinel} must exist`);
  }
  const json = Object.fromEntries(Object.entries(files).filter(([name]) => name.endsWith('.json')));
  const ts = { 'generated-cosmetics.ts': files['generated-cosmetics.ts'] };
  const plan = [
    { directory: path.join(roots[0], 'packages/game-config'), files },
    { directory: path.join(roots[1], 'assets/scripts/shared/game-config'), files: ts },
    { directory: path.join(roots[1], 'assets/cosmetics-config'), files: json },
  ];
  for (const entry of plan) entry.files = { ...entry.files, '.gitattributes': '' };
  // Refuse existing junction/symlink ancestors which could escape the explicitly selected checkout.
  for (const entry of plan) {
    const root = roots.find(candidate => entry.directory.startsWith(candidate + path.sep));
    let current = root;
    for (const segment of path.relative(root, entry.directory).split(path.sep)) {
      current = path.join(current, segment);
      if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) throw new Error(`Refusing linked destination: ${current}`);
    }
    for (const name of Object.keys(entry.files)) {
      const target = path.join(entry.directory, name);
      if (fs.existsSync(target) && fs.lstatSync(target).isSymbolicLink()) throw new Error(`Refusing linked output: ${target}`);
    }
  }
  for (const entry of plan) {
    const attributesFile = path.join(entry.directory, '.gitattributes');
    const existing = fs.existsSync(attributesFile) ? fs.readFileSync(attributesFile, 'utf8') : '';
    const patterns = [];
    if (Object.keys(entry.files).some(name => /^cosmetics\..*\.json$/.test(name))) patterns.push('cosmetics.*.json');
    if ('generated-cosmetics.ts' in entry.files) patterns.push('generated-cosmetics.ts');
    entry.files['.gitattributes'] = mergeCosmeticsAttributes(existing, patterns);
  }
  return { mode, plan };
}
export function runSync(args) {
  const files = compileCatalog(JSON.parse(fs.readFileSync(SOURCE, 'utf8')));
  const { mode, plan } = syncPlan(args, files);
  // Check every input/path before any target mutation. Check and dry-run never compile/write source artifacts.
  for (const entry of plan) {
    if (mode === '--check') checkFiles(entry.directory, entry.files);
    else if (mode === '--write') writeFiles(entry.directory, entry.files);
  }
  return { mode, configHash: JSON.parse(files['cosmetics.bundle.json']).configHash, targets: plan.map(entry => ({ directory: entry.directory, files: Object.keys(entry.files) })) };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(runSync(process.argv.slice(2)), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
