// Sets a case's policies, closes and reopens a pull request, and records which workflows GitHub started.
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { CASES } from './cases.ts';
import { api, blockedMessage, gh, REPO, type Run } from './github.ts';

const PR = process.env.PR ?? '1';
const WATCHED = ['label-target', 'title-target', 'label'].map(
  (name) => `.github/workflows/${name}.yml`,
);

const clear = () => {
  for (const { id } of api<{ policies: { id: number }[] }>('actions/policies').policies)
    api(`actions/policies/${id}`, 'DELETE');
};

async function record(name: string, round: string) {
  const policies = CASES[name];
  if (!policies) throw new Error(`No case "${name}". Cases: ${Object.keys(CASES).join(', ')}`);
  clear();
  for (const policy of policies) api('actions/policies', 'POST', policy);
  const since = new Date(Date.now() - 1000).toISOString().slice(0, 19);
  try {
    gh(['pr', 'close', PR, '--repo', REPO]);
    gh(['pr', 'reopen', PR, '--repo', REPO]);
    let runs: Run[] = [];
    for (let i = 0; i < 25; i++) {
      await sleep(1500);
      runs = api<{ workflow_runs: Run[] }>('actions/runs?per_page=20').workflow_runs.filter(
        (r) => r.created_at >= since && WATCHED.includes(r.path),
      );
      if (runs.length === WATCHED.length && runs.every((r) => r.status === 'completed')) break;
    }
    if (runs.length !== WATCHED.length)
      throw new Error(`${name}: saw ${runs.length} of ${WATCHED.length} runs`);
    const kept = await Promise.all(
      runs.map(async (r) => ({
        path: r.path,
        event: r.event,
        conclusion: r.conclusion,
        message: await blockedMessage(r),
        created_at: r.created_at,
        url: r.html_url,
      })),
    );
    kept.sort((a, b) => a.path.localeCompare(b.path));
    writeFileSync(
      `recordings/policy-${name}-${round}.json`,
      `${JSON.stringify({ case: name, round: Number(round), policies, runs: kept }, null, 2)}\n`,
    );
    console.log(name, round, kept.map((r) => `${r.path.slice(18, -4)}=${r.conclusion}`).join(' '));
  } finally {
    clear();
  }
}

const [round = '1', ...names] = process.argv.slice(2);
for (const name of names) await record(name, round);
