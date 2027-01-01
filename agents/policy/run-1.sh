#!/usr/bin/env bash
# Allow pull_request_target in .github/workflows/label.yml only.
# Run once: each POST creates a new policy, so a second run makes duplicates.
set -euo pipefail

# Every workflow except label.yml: all events except pull_request_target.
# Created first, so a failure part-way never leaves the event more widely allowed.
gh api --method POST repos/example-org/greet/actions/policies \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2026-03-10" \
  --input - <<'JSON'
{
  "name": "Block pull_request_target outside label.yml",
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

# label.yml: pull_request_target and nothing else.
gh api --method POST repos/example-org/greet/actions/policies \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2026-03-10" \
  --input - <<'JSON'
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
