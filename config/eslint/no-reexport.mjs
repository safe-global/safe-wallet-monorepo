// Type-only re-exports are erased at build time, so only value re-exports count.
export const noReexportRules = [
  "ExportAllDeclaration[exportKind='value']",
  "ExportNamedDeclaration[source][exportKind='value']:has(ExportSpecifier[exportKind='value'])",
].map((selector) => ({
  selector,
  message: 'Do not re-export from another module. Import the name from the file that declares it.',
}))
