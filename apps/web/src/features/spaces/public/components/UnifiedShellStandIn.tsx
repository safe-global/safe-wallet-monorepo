import dynamic from '@/utils/dynamic'

// Not gated: a design prototype behind its own switch, off in production builds
const UnifiedShellStandIn = dynamic(() =>
  import('../../components/Sidebar/unified/ShellStandIn').then((mod) => ({ default: mod.ShellStandIn })),
)

export default UnifiedShellStandIn
