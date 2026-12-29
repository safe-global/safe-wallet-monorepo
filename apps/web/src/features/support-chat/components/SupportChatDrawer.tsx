import { Button } from '@safe-global/views/components/ui/button'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Typography } from '@safe-global/views/components/ui/typography'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import { overlayVariants } from '@safe-global/views/components/ui/overlay'
import { cn } from '@safe-global/views/utils/cn'

// Types
type ChatStatus = 'idle' | 'waiting' | 'config-sent' | 'ready' | 'error'

type SupportChatMessage =
  | { type: 'pylon-request-config' }
  | { type: 'pylon-chat-ready' }
  | { type: 'pylon-chat-error'; reason?: string }
  | { type: 'pylon-chat-size'; width?: number; height?: number }
  | { type: 'pylon-config'; payload?: { chatSettings?: Record<string, unknown> } }
  | { type: 'pylon-open-chat' }
  | { type: 'pylon-close-chat' }
  | { type: 'pylon-chat-closed' }

// Constants
const RATE_LIMIT_CONFIG = { MAX_MESSAGES: 10, WINDOW_MS: 1000 } as const
const CONNECTION_TIMEOUT_MS = 20_000
const FRAME_DIMENSIONS = {
  DEFAULT_WIDTH: 360,
  DEFAULT_HEIGHT: 520,
  MIN_WIDTH: 300,
  MAX_WIDTH: 420,
  MIN_HEIGHT: 420,
} as const

// Utils
function useRateLimit(maxMessages = RATE_LIMIT_CONFIG.MAX_MESSAGES, windowMs = RATE_LIMIT_CONFIG.WINDOW_MS) {
  const timestamps = useRef<number[]>([])

  const isRateLimited = useCallback(() => {
    const now = Date.now()
    timestamps.current = timestamps.current.filter((t) => now - t < windowMs)
    if (timestamps.current.length >= maxMessages) {
      return true
    }
    timestamps.current.push(now)
    return false
  }, [maxMessages, windowMs])

  return { isRateLimited }
}

const SENSITIVE_PATTERNS = ['APP_ID', 'PYLON', 'configuration', 'config']

function sanitizeError(error: string): string {
  const hasConfigInfo = SENSITIVE_PATTERNS.some((pattern) => error.toUpperCase().includes(pattern.toUpperCase()))
  if (hasConfigInfo) {
    return 'Configuration error. Please contact support.'
  }
  return 'Support chat unavailable. Please try again later.'
}

import type { SupportChatConfig, UserIdentity } from '../public/hooks/useSupportChat'

export interface SupportChatDrawerProps {
  open: boolean
  onClose: () => void
  onRetry?: () => void
  config: SupportChatConfig
  user: UserIdentity
}

const ERROR_STATE = {
  heading: 'Support chat is unavailable',
  subheading: 'Please try again or visit our help center.',
}

function SupportChatDrawer({ open, onClose, onRetry, config, user }: SupportChatDrawerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const [status, setStatus] = useState<ChatStatus>('idle')
  const [error, setError] = useState<string>('')
  const [frameKey, setFrameKey] = useState(0)
  const [frameDimensions, setFrameDimensions] = useState<{ width: number; height: number }>({
    width: FRAME_DIMENSIONS.DEFAULT_WIDTH,
    height: FRAME_DIMENSIONS.DEFAULT_HEIGHT,
  })

  const { isRateLimited } = useRateLimit()

  const chatUrl = useMemo(() => {
    const url = config.chatUrl
    if (!url) {
      return null
    }
    const isLocalhost = url.includes('localhost') || url.includes('127.0.0.1')
    if (!isLocalhost && !url.startsWith('https://')) {
      return null
    }
    return url
  }, [config.chatUrl])

  const chatOrigin = useMemo(() => {
    if (!chatUrl) {
      return null
    }
    try {
      return new URL(chatUrl).origin
    } catch {
      return null
    }
  }, [chatUrl])

  const displayName = useMemo(() => {
    if (user.name) {
      return user.name
    }
    if (user.email) {
      return user.email.split('@')[0]
    }
    return 'Safe User'
  }, [user])

  const sendConfig = useCallback(() => {
    if (!iframeRef.current || !config.appId || !chatOrigin) {
      setError('Missing chat configuration')
      setStatus('error')
      return
    }

    if (isRateLimited()) {
      return
    }

    const chatSettings = user.jwt
      ? {
          app_id: config.appId,
          email: user.email,
          jwt: user.jwt,
        }
      : {
          app_id: config.appId,
          email: user.email || `guest@${config.aliasDomain}`,
          name: displayName,
          avatar_url: user.avatarUrl,
          account_id: user.accountId,
          account_external_id: user.accountId,
        }

    try {
      iframeRef.current.contentWindow?.postMessage({ type: 'pylon-config', payload: { chatSettings } }, chatOrigin)

      setStatus((current) => (current === 'ready' || current === 'error' ? current : 'config-sent'))
    } catch {
      setError('Failed to configure support chat')
      setStatus('error')
    }
  }, [
    config.appId,
    config.aliasDomain,
    chatOrigin,
    displayName,
    isRateLimited,
    user.accountId,
    user.avatarUrl,
    user.email,
    user.jwt,
  ])

  useEffect(() => {
    if (!open) {
      return
    }

    if (!chatUrl) {
      setError('Invalid chat configuration')
      setStatus('error')
      return
    }

    setError('')
    setStatus('waiting')
  }, [open, chatUrl, chatOrigin])

  const waitingForChat = open && status !== 'ready' && status !== 'error'
  useEffect(() => {
    if (!waitingForChat) return
    const timer = setTimeout(() => {
      setError('Support did not connect. Check your connection and try again.')
      setStatus('error')
    }, CONNECTION_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [waitingForChat, frameKey])

  // Refresh the host's token without replacing an open conversation.
  useEffect(() => {
    if (open && user.jwt && status === 'ready') sendConfig()
  }, [open, user.jwt, status, sendConfig])

  const retry = () => {
    if (onRetry) {
      onRetry()
      return
    }
    setError('')
    setStatus('waiting')
    setFrameKey((key) => key + 1)
  }

  useEffect(() => {
    if (!open || !chatOrigin) {
      return
    }

    const listener = (event: MessageEvent<SupportChatMessage>) => {
      if (!event.data) {
        return
      }

      const isPylonMessage = event.data.type?.startsWith('pylon-')
      if (!isPylonMessage) {
        return
      }

      const isValidOrigin = event.origin === chatOrigin && event.source === iframeRef.current?.contentWindow

      if (!isValidOrigin) {
        return
      }
      if (isRateLimited()) {
        return
      }

      switch (event.data.type) {
        case 'pylon-request-config':
          sendConfig()
          break

        case 'pylon-chat-ready':
          setStatus('ready')
          break

        case 'pylon-chat-error':
          setStatus('error')
          setError(sanitizeError(event.data.reason || 'Unknown error'))
          break

        case 'pylon-chat-size':
          if (event.data.width && event.data.height) {
            setFrameDimensions({
              width: Math.min(FRAME_DIMENSIONS.MAX_WIDTH, Math.max(FRAME_DIMENSIONS.MIN_WIDTH, event.data.width)),
              height: Math.min(window.innerHeight - 32, Math.max(FRAME_DIMENSIONS.MIN_HEIGHT, event.data.height)),
            })
          }
          break

        case 'pylon-close-chat':
        case 'pylon-chat-closed':
          onClose()
          break

        default:
          break
      }
    }

    window.addEventListener('message', listener)
    return () => window.removeEventListener('message', listener)
  }, [chatOrigin, open, sendConfig, isRateLimited, onClose])

  const isError = status === 'error'
  const showPlaceholder = status !== 'ready'

  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 768

  const chatWidth = Math.min(frameDimensions.width, viewportWidth)
  const chatHeight = Math.min(frameDimensions.height, viewportHeight)

  if (!open) {
    return null
  }

  return (
    <>
      {/* Same scrim as every dialog/sheet/drawer; only the layer differs (the chat panel above
          sits at 1301, below the overlay layer the modal surfaces share). */}
      <div aria-hidden onClick={onClose} className={cn(overlayVariants({ transition: 'mount' }), 'z-[1300]')} />
      <div
        className="fixed bottom-0 left-0 z-[1301] h-screen max-h-screen w-screen max-w-[100vw] origin-bottom-left animate-in fade-in zoom-in-95 slide-in-from-bottom-2 duration-150 sm:bottom-[72px] sm:left-6 sm:h-auto sm:max-h-[calc(100vh-88px)] sm:w-[var(--chat-w)] sm:max-w-[var(--chat-w)]"
        style={{ ['--chat-w' as string]: `${chatWidth}px` }}
      >
        <div
          className={cn(
            'relative max-h-full max-w-full shrink-0 self-start overflow-visible transition-[background-color,box-shadow] duration-[120ms] ease-linear',
            showPlaceholder
              ? 'bg-[var(--color-background-paper)] sm:rounded-lg sm:shadow-lg'
              : 'bg-transparent shadow-none',
          )}
          style={{
            width: isError ? FRAME_DIMENSIONS.DEFAULT_WIDTH : chatWidth,
            height: isError ? FRAME_DIMENSIONS.MIN_HEIGHT : chatHeight,
            minWidth: isError ? FRAME_DIMENSIONS.MIN_WIDTH : undefined,
            minHeight: isError ? FRAME_DIMENSIONS.MIN_HEIGHT : undefined,
          }}
        >
          {showPlaceholder && (
            <div className="absolute inset-0 z-[1] flex flex-col items-center justify-center gap-4 bg-[var(--color-background-paper)] px-6 text-center">
              {isError ? (
                <div className="max-w-[320px] rounded-lg bg-transparent p-6 text-center shadow-none">
                  <Typography variant="h3">{ERROR_STATE.heading}</Typography>
                  <Typography variant="paragraph-small" color="muted">
                    {error || ERROR_STATE.subheading}
                  </Typography>
                  <Button onClick={retry}>Try again</Button>
                  <Button onClick={onClose}>Close support</Button>
                  <a
                    href="https://help.safe.global"
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline"
                  >
                    Help center
                  </a>
                </div>
              ) : (
                <>
                  <Spinner className="size-8" />
                  <Typography variant="paragraph">Launching support chat…</Typography>
                  <Typography variant="paragraph-small" color="muted">
                    Please wait while we connect you to Safe Support.
                  </Typography>
                </>
              )}
            </div>
          )}

          {chatUrl && (
            <iframe
              key={frameKey}
              ref={iframeRef}
              src={chatUrl}
              title="Safe Support Chat"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
              style={{
                border: 0,
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                visibility: isError ? 'hidden' : 'visible',
              }}
              onLoad={() => {
                setStatus((prev) => (prev === 'ready' || prev === 'error' ? prev : 'waiting'))
              }}
            />
          )}
        </div>
      </div>
    </>
  )
}

export default SupportChatDrawer
