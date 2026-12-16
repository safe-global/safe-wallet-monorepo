import dynamic from '@/utils/dynamic'

// Not gated: a design prototype behind its own switch, off in production builds
const UnifiedSafeHeader = dynamic(() =>
  import('../../components/Sidebar/unified/SafeHeader').then((mod) => ({ default: mod.SafeHeader })),
)

export default UnifiedSafeHeader
