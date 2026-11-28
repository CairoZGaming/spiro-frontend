// Looks for leaked secrets in the files Git tracks, and (with --history) in every past commit.
//   node scripts/scan-secrets.mjs            -> current files
//   node scripts/scan-secrets.mjs --history  -> also the whole commit history
// Values are masked in the output, so the result can be screenshot safely. Exit code 1 = something found.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const sh = (cmd) => execSync(cmd, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const mask = (v) => (v.length <= 8 ? '****' : `${v.slice(0, 4)}…(${v.length} chars)`);

const PATTERNS = [
  ['database URL with a password', /postgres(?:ql)?:\/\/[^\s:'"@/]+:[^\s@'"/]+@[^\s'"]+/i],
  ['private key block', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['key= / apikey= value', /\b(?:api[_-]?key|apikey|key)=([A-Za-z0-9_-]{16,})/i],
  ['secret / token / password assignment', /\b(?:secret|token|password|passwd|api[_-]?key)\b\s*[:=]\s*['"]([^'"\s]{8,})['"]/i],
  ['Bearer token', /Bearer\s+([A-Za-z0-9\-_.]{20,})/],
  ['AWS access key', /AKIA[0-9A-Z]{16}/],
  ['GitHub token', /gh[pousr]_[A-Za-z0-9]{30,}/],
];
const SKIP = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$|\.(png|jpe?g|gif|webp|ico|svg|pdf|woff2?|zip|mp4)$/i;

const findings = [];
const scanLine = (where, line) => {
  for (const [name, rx] of PATTERNS) {
    const m = line.match(rx);
    if (m) findings.push({ where, name, sample: mask(m[1] ?? m[0]) });
  }
};

// 1. Files that must never be tracked
const tracked = sh('git ls-files').split('\n').filter(Boolean);
for (const f of tracked) if (/(^|\/)\.env(\..+)?$/.test(f) && !f.endsWith('.env.example')) findings.push({ where: f, name: 'environment file is tracked by Git', sample: '' });

// 2. .gitignore must protect .env
const ignore = existsSync('.gitignore') ? readFileSync('.gitignore', 'utf8') : '';
if (!/^\.env\b/m.test(ignore)) findings.push({ where: '.gitignore', name: '.env is not listed in .gitignore', sample: '' });

// 3. Current files
for (const f of tracked.filter((f) => !SKIP.test(f) && existsSync(f))) {
  let text; try { text = readFileSync(f, 'utf8'); } catch { continue; }
  text.split('\n').forEach((line, i) => scanLine(`${f}:${i + 1}`, line));
}

// 4. History (optional)
if (process.argv.includes('--history')) {
  let file = '';
  for (const line of sh('git log --all -p --no-color --diff-filter=AM').split('\n')) {
    if (line.startsWith('+++ b/')) file = line.slice(6);
    else if (line.startsWith('+') && !SKIP.test(file)) scanLine(`history: ${file}`, line.slice(1));
  }
}

const unique = [...new Map(findings.map((f) => [`${f.where}|${f.name}`, f])).values()];
console.log(`Scanned ${tracked.length} tracked files${process.argv.includes('--history') ? ' and the commit history' : ''}.`);
if (!unique.length) { console.log('PASS: no secrets or tracked .env files found.'); process.exit(0); }
for (const f of unique) console.log(`FOUND  ${f.name}  at ${f.where}  ${f.sample}`);
console.log(`\n${unique.length} possible problem(s). A real secret must be removed AND rotated (changed), because it stays in the Git history.`);
process.exit(1);
