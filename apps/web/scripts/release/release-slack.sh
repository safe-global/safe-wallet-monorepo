#!/usr/bin/env bash
# Posts the web release messages to Slack.
#
#   release-slack.sh post LINE...   posts the non-empty LINEs as one message
#   release-slack.sh ci-result      posts the result of Web release 2
#   release-slack.sh run-failure    posts which jobs of a release workflow run failed
#
# post reads SLACK_WEBHOOK_URL, and SLACK_CHANNEL when the message goes to another channel.
# Without SLACK_WEBHOOK_URL it posts nothing and succeeds.
# ci-result also reads NEEDS (the needs context as JSON), GITHUB_REF_NAME, GITHUB_SHA,
# COMMIT_URL, RUN_URL and PREVIEW_URL.
# run-failure also reads NEEDS, GITHUB_WORKFLOW, GITHUB_REF_NAME and RUN_URL.
set -euo pipefail

fail() {
  echo "::error::$*" >&2
  exit 1
}

require_env() {
  local name
  for name in "$@"; do
    [ -n "${!name:-}" ] || fail "Set $name for release-slack.sh."
  done
}

join_non_empty_lines() {
  local line
  for line in "$@"; do
    [ -z "$line" ] || printf '%s\n' "$line"
  done
}

payload() {
  local text=$1
  jq -n --arg text "$text" --arg channel "${SLACK_CHANNEL:-}" \
    '{text: $text} + (if $channel == "" then {} else {channel: $channel} end)'
}

send() {
  local text=$1
  if [ -z "${SLACK_WEBHOOK_URL:-}" ]; then
    echo 'No Slack webhook configured, skipping notification'
    return
  fi
  payload "$text" |
    curl -sS --fail-with-body -X POST "$SLACK_WEBHOOK_URL" \
      -H 'Content-Type: application/json' -d @-
}

post() {
  local text
  text=$(join_non_empty_lines "$@")
  [ -n "$text" ] || fail 'Give at least one non-empty line to post.'
  send "$text"
}

release_tag() {
  local version=${GITHUB_REF_NAME#release/}
  echo "web-v${version%-web}"
}

all_jobs_passed() {
  jq -e 'all(.[]; .result == "success")' > /dev/null <<< "$NEEDS"
}

jobs_where() {
  local condition=$1
  jq -r "[to_entries[] | select($condition) | .key] | join(\", \")" <<< "$NEEDS"
}

unsuccessful_jobs() {
  jobs_where '.value.result != "success"'
}

failed_jobs() {
  jobs_where '.value.result == "failure"'
}

preview_is_live() {
  [ -n "${PREVIEW_URL:-}" ] && jq -e '.preview.result == "success"' > /dev/null <<< "$NEEDS"
}

ci_result_lines() {
  local release commit preview_link failed
  release="*$(release_tag)*"
  commit="commit <$COMMIT_URL|${GITHUB_SHA:0:7}>"
  preview_link="<${PREVIEW_URL:-}|Open the preview>"
  if all_jobs_passed; then
    echo "✅ $release · ready for QA at $commit"
    echo "$preview_link"
  else
    failed=$(unsuccessful_jobs)
    echo "❌ $release · failed: $failed at $commit"
    if preview_is_live; then
      echo "The preview is live, so QA can start: $preview_link"
      echo 'Step 3 publishes only after Web release 2 passes. Decide how to handle the failure.'
    fi
  fi
  echo "<$RUN_URL|Web release 2 run>"
}

require_job_results() {
  jq -e 'type == "object"' > /dev/null 2>&1 <<< "$NEEDS" ||
    fail "NEEDS is not a JSON object of job results: $NEEDS"
}

post_ci_result() {
  local message
  require_env NEEDS GITHUB_REF_NAME GITHUB_SHA COMMIT_URL RUN_URL
  require_job_results
  message=$(ci_result_lines)
  send "$message"
}

post_run_failure() {
  local failed
  require_env NEEDS GITHUB_WORKFLOW GITHUB_REF_NAME RUN_URL
  require_job_results
  failed=$(failed_jobs)
  [ -n "$failed" ] || fail "NEEDS has no failed job, so there is no failure to post: $NEEDS"
  post "❌ $GITHUB_WORKFLOW failed on \`$GITHUB_REF_NAME\`: $failed" \
    "<$RUN_URL|Open the run> to re-run the failed jobs or read the logs"
}

usage() {
  fail 'Usage: release-slack.sh post LINE... | ci-result | run-failure'
}

case "${1:-}" in
  post) post "${@:2}" ;;
  ci-result) post_ci_result ;;
  run-failure) post_run_failure ;;
  *) usage ;;
esac
