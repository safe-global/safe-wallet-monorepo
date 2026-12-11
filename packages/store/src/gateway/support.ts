import { cgwClient } from './cgwClient'

export type SupportSession = {
  appId: string
  email: string
  jwt: string
  expiresAt: number
  supportEligible: boolean
  identityType?: 'email' | 'wallet'
}

function parseSession(value: unknown): SupportSession {
  if (
    !value ||
    typeof value !== 'object' ||
    !('appId' in value) ||
    typeof value.appId !== 'string' ||
    !('email' in value) ||
    typeof value.email !== 'string' ||
    !('jwt' in value) ||
    typeof value.jwt !== 'string' ||
    !('expiresAt' in value) ||
    typeof value.expiresAt !== 'number' ||
    !Number.isFinite(value.expiresAt) ||
    value.expiresAt <= Date.now() / 1000 ||
    ('identityType' in value && value.identityType !== 'email' && value.identityType !== 'wallet') ||
    !('supportEligible' in value) ||
    typeof value.supportEligible !== 'boolean'
  )
    throw new Error('Invalid support session')
  return {
    appId: value.appId,
    email: value.email,
    jwt: value.jwt,
    expiresAt: value.expiresAt,
    supportEligible: value.supportEligible,
    ...('identityType' in value && (value.identityType === 'email' || value.identityType === 'wallet')
      ? { identityType: value.identityType }
      : {}),
  }
}

export const supportApi = cgwClient.injectEndpoints({
  endpoints: (build) => ({
    createSupportSession: build.mutation<SupportSession, void>({
      query: () => ({ url: '/v1/support/session', method: 'POST', cache: 'no-store' }),
      transformResponse: parseSession,
    }),
    getSupportEligibility: build.query<{ supportEligible: boolean }, string>({
      // The argument isolates cached results by signed-in identity. CGW derives the user from the cookie.
      query: () => ({ url: '/v1/support/eligibility', cache: 'no-store' }),
      keepUnusedDataFor: 0,
    }),
  }),
})
