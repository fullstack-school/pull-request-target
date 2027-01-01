# pull-request-target

[![ci](https://github.com/fullstack-school/pull-request-target/actions/workflows/ci.yml/badge.svg)](https://github.com/fullstack-school/pull-request-target/actions/workflows/ci.yml) [![Node 24.7+](https://img.shields.io/badge/node-24.7%2B-2f6f4f)](https://nodejs.org) [![Article](https://img.shields.io/badge/article-fullstack.school-2f6f4f)](https://fullstack.school/pull-request-target/) [![Open in Codespaces](https://img.shields.io/badge/open_in-Codespaces-24292f?logo=github&logoColor=white)](https://codespaces.new/fullstack-school/pull-request-target)

A public repo where GitHub's default block on `pull_request_target` is live, with a record of which workflows started under eight policy setups.

<!-- run compare -->
```console
$ node src/report.ts
policies         label-target.yml  title-target.yml  label.yml
none             blocked 3/3       blocked 3/3       started 3/3
actors-only      blocked 3/3       blocked 3/3       started 3/3
one-file         started 3/3       started 3/3       started 3/3
unrelated-file   started 3/3       started 3/3       started 3/3
evaluate-only    started 3/3       started 3/3       started 3/3
disabled-policy  started 3/3       started 3/3       started 3/3
whole-repo       started 3/3       started 3/3       blocked 3/3
two-policies     started 3/3       blocked 3/3       started 3/3
```

## What it shows

- With no policy, GitHub blocks both `pull_request_target` files. Each run ends in `startup_failure` with no jobs.
- A policy that names one file unblocks the other one too. So does a policy about a different file, or a disabled one.
- Two policies, one for the named file and one for everything else, start the first and block the second.
- `actions/checkout` refuses a fork's head, but not an earlier commit of the same pull request, and not `git fetch`.

The article: [Allowing one pull_request_target workflow unblocks all of them](https://fullstack.school/pull-request-target/).

## Run it

The recordings are in the repo, so the report and the tests need no token and no network:

```bash
git clone https://github.com/fullstack-school/pull-request-target.git && cd pull-request-target
npm install
npm test
```

To record a case yourself, create your own public copy with "Use this template", open a pull request, and give `gh` a
login that can administer the repo. **The script deletes every Actions policy the repo has** before and after each case:

```bash
REPO=you/your-copy PR=1 npm run case -- 1 one-file two-policies
```

## Use it in your project

First try to leave the trigger. This labeller runs on `pull_request` and skips forks, whose token can't write:

<!-- include: .github/workflows/label.yml#label -->
```yaml
on:
  pull_request:
permissions:
  pull-requests: write
jobs:
  label:
    if: github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-24.04
    steps:
      - env:
          GH_TOKEN: ${{ github.token }}
          PR: ${{ github.event.pull_request.number }}
        run: gh pr edit "$PR" --repo "$GITHUB_REPOSITORY" --add-label needs-review
```

If one file has to keep `pull_request_target`, put its path in both files in `policies/` and create both policies:

```bash
gh api repos/OWNER/REPO/actions/policies --input policies/everything-else.json
gh api repos/OWNER/REPO/actions/policies --input policies/allow-labeller.json
```

## How it works

| File | What it does |
|---|---|
| `.github/workflows/label-target.yml`, `title-target.yml` | The two blocked workflows. With no policy they fail on every pull request here, on purpose |
| `.github/workflows/label.yml`, `auto-merge.yml` | The labeller and Dependabot auto-merge on `pull_request` |
| `.github/workflows/tests.yml`, `tests-comment.yml` | Tests with a read-only token, then a `workflow_run` workflow that comments the output |
| `policies/` | The two policies to copy |
| `src/run-case.ts` | Sets a case's policies, reopens a pull request, records what GitHub started |
| `src/checkout-cases.ts` | Runs `actions/checkout`'s published code with an event that says the pull request is from a fork |
| `agents/` | Two prompts, what Claude Code was given, and what it wrote in three runs of each |
| `recordings/` | Every run, with its link |

## What the tests prove

- No policy, or one with only an actor rule: both `pull_request_target` files are blocked in 3 of 3 rounds.
- One event policy, whatever it names and whatever its enforcement: both start in 3 of 3.
- An event policy with no path blocks the `pull_request` workflow it forgot to list.
- The two policies start one file, block the other, and leave Dependabot's own job running.
- `actions/checkout` 7.0.1 and its `v4` tag refuse the same five checkouts and let the same four through.
- Claude Code's three fixes drop the trigger, and its three policy scripts match the two policies here.

## Limits

- No pull request came from a real fork. The fork's repository in the checkout cases is made up; the commits are real.
- One repo on a free personal account, over two days. GitHub's docs don't describe this behavior, so it can change.
- The agents' workflows were linted and read, not run on GitHub.

MIT licence. Questions and corrections: [open an issue](https://github.com/fullstack-school/pull-request-target/issues).
