import type { ReactElement } from 'react'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import {
  NESTED_SAFES_LINK_TEXT,
  NESTED_SAFES_NOT_SUPPORTED_TEXT,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'

const NestedSafesNoticeDescription = (): ReactElement => (
  <>
    {NESTED_SAFES_NOT_SUPPORTED_TEXT}{' '}
    <ExternalLink href={HelpCenterArticle.NESTED_SAFES}>{NESTED_SAFES_LINK_TEXT}</ExternalLink>
  </>
)

export default NestedSafesNoticeDescription
