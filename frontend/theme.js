// NetraSathi Design System v2
// Aesthetic: Warm institutional precision
// Cream backgrounds · Ink typography · Saffron accent

export const colors = {
  // Backgrounds
  background:   '#FAF8F4',      // warm cream
  surface:      '#FFFFFF',
  surfaceWarm:  '#F5F2EC',      // parchment
  surfaceInk:   '#1C1917',      // near-black for student exam

  // Brand — saffron-amber
  primary:      '#D97706',      // saffron amber
  primaryDark:  '#B45309',
  primaryLight: '#FEF3C7',
  primaryMuted: '#FDE68A',

  // Ink tones
  ink:          '#1C1917',      // near-black
  inkMid:       '#44403C',      // warm dark grey
  inkLight:     '#78716C',      // warm medium grey
  inkFaint:     '#A8A29E',      // light grey
  inkGhost:     '#E7E5E4',      // near-white grey

  // Semantic
  success:      '#16A34A',
  successLight: '#DCFCE7',
  successDark:  '#14532D',
  warning:      '#D97706',
  warningLight: '#FEF3C7',
  error:        '#DC2626',
  errorLight:   '#FEF2F2',

  // Student exam palette (dark)
  examBg:       '#0C0A09',
  examSurface:  '#1C1917',
  examCard:     '#292524',
  examBorder:   '#3C3633',
  examText:     '#F5F0EB',
  examMuted:    '#78716C',
  examAccent:   '#F59E0B',

  // Borders
  border:       '#E7E5E4',
  borderMid:    '#D6D3D1',
};

export const spacing = {
  xs:  4,
  sm:  8,
  md:  16,
  lg:  24,
  xl:  36,
  xxl: 52,
};

export const radius = {
  xs:   3,
  sm:   6,
  md:   10,
  lg:   16,
  xl:   24,
  full: 9999,
};

export const shadow = {
  xs: {
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  sm: {
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  card: {
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  lg: {
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 32,
    elevation: 8,
  },
};