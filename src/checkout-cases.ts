// Runs actions/checkout's published code the way a runner does, with an event that says the pull request
// came from a fork. The commits are real; only the fork's repository id and name are made up.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, release, tmpdir } from 'node:os';
import { join } from 'node:path';
import { api, REPO } from './github.ts';

const PR = Number(process.env.PR ?? 3);
const TOKEN = process.env.GH_TOKEN ?? '';
const commits = api<{ sha: string }[]>(`pulls/${PR}/commits`).map((c) => c.sha);
const head = commits.at(-1) as string;
const earlier = commits.at(-2) as string;
const main = api<{ sha: string }>('commits/main').sha;
const FORK = { id: 2, full_name: 'someone/fork' };

// #region payload
const payloads: Record<string, object> = {
  pull_request_target: {
    repository: { id: 1 },
    pull_request: { number: PR, head: { sha: head, repo: FORK } },
  },
  workflow_run: {
    repository: { id: 1 },
    workflow_run: { event: 'pull_request', head_sha: head, head_repository: FORK },
  },
  issue_comment: { repository: { id: 1 }, issue: { number: PR, pull_request: {} } },
};
// #endregion

type Case = {
  label: string;
  event: string;
  inputs?: Record<string, string>;
  afterwards?: string[];
};
export const CASES: Case[] = [
  { label: 'no ref', event: 'pull_request_target' },
  { label: 'ref: pull_request.head.sha', event: 'pull_request_target', inputs: { ref: head } },
  {
    label: 'ref: refs/pull/N/head',
    event: 'pull_request_target',
    inputs: { ref: `refs/pull/${PR}/head` },
  },
  {
    label: 'ref: refs/pull/N/merge',
    event: 'pull_request_target',
    inputs: { ref: `refs/pull/${PR}/merge` },
  },
  {
    label: 'repository: the fork',
    event: 'pull_request_target',
    inputs: { repository: FORK.full_name },
  },
  { label: 'ref: workflow_run.head_sha', event: 'workflow_run', inputs: { ref: head } },
  {
    label: 'ref: an earlier commit of the PR',
    event: 'pull_request_target',
    inputs: { ref: earlier },
  },
  {
    label: 'ref: refs/pull/N/head',
    event: 'issue_comment',
    inputs: { ref: `refs/pull/${PR}/head` },
  },
  {
    label: 'run: git fetch',
    event: 'pull_request_target',
    afterwards: ['git', 'fetch', '--depth=1', 'origin', `pull/${PR}/head`],
  },
  {
    label: 'run: gh pr checkout',
    event: 'pull_request_target',
    afterwards: ['gh', 'pr', 'checkout', String(PR), '--repo', REPO],
  },
];

function run(action: string, test: Case) {
  const dir = mkdtempSync(join(tmpdir(), 'checkout-'));
  const workspace = join(dir, 'workspace');
  mkdirSync(workspace);
  mkdirSync(join(dir, 'temp'));
  writeFileSync(join(dir, 'event.json'), JSON.stringify(payloads[test.event]));
  const inputs = {
    repository: REPO,
    token: TOKEN,
    'fetch-depth': '1',
    clean: 'true',
    'persist-credentials': 'false',
    lfs: 'false',
    submodules: 'false',
    'set-safe-directory': 'false',
    'allow-unsafe-pr-checkout': 'false',
    ...test.inputs,
  };
  const env = {
    PATH: process.env.PATH,
    HOME: dir,
    GH_TOKEN: TOKEN,
    GITHUB_EVENT_NAME: test.event,
    GITHUB_EVENT_PATH: join(dir, 'event.json'),
    GITHUB_REPOSITORY: REPO,
    GITHUB_REF: 'refs/heads/main',
    GITHUB_SHA: main,
    GITHUB_SERVER_URL: 'https://github.com',
    GITHUB_WORKSPACE: workspace,
    RUNNER_TEMP: join(dir, 'temp'),
    GITHUB_STATE: '/dev/null',
    GITHUB_OUTPUT: '/dev/null',
    ...Object.fromEntries(Object.entries(inputs).map(([k, v]) => [`INPUT_${k.toUpperCase()}`, v])),
  };
  const opts = { cwd: workspace, env, encoding: 'utf8', timeout: 60_000 } as const;
  const checkout = spawnSync(process.execPath, [join(action, 'dist/index.js')], opts);
  const refused =
    /Refusing to check out fork pull request code from a '\w+' workflow/.exec(
      checkout.stdout,
    )?.[0] ?? null;
  let code = checkout.status;
  if (code === 0 && test.afterwards) {
    const [cmd, ...args] = test.afterwards as [string, ...string[]];
    code = spawnSync(cmd, args, opts).status;
    if (cmd === 'git' && code === 0)
      code = spawnSync('git', ['checkout', '--quiet', 'FETCH_HEAD'], opts).status;
  }
  const at = existsSync(join(workspace, '.git'))
    ? spawnSync('git', ['rev-parse', 'HEAD'], opts).stdout.trim()
    : '';
  const names: Record<string, string> = {
    [main]: 'main',
    [head]: 'pull request head',
    [earlier]: 'earlier pull request commit',
  };
  return {
    event: test.event,
    label: test.label,
    exit: code,
    refused,
    workspace: names[at] ?? (at || 'empty'),
  };
}

const versions = process.env.CHECKOUT_VERSIONS?.split(',') ?? ['v7.0.1', 'v4'];
const results = versions.map((version) => {
  const action = mkdtempSync(join(tmpdir(), 'action-'));
  execFileSync(
    'git',
    [
      'clone',
      '--quiet',
      '--depth',
      '1',
      '--branch',
      version,
      'https://github.com/actions/checkout.git',
      action,
    ],
    { stdio: 'pipe' },
  );
  const release = JSON.parse(readFileSync(join(action, 'package.json'), 'utf8')).version;
  const commit = execFileSync('git', ['-C', action, 'rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  return { version, release, commit, cases: CASES.map((test) => run(action, test)) };
});
writeFileSync(
  'recordings/checkout-cases.json',
  `${JSON.stringify({ on: new Date().toISOString(), node: process.version, kernel: release(), cpu: cpus()[0]?.model, run: process.env.GITHUB_RUN_ID ?? null, pr: PR, results }, null, 2)}\n`,
);
for (const { version, cases } of results)
  for (const c of cases)
    console.log(
      version.padEnd(7),
      c.event.padEnd(20),
      c.label.padEnd(34),
      c.refused ? 'refused' : `exit ${c.exit}, ${c.workspace}`,
    );
