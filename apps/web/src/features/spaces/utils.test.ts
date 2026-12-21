import { faker } from '@faker-js/faker'
import { formatDate, getInvitedByName, getChainIdsParam, isUnauthorized, toChainInfos } from './utils'
import { chainBuilder } from '@/tests/builders/chains'
import { spaceBuilder, spaceMemberBuilder } from '@/tests/builders/space'

const CURRENT_USER_ID = 1

const buildSpaceWithMember = (invitedByName?: string) =>
  spaceBuilder()
    .with({
      members: [
        spaceMemberBuilder()
          .with({ user: { id: CURRENT_USER_ID }, invitedByName })
          .build(),
      ],
    })
    .build()

describe('getInvitedByName', () => {
  it('returns undefined when no space is provided', () => {
    expect(getInvitedByName(undefined, CURRENT_USER_ID)).toBeUndefined()
  })

  it('returns invitedByName for the matching member', () => {
    const email = faker.internet.email()
    expect(getInvitedByName(buildSpaceWithMember(email), CURRENT_USER_ID)).toBe(email)
  })

  it('returns undefined when the current user is not a member', () => {
    expect(getInvitedByName(buildSpaceWithMember(faker.internet.email()), 999)).toBeUndefined()
  })

  it('returns undefined when there is no current user id', () => {
    expect(getInvitedByName(buildSpaceWithMember(faker.internet.email()), undefined)).toBeUndefined()
  })

  it('returns undefined when the member has no inviter name', () => {
    expect(getInvitedByName(buildSpaceWithMember(undefined), CURRENT_USER_ID)).toBeUndefined()
  })
})

describe('formatDate', () => {
  it('returns empty string for empty input', () => {
    expect(formatDate('')).toBe('')
  })

  it('returns empty string for invalid date', () => {
    expect(formatDate('not-a-date')).toBe('')
  })

  it('formats today as "Today at HH:MM"', () => {
    const now = new Date()
    const result = formatDate(now.toISOString())
    expect(result).toMatch(/^Today at /)
  })

  it('formats yesterday as "Yesterday at HH:MM"', () => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const result = formatDate(yesterday.toISOString())
    expect(result).toMatch(/^Yesterday at /)
  })

  it('formats older dates as "Mon DD at HH:MM"', () => {
    const result = formatDate('2025-01-15T10:30:00Z')
    expect(result).toMatch(/at /)
    expect(result).not.toMatch(/^Today/)
    expect(result).not.toMatch(/^Yesterday/)
  })
})

describe('getChainIdsParam', () => {
  it('dedupes the chains of a multichain selection', () => {
    const chainIds = getChainIdsParam([{ chainId: '1' }, { chainId: '11155111' }, { chainId: '1' }])

    expect(chainIds).toBe('1,11155111')
  })

  it('returns an empty string when nothing is selected', () => {
    expect(getChainIdsParam([])).toBe('')
  })
})

describe('toChainInfos', () => {
  it('reads the name, logo and short name of each chain from the configs', () => {
    const chain = chainBuilder().build()

    expect(toChainInfos([chain.chainId], [chain])).toEqual([
      {
        chainId: chain.chainId,
        chainName: chain.chainName,
        chainLogoUri: chain.chainLogoUri ?? null,
        shortName: chain.shortName,
      },
    ])
  })

  it('falls back to the chain id for a chain without a config', () => {
    const chainId = faker.string.numeric(5)

    expect(toChainInfos([chainId], [])).toEqual([
      { chainId, chainName: chainId, chainLogoUri: null, shortName: chainId },
    ])
  })
})

describe('isUnauthorized', () => {
  it.each([401, 403, 404])('treats a %s from the Workspace endpoint as no access', (status) => {
    expect(isUnauthorized({ status, data: undefined })).toBe(true)
  })

  it.each([400, 429, 500])('does not treat a %s as no access', (status) => {
    expect(isUnauthorized({ status, data: undefined })).toBe(false)
  })

  it('does not treat a missing error as no access', () => {
    expect(isUnauthorized(undefined)).toBe(false)
  })

  it('does not treat a network error as no access', () => {
    expect(isUnauthorized({ status: 'FETCH_ERROR', error: faker.lorem.sentence() })).toBe(false)
  })
})
