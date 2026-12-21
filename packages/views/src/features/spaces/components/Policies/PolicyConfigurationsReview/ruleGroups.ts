/** The groups a policy change's rules are shown in, other than its token transfers */
export type RuleGroup = 'signerActions' | 'everythingElse' | 'otherRules' | 'housekeeping'

/** Each rule group of `groups`, its rules mapped with `toRule` */
export const mapRuleGroups = <T, U>(
  { signerActions, everythingElse, otherRules, housekeeping }: Record<RuleGroup, T[]>,
  toRule: (rule: T) => U,
): Record<RuleGroup, U[]> => ({
  signerActions: signerActions.map(toRule),
  everythingElse: everythingElse.map(toRule),
  otherRules: otherRules.map(toRule),
  housekeeping: housekeeping.map(toRule),
})
