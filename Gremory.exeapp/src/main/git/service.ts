import { spawn } from 'node:child_process';
import { lstat, readFile, stat, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { isNameWithOwner, isSafeBranch, type CommitWarning, type GitAccount, type GitCommit, type GitFile, type GitRepoSummary, type GitStatus, type GitTarget } from '../../shared/git.ts';
import { AppFailure } from '../errors.ts';
import { runCapture, type RunResult } from '../math/proc.ts';

/**
 * Git and GitHub through the git and gh command-line tools. GitHub sign-in is
 * handled by gh, which keeps the token in the system credential store; Studio
 * never reads, stores or sends a token. Nothing is pushed, created or linked
 * without an explicit call from the UI, which confirms first. No force-push.
 */

export interface GitDeps {
  projectPath(id: string): Promise<string>;
  enginePath(): Promise<string>;
  frontendApp(id: string): Promise<string | null>;
  saveGithubLink(id: string, link: { owner: string; repo: string; url: string } | null): Promise<void>;
  chooseFolder(title: string): Promise<string | null>;
  openUrl(url: string): Promise<void>;
  importProject(dir: string): Promise<boolean>;
}

const fail = (m: string) => new AppFailure('INVALID_INPUT', m);
const exists = (p: string) => stat(p).then(() => true, () => false);
const LARGE = 50 * 1024 * 1024;
const WARN_LARGE = 10 * 1024 * 1024;

const SECRET_NAMES = /(^|[\\/])(\.env(\..*)?|id_rsa|id_ed25519|.*\.pem|.*\.p12|.*\.pfx|.*\.key|credentials(\.json)?|\.npmrc|\.netrc|secrets?\.(json|ya?ml))$/i;
const SECRET_CONTENT = [
  { re: /gh[pousr]_[A-Za-z0-9]{36,}/, label: 'GitHub token' },
  { re: /github_pat_[A-Za-z0-9_]{60,}/, label: 'GitHub token' },
  { re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/, label: 'private key' },
  { re: /AKIA[0-9A-Z]{16}/, label: 'AWS access key' },
  { re: /xox[baprs]-[A-Za-z0-9-]{10,}/, label: 'Slack token' },
  { re: /sk-(?:ant-)?[A-Za-z0-9_-]{32,}/, label: 'API key' },
  { re: /(?:api[_-]?key|secret|password|token)\s*[:=]\s*['"][A-Za-z0-9_\-/+=]{16,}['"]/i, label: 'hard-coded secret' },
];

/** Scans files about to be committed for credentials and very large files. */
export async function scanForCommit(dir: string, files: string[]): Promise<CommitWarning[]> {
  const out: CommitWarning[] = [];
  for (const f of files) {
    const p = join(dir, f);
    const st = await lstat(p).catch(() => null);
    if (!st || !st.isFile()) continue;
    if (SECRET_NAMES.test(f)) out.push({ path: f, kind: 'secret', detail: 'This file type usually holds credentials.' });
    if (st.size > LARGE) out.push({ path: f, kind: 'large', detail: `${(st.size / 1024 / 1024).toFixed(1)} MB: GitHub rejects files over 100 MB and warns over 50 MB. Use Git LFS or keep it out of the repository.` });
    else if (st.size > WARN_LARGE) out.push({ path: f, kind: 'large', detail: `${(st.size / 1024 / 1024).toFixed(1)} MB: large files make the repository slow for everyone.` });
    if (st.size <= 2 * 1024 * 1024 && !/\.(png|jpe?g|webp|gif|zst|zip|mp3|ogg|wav|woff2?|ttf)$/i.test(f)) {
      const txt = await readFile(p, 'utf8').catch(() => '');
      for (const s of SECRET_CONTENT) {
        if (s.re.test(txt)) {
          out.push({ path: f, kind: 'secret', detail: `Looks like it contains a ${s.label}.` });
          break;
        }
      }
    }
  }
  return out;
}

export function parsePorcelain(text: string): { branch: string | null; upstream: string | null; ahead: number; behind: number; files: { path: string; code: string }[] } {
  let branch: string | null = null;
  let upstream: string | null = null;
  let ahead = 0;
  let behind = 0;
  const files: { path: string; code: string }[] = [];
  const parts = text.split('\0');
  for (let i = 0; i < parts.length; i++) {
    const line = parts[i];
    if (!line) continue;
    if (line.startsWith('# branch.head ')) branch = line.slice(14) === '(detached)' ? null : line.slice(14);
    else if (line.startsWith('# branch.upstream ')) upstream = line.slice(18);
    else if (line.startsWith('# branch.ab ')) {
      const m = /\+(\d+) -(\d+)/.exec(line);
      if (m) {
        ahead = Number(m[1]);
        behind = Number(m[2]);
      }
    } else if (line.startsWith('1 ')) {
      const f = line.split(' ');
      files.push({ code: f[1].replace(/\./g, ' '), path: f.slice(8).join(' ') });
    } else if (line.startsWith('2 ')) {
      const f = line.split(' ');
      files.push({ code: f[1].replace(/\./g, ' '), path: f.slice(9).join(' ') });
      i++; // the original path follows
    } else if (line.startsWith('u ')) {
      const f = line.split(' ');
      files.push({ code: f[1], path: f.slice(10).join(' ') });
    } else if (line.startsWith('? ')) files.push({ code: '??', path: line.slice(2) });
  }
  return { branch, upstream, ahead, behind, files };
}

function label(code: string): string {
  if (code === '??') return 'New';
  if (/U|AA|DD/.test(code)) return 'Conflict';
  if (code.includes('D')) return 'Deleted';
  if (code.includes('A')) return 'Added';
  if (code.includes('R')) return 'Renamed';
  return 'Modified';
}

export function githubWebUrl(remote: string | null): string | null {
  if (!remote) return null;
  const m = /github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(remote.trim());
  return m ? `https://github.com/${m[1]}/${m[2]}` : null;
}

export class GitService {
  private ghPath: string | null | undefined;

  constructor(private readonly d: GitDeps) {}

  private async gh(): Promise<string | null> {
    if (this.ghPath !== undefined) return this.ghPath;
    const candidates = process.platform === 'win32' ? ['gh', join(process.env.ProgramFiles ?? 'C:\\Program Files', 'GitHub CLI', 'gh.exe'), join(process.env.LOCALAPPDATA ?? '', 'Programs', 'GitHub CLI', 'gh.exe')] : ['gh', '/usr/local/bin/gh', '/opt/homebrew/bin/gh'];
    for (const c of candidates) {
      const r = await runCapture(c, ['--version'], { timeoutMs: 15_000 });
      if (r.code === 0) return (this.ghPath = c);
    }
    return (this.ghPath = null);
  }

  /** git with gh as the credential helper for github.com (only for this command; global config is untouched). */
  private async git(dir: string, args: string[], timeoutMs = 120_000): Promise<RunResult> {
    const gh = await this.gh();
    const cred = gh ? ['-c', 'credential.https://github.com.helper=', '-c', `credential.https://github.com.helper=!"${gh.replace(/\\/g, '/')}" auth git-credential`] : [];
    return runCapture('git', ['-C', dir, ...cred, ...args], { timeoutMs, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', LC_ALL: 'C' } });
  }

  private async ghRun(args: string[], timeoutMs = 60_000): Promise<RunResult> {
    const gh = await this.gh();
    if (!gh) throw fail('The GitHub CLI (gh) isn’t installed. Install it from https://cli.github.com and sign in from Settings.');
    return runCapture(gh, args, { timeoutMs, env: { ...process.env, GH_PROMPT_DISABLED: '1', NO_COLOR: '1', GH_NO_UPDATE_NOTIFIER: '1' } });
  }

  async account(): Promise<GitAccount> {
    const g = await runCapture('git', ['--version'], { timeoutMs: 15_000 });
    const gh = await this.gh();
    const acc: GitAccount = {
      git: { found: g.code === 0, version: g.code === 0 ? g.stdout.trim().replace(/^git version /, '') : null },
      gh: { found: !!gh, version: null, path: gh },
      auth: { loggedIn: false, user: null, protocol: null, scopes: null, detail: null },
    };
    if (!gh) {
      acc.auth.detail = 'GitHub CLI not installed.';
      return acc;
    }
    const v = await runCapture(gh, ['--version'], { timeoutMs: 15_000 });
    acc.gh.version = /gh version ([\d.]+)/.exec(v.stdout)?.[1] ?? null;
    const st = await this.ghRun(['auth', 'status', '--hostname', 'github.com']);
    const text = `${st.stdout}\n${st.stderr}`;
    acc.auth.loggedIn = st.code === 0 && /Logged in to github\.com/i.test(text);
    acc.auth.user = /account (\S+)/.exec(text)?.[1] ?? /as (\S+)/.exec(text)?.[1] ?? null;
    acc.auth.protocol = /Git operations protocol:\s*(\S+)/.exec(text)?.[1] ?? null;
    acc.auth.scopes = /Token scopes:\s*(.+)/.exec(text)?.[1]?.trim() ?? null;
    if (!acc.auth.loggedIn) acc.auth.detail = 'Not signed in to GitHub.';
    // Never pass the token anywhere: strip anything that looks like one.
    if (acc.auth.scopes) acc.auth.scopes = acc.auth.scopes.replace(/gh[pousr]_\w+/g, '***');
    return acc;
  }

  /**
   * Starts GitHub's browser sign-in. gh prints a one-time code; the user
   * enters it on github.com. gh stores the token in the system keyring.
   */
  async login(onDone: (ok: boolean, detail: string) => void): Promise<{ code: string | null; url: string }> {
    const gh = await this.gh();
    if (!gh) throw fail('The GitHub CLI (gh) isn’t installed. Install it from https://cli.github.com, then try again.');
    return new Promise((res) => {
      const child = spawn(gh, ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--web', '--scopes', 'repo,read:org'], {
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, NO_COLOR: '1', GH_NO_UPDATE_NOTIFIER: '1' },
      });
      let buf = '';
      let answered = false;
      const timer = setTimeout(() => child.kill(), 10 * 60_000);
      const onData = (d: Buffer) => {
        buf += d.toString();
        const code = /one-time code:\s*([A-Z0-9]{4}-[A-Z0-9]{4})/i.exec(buf)?.[1] ?? null;
        if (code && !answered) {
          answered = true;
          child.stdin?.write('\n'); // "Press Enter to open github.com in your browser"
          res({ code, url: 'https://github.com/login/device' });
        }
      };
      child.stdout?.on('data', onData);
      child.stderr?.on('data', onData);
      child.on('close', (c) => {
        clearTimeout(timer);
        if (!answered) res({ code: null, url: 'https://github.com/login/device' });
        onDone(c === 0, c === 0 ? 'Signed in to GitHub.' : buf.split(/\r?\n/).filter(Boolean).slice(-2).join(' ') || 'Sign-in didn’t finish.');
      });
      child.on('error', (e) => {
        clearTimeout(timer);
        if (!answered) res({ code: null, url: 'https://github.com/login/device' });
        onDone(false, e.message);
      });
    });
  }

  async logout(): Promise<GitAccount> {
    const acc = await this.account();
    if (acc.auth.user) await this.ghRun(['auth', 'logout', '--hostname', 'github.com', '--user', acc.auth.user]);
    return this.account();
  }

  async repos(): Promise<GitRepoSummary[]> {
    const r = await this.ghRun(['repo', 'list', '--limit', '100', '--json', 'nameWithOwner,url,visibility,updatedAt,description']);
    if (r.code !== 0) throw new AppFailure('FORBIDDEN', /auth|login/i.test(r.stderr) ? 'Sign in to GitHub first.' : r.stderr.trim() || 'Couldn’t list repositories.');
    return JSON.parse(r.stdout) as GitRepoSummary[];
  }

  async clone(nameWithOwner: unknown): Promise<{ path: string; imported: boolean } | null> {
    if (typeof nameWithOwner !== 'string' || !isNameWithOwner(nameWithOwner)) throw fail('Choose a repository.');
    const parent = await this.d.chooseFolder(`Clone ${nameWithOwner} into…`);
    if (!parent) return null;
    const target = join(parent, nameWithOwner.split('/')[1]);
    if (await exists(target)) throw fail(`${target} already exists. Choose another folder.`);
    const r = await this.ghRun(['repo', 'clone', nameWithOwner, target], 30 * 60_000);
    if (r.code !== 0) throw new AppFailure('IO_ERROR', r.stderr.trim().split(/\r?\n/).pop() || 'Clone failed.');
    const imported = await this.d.importProject(target).catch(() => false);
    return { path: target, imported };
  }

  // ----------------------------------------------------------- per game

  private async repoDir(projectId: string, target: unknown): Promise<{ dir: string; scope: string | null; target: GitTarget }> {
    if (target === 'engine') {
      const engine = await this.d.enginePath();
      if (!engine) throw fail('Connect the engine first.');
      const app = await this.d.frontendApp(projectId);
      return { dir: engine, scope: app ? `apps/${app}` : null, target: 'engine' };
    }
    if (target !== 'project') throw fail('Unknown repository.');
    return { dir: await this.d.projectPath(projectId), scope: null, target: 'project' };
  }

  async status(projectId: string, target: unknown, doFetch = false): Promise<GitStatus> {
    const { dir, scope, target: t } = await this.repoDir(projectId, target);
    const base: GitStatus = { target: t, dir, isRepo: false, branch: null, upstream: null, ahead: 0, behind: 0, remoteUrl: null, webUrl: null, files: [], scope, state: 'no-repo', message: 'Not a Git repository yet.', fetchedAt: null };
    const top = await this.git(dir, ['rev-parse', '--show-toplevel'], 15_000);
    if (top.code !== 0) return base;
    // For the project target the project folder must itself be the repository root.
    if (t === 'project' && resolve(top.stdout.trim()).toLowerCase() !== resolve(dir).toLowerCase()) {
      return { ...base, message: 'This folder is inside another repository. Initialise it as its own repository.' };
    }
    base.isRepo = true;
    const remote = await this.git(dir, ['remote', 'get-url', 'origin'], 15_000);
    base.remoteUrl = remote.code === 0 ? remote.stdout.trim().replace(/\/\/[^@/]+@/, '//') : null;
    base.webUrl = githubWebUrl(base.remoteUrl);
    if (doFetch && base.remoteUrl) {
      const f = await this.git(dir, ['fetch', '--prune', 'origin'], 180_000);
      if (f.code !== 0) {
        const auth = /Authentication failed|could not read Username|403|terminal prompts disabled|Permission denied/i.test(f.stderr);
        Object.assign(base, { state: auth ? 'auth-required' : 'error', message: auth ? 'GitHub sign-in is required (Settings → GitHub).' : f.stderr.trim().split(/\r?\n/).pop() ?? 'Fetch failed.' });
      } else base.fetchedAt = new Date().toISOString();
    }
    const st = await this.git(dir, ['status', '--porcelain=v2', '--branch', '-z', '--untracked-files=all', ...(scope ? ['--', scope] : [])], 60_000);
    if (st.code !== 0) return { ...base, state: 'error', message: st.stderr.trim() };
    const p = parsePorcelain(st.stdout);
    base.branch = p.branch;
    base.upstream = p.upstream;
    base.ahead = p.ahead;
    base.behind = p.behind;
    base.files = await Promise.all(
      p.files.slice(0, 2000).map(async (f): Promise<GitFile> => ({ path: f.path, code: f.code, label: label(f.code), conflicted: /U|AA|DD/.test(f.code), size: (await stat(join(dir, f.path)).catch(() => null))?.size ?? null })),
    );
    if (base.state === 'auth-required' || base.state === 'error') return base;
    const merging = await exists(join(dir, '.git', 'MERGE_HEAD'));
    if (base.files.some((f) => f.conflicted) || merging) Object.assign(base, { state: 'conflict', message: 'There are merge conflicts. Resolve them in your editor, then commit.' });
    else if (!base.remoteUrl) Object.assign(base, { state: 'no-remote', message: 'No GitHub repository is linked yet.' });
    else if (base.ahead && base.behind) Object.assign(base, { state: 'diverged', message: `Your branch and GitHub both have new commits (${base.ahead} ahead, ${base.behind} behind). Pull first.` });
    else if (base.behind) Object.assign(base, { state: 'remote-changes', message: `GitHub has ${base.behind} new commit${base.behind === 1 ? '' : 's'}. Pull to update.` });
    else if (base.files.length) Object.assign(base, { state: 'local-changes', message: `${base.files.length} changed file${base.files.length === 1 ? '' : 's'} not committed.` });
    else if (base.ahead || (!base.upstream && base.branch)) Object.assign(base, { state: 'unpushed', message: base.upstream ? `${base.ahead} commit${base.ahead === 1 ? '' : 's'} not pushed yet.` : 'This branch hasn’t been pushed to GitHub yet.' });
    else Object.assign(base, { state: 'up-to-date', message: 'Up to date with GitHub.' });
    return base;
  }

  async init(projectId: string): Promise<GitStatus> {
    const dir = await this.d.projectPath(projectId);
    const s = await this.status(projectId, 'project');
    if (s.isRepo) return s;
    const r = await this.git(dir, ['init', '-b', 'main']);
    if (r.code !== 0) throw new AppFailure('IO_ERROR', r.stderr.trim());
    const gi = join(dir, '.gitignore');
    if (!(await exists(gi))) {
      await writeFile(gi, ['# Gremory Studio', '# machine-local simulation output and caches', 'math/runs/', 'math/workspace/', '**/__pycache__/', 'node_modules/', '.env', '.env.*', '*.pem', '*.key', ''].join('\n'), 'utf8');
    }
    return this.status(projectId, 'project');
  }

  async createRepo(projectId: string, name: unknown, description: unknown): Promise<GitStatus> {
    if (typeof name !== 'string' || !/^[A-Za-z0-9._-]{1,100}$/.test(name)) throw fail('Repository names use letters, numbers, dots, dashes and underscores.');
    let s = await this.status(projectId, 'project');
    if (!s.isRepo) s = await this.init(projectId);
    if (s.remoteUrl) throw fail('This game already has a GitHub repository linked.');
    const dir = await this.d.projectPath(projectId);
    // Always private. Nothing is pushed here; the user pushes after reviewing.
    const r = await this.ghRun(['repo', 'create', name, '--private', '--source', dir, '--remote', 'origin', ...(typeof description === 'string' && description ? ['--description', description.slice(0, 300)] : [])], 120_000);
    if (r.code !== 0) throw new AppFailure('IO_ERROR', r.stderr.trim().split(/\r?\n/).pop() || 'Couldn’t create the repository.');
    const after = await this.status(projectId, 'project');
    const web = after.webUrl;
    const m = web ? /github\.com\/([^/]+)\/([^/]+)/.exec(web) : null;
    if (m) await this.d.saveGithubLink(projectId, { owner: m[1], repo: m[2], url: web! });
    return after;
  }

  async linkRepo(projectId: string, nameWithOwner: unknown): Promise<GitStatus> {
    if (typeof nameWithOwner !== 'string' || !isNameWithOwner(nameWithOwner)) throw fail('Enter the repository as owner/name.');
    let s = await this.status(projectId, 'project');
    if (!s.isRepo) s = await this.init(projectId);
    if (s.remoteUrl) throw fail('A repository is already linked. Unlink it in Git first.');
    const v = await this.ghRun(['repo', 'view', nameWithOwner, '--json', 'url']);
    if (v.code !== 0) throw fail('That repository wasn’t found, or your GitHub account can’t see it.');
    const url = (JSON.parse(v.stdout) as { url: string }).url;
    const dir = await this.d.projectPath(projectId);
    const r = await this.git(dir, ['remote', 'add', 'origin', `${url}.git`]);
    if (r.code !== 0) throw new AppFailure('IO_ERROR', r.stderr.trim());
    const [owner, repo] = nameWithOwner.split('/');
    await this.d.saveGithubLink(projectId, { owner, repo, url });
    return this.status(projectId, 'project', true);
  }

  async branches(projectId: string, target: unknown): Promise<{ current: string | null; local: string[]; remote: string[] }> {
    const { dir } = await this.repoDir(projectId, target);
    const l = await this.git(dir, ['for-each-ref', '--format=%(refname:short)', 'refs/heads']);
    const r = await this.git(dir, ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin']);
    const c = await this.git(dir, ['branch', '--show-current']);
    return {
      current: c.stdout.trim() || null,
      local: l.stdout.split(/\r?\n/).filter(Boolean),
      remote: r.stdout.split(/\r?\n/).filter((b) => b && b !== 'origin/HEAD' && b !== 'origin'),
    };
  }

  async switchBranch(projectId: string, target: unknown, branch: unknown, create: unknown): Promise<GitStatus> {
    if (typeof branch !== 'string' || !isSafeBranch(branch)) throw fail('That isn’t a valid branch name.');
    const { dir } = await this.repoDir(projectId, target);
    const s = await this.status(projectId, target);
    if (s.files.some((f) => f.code !== '??')) throw fail('Commit your changes before switching branches.');
    const r = await this.git(dir, create === true ? ['switch', '-c', branch] : ['switch', branch]);
    if (r.code !== 0) throw new AppFailure('IO_ERROR', r.stderr.trim().split(/\r?\n/).pop() || 'Couldn’t switch branch.');
    return this.status(projectId, target);
  }

  private async checkPaths(dir: string, scope: string | null, files: unknown): Promise<string[]> {
    if (!Array.isArray(files) || files.length === 0) throw fail('Choose at least one file to commit.');
    const root = resolve(dir) + sep;
    const out: string[] = [];
    for (const f of files) {
      if (typeof f !== 'string' || !f || f.startsWith('-')) throw fail('Invalid file name.');
      const abs = resolve(dir, f);
      if (!abs.startsWith(root)) throw fail('A file is outside the repository.');
      if (scope && !f.replace(/\\/g, '/').startsWith(`${scope}/`)) throw fail(`Only files in ${scope} can be committed from here.`);
      out.push(f);
    }
    return out;
  }

  async checkCommit(projectId: string, target: unknown, files: unknown): Promise<CommitWarning[]> {
    const { dir, scope } = await this.repoDir(projectId, target);
    return scanForCommit(dir, await this.checkPaths(dir, scope, files));
  }

  async commit(projectId: string, target: unknown, files: unknown, message: unknown, allowWarnings: unknown): Promise<GitStatus> {
    const { dir, scope } = await this.repoDir(projectId, target);
    if (typeof message !== 'string' || !message.trim()) throw fail('Write a short commit message.');
    const list = await this.checkPaths(dir, scope, files);
    const warnings = await scanForCommit(dir, list);
    if (warnings.some((w) => w.kind === 'secret')) throw fail(`Not committed: ${warnings.filter((w) => w.kind === 'secret').map((w) => w.path).join(', ')} may contain credentials. Remove them from the selection.`);
    if (warnings.some((w) => w.kind === 'large' && /100 MB|rejects/.test(w.detail))) throw fail('Not committed: a file is too large for GitHub.');
    if (warnings.length && allowWarnings !== true) throw fail('Review the warnings first.');
    const st = await this.status(projectId, target);
    if (st.state === 'conflict') throw fail('Resolve the merge conflicts first.');
    const add = await this.git(dir, ['add', '-A', '--', ...list]);
    if (add.code !== 0) throw new AppFailure('IO_ERROR', add.stderr.trim());
    // Commit only the chosen paths, leaving anything else that was staged alone.
    const c = await this.git(dir, ['commit', '-m', message.trim(), '--only', '--', ...list]);
    if (c.code !== 0) throw new AppFailure('IO_ERROR', (c.stderr || c.stdout).trim().split(/\r?\n/).slice(-2).join(' ') || 'Commit failed.');
    return this.status(projectId, target);
  }

  async push(projectId: string, target: unknown): Promise<GitStatus> {
    const { dir } = await this.repoDir(projectId, target);
    const s = await this.status(projectId, target, true);
    if (!s.remoteUrl) throw fail('Link a GitHub repository first.');
    if (s.state === 'auth-required') throw new AppFailure('FORBIDDEN', s.message);
    if (!s.branch) throw fail('You’re not on a branch.');
    if (s.state === 'diverged' || s.state === 'remote-changes') throw fail('GitHub has newer commits. Pull first (Studio never force-pushes).');
    if (s.state === 'conflict') throw fail('Resolve the merge conflicts first.');
    const r = await this.git(dir, ['push', '--porcelain', '-u', 'origin', `refs/heads/${s.branch}:refs/heads/${s.branch}`], 600_000);
    if (r.code !== 0) {
      const t = `${r.stderr}\n${r.stdout}`;
      if (/Authentication failed|could not read Username|403|terminal prompts disabled/i.test(t)) throw new AppFailure('FORBIDDEN', 'GitHub sign-in is required (Settings → GitHub).');
      if (/rejected|non-fast-forward|fetch first/i.test(t)) throw fail('GitHub rejected the push because it has newer commits. Pull first.');
      if (/large files|exceeds GitHub's file size limit|GH001/i.test(t)) throw fail('GitHub rejected a file that’s too large.');
      throw new AppFailure('IO_ERROR', t.trim().split(/\r?\n/).pop() || 'Push failed.');
    }
    return this.status(projectId, target);
  }

  async pull(projectId: string, target: unknown): Promise<GitStatus> {
    const { dir } = await this.repoDir(projectId, target);
    const s = await this.status(projectId, target, true);
    if (!s.remoteUrl) throw fail('Link a GitHub repository first.');
    if (s.state === 'auth-required') throw new AppFailure('FORBIDDEN', s.message);
    if (!s.upstream) throw fail('This branch isn’t on GitHub yet; push it first.');
    if (s.files.some((f) => f.code !== '??')) throw fail('Commit your changes before pulling.');
    const ff = await this.git(dir, ['merge', '--ff-only', '@{u}'], 300_000);
    if (ff.code === 0) return this.status(projectId, target);
    // Not a fast-forward: merge (never rebase or reset), stopping on conflicts.
    const m = await this.git(dir, ['merge', '--no-edit', '@{u}'], 300_000);
    const after = await this.status(projectId, target);
    if (m.code !== 0 && after.state !== 'conflict') throw new AppFailure('IO_ERROR', (m.stderr || m.stdout).trim().split(/\r?\n/).pop() || 'Pull failed.');
    return after;
  }

  async log(projectId: string, target: unknown): Promise<GitCommit[]> {
    const { dir, scope } = await this.repoDir(projectId, target);
    const r = await this.git(dir, ['log', '-n', '25', '--format=%H%x1f%h%x1f%an%x1f%aI%x1f%s', ...(scope ? ['--', scope] : [])]);
    if (r.code !== 0) return [];
    return r.stdout
      .split(/\r?\n/)
      .filter(Boolean)
      .map((l) => {
        const [hash, short, author, date, subject] = l.split('\x1f');
        return { hash, short, author, date, subject };
      });
  }

  async openOnGitHub(projectId: string, target: unknown): Promise<void> {
    const s = await this.status(projectId, target);
    if (!s.webUrl) throw fail('No GitHub repository is linked.');
    await this.d.openUrl(s.branch ? `${s.webUrl}/tree/${encodeURIComponent(s.branch)}` : s.webUrl);
  }
}
