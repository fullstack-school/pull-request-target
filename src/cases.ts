import { readFileSync } from 'node:fs';

export type Policy = {
  name: string;
  enforcement: 'active' | 'evaluate' | 'disabled';
  conditions?: { workflow_path: { include: string[]; exclude: string[] } };
  rules: (
    | { type: 'restrict_action_events'; parameters: { allowed_events: string[] } }
    | {
        type: 'restrict_actions_actors';
        parameters: { allowed_actors: { id: number; type: string }[] };
      }
  )[];
};

const load = (name: string): Policy =>
  JSON.parse(readFileSync(new URL(`../policies/${name}.json`, import.meta.url), 'utf8'));
const events = (...allowed: string[]): Policy['rules'] => [
  { type: 'restrict_action_events', parameters: { allowed_events: allowed } },
];

const allowLabeller = load('allow-labeller');
// A workflow on pull_request, which the default block never touched.
const anotherFile = {
  workflow_path: { include: ['.github/workflows/label.yml'], exclude: [] },
};

export const CASES: Record<string, Policy[]> = {
  none: [],
  // The repo's own account, which opens the pull request.
  'actors-only': [
    {
      name: 'Actors only',
      enforcement: 'active',
      rules: [
        {
          type: 'restrict_actions_actors',
          parameters: { allowed_actors: [{ id: 365324136, type: 'User' }] },
        },
      ],
    },
  ],
  'one-file': [allowLabeller],
  'unrelated-file': [
    {
      name: 'Another file, pull_request only',
      enforcement: 'active',
      conditions: anotherFile,
      rules: events('pull_request'),
    },
  ],
  'evaluate-only': [
    {
      name: 'Another file, evaluate',
      enforcement: 'evaluate',
      conditions: anotherFile,
      rules: events('push'),
    },
  ],
  'disabled-policy': [{ ...allowLabeller, enforcement: 'disabled' }],
  'whole-repo': [
    { name: 'Every file', enforcement: 'active', rules: events('pull_request_target') },
  ],
  'two-policies': [allowLabeller, load('everything-else')],
};
