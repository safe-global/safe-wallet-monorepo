import type { ReactElement } from 'react'
import { Clock, ShieldCheck, UsersRound } from 'lucide-react'
import PolicyIntroDialog, {
  type PolicyIntroExplainer,
} from '@safe-global/views/features/spaces/components/Policies/PolicyIntroDialog'
import { POLICY_CHANGE_DELAY } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { RECIPIENT_ALLOWLIST_ACKNOWLEDGEMENT } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistIntroDialog/acknowledgement'
import RecipientAllowlistPreview from './RecipientAllowlistPreview'

const EXPLAINERS: PolicyIntroExplainer[] = [
  { Icon: UsersRound, text: 'You choose who can receive funds and which tokens.' },
  { Icon: ShieldCheck, text: "It's checked onchain, so a blocked action fails even if every signer approves it." },
  { Icon: Clock, text: `Every change needs a transaction and waits ${POLICY_CHANGE_DELAY} before it applies.` },
]

export interface RecipientAllowlistIntroDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onProceed: () => void
}

const RecipientAllowlistIntroDialog = ({
  open,
  onOpenChange,
  onProceed,
}: RecipientAllowlistIntroDialogProps): ReactElement => (
  <PolicyIntroDialog
    open={open}
    onOpenChange={onOpenChange}
    onProceed={onProceed}
    title="Allowlist"
    explainers={EXPLAINERS}
    preview={<RecipientAllowlistPreview />}
    acknowledgement={RECIPIENT_ALLOWLIST_ACKNOWLEDGEMENT}
    proceedLabel="Set up allowlist"
    testId="recipient-allowlist-intro-dialog"
  />
)

export default RecipientAllowlistIntroDialog
