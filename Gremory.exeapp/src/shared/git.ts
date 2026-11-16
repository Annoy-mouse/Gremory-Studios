import type { Result } from './ipc.ts';

/** Which repository a game's Git panel works on. */
export type GitTarget = 'project' | 'engine';

export interface GitAccount {
  git: { found: boolean; version: string | null };
  gh: { found: boolean; version: string | null; path: string | null };
  auth: { loggedIn: boolean; user: string | null; protocol: string | null; scopes: string | null; detail: string | null };
}

export type GitSyncState =
  | 'no-repo'
  | 'no-remote'
  | 'up-to-date'
  | 'local-changes'
  | 'unpushed'
  | 'remote-changes'
  | 'diverged'
  | 'conflict'
  | 'auth-required'
  | 'error';

export interface GitFile {
  path: string;
  /** Two-letter porcelain code, e.g. " M", "??", "UU". */
  code: string;
  label: string;
  conflicted: boolean;
  /** Bytes on disk (null for deletions). */
  size: number | null;
}

export interface GitStatus {
  target: GitTarget;
  dir: string;
  isRepo: boolean;
  branch: string | null;
  upstream: string | null;
  ahead: number;
  behind: number;
  remoteUrl: string | null;
  webUrl: string | null;
  files: GitFile[];
  /** For the engine repository, only files under the game's app folder are listed. */
  scope: string | null;
  state: GitSyncState;
  message: string;
  fetchedAt: string | null;
}

export interface GitCommit {
  hash: string;
  short: string;
  author: string;
  date: string;
  subject: string;
}

export interface GitRepoSummary {
  nameWithOwner: string;
  url: string;
  visibility: string;
  updatedAt: string;
  description: string | null;
}

export interface CommitWarning {
  path: string;
  kind: 'secret' | 'large' | 'ignored-type';
  detail: string;
}

export interface GitApi {
  account(): Promise<Result<GitAccount>>;
  login(): Promise<Result<{ code: string | null; url: string }>>;
  logout(): Promise<Result<GitAccount>>;
  repos(): Promise<Result<GitRepoSummary[]>>;
  clone(nameWithOwner: string): Promise<Result<{ path: string; imported: boolean } | null>>;
  status(projectId: string, target: GitTarget, fetch?: boolean): Promise<Result<GitStatus>>;
  init(projectId: string): Promise<Result<GitStatus>>;
  createRepo(projectId: string, name: string, description: string): Promise<Result<GitStatus>>;
  linkRepo(projectId: string, nameWithOwner: string): Promise<Result<GitStatus>>;
  branches(projectId: string, target: GitTarget): Promise<Result<{ current: string | null; local: string[]; remote: string[] }>>;
  switchBranch(projectId: string, target: GitTarget, branch: string, create: boolean): Promise<Result<GitStatus>>;
  checkCommit(projectId: string, target: GitTarget, files: string[]): Promise<Result<CommitWarning[]>>;
  commit(projectId: string, target: GitTarget, files: string[], message: string, allowWarnings: boolean): Promise<Result<GitStatus>>;
  push(projectId: string, target: GitTarget): Promise<Result<GitStatus>>;
  pull(projectId: string, target: GitTarget): Promise<Result<GitStatus>>;
  log(projectId: string, target: GitTarget): Promise<Result<GitCommit[]>>;
  openOnGitHub(projectId: string, target: GitTarget): Promise<Result<void>>;
}

export const GIT_CHANNELS = {
  'git.account': 'gs:git:account',
  'git.login': 'gs:git:login',
  'git.logout': 'gs:git:logout',
  'git.repos': 'gs:git:repos',
  'git.clone': 'gs:git:clone',
  'git.status': 'gs:git:status',
  'git.init': 'gs:git:init',
  'git.createRepo': 'gs:git:createRepo',
  'git.linkRepo': 'gs:git:linkRepo',
  'git.branches': 'gs:git:branches',
  'git.switchBranch': 'gs:git:switchBranch',
  'git.checkCommit': 'gs:git:checkCommit',
  'git.commit': 'gs:git:commit',
  'git.push': 'gs:git:push',
  'git.pull': 'gs:git:pull',
  'git.log': 'gs:git:log',
  'git.openOnGitHub': 'gs:git:openOnGitHub',
} as const;

/** Git branch names Studio accepts (a safe subset of git's rules). */
export function isSafeBranch(b: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/.test(b) && !b.includes('..') && !b.endsWith('/') && !b.endsWith('.lock') && !b.includes('//');
}

/** owner/repo */
export function isNameWithOwner(s: string): boolean {
  return /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(s);
}
