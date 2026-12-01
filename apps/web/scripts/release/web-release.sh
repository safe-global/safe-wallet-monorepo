#!/usr/bin/env bash
# Facts about web releases, from the web-v* tags and the release/*-web branches on origin.
#
#   web-release.sh next regular             the next minor, from the checked-out dev commit
#   web-release.sh next hotfix [web-vX.Y.Z] the next patch, from a tag (default: the highest)
#   web-release.sh branch-version BRANCH    the version in a release/X.Y.Z-web branch name
#   web-release.sh tag-info web-vX.Y.Z      the version and commit of a tag, and its position
#   web-release.sh check BRANCH COMMIT HEAD whether Web Release may ship COMMIT from BRANCH
#   web-release.sh approver LOGIN           whether LOGIN is on the RELEASE_APPROVERS list
#
# Prints key=value lines for $GITHUB_OUTPUT. Errors go to stderr as GitHub annotations.
# Results of git and gh go into variables first, so that a failed call stops the script.
set -euo pipefail

fail() {
  echo "::error::$*" >&2
  exit 1
}

tag_versions() {
  git ls-remote --tags --refs origin |
    cut -f2 |
    sed -nE 's|^refs/tags/web-v([0-9]+\.[0-9]+\.[0-9]+)$|\1|p' |
    sort -V
}

branch_versions() {
  git ls-remote --heads origin |
    cut -f2 |
    sed -nE 's|^refs/heads/release/([0-9]+\.[0-9]+\.[0-9]+)-web$|\1|p' |
    sort -V
}

# Prints the commit of a tag, or nothing when the tag does not exist.
tag_commit() {
  local refs
  refs=$(git ls-remote origin "refs/tags/$1" "refs/tags/$1^{}")
  tail -1 <<< "$refs" | cut -f1
}

contains() {
  grep -xF -- "$2" > /dev/null <<< "$1"
}

# The person who starts a release is its approver, so only people on RELEASE_APPROVERS may.
approver() {
  local login approvers
  login=$(tr '[:upper:]' '[:lower:]' <<< "$1")
  approvers=$(tr '[:upper:]' '[:lower:]' <<< "${RELEASE_APPROVERS:-}" |
    tr ',' ' ' |
    tr -s ' ' '\n' |
    sed '/^$/d')
  [ -n "$approvers" ] ||
    fail 'Nobody can release: the RELEASE_APPROVERS repository variable is empty.'
  if [ -z "$login" ] || ! contains "$approvers" "$login"; then
    fail "'$1' is not a release approver. Ask someone on the RELEASE_APPROVERS list to run it."
  fi
  echo "approver=$login"
}

version_of_branch() {
  [[ "$1" =~ ^release/([0-9]+\.[0-9]+\.[0-9]+)-web$ ]] ||
    fail "'$1' is not a web release branch. Use the form release/X.Y.Z-web."
  echo "${BASH_REMATCH[1]}"
}

# Prints whether VERSION is the latest release, and the tag that comes before it.
position() {
  local tags=$1 version=$2 all previous latest=false
  all=$(printf '%s\n%s\n' "$tags" "$version" | sed '/^$/d' | sort -uV)
  [ "$(tail -1 <<< "$all")" != "$version" ] || latest=true
  previous=$(grep -B1 -xF -- "$version" <<< "$all" | sed -n 1p)
  [ "$previous" != "$version" ] || previous=''
  echo "latest=$latest"
  echo "previous_tag=${previous:+web-v$previous}"
}

next_regular() {
  local tags branches highest major minor commit
  tags=$(tag_versions)
  branches=$(branch_versions)
  highest=$(printf '%s\n%s\n' "$tags" "$branches" | sed '/^$/d' | sort -V | tail -1)
  [ -n "$highest" ] ||
    fail 'No web-v* tag or release/*-web branch exists, so there is no version to continue from.'
  IFS=. read -r major minor _ <<< "$highest"
  commit=$(git rev-parse HEAD)
  echo "version=$major.$((minor + 1)).0"
  echo 'base_tag='
  echo "base_commit=$commit"
}

next_hotfix() {
  local base_tag=$1 tags branches version commit
  tags=$(tag_versions)
  branches=$(branch_versions)
  if [ -z "$base_tag" ]; then
    [ -n "$tags" ] || fail 'No web-v* tag exists, so there is no release to fix.'
    base_tag="web-v$(tail -1 <<< "$tags")"
  fi
  [[ "$base_tag" =~ ^web-v([0-9]+)\.([0-9]+)\.([0-9]+)$ ]] ||
    fail "Base tag '$base_tag' is not a web release tag. Use the form web-vX.Y.Z."
  version="${BASH_REMATCH[1]}.${BASH_REMATCH[2]}.$((BASH_REMATCH[3] + 1))"
  contains "$tags" "${base_tag#web-v}" || fail "Base tag $base_tag does not exist on origin."
  if contains "$tags" "$version" || contains "$branches" "$version"; then
    fail "Version $version exists already as web-v$version or release/$version-web." \
      "Start the hotfix from web-v$version, or finish that release first."
  fi
  commit=$(tag_commit "$base_tag")
  [ -n "$commit" ] || fail "Cannot find the commit of $base_tag on origin."
  echo "version=$version"
  echo "base_tag=$base_tag"
  echo "base_commit=$commit"
}

tag_info() {
  local tag=$1 version tags commit
  [[ "$tag" =~ ^web-v([0-9]+\.[0-9]+\.[0-9]+)$ ]] ||
    fail "'$tag' is not a web release tag. Use the form web-vX.Y.Z."
  version="${BASH_REMATCH[1]}"
  tags=$(tag_versions)
  commit=$(tag_commit "$tag")
  [ -n "$commit" ] || fail "Tag $tag does not exist on origin."
  echo "version=$version"
  echo "tag_commit=$commit"
  position "$tags" "$version"
}

# Prints whether a published GitHub release exists for a tag. GitHub does not return drafts here.
release_published() {
  local answer
  if answer=$(gh api "repos/$GITHUB_REPOSITORY/releases/tags/$1" --jq '.tag_name' 2>&1); then
    echo true
  elif [[ "$answer" == *"HTTP 404"* ]]; then
    echo false
  else
    fail "Cannot read the GitHub release of $1: $answer"
  fi
}

successful_ci_runs() {
  gh api -X GET "repos/$GITHUB_REPOSITORY/actions/workflows/web-release-ci.yml/runs" \
    -f branch="$1" -f head_sha="$2" -f event=push -f status=success --jq '.total_count'
}

check() {
  local branch=$1 commit=$2 head=$3 version live tagged published runs tags
  : "${GITHUB_REPOSITORY:?Set GITHUB_REPOSITORY to owner/repo}"
  version=$(version_of_branch "$branch")
  [[ "$commit" =~ ^[0-9a-f]{7,40}$ ]] ||
    fail "'$commit' is not a commit hash. Copy at least 7 characters from the sign-off."
  [[ "$head" == "$commit"* ]] ||
    fail "The head of $branch is ${head:0:7}, not $commit. QA must sign off on the head."
  live=$(git ls-remote origin "refs/heads/$branch" | cut -f1)
  [ -n "$live" ] || fail "$branch does not exist on origin."
  [ "$live" = "$head" ] ||
    fail "$branch moved to ${live:0:7} after this run started. QA must sign off on the new head."
  tagged=$(tag_commit "web-v$version")
  if [ -n "$tagged" ] && [ "$tagged" != "$head" ]; then
    fail "web-v$version exists already on ${tagged:0:7}, so this release is done. Start a hotfix."
  fi
  if [ -n "$tagged" ]; then
    published=$(release_published "web-v$version")
    [ "$published" = false ] ||
      fail "web-v$version is released already. Start a hotfix for a change."
  fi
  runs=$(successful_ci_runs "$branch" "$head")
  if ! [[ "$runs" =~ ^[0-9]+$ ]] || [ "$runs" -eq 0 ]; then
    fail "Web Release CI has no successful run for ${head:0:7} on $branch. Wait for it, or fix it."
  fi
  tags=$(tag_versions)
  echo "version=$version"
  echo "tag=web-v$version"
  position "$tags" "$version"
}

usage() {
  fail 'Usage: web-release.sh next regular | next hotfix [web-vX.Y.Z] | branch-version BRANCH |' \
    'tag-info web-vX.Y.Z | check BRANCH COMMIT HEAD | approver LOGIN'
}

case "${1:-}" in
  next)
    case "${2:-}" in
      regular) next_regular ;;
      hotfix) next_hotfix "${3:-}" ;;
      *) usage ;;
    esac
    ;;
  branch-version)
    version=$(version_of_branch "${2:-}")
    echo "version=$version"
    ;;
  tag-info) tag_info "${2:-}" ;;
  check) check "${2:-}" "${3:-}" "${4:-}" ;;
  approver) approver "${2:-}" ;;
  *) usage ;;
esac
