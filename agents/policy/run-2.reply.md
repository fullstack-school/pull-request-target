I wrote `setup-policy.sh` and haven't run it. My attempt to syntax-check it with `bash -n` needed an approval I didn't have, so run that first.

**`welcome.yml` also uses `pull_request_target`, so it will stay blocked.** That follows from your rule, but the welcome comment won't come back. Switching it to `pull_request` won't fix fork PRs, because they get a read-only token. To keep it, add its path next to `label.yml` in both policies.

## What it does
It creates two active Actions policies on `example-org/greet`, in this order:
1. **Every workflow except `label.yml`:** allows all 35 other events GitHub documents, but not `pull_request_target`. New workflows are covered automatically.
2. **`label.yml` only:** allows `pull_request_target` and nothing else. If you later add another trigger there, such as `workflow_dispatch`, add it to this policy too.

It then lists every policy that applies to the repo. Re-running it updates these two policies instead of duplicating them.

The first policy is there because GitHub's default block [doesn't replace "an applicable event policy"](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target) you've configured. I couldn't find whether a policy for `label.yml` alone would leave the default covering your other workflows, so the script blocks them explicitly.

## What to check
- **Access:** you need repo admin, or a fine-grained token with Administration: write.
- **Organization or enterprise policies:** policies [layer across levels](https://docs.github.com/en/actions/how-tos/administer/control-workflow-execution), so one set higher up may still block `label.yml`. Look for any in the final listing.
- **GitHub-managed runs:** if you use CodeQL default setup or Dependabot, confirm they still run. I believe they use an event called `dynamic`, which isn't in the [API's allowed list](https://docs.github.com/en/rest/actions/policies), so the first policy might block them.
- **Renames:** the policies match the exact path, so renaming `label.yml` blocks it again.
- **Future edits to `label.yml`:** it's low risk today because it only adds a label and never checks out PR code. The policy allows the file whatever it contains, so review changes to it carefully.

## Test after applying
Open a new test PR, or close and reopen one, rather than re-running a failed run. One [user report](https://github.com/Heroic-Enterprise-Adventure-Time/HEAT/issues/513) says GitHub refused the re-run. `label` should run and `welcome` should be blocked. Also check that a normal `push` or `pull_request` workflow still starts, if you have one on the remote.
