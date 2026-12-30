import { StyleSheet } from 'react-native'
import type { SnapshotSerializer } from 'vitest'

// Registered symbol, because a reused worker registers this serializer more than once
const CLEANED = Symbol.for('safe.cleanedNode')
const RENDERED_NODE = Symbol.for('react.test.json')

type RenderedNode = {
  [CLEANED]?: true
  $$typeof?: symbol
  type: string
  props: Record<string, unknown>
  children: (RenderedNode | string)[] | null
}

const DEFAULT_PROPS: Record<string, unknown> = { allowFontScaling: true, ellipsizeMode: 'tail', fadingEdgeLength: 0 }
const INTERNAL_PROPS = new Set(['collapsable', 'collapsableChildren', 'nativeID'])

const isEmptyObject = (value: unknown) =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && Object.keys(value).length === 0

/** A ref holds the mounted instance, which prints React's internals. */
const isPrinted = ([name, value]: [string, unknown]) =>
  value !== undefined &&
  typeof value !== 'function' &&
  !name.endsWith('Ref') &&
  !INTERNAL_PROPS.has(name) &&
  DEFAULT_PROPS[name] !== value &&
  !isEmptyObject(value)

const withoutUndefined = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(withoutUndefined)
  }
  if (value?.constructor !== Object) {
    return value
  }
  const entries = Object.entries(value).filter(([, entry]) => entry !== undefined)
  return Object.fromEntries(entries.map(([name, entry]) => [name, withoutUndefined(entry)]))
}

const cleanNode = (node: RenderedNode): RenderedNode => {
  const { style, ...rest } = node.props
  const props = withoutUndefined({ ...rest, style: StyleSheet.flatten(style as never) }) as RenderedNode['props']
  return {
    [CLEANED]: true,
    $$typeof: RENDERED_NODE,
    type: node.type.replace(/^RCT(Virtual)?/, ''),
    props: Object.fromEntries(Object.entries(props).filter(isPrinted)),
    children: node.children?.map((child) => (typeof child === 'string' ? child : cleanNode(child))) ?? null,
  }
}

/** Prints a rendered tree without the props that say nothing about what the user sees. */
export const snapshotSerializer: SnapshotSerializer = {
  test: (value) => value?.$$typeof === RENDERED_NODE && !value[CLEANED],
  serialize: (value, ...args) => {
    const [config, indentation, depth, refs, printer] = args
    return printer(cleanNode(value), config, indentation, depth, refs)
  },
}
