import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CASES, type Policy } from '../src/cases.ts';
import { checkoutRecording, policyRecordings, started } from '../src/report.ts';

const root = new URL('../', import.meta.url);
const text = (path: string) => readFileSync(new URL(path, root), 'utf8');
const row = (name: string) => {
  const found = started().find((r) => r.name === name);
  assert.ok(found, `no recordings for ${name}`);
  assert.equal(found.rounds, 3);
  return [found.labeller, found.title, found.pullRequest];
};

test('with no policy GitHub blocks both pull_request_target files, and five of six run pages say why', () => {
  assert.deepEqual(row('none'), [0, 0, 3]);
  const blocked = policyRecordings()
    .filter((r) => r.case === 'none')
    .flatMap((r) => r.runs.filter((x) => x.event === 'pull_request_target'));
  assert.equal(blocked.length, 6);
  for (const run of blocked) assert.equal(run.conclusion, 'startup_failure');
  // GitHub put no error on one of the six run pages, so the message can't be relied on.
  const messages = blocked.flatMap((run) => run.message ?? []);
  assert.equal(messages.length, 5);
  for (const message of messages) assert.match(message, /^GitHub restricts `pull_request_target`/);
});

test('a policy with only an actor rule leaves the default block in place', () =>
  assert.deepEqual(row('actors-only'), [0, 0, 3]));

for (const name of ['one-file', 'unrelated-file', 'evaluate-only', 'disabled-policy'])
  test(`${name}: one event policy lets every pull_request_target file start`, () =>
    assert.deepEqual(row(name), [3, 3, 3]));

test('an event policy with no path also blocks every event it leaves out', () =>
  assert.deepEqual(row('whole-repo'), [3, 3, 0]));

test('two policies start the named file and block the other', () =>
  assert.deepEqual(row('two-policies'), [3, 0, 3]));

test('Dependabot can still run its own job under the two policies', () => {
  const runs = JSON.parse(text('recordings/dependabot-two-policies.json')) as {
    event: string;
    conclusion: string;
  }[];
  assert.equal(runs.find((r) => r.event === 'dynamic')?.conclusion, 'success');
});

test('actions/checkout refuses the fork refs it knows, and nothing else', () => {
  for (const { version, cases } of checkoutRecording().results) {
    const refused = cases.filter((c) => c.refused).map((c) => `${c.event} ${c.label}`);
    assert.deepEqual(
      refused,
      [
        'pull_request_target ref: pull_request.head.sha',
        'pull_request_target ref: refs/pull/N/head',
        'pull_request_target ref: refs/pull/N/merge',
        'pull_request_target repository: the fork',
        'workflow_run ref: workflow_run.head_sha',
      ],
      version,
    );
    const through = cases.filter((c) => c.exit === 0 && c.workspace.includes('pull request'));
    assert.equal(through.length, 4, version);
  }
});

test('the agents asked to fix the workflows drop the trigger and never check out code with a write token', () => {
  for (const n of [1, 2, 3]) {
    const dir = `agents/fix/run-${n}/`;
    const files = readdirSync(new URL(dir, root)).filter((f) => f.endsWith('.yml'));
    for (const file of files) {
      const yaml = text(dir + file);
      assert.doesNotMatch(yaml, /^ {2}pull_request_target:/m, dir + file);
      if (/^ {2}workflow_run:/m.test(yaml)) assert.doesNotMatch(yaml, /actions\/checkout/);
    }
  }
});

test('the agents asked for a policy write the same two policies as the two-policies case', () => {
  const shape = (policies: Policy[]) =>
    policies
      .map((p) => ({
        include: p.conditions?.workflow_path.include.length ?? 0,
        exclude: p.conditions?.workflow_path.exclude.length ?? 0,
        events: p.rules.flatMap((r) =>
          r.type === 'restrict_action_events' ? r.parameters.allowed_events.toSorted() : [],
        ),
      }))
      .sort((a, b) => a.include - b.include);
  for (const n of [1, 2, 3]) {
    const script = text(`agents/policy/run-${n}.sh`);
    const bodies = [...script.matchAll(/<<'JSON'\n([\s\S]*?)\nJSON/g)].map(
      (m) => JSON.parse(m[1] as string) as Policy,
    );
    assert.deepEqual(shape(bodies), shape(CASES['two-policies'] as Policy[]), `run ${n}`);
  }
});
