import type { ReactNode } from 'react'
import type { SectionHeading } from './types'

/** A type section's title and right-hand detail, or the heading it is shown under instead */
export const sectionHeading = (
  heading: SectionHeading | undefined,
  title: string,
  rightNode?: ReactNode,
): { title: ReactNode; rightNode?: ReactNode } => {
  if (!heading) {
    return { title, rightNode }
  }
  return {
    title: heading.title,
    rightNode: heading.action ? (
      <span className="flex items-center gap-2">
        {rightNode}
        {heading.action}
      </span>
    ) : (
      rightNode
    ),
  }
}
