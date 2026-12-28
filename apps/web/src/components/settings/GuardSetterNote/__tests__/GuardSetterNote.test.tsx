import { faker } from '@faker-js/faker'
import { useCurrentSpaceId } from '@/features/spaces/public/hooks/useCurrentSpaceId'
import * as useChains from '@/hooks/useChains'
import { render, screen } from '@/tests/test-utils'
import GuardSetterNote from '..'

jest.mock('@/features/spaces/public/hooks/useCurrentSpaceId')

const SPACE_ID = faker.string.uuid()

const renderRefused = ({ spaceId, isPoliciesEnabled }: { spaceId: string | null; isPoliciesEnabled: boolean }) => {
  jest.mocked(useCurrentSpaceId).mockReturnValue(spaceId)
  jest.spyOn(useChains, 'useHasFeature').mockReturnValue(isPoliciesEnabled)
  render(<GuardSetterNote status="refused" refetch={jest.fn()} />)
}

describe('GuardSetterNote', () => {
  it('should, when the Workspace is known, link to its Policies page', () => {
    renderRefused({ spaceId: SPACE_ID, isPoliciesEnabled: true })

    expect(screen.getByRole('link', { name: 'Policies page' })).toHaveAttribute(
      'href',
      `/spaces/policies?spaceId=${SPACE_ID}`,
    )
  })

  it.each([
    ['the Workspace is not known', { spaceId: null, isPoliciesEnabled: true }],
    ['the Policies page is off', { spaceId: SPACE_ID, isPoliciesEnabled: false }],
  ])('should, when %s, name the page without a link', (_, setup) => {
    renderRefused(setup)

    expect(screen.getByText(/Policies page/)).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
