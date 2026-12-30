/**
 * @vitest-environment node
 */
import { spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

const SCRIPT = path.join(__dirname, 'release-slack.sh')
const WEBHOOK = 'https://hooks.slack.test/webhook'

type Slack = { env: Record<string, string>; posts: () => Array<{ url: string; payload: unknown }> }

const roots: string[] = []

/** Puts a curl stand-in first in PATH. It records each post, and exits with `exitCode`. */
const stubSlack = (exitCode = 0): Slack => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'release-slack-'))
  roots.push(root)
  const bin = path.join(root, 'bin')
  const log = path.join(root, 'posts.jsonl')
  fs.mkdirSync(bin)
  const script = [
    '#!/bin/sh',
    'url=""',
    'for arg in "$@"; do case "$arg" in https://*) url="$arg" ;; esac; done',
    `jq -c --arg url "$url" '{url: $url, payload: .}' >> "${log}"`,
    `exit ${exitCode}`,
  ].join('\n')
  fs.writeFileSync(path.join(bin, 'curl'), `${script}\n`, { mode: 0o755 })
  return {
    env: { PATH: `${bin}${path.delimiter}${process.env.PATH}`, SLACK_WEBHOOK_URL: WEBHOOK },
    posts: () =>
      fs.existsSync(log)
        ? fs
            .readFileSync(log, 'utf8')
            .split('\n')
            .filter(Boolean)
            .map((line) => JSON.parse(line))
        : [],
  }
}

const NO_SLACK_SETTINGS = { SLACK_WEBHOOK_URL: '', SLACK_CHANNEL: '' }

const run = (args: string[], env: Record<string, string>) =>
  spawnSync('bash', [SCRIPT, ...args], { env: { ...process.env, ...NO_SLACK_SETTINGS, ...env }, encoding: 'utf8' })

const jobs = (results: Record<string, string>) =>
  JSON.stringify(Object.fromEntries(Object.entries(results).map(([job, result]) => [job, { result }])))

const BRANCH = 'release/1.113.0-web'
const RELEASE = '*web-v1.113.0*'
const SHA = '6778df39857c8c8e87ec68ee5dc79db4afd84f5d'
const COMMIT_URL = 'https://github.test/commit/6778df3'
const COMMIT = `commit <${COMMIT_URL}|6778df3>`
const RUN_URL = 'https://github.test/runs/1'
const RUN_LINK = `<${RUN_URL}|Web release 2 run>`
const PREVIEW_URL = 'https://release-1-113-0-web.preview.test'
const PREVIEW_LINK = `<${PREVIEW_URL}|Open the preview>`

const CI_ENV = { GITHUB_REF_NAME: BRANCH, GITHUB_SHA: SHA, COMMIT_URL, RUN_URL, PREVIEW_URL }

const postCiResult = (results: Record<string, string>, env: Record<string, string> = {}) => {
  const slack = stubSlack()
  const result = run(['ci-result'], { ...slack.env, ...CI_ENV, NEEDS: jobs(results), ...env })
  return { result, posts: slack.posts() }
}

afterAll(() => {
  roots.forEach((root) => fs.rmSync(root, { recursive: true, force: true }))
})

describe('release-slack.sh post', () => {
  it('posts the lines as one message to the webhook, without the empty lines', () => {
    const slack = stubSlack()

    const result = run(['post', 'First line', '', 'Last line'], slack.env)

    expect(result.status).toBe(0)
    expect(slack.posts()).toEqual([{ url: WEBHOOK, payload: { text: 'First line\nLast line' } }])
  })

  it('posts to the channel in SLACK_CHANNEL', () => {
    const slack = stubSlack()

    run(['post', 'Published'], { ...slack.env, SLACK_CHANNEL: '#topic-wallet-releases' })

    expect(slack.posts()).toEqual([{ url: WEBHOOK, payload: { text: 'Published', channel: '#topic-wallet-releases' } }])
  })

  it('posts nothing and succeeds when no webhook is configured', () => {
    const slack = stubSlack()

    const result = run(['post', 'Published'], { ...slack.env, SLACK_WEBHOOK_URL: '' })

    expect(result.status).toBe(0)
    expect(result.stdout).toContain('No Slack webhook configured')
    expect(slack.posts()).toEqual([])
  })

  it('fails when every line is empty', () => {
    const slack = stubSlack()

    const result = run(['post', '', ''], slack.env)

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Give at least one non-empty line to post.')
    expect(slack.posts()).toEqual([])
  })

  it('fails when Slack rejects the message', () => {
    const slack = stubSlack(22)

    expect(run(['post', 'Published'], slack.env).status).not.toBe(0)
  })
})

describe('release-slack.sh ci-result', () => {
  it('posts that the release is ready for QA, with the preview, when every job passed', () => {
    const { result, posts } = postCiResult({ checks: 'success', e2e: 'success', preview: 'success' })

    expect(result.status).toBe(0)
    expect(posts).toEqual([
      {
        url: WEBHOOK,
        payload: {
          text: [`✅ ${RELEASE} · ready for QA at ${COMMIT}`, PREVIEW_LINK, RUN_LINK].join('\n'),
        },
      },
    ])
  })

  it('posts the failed jobs and the live preview when a check failed but the preview deployed', () => {
    const { posts } = postCiResult({ checks: 'success', e2e: 'failure', preview: 'success' })

    expect(posts).toEqual([
      {
        url: WEBHOOK,
        payload: {
          text: [
            `❌ ${RELEASE} · failed: e2e at ${COMMIT}`,
            `The preview is live, so QA can start: ${PREVIEW_LINK}`,
            'Step 3 publishes only after Web release 2 passes. Decide how to handle the failure.',
            RUN_LINK,
          ].join('\n'),
        },
      },
    ])
  })

  it('posts no preview link when the preview did not deploy', () => {
    const { posts } = postCiResult({ checks: 'success', e2e: 'failure', preview: 'failure' }, { PREVIEW_URL: '' })

    expect(posts).toEqual([
      {
        url: WEBHOOK,
        payload: {
          text: [`❌ ${RELEASE} · failed: e2e, preview at ${COMMIT}`, RUN_LINK].join('\n'),
        },
      },
    ])
  })

  it('counts a cancelled job as failed', () => {
    const { posts } = postCiResult({ checks: 'cancelled', e2e: 'success', preview: 'success' })

    expect(posts[0].payload).toEqual({ text: expect.stringContaining('failed: checks at commit') })
  })

  it('fails without posting when NEEDS is not a JSON object', () => {
    const { result, posts } = postCiResult({}, { NEEDS: 'not json' })

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('NEEDS is not a JSON object of job results')
    expect(posts).toEqual([])
  })

  it('fails without posting when a required variable is missing', () => {
    const { result, posts } = postCiResult({ e2e: 'success' }, { RUN_URL: '' })

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Set RUN_URL for release-slack.sh.')
    expect(posts).toEqual([])
  })
})

const WORKFLOW = 'Web release 3: Publish'
const FAILURE_ENV = { GITHUB_WORKFLOW: WORKFLOW, GITHUB_REF_NAME: BRANCH, RUN_URL }
const OPEN_RUN = `<${RUN_URL}|Open the run> to re-run the failed jobs or read the logs`

const postRunFailure = (results: Record<string, string>, env: Record<string, string> = {}) => {
  const slack = stubSlack()
  const result = run(['run-failure'], { ...slack.env, ...FAILURE_ENV, NEEDS: jobs(results), ...env })
  return { result, posts: slack.posts() }
}

describe('release-slack.sh run-failure', () => {
  it('posts the workflow, the branch and the failed job, without the skipped jobs', () => {
    const { result, posts } = postRunFailure({ check: 'success', build: 'failure', attest: 'skipped' })

    expect(result.status).toBe(0)
    expect(posts).toEqual([
      {
        url: WEBHOOK,
        payload: { text: [`❌ ${WORKFLOW} failed on \`${BRANCH}\`: build`, OPEN_RUN].join('\n') },
      },
    ])
  })

  it('lists every failed job', () => {
    const { posts } = postRunFailure({ build: 'failure', publish: 'failure' })

    expect(posts[0].payload).toEqual({ text: expect.stringContaining(': build, publish\n') })
  })

  it('fails without posting when no job failed', () => {
    const { result, posts } = postRunFailure({ build: 'success', publish: 'cancelled' })

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('NEEDS has no failed job')
    expect(posts).toEqual([])
  })

  it('fails without posting when a required variable is missing', () => {
    const { result, posts } = postRunFailure({ build: 'failure' }, { GITHUB_WORKFLOW: '' })

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Set GITHUB_WORKFLOW for release-slack.sh.')
    expect(posts).toEqual([])
  })
})

describe('release-slack.sh', () => {
  it('fails with the usage for an unknown command', () => {
    const result = run(['announce'], stubSlack().env)

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Usage: release-slack.sh post LINE... | ci-result | run-failure')
  })
})
