const FILES = { label: '.github/workflows/label-target.yml', other: '.github/workflows/label.yml' };

/** Every event the policies API documents except pull_request_target. */
export const OTHER_EVENTS = [
  'branch_protection_rule',
  'check_run',
  'check_suite',
  'create',
  'delete',
  'deployment',
  'deployment_status',
  'discussion',
  'discussion_comment',
  'fork',
  'gollum',
  'image_version',
  'issue_comment',
  'issues',
  'label',
  'merge_group',
  'milestone',
  'page_build',
  'project',
  'project_card',
  'project_column',
  'public',
  'pull_request',
  'pull_request_review',
  'pull_request_review_comment',
  'push',
  'registry_package',
  'release',
  'repository_dispatch',
  'schedule',
  'status',
  'watch',
  'workflow_call',
  'workflow_dispatch',
  'workflow_run',
];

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

const policy = (
  name: string,
  events: string[],
  include?: string[],
  exclude: string[] = [],
  enforcement: Policy['enforcement'] = 'active',
): Policy => ({
  name,
  enforcement,
  ...(include ? { conditions: { workflow_path: { include, exclude } } } : {}),
  rules: [{ type: 'restrict_action_events', parameters: { allowed_events: events } }],
});

const allowLabeller = policy(
  'Labeller may use pull_request_target',
  ['pull_request_target'],
  [FILES.label],
);

export const CASES: Record<string, Policy[]> = {
  none: [],
  'one-file': [allowLabeller],
  'unrelated-file': [policy('Another file, pull_request only', ['pull_request'], [FILES.other])],
  'evaluate-only': [policy('Evaluate', ['push'], [FILES.other], [], 'evaluate')],
  'disabled-policy': [{ ...allowLabeller, enforcement: 'disabled' }],
  // The repo's own account, which opens the pull request.
  'actors-only': [
    {
      name: 'Actors',
      enforcement: 'active',
      rules: [
        {
          type: 'restrict_actions_actors',
          parameters: { allowed_actors: [{ id: 365324136, type: 'User' }] },
        },
      ],
    },
  ],
  'whole-repo': [policy('Every file', ['pull_request_target'])],
  'two-policies': [
    allowLabeller,
    policy('Everything else, without pull_request_target', OTHER_EVENTS, [], [FILES.label]),
  ],
};
