import type { ReactElement, ReactNode } from 'react'
import { Check } from 'lucide-react'
import { DrawerFooter } from '@safe-global/views/components/common/Drawer/components/DrawerFooter'
import { Button } from '@safe-global/views/components/ui/button'
import useCopyToClipboard from '@/hooks/useCopyToClipboard'

export type CopyTransactionLinkProps = {
  transactionLink: string
  /** A second action, under the button. */
  children?: ReactNode
}

const CopyTransactionLink = ({ transactionLink, children }: CopyTransactionLinkProps): ReactElement => {
  const { copied, copy } = useCopyToClipboard()

  return (
    <DrawerFooter>
      <div className="flex flex-col gap-2">
        <Button className="w-full" onClick={() => copy(transactionLink)}>
          {copied && <Check data-icon="inline-start" className="text-green-600" />}
          {copied ? 'Copied!' : 'Copy transaction link'}
        </Button>

        {children}
      </div>
    </DrawerFooter>
  )
}

export default CopyTransactionLink
