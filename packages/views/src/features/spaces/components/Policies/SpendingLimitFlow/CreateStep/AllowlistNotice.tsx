import type { ReactElement } from 'react'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { Alert, AlertDescription, AlertSeverityIcon, AlertTitle } from '@safe-global/views/components/ui/alert'
import { ALLOWLIST_NOTICE_DESCRIPTION, ALLOWLIST_NOTICE_LINK, ALLOWLIST_NOTICE_TITLE } from '../constants'

/** The chosen Safe has an active recipient allowlist, whose guard refuses the spending limit change. */
const AllowlistNotice = (): ReactElement => (
  <Alert variant="warning" data-testid="spending-limit-allowlist-notice">
    <AlertSeverityIcon variant="warning" />
    <AlertTitle>{ALLOWLIST_NOTICE_TITLE}</AlertTitle>
    <AlertDescription>
      {ALLOWLIST_NOTICE_DESCRIPTION}{' '}
      <ExternalLink href={HelpCenterArticle.POLICIES}>{ALLOWLIST_NOTICE_LINK}</ExternalLink>
    </AlertDescription>
  </Alert>
)

export default AllowlistNotice
