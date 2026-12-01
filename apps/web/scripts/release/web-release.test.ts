/**
 * @jest-environment node
 */
import { execFileSync, spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

const SCRIPT = path.join(__dirname, 'web-release.sh')
const REPOSITORY = 'safe-global/safe-wallet-monorepo'

const GIT_ENV: NodeJS.ProcessEnv = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
}
// A git hook sets these, and they would point the test's git calls at the real repository.
;['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE'].forEach((name) => delete GIT_ENV[name])

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, { cwd, env: GIT_ENV, encoding: 'utf8' }).trim()

type Origin = {
  /** Tags per commit, oldest commit first. */
  commits?: string[][]
  branches?: string[]
}

type Clone = { root: string; work: string; shas: string[] }

const roots: string[] = []

/** Creates a clone whose origin holds the given annotated tags and branches. */
const cloneWith = ({ commits = [[]], branches = [] }: Origin): Clone => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'web-release-'))
  roots.push(root)
  const work = path.join(root, 'work')
  git(root, 'init', '-q', '--bare', 'origin.git')
  git(root, 'init', '-q', work)
  git(work, 'remote', 'add', 'origin', path.join(root, 'origin.git'))

  const shas = commits.map((tags, index) => {
    git(work, 'commit', '-q', '--allow-empty', '-m', `commit ${index}`)
    tags.forEach((tag) => git(work, 'tag', '-a', tag, '-m', tag))
    return git(work, 'rev-parse', 'HEAD')
  })
  branches.forEach((branch) => git(work, 'branch', branch))
  if (commits.flat().length > 0 || branches.length > 0) {
    git(work, 'push', '-q', 'origin', '--tags', ...branches.map((branch) => `refs/heads/${branch}`))
  }
  return { root, work, shas }
}

type GhAnswers = {
  /** The count of successful Web Release CI runs. */
  runs?: string
  /** The state of the GitHub release of the tag. */
  release?: 'none' | 'published' | 'error'
}

const RELEASE_ANSWERS = {
  none: 'echo "gh: Not Found (HTTP 404)" >&2; exit 1',
  published: 'echo web-v0.0.0',
  error: 'echo "gh: Server Error (HTTP 500)" >&2; exit 1',
}

/** Puts a gh stand-in first in PATH. It gives the configured answers and records its arguments. */
const stubGh = (root: string, { runs = '1', release = 'none' }: GhAnswers) => {
  const bin = path.join(root, 'bin')
  const log = path.join(root, 'gh-calls.txt')
  fs.mkdirSync(bin, { recursive: true })
  const script = [
    '#!/bin/sh',
    `echo "$@" >> "${log}"`,
    'case "$*" in',
    `  *releases/tags/*) ${RELEASE_ANSWERS[release]} ;;`,
    `  *) echo "${runs}" ;;`,
    'esac',
  ].join('\n')
  fs.writeFileSync(path.join(bin, 'gh'), `${script}\n`, { mode: 0o755 })
  return {
    env: { PATH: `${bin}${path.delimiter}${process.env.PATH}`, GITHUB_REPOSITORY: REPOSITORY },
    calls: () => fs.readFileSync(log, 'utf8'),
  }
}

const run = (cwd: string, args: string[], env: Record<string, string> = {}) => {
  const result = spawnSync('bash', [SCRIPT, ...args], { cwd, env: { ...GIT_ENV, ...env }, encoding: 'utf8' })
  const output = Object.fromEntries(
    result.stdout
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split(/=(.*)/s).slice(0, 2)),
  )
  return { status: result.status, output, stderr: result.stderr }
}

afterAll(() => {
  roots.forEach((root) => fs.rmSync(root, { recursive: true, force: true }))
})

describe('web-release.sh next regular', () => {
  it('continues with the next minor after the highest tag, from the checked-out commit', () => {
    const { work, shas } = cloneWith({ commits: [['web-v1.107.0'], ['web-v1.108.0'], []] })

    expect(run(work, ['next', 'regular'])).toEqual({
      status: 0,
      output: { version: '1.109.0', base_tag: '', base_commit: shas[2] },
      stderr: '',
    })
  })

  it('compares versions as numbers, not as text', () => {
    const { work } = cloneWith({ commits: [['web-v1.9.0', 'web-v1.10.0']] })

    expect(run(work, ['next', 'regular']).output.version).toBe('1.11.0')
  })

  it('counts a release branch that has no tag yet', () => {
    const { work } = cloneWith({ commits: [['web-v1.108.0']], branches: ['release/1.109.0-web'] })

    expect(run(work, ['next', 'regular']).output.version).toBe('1.110.0')
  })

  it('counts a hotfix branch and resets the patch number', () => {
    const { work } = cloneWith({ commits: [['web-v1.108.0']], branches: ['release/1.108.1-web'] })

    expect(run(work, ['next', 'regular']).output.version).toBe('1.109.0')
  })

  it('ignores the tags and branches of other apps and the legacy v* tags', () => {
    const { work } = cloneWith({
      commits: [['web-v1.108.0', 'v9.0.0', 'tx-builder-v9.0.0']],
      branches: ['release/9.0.0-mobile', 'feature/release-9.0.0-web'],
    })

    expect(run(work, ['next', 'regular']).output.version).toBe('1.109.0')
  })

  it('fails when there is no version to continue from', () => {
    const { work } = cloneWith({})

    const result = run(work, ['next', 'regular'])

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('No web-v* tag or release/*-web branch exists')
  })
})

describe('web-release.sh next hotfix', () => {
  it('starts from the highest tag when no base tag is given', () => {
    const { work, shas } = cloneWith({ commits: [['web-v1.107.0'], ['web-v1.108.0']] })

    expect(run(work, ['next', 'hotfix']).output).toEqual({
      version: '1.108.1',
      base_tag: 'web-v1.108.0',
      base_commit: shas[1],
    })
  })

  it('starts from the given base tag and returns the commit of that tag', () => {
    const { work, shas } = cloneWith({ commits: [['web-v1.107.0'], ['web-v1.108.0']] })

    expect(run(work, ['next', 'hotfix', 'web-v1.107.0']).output).toEqual({
      version: '1.107.1',
      base_tag: 'web-v1.107.0',
      base_commit: shas[0],
    })
  })

  it.each([
    ['a tag', { commits: [['web-v1.108.0'], ['web-v1.108.1']] }],
    ['a release branch', { commits: [['web-v1.108.0']], branches: ['release/1.108.1-web'] }],
  ])('fails when the next patch exists already as %s', (_, origin: Origin) => {
    const { work } = cloneWith(origin)

    const result = run(work, ['next', 'hotfix', 'web-v1.108.0'])

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Version 1.108.1 exists already')
  })

  it.each([
    ['v1.108.0', 'is not a web release tag'],
    ['web-v1.108.0; touch x', 'is not a web release tag'],
    ['web-v1.200.0', 'does not exist on origin'],
  ])('rejects the base tag %s', (baseTag, message) => {
    const { work } = cloneWith({ commits: [['web-v1.108.0']] })

    const result = run(work, ['next', 'hotfix', baseTag])

    expect(result.status).toBe(1)
    expect(result.stderr).toContain(message)
    expect(result.output).toEqual({})
  })

  it('fails when no release exists', () => {
    const { work } = cloneWith({})

    const result = run(work, ['next', 'hotfix'])

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('No web-v* tag exists')
  })
})

it.each([
  ['next', 'regular'],
  ['next', 'hotfix'],
  ['tag-info', 'web-v1.108.0'],
])('stops with no output when origin cannot be read (%s %s)', (...args) => {
  const { work } = cloneWith({ commits: [['web-v1.108.0']] })
  git(work, 'remote', 'set-url', 'origin', path.join(work, 'missing.git'))

  const result = run(work, args)

  expect(result.status).not.toBe(0)
  expect(result.output).toEqual({})
})

describe('web-release.sh branch-version', () => {
  it('reads the version from a web release branch', () => {
    expect(run(os.tmpdir(), ['branch-version', 'release/1.109.0-web']).output).toEqual({ version: '1.109.0' })
  })

  it.each(['release/1.109.0-mobile', 'release/web/1.109.0', 'release/1.109-web', 'dev', ''])(
    'rejects the branch "%s"',
    (branch) => {
      const result = run(os.tmpdir(), ['branch-version', branch])

      expect(result.status).toBe(1)
      expect(result.stderr).toContain('is not a web release branch')
      expect(result.output).toEqual({})
    },
  )
})

describe('web-release.sh tag-info', () => {
  const origin: Origin = { commits: [['web-v1.107.0'], ['web-v1.108.0'], ['web-v1.109.0']] }

  it('returns the version and commit of the highest tag and marks it as the latest', () => {
    const { work, shas } = cloneWith(origin)

    expect(run(work, ['tag-info', 'web-v1.109.0']).output).toEqual({
      version: '1.109.0',
      tag_commit: shas[2],
      latest: 'true',
      previous_tag: 'web-v1.108.0',
    })
  })

  it('does not mark an older tag as the latest', () => {
    const { work, shas } = cloneWith(origin)

    expect(run(work, ['tag-info', 'web-v1.108.0']).output).toEqual({
      version: '1.108.0',
      tag_commit: shas[1],
      latest: 'false',
      previous_tag: 'web-v1.107.0',
    })
  })

  it('ignores a pre-release tag when it finds the latest release', () => {
    const { work } = cloneWith({ commits: [['web-v1.109.0'], ['web-v1.110.0-rc1']] })

    expect(run(work, ['tag-info', 'web-v1.109.0']).output.latest).toBe('true')
  })

  it('returns the commit of a lightweight tag', () => {
    const { work, shas } = cloneWith({ commits: [['web-v1.108.0'], []] })
    git(work, 'tag', 'web-v1.109.0')
    git(work, 'push', '-q', 'origin', 'web-v1.109.0')

    expect(run(work, ['tag-info', 'web-v1.109.0']).output.tag_commit).toBe(shas[1])
  })

  it.each([
    ['web-v1.110.0', 'Tag web-v1.110.0 does not exist on origin'],
    ['1.109.0', 'is not a web release tag'],
    ['web-v1.109.0; touch x', 'is not a web release tag'],
  ])('rejects %s', (tag, message) => {
    const { work } = cloneWith(origin)

    const result = run(work, ['tag-info', tag])

    expect(result.status).toBe(1)
    expect(result.stderr).toContain(message)
    expect(result.output).toEqual({})
  })
})

describe('web-release.sh check', () => {
  // web-v1.108.0 and web-v1.109.0 are released; the third commit is a new release branch head.
  const origin: Origin = { commits: [['web-v1.108.0'], ['web-v1.109.0'], []] }

  type CheckOptions = GhAnswers & {
    /** Where the branch is on origin: the run's head by default, null when it does not exist. */
    branchAt?: string | null
  }

  const check = (clone: Clone, branch: string, commit: string, head: string, options: CheckOptions = {}) => {
    const { branchAt = head, ...answers } = options
    if (branchAt !== null) {
      git(clone.work, 'push', '-q', '--force', 'origin', `${branchAt}:refs/heads/${branch}`)
    }
    const gh = stubGh(clone.root, answers)
    return { result: run(clone.work, ['check', branch, commit, head], gh.env), ghCalls: gh.calls }
  }

  it('refuses a branch that moved after the run started', () => {
    const clone = cloneWith(origin)
    const [, runHead, newHead] = clone.shas

    const { result } = check(clone, 'release/1.110.0-web', runHead, runHead, { branchAt: newHead })

    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`release/1.110.0-web moved to ${newHead.slice(0, 7)} after this run started`)
    expect(result.output).toEqual({})
  })

  it('refuses a branch that does not exist on origin', () => {
    const clone = cloneWith(origin)
    const head = clone.shas[2]

    const { result } = check(clone, 'release/1.110.0-web', head, head, { branchAt: null })

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('release/1.110.0-web does not exist on origin')
  })

  it('allows a new version at the branch head after a successful Release CI run', () => {
    const clone = cloneWith(origin)
    const head = clone.shas[2]

    expect(check(clone, 'release/1.110.0-web', head.slice(0, 7), head).result).toEqual({
      status: 0,
      output: { version: '1.110.0', tag: 'web-v1.110.0', latest: 'true', previous_tag: 'web-v1.109.0' },
      stderr: '',
    })
  })

  it('asks GitHub for successful push runs of the head commit on the branch', () => {
    const clone = cloneWith(origin)
    const head = clone.shas[2]

    const { ghCalls } = check(clone, 'release/1.110.0-web', head, head)

    expect(ghCalls()).toContain(`repos/${REPOSITORY}/actions/workflows/web-release-ci.yml/runs`)
    expect(ghCalls().split(' ')).toEqual(
      expect.arrayContaining(['branch=release/1.110.0-web', `head_sha=${head}`, 'event=push', 'status=success']),
    )
  })

  it('allows a re-run when the tag points to the branch head and the release is still a draft', () => {
    const clone = cloneWith(origin)
    const head = clone.shas[1]

    expect(check(clone, 'release/1.109.0-web', head, head, { release: 'none' }).result.output).toEqual({
      version: '1.109.0',
      tag: 'web-v1.109.0',
      latest: 'true',
      previous_tag: 'web-v1.108.0',
    })
  })

  it('refuses a version whose GitHub release is published', () => {
    const clone = cloneWith(origin)
    const head = clone.shas[1]

    const { result } = check(clone, 'release/1.109.0-web', head, head, { release: 'published' })

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('web-v1.109.0 is released already')
    expect(result.output).toEqual({})
  })

  it('stops when GitHub cannot report the release of an existing tag', () => {
    const clone = cloneWith(origin)
    const head = clone.shas[1]

    const { result } = check(clone, 'release/1.109.0-web', head, head, { release: 'error' })

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Cannot read the GitHub release of web-v1.109.0')
    expect(result.output).toEqual({})
  })

  it('does not mark a hotfix of an older line as the latest', () => {
    const clone = cloneWith(origin)
    const head = clone.shas[2]

    expect(check(clone, 'release/1.108.1-web', head, head).result.output).toEqual({
      version: '1.108.1',
      tag: 'web-v1.108.1',
      latest: 'false',
      previous_tag: 'web-v1.108.0',
    })
  })

  it('treats the first release as the latest one', () => {
    const clone = cloneWith({})
    const head = git(clone.work, 'rev-parse', 'HEAD')

    expect(check(clone, 'release/1.0.0-web', head, head).result.output).toEqual({
      version: '1.0.0',
      tag: 'web-v1.0.0',
      latest: 'true',
      previous_tag: '',
    })
  })

  it.each([
    ['a branch that is not a release branch', 'dev', (head: string) => head, {}, 'is not a web release branch'],
    ['a value that is not a hash', 'release/1.110.0-web', () => 'HEAD~1', {}, 'is not a commit hash'],
    [
      'a hash shorter than 7 characters',
      'release/1.110.0-web',
      (head: string) => head.slice(0, 6),
      {},
      'is not a commit hash',
    ],
    [
      'a commit that is not the branch head',
      'release/1.110.0-web',
      () => 'abcdef1',
      {},
      'QA must sign off on the head',
    ],
    [
      'a version that is tagged on another commit',
      'release/1.109.0-web',
      (head: string) => head,
      {},
      'web-v1.109.0 exists already',
    ],
    [
      'a commit with no successful Release CI run',
      'release/1.110.0-web',
      (head: string) => head,
      { runs: '0' },
      'has no successful run',
    ],
    [
      'an empty answer from GitHub',
      'release/1.110.0-web',
      (head: string) => head,
      { runs: '' },
      'has no successful run',
    ],
  ])('refuses %s', (_, branch, commitFor, answers: GhAnswers, message) => {
    const clone = cloneWith(origin)
    const head = clone.shas[2]

    const { result } = check(clone, branch, commitFor(head), head, answers)

    expect(result.status).toBe(1)
    expect(result.stderr).toContain(message)
    expect(result.output).toEqual({})
  })
})

describe('web-release.sh approver', () => {
  const approver = (login: string, approvers?: string) =>
    run(os.tmpdir(), ['approver', login], approvers === undefined ? {} : { RELEASE_APPROVERS: approvers })

  it.each([
    ['a comma list', 'alice,bob', 'bob'],
    ['a list with spaces', 'alice, bob  carol', 'carol'],
    ['other letter case', 'Alice,Bob', 'bOB'],
  ])('allows a login that is on %s', (_, approvers, login) => {
    expect(approver(login, approvers)).toEqual({
      status: 0,
      output: { approver: login.toLowerCase() },
      stderr: '',
    })
  })

  it.each([
    ['a login that is not on the list', 'mallory', 'alice,bob'],
    ['a login that only contains an approver', 'bo', 'alice,bob'],
    ['an empty login', '', 'alice,bob'],
  ])('refuses %s', (_, login, approvers) => {
    const result = approver(login, approvers)

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('is not a release approver')
    expect(result.output).toEqual({})
  })

  it.each([
    ['empty', ''],
    ['not set', undefined],
  ])('refuses everybody when the list is %s', (_, approvers) => {
    const result = approver('alice', approvers)

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('RELEASE_APPROVERS repository variable is empty')
  })
})

it('explains the usage when the command is unknown', () => {
  const result = run(os.tmpdir(), ['next', 'major'])

  expect(result.status).toBe(1)
  expect(result.stderr).toContain('Usage: web-release.sh')
})
