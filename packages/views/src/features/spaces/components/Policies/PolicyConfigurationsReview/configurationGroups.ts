/** The groups a policy change's configurations are shown in, other than its token transfers */
export type ConfigurationGroup = 'signerActions' | 'everythingElse' | 'otherConfigurations' | 'housekeeping'

/** Each configuration group of `groups`, its configurations mapped with `toConfiguration` */
export const mapConfigurationGroups = <T, U>(
  { signerActions, everythingElse, otherConfigurations, housekeeping }: Record<ConfigurationGroup, T[]>,
  toConfiguration: (configuration: T) => U,
): Record<ConfigurationGroup, U[]> => ({
  signerActions: signerActions.map(toConfiguration),
  everythingElse: everythingElse.map(toConfiguration),
  otherConfigurations: otherConfigurations.map(toConfiguration),
  housekeeping: housekeeping.map(toConfiguration),
})
