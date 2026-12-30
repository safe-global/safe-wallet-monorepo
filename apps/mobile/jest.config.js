// Set timezone to UTC for consistent date formatting across environments
process.env.TZ = 'UTC'

module.exports = {
  preset: 'jest-expo',
  clearMocks: true,
  moduleDirectories: ['node_modules', 'src'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'mjs', 'cjs', 'jsx', 'json', 'node', 'mp4'],
  modulePathIgnorePatterns: ['<rootDir>/node_modules'],
  testMatch: ['<rootDir>/**/*.(spec|test).[jt]s?(x)'],
  // Resolves the web implementation of Reanimated and Worklets, which run without native modules
  resolver: 'react-native-reanimated/jest/resolver',
  collectCoverage: true,
  collectCoverageFrom: [
    './src/**',
    '!./src/**/*.stories.{js,jsx,ts,tsx}',
    '!./src/tests/**',
    '!./src/types/**',
    '!./src/**/*.snap',
  ],
  coverageReporters: ['json-summary', 'html', 'text-summary', 'lcov'],
  setupFilesAfterEnv: ['./src/tests/jest.setup.tsx'],
  moduleNameMapper: {
    '\\.(jpg|jpeg|png|gif|eot|otf|webp|svg|ttf|woff|woff2|mp4|webm|wav|mp3|m4a|aac|oga)$':
      '<rootDir>/__mocks__/fileMock.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|native-base|react-native-svg|@notifee/react-native|react-redux|@ledgerhq/.*|uuid|@reduxjs/toolkit|immer|@datadog/.*|tamagui|@tamagui/.*|@faker-js/faker|standard-navigation)',
  ],
  testPathIgnorePatterns: ['/node_modules/', '/e2e/'],
}
