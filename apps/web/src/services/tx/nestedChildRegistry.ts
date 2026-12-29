/** Hands a value from a child Safe's tx flow to the nested Safe wallet that sends for that child */
export const createNestedChildRegistry = <V>() => {
  const byChildHash = new Map<string, V>()

  // Exposes `value` under the child's safeTxHash for the duration of `send`
  const withChild = async <T>(childSafeTxHash: string, value: V | undefined, send: () => Promise<T>): Promise<T> => {
    if (!value) {
      return send()
    }

    const key = childSafeTxHash.toLowerCase()
    byChildHash.set(key, value)
    try {
      return await send()
    } finally {
      // An overlapping call for the same hash may have replaced the entry
      if (byChildHash.get(key) === value) {
        byChildHash.delete(key)
      }
    }
  }

  const get = (childSafeTxHash: string): V | undefined => byChildHash.get(childSafeTxHash.toLowerCase())

  return { withChild, get }
}
