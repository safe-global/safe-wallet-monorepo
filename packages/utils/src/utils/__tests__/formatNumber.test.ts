import {
  formatAmountPrecise,
  formatAmount,
  formatCurrency,
  formatCurrencyPrecise,
  formatCurrencyExact,
  formatCurrencyMinimal,
  percentageOfTotal,
} from '@safe-global/utils/utils/formatNumber'

describe('formatNumber', () => {
  describe('formatAmountPrecise', () => {
    it('should format a number with a defined precision', () => {
      expect(formatAmountPrecise(1234.5678, 2)).toBe('1,234.57')
    })

    it('should preserve precision for high-precision decimal strings without float rounding', () => {
      // 16000000000020475 wei formatted to 18 decimals. Round-tripping through a JS
      // number (float64) would lose the last digit and yield ...20474.
      expect(formatAmountPrecise('0.016000000000020475', 20)).toBe('0.016000000000020475')
    })

    it('should preserve precision for negative high-precision strings', () => {
      expect(formatAmountPrecise('-0.016000000000020475', 20)).toBe('-0.016000000000020475')
    })

    it('should still format numeric string input', () => {
      expect(formatAmountPrecise('1234.5678', 2)).toBe('1,234.57')
    })

    it('should return "NaN" for a non-numeric string', () => {
      expect(formatAmountPrecise('not-a-number', 2)).toBe('NaN')
    })

    it('should return "NaN" for an empty or whitespace-only string', () => {
      expect(formatAmountPrecise('', 2)).toBe('NaN')
      expect(formatAmountPrecise('   ', 2)).toBe('NaN')
    })
  })

  describe('formatAmount', () => {
    it('should format a number below 0.0001', () => {
      expect(formatAmount(0.000000009)).toBe('< 0.00001')
    })

    it('should format a number below 1', () => {
      expect(formatAmount(0.567811)).toBe('0.56781')
    })

    it('should format a number above 1', () => {
      expect(formatAmount(285.1257657)).toBe('285.12577')
    })

    it('should abbreviate a number with more than 10 digits', () => {
      expect(formatAmount(12345678901)).toBe('12.35B')
    })

    it('should abbreviate a number with more than a given amount of digits', () => {
      expect(formatAmount(1234.12, 2, 4)).toBe('1.23K')
    })
  })

  describe('formatCurrency', () => {
    it('should format a 0', () => {
      expect(formatCurrency(0, 'USD')).toBe('$ 0')
    })

    it('should format a number below 1', () => {
      expect(formatCurrency(0.5678, 'USD')).toBe('$ 0.57')
    })

    it('should format a number above 1', () => {
      expect(formatCurrency(285.1257657, 'EUR')).toBe('€ 285')
    })

    it('should abbreviate billions', () => {
      expect(formatCurrency(12_345_678_901, 'USD')).toBe('$ 12.35B')
    })

    it('should abbreviate millions', () => {
      expect(formatCurrency(9_589_009.543645, 'EUR')).toBe('€ 9.59M')
    })

    it('should abbreviate thousands', () => {
      expect(formatCurrency(119_589.543645, 'EUR')).toBe('€ 119.59K')
    })

    it('should abbreviate a number with more than a given amount of digits', () => {
      expect(formatCurrency(1234.12, 'USD', 4)).toBe('$ 1.23K')
    })
  })

  describe('formatCurrencyPrecise', () => {
    it('should format the number correctly for USD', () => {
      const result = formatCurrencyPrecise(1234.56, 'USD')
      expect(result).toBe('$ 1,234.56')
    })

    it('should format the number correctly for EUR', () => {
      const result = formatCurrencyPrecise(1234.56, 'EUR')
      expect(result).toBe('€ 1,234.56')
    })

    it('should handle string input as number', () => {
      const result = formatCurrencyPrecise('1234.56', 'USD')
      expect(result).toBe('$ 1,234.56')
    })

    it('should add the narrow non-breaking space after the currency symbol', () => {
      const result = formatCurrencyPrecise(1234.56, 'USD')
      expect(result).toBe('$ 1,234.56')
    })

    it('should format the number correctly with 5 decimal places for USD', () => {
      const result = formatCurrencyPrecise(1234.56789, 'USD')
      expect(result).toBe('$ 1,234.57')
    })

    it('should return "NaN" for invalid number input', () => {
      const result = formatCurrencyPrecise('invalid-number', 'USD')
      expect(result).toBe('$NaN ')
    })
  })

  describe('formatCurrencyMinimal', () => {
    it('returns "< $0.01" for tiny positive values that round to zero', () => {
      expect(formatCurrencyMinimal(0.001, 'USD')).toMatch(/^<\s.*0\.01$/)
      expect(formatCurrencyMinimal(0.004, 'USD')).toMatch(/^<\s.*0\.01$/)
    })

    it('rounds normally at the 0.005 boundary', () => {
      expect(formatCurrencyMinimal(0.005, 'USD')).toMatch(/0\.01$/)
      expect(formatCurrencyMinimal(0.005, 'USD')).not.toMatch(/^</)
    })

    it('returns "$ 0.00" for exact zero (no "<" prefix)', () => {
      expect(formatCurrencyMinimal(0, 'USD')).toMatch(/0\.00$/)
      expect(formatCurrencyMinimal(0, 'USD')).not.toMatch(/^</)
    })

    it('preserves precision for larger values (always x.xx)', () => {
      expect(formatCurrencyMinimal(1.23, 'USD')).toMatch(/1\.23$/)
      expect(formatCurrencyMinimal(1234.56, 'USD')).toMatch(/1,234\.56$/)
    })

    it('respects the currency symbol', () => {
      expect(formatCurrencyMinimal(0.001, 'EUR')).toMatch(/€/)
    })

    it('does not apply the "<" prefix to negative tiny values', () => {
      expect(formatCurrencyMinimal(-0.001, 'USD')).not.toMatch(/^</)
    })
  })

  describe('formatCurrencyExact', () => {
    it('keeps every digit of a decimal string', () => {
      expect(formatCurrencyExact('9007199254740993.01', 'USD')).toBe('$9,007,199,254,740,993.01')
    })

    it('formats without a space after the symbol', () => {
      expect(formatCurrencyExact('1234', 'USD')).toBe('$1,234.00')
      expect(formatCurrencyExact(1234, 'EUR')).toBe('€1,234.00')
    })

    it('signs a change when asked', () => {
      expect(formatCurrencyExact('1200', 'USD', true)).toBe('+$1,200.00')
      expect(formatCurrencyExact('-1200', 'USD', true)).toBe('-$1,200.00')
      expect(formatCurrencyExact('0', 'USD', true)).toBe('$0.00')
    })

    it('returns NaN for a value that is not numeric', () => {
      expect(formatCurrencyExact('abc', 'USD')).toBe('NaN')
    })
  })

  describe('percentageOfTotal', () => {
    it('returns the correct fraction for typical inputs', () => {
      expect(percentageOfTotal(30, 100)).toBeCloseTo(0.3)
      expect(percentageOfTotal('75', '150')).toBeCloseTo(0.5)
    })

    it('handles a zero total by returning 0 (avoids division by 0)', () => {
      expect(percentageOfTotal(10, 0)).toBe(0)
    })

    it('handles a negative total by returning 0', () => {
      expect(percentageOfTotal(10, -50)).toBe(0)
    })

    it('handles non-numeric totals by returning 0', () => {
      expect(percentageOfTotal(10, 'not-a-number')).toBe(0)
    })

    it('handles non-numeric balances by returning 0', () => {
      expect(percentageOfTotal(NaN, 100)).toBe(0)
    })

    it('handles extremely large totals without throwing', () => {
      expect(percentageOfTotal(1, Number.MAX_SAFE_INTEGER)).toBeCloseTo(1 / Number.MAX_SAFE_INTEGER)
    })
  })
})
