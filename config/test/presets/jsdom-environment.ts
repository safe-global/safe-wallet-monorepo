import { builtinEnvironments, type Environment } from 'vitest/runtime'

const { jsdom } = builtinEnvironments

const NODE_WEB_APIS = [
  'AbortController',
  'AbortSignal',
  'Blob',
  'BroadcastChannel',
  'FormData',
  'Headers',
  'ReadableStream',
  'Request',
  'Response',
  'TextDecoder',
  'TextDecoderStream',
  'TextEncoder',
  'TextEncoderStream',
  'TransformStream',
  'URL',
  'URLSearchParams',
  'WritableStream',
  'fetch',
  'structuredClone',
] as const

type EnvironmentOptions = Parameters<Environment['setup']>[1]

// Vitest keys the options of a docblock by the environment's path.
const toJsdomOptions = ({ jsdom: configOptions, ...docblockOptions }: EnvironmentOptions) => ({
  jsdom: Object.assign({ url: 'http://localhost' }, configOptions, ...Object.values(docblockOptions)),
})

/** jsdom that keeps Node's fetch family: jsdom's own Blob, FormData and URL are incomplete, and MSW needs one matching set. */
const environment: Environment = {
  name: 'jsdom-with-node-web-apis',
  viteEnvironment: 'client',
  async setup(global, options) {
    const nodeWebApis = Object.fromEntries(NODE_WEB_APIS.map((name) => [name, global[name]]))
    const { DOMException } = global
    const instance = await jsdom.setup(global, toJsdomOptions(options))
    // Outside a VM context, only Node's DOMException extends the global Error.
    Object.assign(global, nodeWebApis, { DOMException })
    return instance
  },
  async setupVM(options) {
    const instance = await jsdom.setupVM!(toJsdomOptions(options))
    Object.assign(instance.getVmContext(), Object.fromEntries(NODE_WEB_APIS.map((name) => [name, globalThis[name]])))
    return instance
  },
}

export default environment
