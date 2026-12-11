## Icon Set

The icon font is generated with the [IcoMoon](https://icomoon.io) editor from the SVG icons in `source-svgs` (exported from Figma). To add or change an icon:

1. Add the SVG to `source-svgs`.
2. Upload the icons to the IcoMoon editor and generate the font.
3. Extract the download into the `safe-icons` folder.
4. Copy `safe-icons.icomoon.json` and `safe-icons.ttf` to `assets/fonts/safe-icons`.
5. Commit. A lint-staged hook runs `generate:icons` when `safe-icons.icomoon.json` changes, which regenerates the icon names. Run it manually with `yarn workspace @safe-global/mobile generate:icons`.
