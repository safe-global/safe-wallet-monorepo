/**
 * Unified color palette type for Safe Wallet theme system.
 * Supports both light and dark modes.
 */
export interface ColorPalette {
  text: {
    primary: string
    secondary: string
    disabled: string
    contrast: string
  }
  primary: {
    dark: string
    main: string
    light: string
  }
  secondary: {
    dark: string
    main: string
    light: string
    background: string
  }
  border: {
    main: string
    light: string
    background: string
  }
  error: {
    dark: string
    main: string
    light: string
    background: string
  }
  error1: {
    main: string
    contrastText: string
  }
  success: {
    dark: string
    main: string
    light: string
    background: string
  }
  info: {
    dark: string
    main: string
    light: string
    background: string
  }
  warning: {
    dark: string
    main: string
    light: string
    background: string
  }
  warning1: {
    main: string
    text: string
    contrastText: string
  }
  /**
   * "Needs review" tier — yellow-amber chip + per-check accent colour. Used by the Security
   * Hub `needs_attention` SafeGrade. `main` is the vivid fill (icon/dot/text); `background`
   * is the soft tint behind chip pills.
   */
  review: {
    main: string
    background: string
  }
  background: {
    default: string
    main: string
    sheet: string
    paper: string
    light: string
    /** Hover state of `light` (e.g. hovering the selected safe row) */
    lightHover: string
    secondary: string
    skeleton: string
    disabled: string
  }
  backdrop: {
    main: string
  }
  /** Colours for a surface raised off the page: the light top edge and the drop shadow */
  elevation: {
    highlight: string
    shadow: string
  }
  logo: {
    main: string
    background: string
  }
  static: {
    main: string
    light: string
    primary: string
    textSecondary: string
    textBrand: string
  }
  /** Address book tag colours, by the name CGW stores: chip text, chip fill and the dot */
  tag: Record<TagColorName, { fg: string; bg: string; dot: string }>
}

export type TagColorName = 'slate' | 'clay' | 'rose' | 'lilac' | 'iris' | 'cobalt' | 'sky' | 'lagoon'

/**
 * Static colors that don't change with theme mode.
 * Used for consistent brand elements across light and dark themes.
 */
export interface StaticColors {
  main: string
  light: string
  primary: string
  textSecondary: string
  textBrand: string
}
