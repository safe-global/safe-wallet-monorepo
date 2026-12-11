import { useSupportChat } from '../public/hooks/useSupportChat'
import SupportChatDrawer from './SupportChatDrawer'

export default function LegacySupportChat(props: { open: boolean; onClose: () => void }) {
  const { config, user } = useSupportChat()
  return <SupportChatDrawer {...props} config={config} user={user} />
}
