// biome-ignore-all lint: this mock keeps the style of the module that it replaces
// Mock Expo fast refresh for Storybook
// Prevents "React Refresh runtime should not be included in the production bundle" error

module.exports = {
  // No-op exports
  __esModule: true,
  default: {},
};
