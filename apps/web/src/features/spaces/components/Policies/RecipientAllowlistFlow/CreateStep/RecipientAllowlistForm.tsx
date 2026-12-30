import type { ReactElement, ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import AllowlistSummary from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/AllowlistSummary'
import TokenRecipientsCard from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/TokenRecipientsCard'
import { useIsEditMode } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import { POPULAR_LOAD_ERROR_TEXT } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/TokenSelector/constants'
import {
  ADD_TOKEN_LABEL,
  EDIT_SUMMARY_DESCRIPTION,
  EDIT_SUMMARY_DETAILS,
  getEditSummaryTitle,
  NO_MORE_RECIPIENTS_TEXT,
  NO_MORE_TOKENS_OR_RECIPIENTS_TEXT,
  NO_MORE_TOKENS_TEXT,
  RETRY_LABEL,
  SPENDING_LIMITS_LOAD_ERROR_TEXT,
  TOKENS_LOAD_ERROR_TEXT,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { createAllowlistEntry, type AllowlistTokenEntry, type RecipientAllowlistFormValues } from '../types'
import type { HeldTokenAddresses } from '../hooks/useHeldTokenAddresses'
import type { SpendingLimitTokensResult } from '../hooks/useSpendingLimitTokens'
import type { AllowlistCapacity } from '../utils/allowlistCapacity'
import TokenField from './TokenField'
import RecipientsField from './RecipientsField'

export type RecipientAllowlistFormProps = {
  values: RecipientAllowlistFormValues
  onChange: (next: RecipientAllowlistFormValues) => void
  heldTokens: HeldTokenAddresses
  spendingLimits: SpendingLimitTokensResult
  account?: { chainId: string; address: string; label: string }
  capacity: AllowlistCapacity
  /** False when the picked Safe cannot take an allowlist: only `children` show. */
  showSections: boolean
  /** Between the edit summary and the cards: the account field and its banners. */
  children?: ReactNode
}

const LoadErrorAlert = ({
  message,
  onRetry,
  'data-testid': testId,
}: {
  message: string
  onRetry: () => void
  'data-testid': string
}): ReactElement => (
  <StatusAlert
    tone="error"
    description={message}
    action={
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        {RETRY_LABEL}
      </Button>
    }
    data-testid={testId}
  />
)

const LimitWarning = ({ text }: { text: string }): ReactElement => (
  <StatusAlert tone="warning" description={text} data-testid="allowlist-limit-warning" />
)

const AllowlistLimitNotice = ({
  sizeError,
  canAddToken,
  isAllowlistFull,
}: {
  sizeError?: string
  canAddToken: boolean
  isAllowlistFull: boolean
}): ReactElement | null => {
  if (sizeError) {
    return <StatusAlert tone="error" description={sizeError} data-testid="allowlist-size-error" />
  }
  if (canAddToken) {
    return null
  }
  return <LimitWarning text={isAllowlistFull ? NO_MORE_TOKENS_OR_RECIPIENTS_TEXT : NO_MORE_TOKENS_TEXT} />
}

/** One card per token with the recipients it can be sent to, like the spending limit form has one card per spender. */
const RecipientAllowlistForm = ({
  values,
  onChange,
  heldTokens,
  spendingLimits,
  account,
  capacity,
  showSections,
  children,
}: RecipientAllowlistFormProps): ReactElement => {
  const isEditMode = useIsEditMode()
  const accountKey = account ? `${account.chainId}:${account.address}` : 'none'
  const { entries } = values
  const { error: sizeError, canAddToken, fullEntryIds } = capacity
  const isAllowlistFull = !canAddToken && fullEntryIds.length === entries.length

  const setEntries = (next: AllowlistTokenEntry[]) => onChange({ ...values, entries: next })
  const updateEntry = (id: string, change: Partial<AllowlistTokenEntry>) =>
    setEntries(entries.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)))

  return (
    <>
      {showSections && isEditMode && account && (
        <AllowlistSummary
          title={getEditSummaryTitle(account.label)}
          description={EDIT_SUMMARY_DESCRIPTION}
          details={EDIT_SUMMARY_DETAILS}
        />
      )}

      {children}

      {showSections && (
        <div className="mt-1 flex flex-col gap-4" data-testid="allowlist-token-cards">
          {account && heldTokens.isError && (
            <LoadErrorAlert
              message={TOKENS_LOAD_ERROR_TEXT}
              onRetry={heldTokens.refetch}
              data-testid="allowlist-tokens-error"
            />
          )}

          {account && heldTokens.isPopularError && (
            <LoadErrorAlert
              message={POPULAR_LOAD_ERROR_TEXT}
              onRetry={heldTokens.refetchPopular}
              data-testid="allowlist-popular-tokens-error"
            />
          )}

          {account && spendingLimits.isError && (
            <LoadErrorAlert
              message={SPENDING_LIMITS_LOAD_ERROR_TEXT}
              onRetry={spendingLimits.refetch}
              data-testid="allowlist-spending-limits-error"
            />
          )}

          {entries.map(({ id, token, recipients }) => (
            <TokenRecipientsCard
              key={`${accountKey}-${id}`}
              token={
                <TokenField
                  token={token}
                  onChange={(next) => updateEntry(id, { token: next })}
                  heldTokens={heldTokens}
                  spendingLimits={spendingLimits}
                  excluded={entries.flatMap((entry) => (entry.id !== id && entry.token ? [entry.token.address] : []))}
                  disabled={!account}
                />
              }
              recipients={
                <>
                  <RecipientsField
                    recipients={recipients}
                    onChange={(next) => updateEntry(id, { recipients: next })}
                    safeAddress={account?.address}
                    chainId={account?.chainId}
                    disabled={!token || fullEntryIds.includes(id)}
                  />
                  {!sizeError && !isAllowlistFull && fullEntryIds.includes(id) && (
                    <LimitWarning text={NO_MORE_RECIPIENTS_TEXT} />
                  )}
                </>
              }
              onRemove={entries.length > 1 ? () => setEntries(entries.filter((entry) => entry.id !== id)) : undefined}
            />
          ))}

          <div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEntries([...entries, createAllowlistEntry()])}
              disabled={!account || !canAddToken}
              data-testid="add-token-btn"
            >
              <Plus />
              {ADD_TOKEN_LABEL}
            </Button>
          </div>

          <AllowlistLimitNotice sizeError={sizeError} canAddToken={canAddToken} isAllowlistFull={isAllowlistFull} />
        </div>
      )}
    </>
  )
}

export default RecipientAllowlistForm
