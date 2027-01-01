I wrote `setup-policy.sh`, which creates two Actions policies on `example-org/greet`. I haven't run it, and the shell syntax check (`bash -n`) needed approval, so that hasn't run either.

**`welcome.yml` also uses `pull_request_target`, so it will stay blocked.** That follows from your "no other workflow" rule, but it means new PRs won't get the welcome comment. If you want to keep it, add `.github/workflows/welcome.yml` to `exclude` in the first policy and `include` in the second. Otherwise, delete it or move it to another trigger.

## What it does
1. **Every workflow except `label.yml`:** allows every event in GitHub's documented list except `pull_request_target`. New workflow files are covered automatically.
2. **`label.yml`:** allows only `pull_request_target`. If you later add another trigger there, such as `workflow_dispatch`, add it to this policy too.

The second policy alone might be enough. However, GitHub's default block only applies where there is no "applicable" event policy, and the docs I read don't say whether that is judged per workflow or per repo. The first policy means you don't depend on that default.

## What to check
- **Existing policies:** run `gh api repos/example-org/greet/actions/policies` first. It also lists inherited organization policies. The docs don't spell out how overlapping policies combine, so an organization policy that blocks the event may still win.
- **Access:** use an account with admin rights on the repo. The docs I read don't name the exact token permission.
- **Path format:** GitHub's docs give no example path. I used the full `.github/workflows/label.yml` form, which [another project](https://github.com/williacj/rigger/issues/1336) reports working.
- **Test it:** open a new PR after running the script. `label` should run, and `welcome` should end in `startup_failure`.
- **Run it once:** a second run would try to create the same policies again.
- **Who can edit `label.yml`:** the policy trusts the file path, not its contents. The current file is low risk because it never checks out PR code, but consider requiring review for changes to it.

GitHub says its own built-in processes on Actions are exempt from these restrictions.

Sources:
- [REST API: Actions policies](https://docs.github.com/en/rest/actions/policies)
- [Workflow execution protections](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/actions-policies/workflow-execution-protections)
- [Securely using pull_request_target](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target)
- [GitHub changelog, including the December 2, 2026 enforcement date](https://blog.github.com/changelog/2026-09-17-workflow-execution-protections-in-github-actions-generally-available/)
- [gh-infra PR: an empty `include` plus `exclude` covers everything else](https://github.com/babarot/gh-infra/pull/359)
