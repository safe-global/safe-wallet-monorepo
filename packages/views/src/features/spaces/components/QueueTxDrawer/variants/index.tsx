import type { ReactElement } from 'react'
import type { SectionsState } from '../types'
import type { RenderParty } from '../components/RowValue/RowValue'
import BatchSection from './BatchSection/BatchSection'
import ContractCallSection from './ContractCallSection/ContractCallSection'
import SwapOrderSection from './SwapOrderSection/SwapOrderSection'
import { TypeSectionKind, type SectionHeading, type TypeSectionProps } from './types'

type Shared = { sections: SectionsState; renderParty: RenderParty; heading?: SectionHeading }

/** The section of the transaction's type, when its details are a list or a long block */
export const TypeSection = ({
  sections,
  renderParty,
  heading,
  ...props
}: TypeSectionProps & Shared): ReactElement | null => {
  const shared = { sections, renderParty, heading }
  switch (props.kind) {
    case TypeSectionKind.NONE:
      return null
    case TypeSectionKind.BATCH:
      return <BatchSection {...props} {...shared} />
    case TypeSectionKind.SWAP_ORDER:
      return <SwapOrderSection {...props} {...shared} />
    case TypeSectionKind.CONTRACT_CALL:
      return <ContractCallSection {...props} {...shared} />
    default: {
      const _exhaustive: never = props
      return _exhaustive
    }
  }
}
