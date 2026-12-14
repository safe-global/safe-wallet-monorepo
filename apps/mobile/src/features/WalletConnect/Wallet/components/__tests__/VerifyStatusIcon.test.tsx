import React from 'react'
import { renderWithStore, createTestStore } from '@/src/tests/test-utils'
import { SafeFontIcon } from '@/src/components/SafeFontIcon'
import { VerifyStatusIcon } from '../VerifyStatusIcon'

describe('VerifyStatusIcon', () => {
  it.each([
    ['verified', 'check-filled', '$success'],
    ['unverified', 'alert-circle-filled', '$warning'],
    ['invalid', 'alert-circle-filled', '$error'],
    ['malicious', 'alert-circle-filled', '$error'],
  ] as const)('renders the %s state as a %s icon in %s', (variant, name, color) => {
    const { UNSAFE_getByType } = renderWithStore(<VerifyStatusIcon variant={variant} />, createTestStore())

    expect(UNSAFE_getByType(SafeFontIcon).props).toMatchObject({ name, color })
  })
})
