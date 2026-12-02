import { useState, type ReactElement } from 'react'
import { Check, CodeXml, Copy, ExternalLink, KeyRound, TriangleAlert } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@safe-global/views/components/ui/dialog'
import { Input } from '@safe-global/views/components/ui/input'
import { Label } from '@safe-global/views/components/ui/label'
import { cn } from '@safe-global/views/utils/cn'
import type { Shell } from './useShell'

const DEVELOPER_PORTAL_URL = process.env.NEXT_PUBLIC_DEVELOPER_PORTAL_URL || 'https://developer.safe.global/login'
const DOCS_URL = 'https://docs.safe.global'

// Made up for the demo: what each plan's key allows.
const QUOTAS: Record<string, { requests: string; rate: string; webhooks: boolean }> = {
  Free: { requests: '100K requests a month', rate: '5 a second', webhooks: false },
  Starter: { requests: '1M requests a month', rate: '10 a second', webhooks: true },
  Business: { requests: '10M requests a month', rate: '20 a second', webhooks: true },
  Enterprise: { requests: 'Custom volume', rate: 'Custom rate', webhooks: true },
}

const SNIPPET = (key: string) =>
  `curl https://api.safe.global/tx-service/eth/api/v2/safes/<safe-address>/ \\\n  -H "Authorization: Bearer ${key}"`

/** A key made in the browser, so the mock never ships a real-looking secret. */
const mockKey = (): string => {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return `safe_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
}

const CopyButton = ({ value, label }: { value: string; label: string }) => {
  const [isCopied, setIsCopied] = useState(false)
  const copy = () =>
    void navigator.clipboard?.writeText(value).then(() => {
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 2000)
    })
  return (
    <Button variant="outline" size="sm" onClick={copy} aria-label={label}>
      {isCopied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {isCopied ? 'Copied' : 'Copy'}
    </Button>
  )
}

const ExternalButton = ({ href, children }: { href: string; children: string }) => (
  <Button
    variant="ghost"
    size="sm"
    nativeButton={false}
    render={<a href={href} target="_blank" rel="noopener noreferrer" />}
  >
    {children}
    <ExternalLink aria-hidden />
  </Button>
)

/**
 * Get a Safe API key without leaving the app or signing up anywhere: the Workspace's wallet sign-in vouches for it.
 * Mock only; creating a key needs a backend endpoint that doesn't exist yet.
 */
export const ApiKeyDialog = ({
  shell,
  open,
  onClose,
}: {
  shell: Shell
  open: boolean
  onClose: () => void
}): ReactElement => {
  const { workspace, isWorkspace } = shell
  const [name, setName] = useState(workspace.name)
  const [key, setKey] = useState<string | null>(null)
  const plan = workspace.summary.badge
  const quota = QUOTAS[plan] ?? QUOTAS.Free

  const close = () => {
    setKey(null)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent size="sm" data-testid="unified-api-key-dialog">
        <DialogHeader divided="subtle">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
              <CodeXml className="size-5" aria-hidden />
            </span>
            <div className="flex flex-col gap-1">
              <DialogTitle>{key ? 'Your API key is ready' : 'Get a Safe API key'}</DialogTitle>
              <DialogDescription>
                {key
                  ? 'Use it to read Safes, transactions and balances from your own code.'
                  : 'Read Safes, transactions and balances from your own code. No developer portal account needed.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {key ? (
          <div className="flex flex-col gap-5 px-4 py-4">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">API key</span>
              <div className="flex gap-2">
                <code
                  className="flex min-w-0 flex-1 items-center truncate rounded-md border border-border bg-muted px-3 font-mono text-xs"
                  data-testid="unified-api-key"
                >
                  {key}
                </code>
                <CopyButton value={key} label="Copy API key" />
              </div>
              <p className="flex items-center gap-1.5 text-xs text-warning-strong">
                <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
                Copy it now. We only show it once.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Try it</span>
                <CopyButton value={SNIPPET(key)} label="Copy the example request" />
              </div>
              <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed">
                {SNIPPET('$SAFE_API_KEY')}
              </pre>
            </div>

            <div className="flex flex-wrap gap-1">
              <ExternalButton href={DOCS_URL}>Read the docs</ExternalButton>
              <ExternalButton href={DEVELOPER_PORTAL_URL}>Manage keys</ExternalButton>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5 px-4 py-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="api-key-name">Key name</Label>
              <Input id="api-key-name" value={name} onChange={(event) => setName(event.target.value)} />
              <p className="text-xs text-muted-foreground">So you can tell keys apart later.</p>
            </div>

            <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
              <span className="flex items-center gap-2 text-sm font-medium">
                On {plan}
                <Badge variant="outline" size="sm">
                  Included
                </Badge>
              </span>
              <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
                <li>{quota.requests}</li>
                <li>Up to {quota.rate}</li>
                <li>{quota.webhooks ? 'Webhooks for new transactions' : 'Webhooks on Starter and up'}</li>
              </ul>
            </div>

            <p className={cn('flex items-start gap-2 text-xs text-muted-foreground')}>
              <KeyRound className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {isWorkspace
                ? `The key belongs to ${workspace.name}, made with the wallet you're signed in with.`
                : "You'll sign one message with your wallet to prove it's you. No email, no password."}
            </p>
          </div>
        )}

        <DialogFooter divided="subtle">
          {key ? (
            <Button size="lg" className="w-full" onClick={close}>
              Done
            </Button>
          ) : (
            <div className="flex w-full gap-2">
              <Button variant="outline" size="lg" className="flex-1" onClick={close}>
                Cancel
              </Button>
              <Button
                size="lg"
                className="flex-1"
                disabled={!name.trim()}
                onClick={() => setKey(mockKey())}
                data-testid="unified-api-key-create"
              >
                {isWorkspace ? 'Create key' : 'Sign and create key'}
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
