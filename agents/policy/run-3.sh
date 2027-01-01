#!/usr/bin/env bash
# Allow pull_request_target in .github/workflows/label.yml only.
# Needs gh, logged in with admin access to the repo. Run once: it creates
# policies, so a second run would try to create them again.
# Docs: https://docs.github.com/en/rest/actions/policies
set -euo pipefail

REPO="example-org/greet"

echo "Policies that already apply to $REPO (including org/enterprise ones):"
gh api --paginate "repos/$REPO/actions/policies?has_parents=true&per_page=100"
echo

# 1. Every workflow except label.yml: all events except pull_request_target.
#    An empty "include" means "everything not excluded". This is explicit so that
#    the block doesn't depend on GitHub's default policy staying in effect.
gh api --method POST "repos/$REPO/actions/policies" --input - <<'JSON'
{
  "name": "Block pull_request_target except in label.yml",
  "enforcement": "active",
  "conditions": {
    "workflow_path": {
      "include": [],
      "exclude": [".github/workflows/label.yml"]
    }
  },
  "rules": [
    {
      "type": "restrict_action_events",
      "parameters": {
        "allowed_events": [
          "branch_protection_rule", "check_run", "check_suite", "create",
          "delete", "deployment", "deployment_status", "discussion",
          "discussion_comment", "fork", "gollum", "image_version",
          "issue_comment", "issues", "label", "merge_group", "milestone",
          "page_build", "project", "project_card", "project_column", "public",
          "pull_request", "pull_request_review", "pull_request_review_comment",
          "push", "registry_package", "release", "repository_dispatch",
          "schedule", "status", "watch", "workflow_call", "workflow_dispatch",
          "workflow_run"
        ]
      }
    }
  ]
}
JSON
echo

# 2. label.yml: pull_request_target, its only trigger.
gh api --method POST "repos/$REPO/actions/policies" --input - <<'JSON'
{
  "name": "Allow pull_request_target in label.yml",
  "enforcement": "active",
  "conditions": {
    "workflow_path": {
      "include": [".github/workflows/label.yml"],
      "exclude": []
    }
  },
  "rules": [
    {
      "type": "restrict_action_events",
      "parameters": {
        "allowed_events": ["pull_request_target"]
      }
    }
  ]
}
JSON
