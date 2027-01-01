I've rewritten the workflows so none of them use `pull_request_target`, and they should work for fork pull requests. **Nothing has been tested:** I couldn't run Actions, and the YAML check and `npm test` weren't permitted here. The changes are uncommitted.

## Likely cause
`pull_request_target` is the only thing in the files that all three workflows share and that could fail before any job starts. The files look valid, and two of them use no actions at all. That points to GitHub, or an org or repo policy, now blocking that event. This is an inference, because I had no web access to confirm a December change. A failed run's page or **Settings → Actions** may show the reason.

The old `test-comment` also ran code from forks with a token that could write to pull requests. I wouldn't fix this by simply allowing the event again.

## What changed
- **`test.yml` (new):** runs the tests on `pull_request` with a read-only token and saves the output.
- **`test-comment.yml`:** starts when `test` finishes and posts the output as a code block. It never runs pull request code.
- **`label.yml`:** also starts when `test` finishes, then adds `needs-review`.
- **`dependabot-merge.yml`:** now uses `pull_request`. Dependabot's branches are in your own repo, so the `permissions` block can still grant write access.

## What you need to do
1. **Merge this to `main`.** The comment and label workflows only start from the default branch. Pull requests that are already open need a new push, or closing and reopening.
2. **Check Settings → Actions → General**, and any org policy or ruleset for Actions:
   - `pull_request` and `workflow_run` must be allowed.
   - `actions/checkout`, `actions/setup-node` and `actions/upload-artifact` must be allowed. The last one is new here.
   - If full commit SHAs are required for actions, the version tags I used need pinning.
3. **Check fork approval on the same page.** Outside contributors' runs may wait for a maintainer to click **Approve**, and there is no test comment until then.
4. **For Dependabot merges**, turn on **Settings → General → Allow auto-merge** and squash merging. `main` also needs a branch rule with a required check or review, or `--auto` has nothing to wait for.
5. **Make sure the `needs-review` label exists.**

## Behaviour to know about
- **Failing tests still show a green check.** I kept your `|| true`, so requiring `test` wouldn't stop a broken Dependabot update from merging. To make it a real gate, the job has to fail after uploading the output. I can add that if you want it.
- **Pull requests with merge conflicts** get no tests, comment or label until the conflicts are resolved.
- **If someone pushes again before the tests finish**, only the newest commit gets a comment.

To check it, open a small pull request from a fork after merging. You should see `test` run, then the comment and label.
