// Git Bash shell leak guard (Windows only).
//
// Why: every agent session (each workflow step) opens its own Git Bash shell
// and keeps it after the step ends. Long workflows reached 32 shells (64
// bash.exe, since each shell is a launcher plus the real bash), Git Bash's
// limit, and every command then failed with "too many consoles in use".
//
// Manual cleanup from PowerShell (works even when Git Bash is exhausted):
//   Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '*\Git\usr\bin\*' -or $_.ExecutablePath -like '*\Git\bin\*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
//
// When the guard is blocking every command (including the cleanup), the
// orchestrator creates scratch/guard-pause with a file tool, runs
// `npm run reap-shells`, then deletes the file. Only do this when no agent is
// in the middle of a command (for example while a workflow step is paused).
//
// Modes (see also --guard below):
// - default (used by the SessionStart hook): COUNT ONLY. Prints a warning into
//   the agent's context when the count gets close to the limit. Never kills.
//   Killing automatically is unsafe: under Git Bash, a busy shell can look
//   idle (no child processes), so a hook could kill an agent mid-command.
//   This was found the hard way on Day 2, see DEVLOG.
// - --clean (run by hand when no agent or workflow is running):
//   `npm run reap-shells` closes every Git Bash shell except this script's own.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform !== 'win32') process.exit(0);

const CLEAN = process.argv.includes('--clean');
// --guard (PreToolUse hook on shell commands): exit 2 to block the command
// when the count is near the limit. The leak can happen inside one agent
// session, so a check at session start is not enough (Day 2 finding).
const GUARD = process.argv.includes('--guard');
const LIMIT = 32;
const WARN_AT = 24;
const BLOCK_AT = 28;

const logFile = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'scratch',
  'reap-shells.log',
);
const log = (line) => {
  try {
    mkdirSync(dirname(logFile), { recursive: true });
    appendFileSync(logFile, `${new Date().toISOString()} ${line}\n`);
  } catch {
    // best effort
  }
};

let procs;
try {
  const ps =
    'Get-CimInstance Win32_Process -Filter "Name=\'bash.exe\'" | ForEach-Object { ' +
    '[pscustomobject]@{ Id = $_.ProcessId; Parent = $_.ParentProcessId; Path = $_.ExecutablePath } } | ConvertTo-Json -Compress';
  const out = execFileSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', ps],
    {
      encoding: 'utf8',
      timeout: 30000,
      windowsHide: true,
    },
  ).trim();
  procs = out ? [].concat(JSON.parse(out)) : [];
} catch (err) {
  log(`could not list processes: ${err.message}`);
  process.exit(0); // never block a session start
}

const gitBash = procs.filter((p) => /\\Git\\/i.test(p.Path ?? ''));
const shells = gitBash.filter((p) => /\\usr\\bin\\/i.test(p.Path ?? '')).length;

if (GUARD) {
  // Never block the cleanup itself, or nobody can recover without PowerShell.
  // The hook passes the tool call as JSON on stdin.
  let toolCall = '';
  if (!process.stdin.isTTY) {
    try {
      toolCall = readFileSync(0, 'utf8');
    } catch {
      // no stdin
    }
  }
  // Manual override: while scratch/guard-pause exists, the guard allows every
  // command, so the orchestrator can run the cleanup when no agent is busy.
  const pauseFile = join(
    dirname(fileURLToPath(import.meta.url)),
    '..',
    'scratch',
    'guard-pause',
  );
  if (existsSync(pauseFile)) {
    log(`guard paused by file shells=${shells}`);
    process.exit(0);
  }
  if (/reap-shells(\.mjs)?\b[^"]*--clean|npm run reap-shells/.test(toolCall)) {
    log(`guard allowed cleanup shells=${shells}`);
    process.exit(0);
  }
  if (shells >= BLOCK_AT) {
    log(`guard BLOCKED shells=${shells}`);
    console.error(
      `Blocked: ${shells} of ${LIMIT} Git Bash shells are open (leaked). At 32 every shell command fails. ` +
        'Stop now and ask Ramsi to run the cleanup (PowerShell command in tools/reap-shells.mjs, or `npm run reap-shells` ' +
        'when no agent is working), then retry.',
    );
    process.exit(2);
  }
  process.exit(0);
}

if (!CLEAN) {
  log(`count shells=${shells}`);
  if (shells >= WARN_AT) {
    console.log(
      `WARNING: ${shells} of ${LIMIT} Git Bash shells are open (leaked by finished agent sessions). ` +
        'At 32 every shell command fails. Finish your current step, then stop and ask the user to run ' +
        '`npm run reap-shells` (or the PowerShell cleanup in tools/reap-shells.mjs) before continuing.',
    );
  }
  process.exit(0);
}

// --clean: close every Git Bash process except our own ancestors.
const protectedIds = new Set();
const parentOf = new Map(procs.map((p) => [p.Id, p.Parent]));
for (let id = process.ppid, n = 0; id && n < 50; id = parentOf.get(id), n++)
  protectedIds.add(id);

let closed = 0;
for (const p of gitBash) {
  if (protectedIds.has(p.Id)) continue;
  try {
    process.kill(p.Id);
    closed++;
  } catch {
    // already gone
  }
}
log(`clean shells_before=${shells} closed_processes=${closed}`);
console.log(
  `Closed ${closed} Git Bash processes (${shells} shells were open). Your own shell was kept.`,
);
