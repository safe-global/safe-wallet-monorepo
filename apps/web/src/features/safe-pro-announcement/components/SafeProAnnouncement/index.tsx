import { ArrowUpRight } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import { SAFE_PRO_ANNOUNCEMENT_URL } from '@/config/constants'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { trackSafeProBannerClick, type SafeProBannerLocation } from '../../utils/trackSafeProBannerClick'
import SafeProHero from '@safe-global/views/components/common/SafeProHero'
import css from './styles.module.css'

const SafeProAnnouncement = ({ location, onDismiss }: { location: SafeProBannerLocation; onDismiss?: () => void }) => {
  useTrackOnce(SAFE_PRO_EVENTS.SAFE_PRO_BANNER_VIEWED, { [MixpanelEventParams.LOCATION]: location })

  return (
    <div className="p-1">
      <SafeProHero />

      <div className="flex flex-col items-center gap-6 px-8 py-6">
        <div className="flex flex-col items-center gap-3">
          <Typography variant="h4" align="center">
            Your Workspace moves to <span className={css.highlight}>Safe Pro</span> on Oct 6, 2026
          </Typography>

          <Typography variant="paragraph" color="muted" align="center">
            Safe Pro will add advanced security checks, sponsored transactions and policies. Your Safe accounts remain
            available outside of the Workspace. Starting October 6, you can claim up to two months of Safe Pro for free
            for this Workspace.
          </Typography>
        </div>

        <div className="flex shrink-0 gap-3">
          {onDismiss && (
            <Button size="lg" variant="secondary" onClick={onDismiss}>
              Got it
            </Button>
          )}

          <Button
            size="lg"
            render={
              <a
                onClick={() => trackSafeProBannerClick(location, SAFE_PRO_ANNOUNCEMENT_URL)}
                href={SAFE_PRO_ANNOUNCEMENT_URL}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            Learn more
            <ArrowUpRight data-icon="inline-end" className={cn('text-icon-brand', css.arrow)} />
          </Button>
        </div>
      </div>
    </div>
  )
}

export default SafeProAnnouncement
