import type { Preview } from '@storybook/nextjs-vite'
import type React from 'react'
import { useEffect } from 'react'

import { initialize, mswLoader } from 'msw-storybook-addon'
import { MotionGlobalConfig } from 'motion/react'
import { configure } from 'storybook/test'

import '../src/styles/globals.css'
import { ShadcnProvider } from '../.storybook/shadcn'
import { mockChainHandlers } from '../.storybook/mockChains'

// Play functions wait for forms and pages to settle; on the CI runner that can take longer than the 1s default
configure({ asyncUtilTimeout: 10000 })

// The visual sweep asks for reduced motion; motion ignores it, so render its animations at their end state
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  MotionGlobalConfig.skipAnimations = true
}

// Initialize MSW for API mocking in Storybook. Initial handlers survive each story's own
// handlers (msw-storybook-addon resets to them), and a story's handlers still take priority.
initialize(
  {
    onUnhandledRequest: 'bypass', // Don't warn about unhandled requests
  },
  mockChainHandlers,
)

// Export decorators for use in individual stories
// These are not applied globally but can be imported and used per-story
export { withMockProvider } from '../.storybook/decorators'

const BACKGROUND_COLORS: Record<string, string> = { light: '#ffffff', dark: '#121312' }

// Syncs data-theme attribute and background color with the theme switcher
const ThemeSyncDecorator = (
  Story: React.ComponentType,
  context: { globals?: { theme?: string }; parameters?: { layout?: string } },
) => {
  const themeMode = context.globals?.theme || 'light'
  const backgroundColor = BACKGROUND_COLORS[themeMode] || BACKGROUND_COLORS.light
  // Skip padding for fullscreen layouts (page-level stories)
  const isFullscreen = context.parameters?.layout === 'fullscreen'

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode)
  }, [themeMode])

  return (
    <div style={{ backgroundColor, padding: isFullscreen ? 0 : '1rem' }}>
      <Story />
    </div>
  )
}

/** Safe{Wallet} viewport presets for responsive testing */
const SAFE_VIEWPORTS = {
  mobile: {
    name: 'Mobile',
    styles: {
      width: '375px',
      height: '667px',
    },
    type: 'mobile' as const,
  },
  tablet: {
    name: 'Tablet',
    styles: {
      width: '768px',
      height: '1024px',
    },
    type: 'tablet' as const,
  },
  desktop: {
    name: 'Desktop',
    styles: {
      width: '1280px',
      height: '800px',
    },
    type: 'desktop' as const,
  },
  desktopWide: {
    name: 'Desktop Wide',
    styles: {
      width: '1920px',
      height: '1080px',
    },
    type: 'desktop' as const,
  },
}

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Global theme for components',
      toolbar: {
        title: 'Theme',
        icon: 'paintbrush',
        items: [
          { value: 'light', title: 'Light', icon: 'sun' },
          { value: 'dark', title: 'Dark', icon: 'moon' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'light',
  },
  parameters: {
    options: {
      storySort: {
        order: [
          'Pages',
          [
            'Core',
            ['Home', 'Balances', 'Transactions', 'AddressBook', 'Settings'],
            'Features',
            ['Apps', 'Swap', 'Stake', 'Earn', 'Bridge'],
            'Onboarding',
            ['Welcome', 'NewSafe', 'MyAccounts', 'UserSettings', 'SpacesList'],
            'Spaces',
            'Static',
            ['Error', 'Legal', 'Handlers'],
          ],
          'Components',
          'Features',
          'UI',
        ],
      },
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: { disable: true },
    viewport: {
      viewports: SAFE_VIEWPORTS,
      defaultViewport: 'desktop',
    },
    chromatic: {
      modes: {
        light: { theme: 'light' },
        dark: { theme: 'dark' },
      },
    },
  },

  // MSW loader for API mocking
  loaders: [mswLoader],

  decorators: [
    // All components are shadcn now — wrap every story in the shadcn provider.
    (Story, context) => {
      const themeMode = (context.globals?.theme as 'light' | 'dark') || 'light'
      return (
        <ShadcnProvider dark={themeMode === 'dark'}>
          <Story />
        </ShadcnProvider>
      )
    },
    ThemeSyncDecorator,
  ],
}

export default preview
