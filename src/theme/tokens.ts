/**
 * Design tokens for PetaKerja.
 *
 * The palette is inspired by field notebooks and topographic maps:
 * warm paper surfaces, deep forest ink, and clear cartographic accent colours.
 *
 * Theme-aware values are CSS custom properties declared in
 * `src/styles/global.css`: `:root` holds the light palette and
 * `html[data-theme='dark']` overrides it. Styles therefore never need to be
 * re-created when the user switches theme, and plain SVG attributes / Leaflet
 * colours can resolve the exact same values with `var(--pk-*)`.
 *
 * (PetaKerja ships as a React Native Web app; a future native target would
 * map these tokens onto a JS palette instead of CSS variables.)
 */

/** Resolves a theme token from `src/styles/global.css`. */
const token = (name: string): string => `var(--pk-${name})`;

export const colors = {
  // Text & ink
  ink: token('ink'),
  inkSoft: token('ink-soft'),
  muted: token('muted'),
  faint: token('faint'),

  // Surfaces
  canvas: token('canvas'),
  surface: token('surface'),
  surfaceMuted: token('surface-muted'),
  surfaceStrong: token('surface-strong'),
  paper: token('paper'),
  border: token('border'),
  borderStrong: token('border-strong'),

  // Brand
  forest: token('forest'),
  forestDeep: '#0D3B2F',
  forestBright: token('forest-bright'),
  forestSoft: token('forest-soft'),
  lime: '#D9EA9B',
  cream: '#FAF5E7',
  /** Solid background for primary buttons; stays dark enough for white text. */
  primary: token('primary'),
  primaryHover: token('primary-hover'),

  // Semantic
  danger: token('danger'),
  dangerSoft: token('danger-soft'),
  dangerSoftHover: token('danger-soft-hover'),
  dangerBorder: token('danger-border'),
  dangerSolid: token('danger-solid'),
  dangerSolidHover: token('danger-solid-hover'),
  limeHover: token('lime-hover'),
  success: token('success'),
  successSoft: token('success-soft'),
  warning: token('warning'),
  warningSoft: token('warning-soft'),
  info: token('info'),
  infoSoft: token('info-soft'),

  // Component-specific tints (previously hard-coded literals)
  toastBackground: token('toast-bg'),
  toastText: token('toast-text'),
  toastErrorBackground: token('toast-error-bg'),
  toastErrorText: token('toast-error-text'),
  toastBorder: token('toast-border'),
  tabHover: token('tab-hover'),
  countBackground: token('count-bg'),
  glassSurface: token('glass-surface'),
  errorTint: token('error-tint'),
  errorTextStrong: token('error-text-strong'),
  iconSoftHover: token('icon-soft-hover'),
  iconDarkHover: token('icon-dark-hover'),
  mapBackground: token('map-bg'),

  // Utility
  white: '#FFFFFF',
  black: '#000000',
  scrim: token('scrim'),
  transparent: 'transparent',
} as const;

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  mono: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
} as const;

export const radii = {
  xs: 6,
  sm: 8,
  md: 10,
  lg: 12,
  xl: 14,
  pill: 999,
} as const;

export const spacing = {
  xxs: 4,
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 36,
} as const;

/**
 * CSS box shadows work in React Native 0.76+ and React Native Web 0.21.
 * Keeping them as strings lets us tune each elevation in one place; the
 * actual shadow values live in `global.css` so they can darken with the theme.
 */
export const shadows = {
  floating: {
    boxShadow: token('shadow-floating'),
  },
  sheet: {
    boxShadow: token('shadow-sheet'),
  },
  card: {
    boxShadow: token('shadow-card'),
  },
  button: {
    boxShadow: token('shadow-button'),
  },
  subtle: {
    boxShadow: token('shadow-subtle'),
  },
} as const;

export const layout = {
  /** At this width the workspace switches from a bottom sheet to a left sidebar. */
  desktopBreakpoint: 1024,
  /** At this width text and controls use their roomier tablet sizing. */
  tabletBreakpoint: 720,
  sidebarWidth: 392,
  contentMaxWidth: 760,
  mobileGutter: 12,
  tabletGutter: 20,
} as const;

export const motion = {
  fast: 140,
  base: 220,
  slow: 360,
} as const;
