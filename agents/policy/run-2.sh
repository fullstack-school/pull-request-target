#!/usr/bin/env bash
# Allow pull_request_target for .github/workflows/label.yml only.
#
# Needs: gh logged in with admin access to the repo
#        (fine-grained token: repository "Administration: write").
# API:   https://docs.github.com/en/rest/actions/policies
set -euo pipefail

REPO="example-org/greet"
API_VERSION="X-GitHub-Api-Version: 2026-03-10"

# Create the policy read from stdin, or update it if one with this name exists.
apply_policy() {
  local name="$1" id
  id=$(gh api --paginate -H "$API_VERSION" \
    "repos/$REPO/actions/policies?has_parents=false&per_page=100" \
    --jq ".policies[] | select(.name == \"$name\") | .id")
  if [[ -n "$id" ]]; then
    gh api --method PUT -H "$API_VERSION" \
      "repos/$REPO/actions/policies/$id" --input -
  else
    gh api --method POST -H "$API_VERSION" \
      "repos/$REPO/actions/policies" --input -
  fi
}

# 1. Every workflow except label.yml: all documented events but pull_request_target.
#    Applied first, so the other workflows are covered before label.yml is opened up.
#    An empty "include" means "everything not excluded".
apply_policy "Block pull_request_target outside label.yml" <<'JSON'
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

# 2. label.yml: pull_request_target and nothing else.
apply_policy "Allow pull_request_target for label.yml" <<'JSON'
{
  "name": "Allow pull_request_target for label.yml",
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

# 3. Show every policy that now applies, including inherited ones.
gh api --paginate -H "$API_VERSION" \
  "repos/$REPO/actions/policies?has_parents=true&per_page=100" \
  --jq '.policies[] | {id, name, source_type, enforcement, conditions, rules}'
