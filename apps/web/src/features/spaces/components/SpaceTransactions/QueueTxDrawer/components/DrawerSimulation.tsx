import type { ReactElement } from 'react'
import NextLink from 'next/link'
import { Button } from '@safe-global/views/components/ui/button'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { AppRoutes } from '@/config/routes'
import { useSafeLinkQuery } from '@/hooks/useSafeLinkQuery'
import type { DrawerSimulationState } from '../hooks/useDrawerSimulation'

const Muted = ({ children }: { children: string }): ReactElement => (
  <span className="text-sm text-muted-foreground">{children}</span>
)

const SetupLink = (): ReactElement => {
  const query = useSafeLinkQuery()
  return (
    <NextLink href={{ pathname: AppRoutes.settings.environmentVariables, query }} className="text-sm underline">
      Set up simulation
    </NextLink>
  )
}

const getResultLabel = (success: boolean): string => (success ? 'Simulation successful' : 'Simulation failed')

const getErrorMessage = (ownTenderly: boolean): string =>
  ownTenderly ? 'Simulation failed. Check your Tenderly API URL and access token.' : "The simulation couldn't run"

/** The Simulation row of the Security section: a button, its outcome, or why it can't run */
const DrawerSimulation = ({ state }: { state: DrawerSimulationState }): ReactElement => {
  switch (state.kind) {
    case 'unavailable':
      return <Muted>{state.reason}</Muted>
    case 'loading':
      return <Skeleton aria-label="Loading simulation" className="h-5 w-24" />
    case 'setup':
      return <SetupLink />
    case 'ready':
      return (
        <Button variant="outline" size="xs" disabled={!state.onSimulate} onClick={state.onSimulate}>
          Simulate
        </Button>
      )
    case 'running':
      return (
        <Button variant="outline" size="xs" disabled>
          <Spinner />
          Simulating
        </Button>
      )
    case 'done':
      return <ExternalLink href={state.link}>{getResultLabel(state.success)}</ExternalLink>
    case 'error':
      return <Muted>{getErrorMessage(state.ownTenderly)}</Muted>
  }
}

export default DrawerSimulation
