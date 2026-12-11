import type { ReactElement } from 'react'
import { Alert, AlertDescription } from '@safe-global/views/components/ui/alert'
import { Button } from '@safe-global/views/components/ui/button'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import { Typography } from '@safe-global/views/components/ui/typography'

export function SupportSessionPanel({
  signInLink,
  error,
  onRetry,
  onClose,
}: {
  signInLink?: ReactElement
  error?: string
  onRetry: () => void
  onClose: () => void
}) {
  return (
    <div className="fixed bottom-6 right-6 flex w-[340px] max-w-[calc(100vw-48px)] flex-col gap-4 rounded-lg bg-card p-6 shadow-lg">
      <Typography variant="h4">Help and support</Typography>
      {signInLink ? (
        <>
          <Typography>Sign in to your Workspace to access support.</Typography>
          <Button render={signInLink}>Sign in</Button>
        </>
      ) : error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <Spinner aria-label="Loading support" />
      )}
      {error && <Button onClick={onRetry}>Try again</Button>}
      <a href="https://help.safe.global" target="_blank" rel="noreferrer" className="text-primary underline">
        Documentation
      </a>
      <Button onClick={onClose}>Close support</Button>
    </div>
  )
}
