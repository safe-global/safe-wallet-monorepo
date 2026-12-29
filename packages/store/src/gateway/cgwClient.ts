import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query/react'
import { REHYDRATE } from 'redux-persist'
import type { UnknownAction } from '@reduxjs/toolkit'
import type { CombinedState } from '@reduxjs/toolkit/query'

// Export these route patterns for use in platform-specific code
export const CREDENTIAL_ROUTES = [
  /^\/v1\/users/,
  /^\/v1\/spaces/,
  /^\/v1\/billing/,
  /^\/v1\/surveys/,
  /^\/v1\/auth/,
  /^\/v2\/register\/notifications$/,
  /^\/v2\/chains\/[^/]+\/notifications\/devices/,
]

const IS_BEHIND_IAP = process.env.NEXT_PUBLIC_IS_BEHIND_IAP === 'true'

const SUBSCRIPTIONS_ROUTE = /^\/v1\/billing\/spaces\/[^/]+\/subscriptions(\?.*)?$/

let baseUrl: null | string = null
export const setBaseUrl = (url: string) => {
  baseUrl = url
}

export const getBaseUrl = () => {
  return baseUrl
}

const URL_ORIGIN = /^https?:\/\/[^/]+/
// `.` and `..`, also percent-encoded
const DOT_SEGMENT = /(^|[\\/])(\.|%2e){1,2}([\\/]|$)/i

const toGatewayPath = (url: string): string =>
  baseUrl && url.startsWith(baseUrl) ? url.slice(baseUrl.length) : url.replace(URL_ORIGIN, '')

/** Accepts a gateway path or a full URL: mobile and the session listener only have the latter. */
export function isCredentialRoute(url: string) {
  const path = toGatewayPath(url)
  if (DOT_SEGMENT.test(path.split(/[?#]/)[0])) {
    return false
  }

  return IS_BEHIND_IAP || CREDENTIAL_ROUTES.some((route) => route.test(path))
}

// Hook for customizing headers - this can be overridden by platform-specific code
type PrepareHeadersHook = (headers: Headers, url: string, endpoint: string) => Headers | Promise<Headers>

// Default implementation (does nothing)
let customPrepareHeaders: PrepareHeadersHook = (headers) => headers

// Setter for the custom hook
export const setPrepareHeadersHook = (hook: PrepareHeadersHook) => {
  customPrepareHeaders = hook
}

// Hook for handling response - this can be overridden by platform-specific code
type HandleResponseHook = (response: Response, url: string) => void | Promise<void>

// Default implementation (does nothing)
let customHandleResponse: HandleResponseHook = () => {}

// Setter for the custom hook
export const setHandleResponseHook = (hook: HandleResponseHook) => {
  customHandleResponse = hook
}

/** Resolves true when the platform removed the cause of the error, so the request is sent once more. */
type RecoverErrorHook = (error: FetchBaseQueryError) => Promise<boolean>

let customRecoverError: RecoverErrorHook = async () => false

export const setRecoverErrorHook = (hook: RecoverErrorHook) => {
  customRecoverError = hook
}

export const rawBaseQuery = fetchBaseQuery({
  baseUrl: '/',
  headers: {
    Accept: 'application/json',
  },
  prepareHeaders: async (headers, api) => {
    // Extract URL from API arguments
    let url = ''

    if (typeof api.endpoint === 'string') {
      url = api.endpoint
    }

    if (api.arg) {
      // Handle both string and object arg types
      if (typeof api.arg === 'string') {
        url = api.arg
      } else if (typeof api.arg === 'object' && 'url' in api.arg) {
        url = api.arg.url as string
      }
    }

    // Apply platform-specific header customization
    return customPrepareHeaders(headers, url, api.endpoint as string)
  },
})

// An interpolated path param that resolved to '', e.g. `/v1/chains//safes//messages`.
export const hasEmptyPathSegment = (url: string): boolean =>
  url
    .split('?')[0]
    .split('/')
    .slice(1)
    .some((segment) => segment === '')

export const dynamicBaseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  const resolvedBaseUrl = getBaseUrl()

  if (!resolvedBaseUrl) {
    throw new Error('baseUrl not set. Call setBaseUrl before using the cgwClient')
  }

  const urlEnd = typeof args === 'string' ? args : args.url

  if (hasEmptyPathSegment(urlEnd)) {
    return {
      error: {
        status: 'CUSTOM_ERROR',
        error: `Refusing to request ${urlEnd}: a path parameter is empty`,
      },
    }
  }

  const adjustedUrl = `${resolvedBaseUrl}${urlEnd}`

  // Check for credential override in extraOptions (this is where RTK Query passes the options)
  const forceOmitCredentials =
    extraOptions && typeof extraOptions === 'object' && 'forceOmitCredentials' in extraOptions
      ? (extraOptions as Record<string, unknown>).forceOmitCredentials
      : false

  const shouldIncludeCredentials = !forceOmitCredentials && isCredentialRoute(urlEnd)

  const adjustedArgs = {
    ...(typeof args === 'string' ? { method: 'GET' } : args),
    url: adjustedUrl,
    credentials: shouldIncludeCredentials ? ('include' as RequestCredentials) : ('omit' as RequestCredentials),
  }

  const send = async () => {
    const result = await rawBaseQuery(adjustedArgs, api, extraOptions)

    // Apply platform-specific response handling
    if (result.meta?.response) {
      await customHandleResponse(result.meta.response, urlEnd)
    }
    return result
  }

  let response = await send()
  if (response.error && (await customRecoverError(response.error))) {
    response = await send()
  }

  if (response.error?.status === 404 && SUBSCRIPTIONS_ROUTE.test(urlEnd)) {
    return { data: [], meta: response.meta }
  }

  return response
}

export const cgwClient = createApi({
  baseQuery: dynamicBaseQuery,
  endpoints: () => ({}),
  extractRehydrationInfo: (
    action: UnknownAction,
    { reducerPath },
  ): CombinedState<Record<string, never>, never, 'api'> | undefined => {
    if (action.type === REHYDRATE && action.payload) {
      // Use type assertion to tell TypeScript the expected structure
      const payload = action.payload as {
        [key: string]: { api?: unknown }
      }

      if (payload[reducerPath] && 'api' in payload[reducerPath]) {
        return payload[reducerPath].api as CombinedState<Record<string, never>, never, 'api'>
      }
    }
    return undefined
  },
})
