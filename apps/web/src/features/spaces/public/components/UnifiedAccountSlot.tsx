import dynamic from '@/utils/dynamic'

// Not gated: a design prototype behind its own switch, off in production builds
const UnifiedAccountSlot = dynamic(() =>
  import('../../components/Sidebar/unified/AccountMenu').then((mod) => ({ default: mod.AccountSlot })),
)

export default UnifiedAccountSlot
