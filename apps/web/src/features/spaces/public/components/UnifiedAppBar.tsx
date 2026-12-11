import dynamic from '@/utils/dynamic'

// Not gated: a design prototype behind its own switch, off in production builds
const UnifiedAppBar = dynamic(() =>
  import('../../components/Sidebar/unified/AppBar').then((mod) => ({ default: mod.UnifiedAppBar })),
)

export default UnifiedAppBar
