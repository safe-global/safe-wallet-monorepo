import { useEffect } from 'react'
import { useOverlay } from '@/services/overlay-queue/useOverlay'
import { useAppSelector } from '@/store'
import { selectCookieBanner } from '@/store/popupSlice'
import ActiveWorkspaceTour from './ActiveWorkspaceTour'
import { useCanShowWorkspaceTour } from './hooks/useCanShowWorkspaceTour'
import { useWorkspaceTourOpen } from './hooks/useWorkspaceTourOpen'
import { useWorkspaceTourVisit } from './hooks/useWorkspaceTourVisit'

const WorkspaceTour = () => {
  const canShowTour = useCanShowWorkspaceTour()
  const { isOpen, open, close } = useWorkspaceTourOpen()
  const { markSeen } = useWorkspaceTourVisit(canShowTour, open)
  // The cookie banner is outside the overlay queue and can cover the tour's targets
  const cookieBanner = useAppSelector(selectCookieBanner)
  const isShown = useOverlay({ kind: 'guide', isDue: canShowTour && isOpen && !cookieBanner.open, onShown: markSeen })

  useEffect(() => {
    if (!canShowTour) {
      close()
    }
  }, [canShowTour, close])

  if (!isShown) {
    return null
  }

  return <ActiveWorkspaceTour onClose={close} />
}

export default WorkspaceTour
