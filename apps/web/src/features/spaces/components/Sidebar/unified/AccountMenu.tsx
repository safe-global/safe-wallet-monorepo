import { useState, type ReactElement, type ReactNode } from 'react'
import { ArrowLeftRight, Check, LogOut, Mail, TriangleAlert, Wallet } from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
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
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'
import { cn } from '@safe-global/views/utils/cn'
import { useScenario, type AccountState } from './scenario'

// Made-up people for the demo, built at runtime so no real-looking address or email sits in the code.
const WALLET_A = `0x${'a11ce'.repeat(8)}`
const WALLET_B = `0x${'b0b'.repeat(13)}b`
const EMAIL = ['alex', 'acme.example'].join('@')
const ENS = 'alex.eth'

const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`

type Identity = { kind: 'wallet'; address: string; name: string } | { kind: 'email'; email: string }

/** Who's signed in, and which wallet signs, for each mock state. */
const ACCOUNTS: Record<Exclude<AccountState, 'real' | 'out'>, { signedIn: Identity; signer?: string }> = {
  wallet: { signedIn: { kind: 'wallet', address: WALLET_A, name: ENS }, signer: WALLET_A },
  email: { signedIn: { kind: 'email', email: EMAIL } },
  emailWallet: { signedIn: { kind: 'email', email: EMAIL }, signer: WALLET_A },
  mismatch: { signedIn: { kind: 'wallet', address: WALLET_A, name: ENS }, signer: WALLET_B },
}

const nameOf = (identity: Identity) => (identity.kind === 'wallet' ? identity.name : identity.email)

const Avatar = ({ identity, size = 24 }: { identity: Identity; size?: number }) =>
  identity.kind === 'wallet' ? (
    <Identicon address={identity.address} size={size} />
  ) : (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold uppercase"
      style={{ width: size, height: size }}
    >
      {identity.email[0]}
    </span>
  )

const MenuRow = ({ icon, children, onClick }: { icon: ReactNode; children: ReactNode; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-hidden [&_svg]:size-4 [&_svg]:text-muted-foreground"
  >
    {icon}
    {children}
  </button>
)

/**
 * One account in the app bar: who's signed in, and inside it, the wallet that signs. Replaces today's separate wallet
 * and profile chips. Mock, driven by the Account setting in the prototype panel.
 */
export const AccountMenu = ({ isCompact = false }: { isCompact?: boolean }): ReactElement | null => {
  const [{ account }, update] = useScenario()
  const [isOpen, setIsOpen] = useState(false)
  const [isSigningIn, setIsSigningIn] = useState(false)
  const set = (next: AccountState) => {
    setIsOpen(false)
    update({ account: next })
  }

  if (account === 'real') return null
  if (account === 'out') {
    return (
      <>
        <Button size="sm" onClick={() => setIsSigningIn(true)} data-testid="unified-sign-in">
          Sign in
        </Button>
        <SignInDialog open={isSigningIn} onClose={() => setIsSigningIn(false)} onSignedIn={set} />
      </>
    )
  }

  const { signedIn, signer } = ACCOUNTS[account]
  const isMismatch = account === 'mismatch'

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="chip"
            aria-label={`Account ${nameOf(signedIn)}`}
            data-testid="unified-account-chip"
          />
        }
      >
        <span className="relative shrink-0">
          <Avatar identity={signedIn} />
          {isMismatch && (
            <span
              className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-warning-strong ring-2 ring-background"
              aria-label="Signing with a different wallet"
            />
          )}
        </span>
        {!isCompact && <span className="text-xs font-normal text-muted-foreground">{nameOf(signedIn)}</span>}
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-72 flex-col gap-3 p-3" data-testid="unified-account-menu">
        <div className="flex items-center gap-3">
          <Avatar identity={signedIn} size={36} />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">{nameOf(signedIn)}</span>
            <span className="truncate text-xs text-muted-foreground">
              {signedIn.kind === 'wallet' ? `Signed in with ${short(signedIn.address)}` : 'Signed in with email'}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-lg bg-muted/60 p-2.5">
          <span className="text-xs text-muted-foreground">Signs transactions</span>
          {signer ? (
            <span className="flex items-center gap-2 text-sm">
              <Identicon address={signer} size={20} />
              <span className="flex-1 truncate">{signer === WALLET_A ? ENS : short(signer)}</span>
              <span className="text-xs text-muted-foreground">MetaMask</span>
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">No wallet yet. Add one when you need to sign.</span>
          )}
          {isMismatch && (
            <p className="flex items-start gap-1.5 text-xs text-warning-strong">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {`This isn't the wallet you signed in with. Your Workspace access stays with ${ENS}.`}
            </p>
          )}
        </div>

        <div className="flex flex-col">
          {isMismatch && (
            <>
              <MenuRow icon={<ArrowLeftRight />} onClick={() => set('wallet')}>
                Switch back to {ENS}
              </MenuRow>
              <MenuRow icon={<Check />} onClick={() => set('wallet')}>
                Sign in as {short(WALLET_B)}
              </MenuRow>
            </>
          )}
          {account === 'email' && (
            <MenuRow icon={<Wallet />} onClick={() => set('emailWallet')}>
              Add a wallet
            </MenuRow>
          )}
          {signer && !isMismatch && (
            <MenuRow icon={<ArrowLeftRight />} onClick={() => set('mismatch')}>
              Switch wallet
            </MenuRow>
          )}
          <MenuRow icon={<LogOut />} onClick={() => set('out')}>
            Sign out
          </MenuRow>
        </div>
      </PopoverContent>
    </Popover>
  )
}

type Step = 'choose' | 'wallet' | 'email' | 'code'

const WalletStep = ({
  index,
  title,
  hint,
  state,
}: {
  index: number
  title: string
  hint: string
  state: 'done' | 'now' | 'next'
}) => (
  <li className="flex items-start gap-3">
    <span
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium',
        state === 'done'
          ? 'bg-success-tint text-success-strong'
          : state === 'now'
            ? 'bg-foreground text-background'
            : 'bg-muted text-muted-foreground',
      )}
    >
      {state === 'done' ? <Check className="size-3.5" aria-hidden /> : index}
    </span>
    <span className="flex flex-col gap-0.5">
      <span className={cn('text-sm font-medium', state === 'next' && 'text-muted-foreground')}>{title}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </span>
  </li>
)

/** One sign-in for Safes and Workspaces: a wallet in two prompts shown up front, or an email code. Mock. */
const SignInDialog = ({
  open,
  onClose,
  onSignedIn,
}: {
  open: boolean
  onClose: () => void
  onSignedIn: (account: AccountState) => void
}) => {
  const [step, setStep] = useState<Step>('choose')
  const [isConnected, setIsConnected] = useState(false)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const close = () => {
    setStep('choose')
    setIsConnected(false)
    setEmail('')
    setCode('')
    onClose()
  }
  const finish = (account: AccountState) => {
    close()
    onSignedIn(account)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent size="xs" data-testid="unified-sign-in-dialog">
        <DialogHeader divided="subtle">
          <DialogTitle>Sign in to Safe{'{Wallet}'}</DialogTitle>
          <DialogDescription>One account for your Safes and Workspaces.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 px-4 py-4">
          {step === 'choose' && (
            <>
              <Button size="lg" onClick={() => setStep('wallet')}>
                <Wallet aria-hidden />
                Continue with wallet
              </Button>
              <Button size="lg" variant="outline" onClick={() => setStep('email')}>
                <Mail aria-hidden />
                Continue with email
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Just looking? You can watch any Safe without signing in.
              </p>
            </>
          )}

          {step === 'wallet' && (
            <ol className="flex flex-col gap-4">
              <WalletStep
                index={1}
                title="Connect your wallet"
                hint="Pick it from the list"
                state={isConnected ? 'done' : 'now'}
              />
              <WalletStep
                index={2}
                title="Sign a message to verify it's you"
                hint="Free, and no transaction"
                state={isConnected ? 'now' : 'next'}
              />
            </ol>
          )}

          {step === 'email' && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="sign-in-email">Email</Label>
              <Input
                id="sign-in-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Your work email"
              />
              <p className="text-xs text-muted-foreground">We’ll send you a code. No password.</p>
            </div>
          )}

          {step === 'code' && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="sign-in-code">Code sent to {email}</Label>
              <Input
                id="sign-in-code"
                inputMode="numeric"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="6-digit code"
              />
              <p className="text-xs text-muted-foreground">
                You’ll add a wallet when you first need to sign a transaction.
              </p>
            </div>
          )}
        </div>

        {step !== 'choose' && (
          <DialogFooter divided="subtle">
            <div className="flex w-full gap-2">
              <Button variant="outline" size="lg" className="flex-1" onClick={() => setStep('choose')}>
                Back
              </Button>
              {step === 'wallet' && (
                <Button
                  size="lg"
                  className="flex-1"
                  onClick={() => (isConnected ? finish('wallet') : setIsConnected(true))}
                >
                  {isConnected ? 'Sign message' : 'Connect wallet'}
                </Button>
              )}
              {step === 'email' && (
                <Button size="lg" className="flex-1" disabled={!email.includes('@')} onClick={() => setStep('code')}>
                  Send code
                </Button>
              )}
              {step === 'code' && (
                <Button size="lg" className="flex-1" disabled={code.trim().length < 6} onClick={() => finish('email')}>
                  Verify
                </Button>
              )}
            </div>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Wraps today's wallet chip: shown as is for the Real wallet state, swapped for the mock account otherwise. */
export const AccountSlot = ({ realWallet, isCompact }: { realWallet: ReactNode; isCompact?: boolean }) => {
  const [{ account }] = useScenario()
  return account === 'real' ? <>{realWallet}</> : <AccountMenu isCompact={isCompact} />
}
