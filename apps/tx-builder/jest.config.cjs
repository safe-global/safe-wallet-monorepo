/** @type {import('jest').Config} */
const config = {
  testEnvironment: 'jest-fixed-jsdom',
  roots: ['<rootDir>/src'],
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
  moduleNameMapper: {
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '\\.(jpg|jpeg|png|gif|webp)$': '<rootDir>/src/__mocks__/fileMock.js',
    '\\.svg$': '<rootDir>/src/test/svgMock.ts',
    '^\\.\\./(?:\\.\\./)?utils/env$': '<rootDir>/src/utils/__mocks__/env.ts',
    '^@safe-global/utils/(.*)$': '<rootDir>/../../packages/utils/src/$1',
  },
  transform: {
    // faker v10 is ESM-only; below ES2022, TS emits its class fields before super() and they throw
    '^.+\\.(ts|tsx)$|/@faker-js/faker/.+\\.js$': [
      'ts-jest',
      {
        useESM: true,
        tsconfig: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'bundler',
          allowImportingTsExtensions: false,
          noEmit: false,
        },
      },
    ],
  },
  transformIgnorePatterns: ['node_modules/(?!(@safe-global|@faker-js/faker)/)'],
  testMatch: ['**/*.test.ts', '**/*.test.tsx'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/*.d.ts', '!src/main.tsx', '!src/vite-env.d.ts'],
}

module.exports = config
