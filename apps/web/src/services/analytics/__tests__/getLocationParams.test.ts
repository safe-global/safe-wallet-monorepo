import { faker } from '@faker-js/faker'
import { getLocationParams } from '../getLocationParams'
import { TrackingLocation } from '../mixpanel-events'

describe('getLocationParams', () => {
  it('sends the Workspace ID with a Workspace location', () => {
    const spaceId = faker.string.uuid()

    expect(getLocationParams(TrackingLocation.WORKSPACE, spaceId)).toEqual({
      Location: 'workspace',
      workspace_id: spaceId,
    })
  })

  it('leaves the Workspace ID out of a Safe location', () => {
    expect(getLocationParams(TrackingLocation.SAFE, faker.string.uuid())).toEqual({ Location: 'safe' })
  })
})
