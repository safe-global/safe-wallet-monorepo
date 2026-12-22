import type { Meta, StoryObj } from '@storybook/react'
import { Typography } from '../typography'

const meta = {
  title: 'UI/Typography',
  component: Typography,
  decorators: [
    (Story) => (
      <div style={{ backgroundColor: 'var(--color-background-default)', padding: '2rem', minHeight: '100vh' }}>
        <Story />
      </div>
    ),
  ],
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'h1',
        'h2',
        'h3',
        'h4',
        'paragraph',
        'paragraph-medium',
        'paragraph-bold',
        'paragraph-small',
        'paragraph-small-medium',
        'paragraph-small-bold',
        'paragraph-mini',
        'paragraph-mini-medium',
        'paragraph-mini-bold',
        'code',
      ],
    },
    align: {
      control: 'select',
      options: ['left', 'center', 'right'],
    },
    color: {
      control: 'select',
      options: ['default', 'muted', 'supporting', 'subtle', 'strong', 'destructive', 'success', 'warning'],
    },
  },
} satisfies Meta<typeof Typography>

export default meta
type Story = StoryObj<typeof meta>

/**
 * All Figma typography variants. Default view.
 */
export const Default: Story = {
  tags: ['skip-visual-test'],
  args: {
    align: 'left',
  },
  parameters: {
    controls: { exclude: ['variant'] },
  },
  render: (args) => (
    <div className="space-y-8">
      <div>
        <Typography {...args} variant="h1">
          Heading 1 — 48px Semibold
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="h2">
          Heading 2 — 30px Semibold
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="h3">
          Heading 3 — 24px Semibold
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="h4">
          Heading 4 — 20px Semibold
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="paragraph">
          Paragraph — 16px Regular
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="paragraph-medium">
          Paragraph medium — 16px Medium
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="paragraph-bold">
          Paragraph bold — 16px Semibold
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="paragraph-small">
          Paragraph small — 14px Regular
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="paragraph-small-medium">
          Paragraph small medium — 14px Medium
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="paragraph-small-bold">
          Paragraph small bold — 14px Semibold
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="paragraph-mini">
          Paragraph mini — 12px Regular
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="paragraph-mini-medium">
          Paragraph mini medium — 12px Medium
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="paragraph-mini-bold">
          Paragraph mini bold — 12px Semibold
        </Typography>
      </div>
      <div>
        <Typography {...args} variant="code">
          Monospaced — 16px
        </Typography>
      </div>
    </div>
  ),
}

/**
 * The `color` variant group. `default` inherits the surrounding text color; the others set it.
 */
export const Colors: Story = {
  render: () => (
    <div className="space-y-8">
      <div>
        <Typography color="default">Default — inherits text color</Typography>
      </div>
      <div>
        <Typography color="muted">Muted — text-muted-foreground</Typography>
      </div>
      <div>
        <Typography color="supporting">Supporting — labels, hints and metadata</Typography>
      </div>
      <div>
        <Typography color="subtle">Subtle — a step quieter than supporting</Typography>
      </div>
      <div>
        <Typography color="strong">Strong — primary text color</Typography>
      </div>
      <div>
        <Typography color="destructive">Destructive — errors</Typography>
      </div>
      <div>
        <Typography color="success">Success</Typography>
      </div>
      <div>
        <Typography color="warning">Warning</Typography>
      </div>
    </div>
  ),
}

/**
 * The `align` variant group. `center` and `right` render as block-level to occupy the full width.
 */
export const Alignment: Story = {
  tags: ['skip-visual-test'],
  render: () => (
    <div className="space-y-8">
      <div>
        <Typography align="left">Left aligned</Typography>
      </div>
      <div>
        <Typography align="center">Center aligned</Typography>
      </div>
      <div>
        <Typography align="right">Right aligned</Typography>
      </div>
    </div>
  ),
}

/**
 * Interactive playground to try variant, align, and text.
 */
export const Playground: Story = {
  args: {
    variant: 'paragraph',
    align: 'left',
    color: 'default',
    children:
      'The king, seeing how much happier his subjects were, realized the error of his ways and repealed the joke tax.',
  },
}
