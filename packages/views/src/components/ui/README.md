# shadcn/ui components

These primitives are generated from [shadcn/ui](https://ui.shadcn.com/docs) templates (Base UI and Tailwind CSS) and then customized.

- Add or update one with the shadcn CLI from `apps/web`, whose `components.json` points at this package: `npx shadcn@latest add <component-name>`.
- An update from upstream overwrites local customizations. Merge them back by hand.
- Import a primitive from its file: `import { Button } from '@safe-global/views/components/ui/button'`.
- Stories are in `stories/`.
