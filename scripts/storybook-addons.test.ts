import { readFileSync } from 'fs'
import path from 'path'
import * as ts from 'typescript'

const APPS = path.resolve(__dirname, '../apps')
const STORYBOOK_CONFIGS = ['mobile/.storybook/main.ts', 'web/.storybook/main.ts', 'web/.storybook-vite/main.ts']

const getAddonName = (element: ts.Expression): string | undefined => {
  if (ts.isStringLiteral(element)) {
    return element.text
  }
  const property = ts.isObjectLiteralExpression(element)
    ? element.properties.find((item) => item.name?.getText() === 'name')
    : undefined
  return property && ts.isPropertyAssignment(property) ? getAddonName(property.initializer) : undefined
}

const readAddons = (file: string): string[] => {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf-8'), ts.ScriptTarget.Latest, true)
  const addons: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isPropertyAssignment(node) && node.name.getText() === 'addons') {
      const elements = ts.isArrayLiteralExpression(node.initializer) ? node.initializer.elements : []
      addons.push(...elements.flatMap((element) => getAddonName(element) ?? []))
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return addons
}

const readInstalledPackages = (file: string): string[] => {
  const packageJson = path.join(APPS, path.relative(APPS, file).split(path.sep)[0], 'package.json')
  const { dependencies, devDependencies } = JSON.parse(readFileSync(packageJson, 'utf-8'))
  return Object.keys({ ...dependencies, ...devDependencies })
}

describe('Storybook addons', () => {
  it.each(STORYBOOK_CONFIGS)('%s uses only addons that its package.json lists', (config) => {
    const file = path.join(APPS, config)

    const addons = readAddons(file)

    expect(addons).not.toHaveLength(0)
    expect(readInstalledPackages(file)).toEqual(expect.arrayContaining(addons))
  })
})
