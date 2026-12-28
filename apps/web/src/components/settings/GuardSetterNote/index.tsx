import type { ReactElement } from 'react'
import { FEATURES } from '@safe-global/utils/utils/chains'
import GuardSetterNoteView from '@safe-global/views/components/settings/GuardSetterNote'
import { AppRoutes } from '@/config/routes'
import type { GuardSetterAccess } from '@/features/policy-guard/public/hooks/useGuardSetterAccess'
import { useCurrentSpaceId } from '@/features/spaces/public/hooks/useCurrentSpaceId'
import { useHasFeature } from '@/hooks/useChains'

const GuardSetterNote = ({ status, refetch }: GuardSetterAccess): ReactElement => {
  const spaceId = useCurrentSpaceId()
  const isPoliciesEnabled = useHasFeature(FEATURES.POLICIES)
  const policiesHref =
    spaceId && isPoliciesEnabled ? { pathname: AppRoutes.spaces.policies, query: { spaceId } } : undefined

  return <GuardSetterNoteView status={status} onRetry={refetch} policiesHref={policiesHref} />
}

export default GuardSetterNote
