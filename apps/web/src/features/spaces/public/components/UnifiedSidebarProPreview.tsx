import dynamic from '@/utils/dynamic'

// Not gated: a design prototype behind its own switch, off in production builds
const UnifiedSidebarProPreview = dynamic(() =>
  import('../../components/Sidebar/unified/ProPreview').then((mod) => ({ default: mod.ProPreview })),
)

export default UnifiedSidebarProPreview
