import { defineConfig, mergeConfig } from 'vitest/config'
import preset from '../../config/test/presets/vitest-preset.mts'

export default mergeConfig(preset, defineConfig({}))
