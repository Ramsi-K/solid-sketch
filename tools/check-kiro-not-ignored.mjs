// Fails if git would ignore anything under .kiro/. Hackathon rules require
// the .kiro directory to be committed, so an ignore rule could disqualify us.
//
// Checks every file that exists under .kiro/ plus probe paths for files that
// do not exist yet. Exit codes: 0 = fine, 1 = something is ignored,
// 2 = git itself failed (treated as a failure, never as success).
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(p));
    else out.push(p.split('\\').join('/'));
  }
  return out;
}

const probes = [
  '.kiro/steering/probe.md',
  '.kiro/specs/probe/requirements.md',
  '.kiro/specs/probe/design.md',
  '.kiro/specs/probe/tasks.md',
  '.kiro/hooks/probe.json',
  '.kiro/skills/probe/SKILL.md',
  '.kiro/settings/mcp.json',
];

let paths;
try {
  paths = [...new Set([...walk('.kiro'), ...probes])];
} catch (err) {
  console.error(`Could not read .kiro/: ${err.message}`);
  process.exit(2);
}

const result = spawnSync('git', ['check-ignore', '--stdin'], {
  input: paths.join('\n'),
  encoding: 'utf8',
});

if (result.error || (result.status !== 0 && result.status !== 1)) {
  console.error(
    `git check-ignore failed (status ${result.status}): ${result.error?.message ?? result.stderr}`,
  );
  process.exit(2);
}

if (result.status === 0) {
  console.error('Git would ignore these .kiro paths:');
  console.error(result.stdout.trim());
  console.error('Remove the rule. .kiro/ must be committed.');
  process.exit(1);
}

console.log(`.kiro/ is not ignored (${paths.length} paths checked).`);
