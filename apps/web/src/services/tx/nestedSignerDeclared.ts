import type { DeclaredAttribution } from '@safe-global/utils/utils/declaredAttribution'
import { createNestedChildRegistry } from './nestedChildRegistry'

const declaredRegistry = createNestedChildRegistry<DeclaredAttribution>()

// Exposes the child flow's attribution to the nested Safe wallet for the duration of `send`
export const withChildDeclared = declaredRegistry.withChild

export const getChildDeclared = declaredRegistry.get
