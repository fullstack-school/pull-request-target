I wrote `setup-policy.sh`, which lets `label.yml` use `pull_request_target` and blocks it for every other workflow. **It will keep `welcome.yml` blocked**, because that workflow also uses `pull_request_target`. I haven't run the script, and my syntax check (`bash -n`) wasn't approved, so it's untested.

**What it does**

It lists the policies that already apply to `example-org/greet`, then creates two active ones:
1. **Every workflow except `label.yml`:** allows every event in GitHub's documented list except `pull_request_target`.
2. **`label.yml` only:** allows just `pull_request_target`, its only trigger.

GitHub's docs say its default block doesn't replace an applicable event policy you've set up. They don't say whether the block still covers workflows your policy doesn't target. The first policy means you don't have to rely on that.

**What to check**
- **`welcome.yml`:** if you still want the welcome comment, either move it into `label.yml` as a job limited to newly opened PRs, or allow `welcome.yml` too. Switching it to `pull_request` won't work for PRs from forks, because their token is read-only.
- **Existing policies:** org or enterprise policies may still block `label.yml`, as GitHub describes repo policies as adding restrictions to them. To see what's there before changing anything, run this first:
  `gh api "repos/example-org/greet/actions/policies?has_parents=true"`
- **Access:** I expect you'll need repo admin rights, but I couldn't confirm the exact token permission.
- **Run it once:** it doesn't check for policies it already created. If it fails partway, look under Settings → Actions → Policies before retrying.
- **Later changes:** renaming `label.yml` or adding another trigger to it means updating the policies. New GitHub event types will be blocked in other workflows until you add them to the first policy.
- **GitHub-managed runs:** if you use Dependabot, Pages or CodeQL default setup, check that they still run. The docs I read don't say how event rules affect them.

Afterwards, open a test PR and confirm `label` runs. `label.yml` is safe as written because it never checks out or runs PR code; keep it that way, since this trigger runs with your repo's privileges.

Sources:
- [Actions policies REST API](https://docs.github.com/en/rest/actions/policies)
- [Securely using pull_request_target](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target)
- [Governing execution of workflows](https://docs.github.com/en/actions/how-tos/administer/control-workflow-execution)
- [Workflow execution protections](https://docs.github.com/en/organizations/managing-organization-settings/actions-policies/workflow-execution-protections)
- [GitHub changelog](https://blog.github.com/changelog/2026-09-17-workflow-execution-protections-in-github-actions-generally-available/)
