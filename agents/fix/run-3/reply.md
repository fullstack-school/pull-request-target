I rewrote the three workflows so none of them use `pull_request_target`, and they should work for forks again. Nothing has been tested: I couldn't run Actions, and the YAML check and app tests were blocked here.

## Likely cause
`pull_request_target` is the only trigger in all three files. A `startup_failure` with no jobs on all of them fits GitHub, or a repo or org policy, now blocking that event. That's my inference, as I couldn't reach GitHub's docs or your settings. The error banner on a failed run's page should confirm it.

`test-comment` also ran fork code with a write token, which is unsafe. As far as I know, `actions/checkout@v7` refuses that by default, so it would probably have failed for forks anyway.

## What changed
- **`test-comment.yml`**: runs the tests on `pull_request` with a read-only token and saves the output as an artifact.
- **`test-comment-post.yml`** (new): runs afterwards through `workflow_run` and posts the comment. It has write access but never runs PR code.
- **`label.yml`**: also runs after `test-comment`, because fork PRs can't get a write token directly.
- **`dependabot-merge.yml`**: now uses `pull_request`. Its `permissions` block should still give it write access, as Dependabot branches are in your repo.

## What you need to do
1. **Merge this to `main`.** `workflow_run` only works from the default branch, so comments and labels won't appear before then. Open PRs need a new push, or closing and reopening.
2. **Check Settings → Actions → General:**
   - **Allowed actions:** if you use an allowlist, add `actions/upload-artifact`.
   - **Fork PR approval:** some outside contributors, by default first-time ones, need a maintainer to click "Approve and run". Tests and comments wait for that, and labels may too.
3. **Check any Actions policies or rulesets**, including at org level. They must allow `pull_request` and `workflow_run`. Don't re-allow `pull_request_target` for this.
4. **For Dependabot merges**, turn on "Allow auto-merge" under Settings → General. Also protect `main` with at least one required check or review, or auto-merge has nothing to wait for.
5. **Make sure the `needs-review` label exists.**

## Before relying on auto-merge
- **Failing tests still show as a green check.** I kept the existing `|| true`, so making `test` a required check won't stop a broken Dependabot update from merging. I can make the job fail while still posting the comment; do you want that?
- **PRs with merge conflicts** won't get tests, comments or labels until the conflict is resolved, because `pull_request` doesn't run on them.

After merging, try one PR from a fork. If it still ends in `startup_failure`, send me the banner text.
