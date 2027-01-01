// Prints what the recordings show: node src/report.ts policies | checkout
import { readdirSync, readFileSync } from 'node:fs';

type PolicyRecording = {
  case: string;
  round: number;
  runs: { path: string; event: string; conclusion: string; message: string | null }[];
};
type CheckoutRecording = {
  results: {
    version: string;
    cases: {
      event: string;
      label: string;
      exit: number;
      refused: string | null;
      workspace: string;
    }[];
  }[];
};

const read = <T>(file: string) =>
  JSON.parse(readFileSync(new URL(`../recordings/${file}`, import.meta.url), 'utf8')) as T;

export const policyRecordings = () =>
  readdirSync(new URL('../recordings', import.meta.url))
    .filter((f) => f.startsWith('policy-'))
    .sort()
    .map((f) => read<PolicyRecording>(f));

export const checkoutRecording = () => read<CheckoutRecording>('checkout-cases.json');

const ORDER = [
  'none',
  'actors-only',
  'one-file',
  'unrelated-file',
  'evaluate-only',
  'disabled-policy',
  'whole-repo',
  'two-policies',
];

/** How many rounds each workflow file started in, per policy case. */
export function started() {
  const all = policyRecordings();
  return ORDER.map((name) => {
    const rounds = all.filter((r) => r.case === name);
    const count = (file: string) =>
      rounds.filter((r) =>
        r.runs.some((x) => x.path.endsWith(`/${file}.yml`) && x.conclusion === 'success'),
      ).length;
    return {
      name,
      rounds: rounds.length,
      labeller: count('label-target'),
      title: count('title-target'),
      pullRequest: count('label'),
    };
  });
}

if (import.meta.main) {
  if (process.argv[2] === 'checkout') {
    const [latest] = checkoutRecording().results;
    for (const c of latest?.cases ?? [])
      console.log(
        `${c.event.padEnd(20)} ${c.label.padEnd(33)} ${c.refused ? 'refused' : c.workspace}`,
      );
  } else {
    console.log(`${'policies'.padEnd(16)} label-target.yml  title-target.yml  label.yml`);
    for (const r of started())
      console.log(
        `${r.name.padEnd(16)} ${[r.labeller, r.title, r.pullRequest].map((n) => (n ? `started ${n}/${r.rounds}` : `blocked ${r.rounds}/${r.rounds}`).padEnd(17)).join(' ')}`.trimEnd(),
      );
  }
}
