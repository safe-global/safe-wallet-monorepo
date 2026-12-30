import { jestExpoSnapshotSerializer } from 'vitest-expo/snapshot-serializer'

type Serializer = typeof jestExpoSnapshotSerializer
type RenderedNode = Parameters<Serializer['serialize']>[0]

const withoutRefProps = (node: RenderedNode): RenderedNode => {
  const props = Object.fromEntries(Object.entries(node.props).filter(([name]) => !name.endsWith('Ref')))
  const children = node.children?.map((child) => (typeof child === 'string' ? child : withoutRefProps(child))) ?? null
  // The serializer recognises a rendered node by this symbol, which is not enumerable
  return { $$typeof: Symbol.for('react.test.json'), type: node.type, props, children }
}

/** Leaves out props such as `nativeViewRef`: a ref holds the mounted instance, which prints React's internals. */
export const snapshotSerializer: Serializer = {
  ...jestExpoSnapshotSerializer,
  serialize: (node, ...options) => jestExpoSnapshotSerializer.serialize(withoutRefProps(node), ...options),
}
