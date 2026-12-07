import { fireEvent, screen, type within } from '@/tests/test-utils'
import {
  RECIPIENT_FALLBACK_NAME,
  RECIPIENTS_SEARCH_PLACEHOLDER,
  TOKENS_SEARCH_PLACEHOLDER,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'

/** The whole screen, or one token card through `within`. */
type FormScope = Pick<ReturnType<typeof within>, 'getByRole'>

export const pickToken = (symbol: string, scope: FormScope = screen): void => {
  fireEvent.change(scope.getByRole('combobox', { name: TOKENS_SEARCH_PLACEHOLDER }), { target: { value: symbol } })
  fireEvent.click(screen.getByRole('option', { name: new RegExp(symbol) }))
}

export const pasteRecipient = (address: string, scope: FormScope = screen): void => {
  fireEvent.change(scope.getByRole('combobox', { name: RECIPIENTS_SEARCH_PLACEHOLDER }), {
    target: { value: address },
  })
  fireEvent.click(screen.getByRole('option', { name: new RegExp(RECIPIENT_FALLBACK_NAME) }))
}
