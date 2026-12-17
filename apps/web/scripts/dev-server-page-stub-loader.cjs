/** Turbopack loader: replaces a page module with an empty component. Used only for the dev server compile. */
module.exports = function devServerPageStubLoader() {
  return 'export default function DevServerPageStub() {\n  return null\n}\n'
}
