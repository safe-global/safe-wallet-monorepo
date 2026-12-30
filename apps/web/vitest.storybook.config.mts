import webConfig from './vitest.config.mts'

export default {
  ...webConfig,
  test: {
    ...webConfig.test,
    include: ['src/**/*.stories.test.tsx', '../../packages/views/src/**/*.stories.test.tsx'],
    exclude: undefined,
  },
}
