import type { ReactNode } from 'react'
import { Settings2 } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { HELP_CENTER_URL } from '@safe-global/utils/config/constants'
import PickerSection from '@safe-global/views/features/spaces/components/PickerSection'

interface MyAccountsSectionProps {
  count: number
  onManageList: () => void
  children: ReactNode
}

const MyAccountsSection = ({ count, onManageList, children }: MyAccountsSectionProps) => (
  <PickerSection
    title="Add from My accounts"
    count={count}
    action={
      <Button type="button" variant="ghost" size="sm" onClick={onManageList} data-testid="open-manage-trusted-safes">
        <Settings2 className="size-4" />
        Manage list
      </Button>
    }
    description={
      <>
        Only Safe accounts you confirmed appear here, to protect you from impersonation.{' '}
        <ExternalLink href={HELP_CENTER_URL} noIcon className="underline">
          Learn more
        </ExternalLink>
      </>
    }
  >
    {children}
  </PickerSection>
)

export default MyAccountsSection
