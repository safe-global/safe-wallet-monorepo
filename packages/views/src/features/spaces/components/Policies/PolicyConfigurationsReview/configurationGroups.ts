/** The groups a policy change's configurations are shown in, other than its token transfers */
export type ConfigurationGroup = 'signerActions' | 'otherConfigurations' | 'removedConfigurations'

/** Each configuration group of `groups`, its configurations mapped with `toConfiguration` */
export const mapConfigurationGroups = <T, U>(
  { signerActions, otherConfigurations, removedConfigurations }: Record<ConfigurationGroup, T[]>,
  toConfiguration: (configuration: T, index: number) => U,
): Record<ConfigurationGroup, U[]> => ({
  signerActions: signerActions.map(toConfiguration),
  otherConfigurations: otherConfigurations.map(toConfiguration),
  removedConfigurations: removedConfigurations.map(toConfiguration),
})
