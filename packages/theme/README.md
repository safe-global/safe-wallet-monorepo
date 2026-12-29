# @safe-global/theme

The single source of design tokens (colors, spacing, typography, radius) for the web and mobile apps.

## Consumers

| Consumer          | Generator                 | Output                                                            |
| ----------------- | ------------------------- | ----------------------------------------------------------------- |
| `apps/web`        | `src/generators/css-vars` | `apps/web/src/styles/vars.css`: CSS variables that Tailwind reads |
| `apps/mobile`     | `src/generators/tamagui`  | Tamagui tokens and themes                                         |
| `apps/drain-safe` | `src/generators/mui`      | An MUI theme object. No other workspace uses MUI.                 |

There is no barrel export. Import from a sub-path:

```typescript
import { lightPalette, darkPalette } from '@safe-global/theme/palettes'
import { generateTamaguiColorTokens } from '@safe-global/theme/generators/tamagui'
import { spacingMobile } from '@safe-global/theme/tokens/spacing'
```

## What the code does not make obvious

- **The base palettes hold the mobile colors.** `src/palettes/light.ts` and `dark.ts` feed Tamagui directly. Web and MUI use different tints for `error`, `info`, `success` and `warning`, and the `css-vars` and `mui` generators override them. To change one of these colors for mobile only, change the palette. To change it for web only, change the override in the generator.
- **Mobile inverts `.dark` and `.light` in dark mode.** In the dark palette, `.dark` is a light shade for foregrounds and `.light` is a dark shade for backgrounds. The web overrides keep `.dark` darker than `.main` in both modes.
- **Two spacing scales.** Mobile has a 4px base (`spacingMobile`) and web has an 8px base (`spacingWeb`).

## Changing a token

Edit `src/palettes/` or `src/tokens/`, and always update the light and the dark palette together. The commands to run afterwards are in [packages/AGENTS.md](../AGENTS.md#packagestheme).
