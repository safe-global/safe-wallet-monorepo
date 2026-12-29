import jsdoc from 'eslint-plugin-jsdoc'

// Only rules against wrong or empty JSDoc: no rule asks for a doc comment or a tag.
export default {
  files: ['**/*.{ts,tsx,mts,cts}'],
  plugins: { jsdoc },
  rules: {
    'jsdoc/no-types': 'error',
    'jsdoc/informative-docs': 'error',
    'jsdoc/check-param-names': ['error', { checkDestructured: false, disableMissingParamChecks: true }],
  },
}
