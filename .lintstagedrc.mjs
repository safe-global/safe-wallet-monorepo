export default {
  '**/*': ['biome format --write --no-errors-on-unmatched'],
  'apps/mobile/assets/fonts/safe-icons/safe-icons.icomoon.json': [
    'node ./apps/mobile/scripts/generateIconTypes.js',
    'git add ./apps/mobile/src/types/iconTypes.ts',
  ],
}
