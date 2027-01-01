I've rewritten the workflows so none of them use `pull_request_target`, and they should work for fork pull requests. **Nothing has been run**: the YAML check, the app tests and web lookups were all blocked here.

**Likely cause:** `pull_request_target` is the only trigger all three shared. A run that fails with no jobs or logs fits GitHub, or an organisation policy, blocking that trigger. This is my inference, and I couldn't look up what changed in December. To confirm, open a failed run in the Actions tab and read the message on its summary page.

I didn't just re-enable the trigger, because the old `test-comment.yml` ran fork code in a job with a write token. Anyone opening a pull request could have abused that.

## What changed
- **`test.yml` (new):** runs the tests on `pull_request` with a read-only token and saves the output.
- **`test-comment.yml`:** runs after `test` and posts the output, now as a code block. It never runs pull request code.
- **`label.yml`:** also runs after `test`, and adds `needs-review`.
- **`dependabot-merge.yml`:** now uses `pull_request`. Dependabot's branches are in your repo, so it can still get write access.

## What you need to do
1. **Merge to `main`:** the comment and label workflows only start working once they're there. Pull requests that are already open need a new push, or closing and reopening.
2. **Check Settings → Actions → General:**
   - Actions must be enabled, and `actions/*` allowed if you restrict actions.
   - Leave "Send write tokens to workflows from pull requests" off if it's shown.
   - You don't need to re-allow `pull_request_target`. If your repo or organisation has rules on workflow triggers, they must allow `pull_request` and `workflow_run`.
3. **Check auto-merge:** turn on "Allow auto-merge" and squash merging in Settings → General. Also add a branch rule on `main` requiring the `test` check, or Dependabot updates may merge before the tests finish.

## What will behave differently
- **Approval:** new contributors' runs may wait for a maintainer to click "Approve and run". The comment, and probably the label, will wait too.
- **Merge conflicts:** conflicted pull requests get no test, comment or label until the conflict is resolved.

## Decision for you
Should failing tests fail the `test` check? I kept your existing `|| true`, so it stays green even when tests fail, and **a broken Dependabot update could still auto-merge**. I recommend changing this; the comment workflow would need a small change too, so that it still posts on failures. Do you want me to do that?
