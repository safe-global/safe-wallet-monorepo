import type * as ReactNativeReanimatedModule from 'react-native-reanimated'
import { StyleSheet } from 'react-native'
import { fireEvent, render } from '@/src/tests/test-utils'
import { SegmentedControl, type SegmentedControlOption } from './SegmentedControl'

// Overrides just the hooks so we can assert the computed thumb style synchronously: the shared
// value is plain, withSpring resolves to its target, and useAnimatedStyle returns its result.
vi.mock('react-native-reanimated', async () => {
  const Reanimated = await vi.importActual<typeof ReactNativeReanimatedModule>('react-native-reanimated')
  return {
    ...Reanimated,
    useSharedValue: (initial: number) => ({ value: initial }),
    withSpring: (toValue: number) => toValue,
    useAnimatedStyle: (fn: () => unknown) => fn(),
  }
})

type Tab = 'scan' | 'mycode'

const options: SegmentedControlOption<Tab>[] = [
  { label: 'Scan QR', value: 'scan' },
  { label: 'My code', value: 'mycode' },
]

describe('SegmentedControl', () => {
  it('renders every option label', () => {
    const { getByText } = render(<SegmentedControl options={options} value="scan" onChange={vi.fn()} />)
    expect(getByText('Scan QR')).toBeTruthy()
    expect(getByText('My code')).toBeTruthy()
  })

  it('fires onChange with the pressed option value', () => {
    const onChange = vi.fn()
    const { getByText } = render(<SegmentedControl options={options} value="scan" onChange={onChange} />)

    fireEvent.press(getByText('My code'))
    expect(onChange).toHaveBeenCalledWith('mycode')
  })

  it('marks the selected option via accessibility state', () => {
    const { getByLabelText } = render(<SegmentedControl options={options} value="mycode" onChange={vi.fn()} />)

    expect(getByLabelText('My code').props.accessibilityState).toMatchObject({ selected: true })
    expect(getByLabelText('Scan QR').props.accessibilityState).toMatchObject({ selected: false })
  })

  it('positions the thumb over the selected segment', () => {
    const first = render(<SegmentedControl options={options} value="scan" onChange={vi.fn()} testID="seg" />)
    const firstThumb = StyleSheet.flatten(first.getByTestId('seg-thumb').props.style)
    expect(firstThumb).toMatchObject({ left: '0%', width: '50%' })

    const second = render(<SegmentedControl options={options} value="mycode" onChange={vi.fn()} testID="seg" />)
    const secondThumb = StyleSheet.flatten(second.getByTestId('seg-thumb').props.style)
    expect(secondThumb).toMatchObject({ left: '50%', width: '50%' })
  })
})
