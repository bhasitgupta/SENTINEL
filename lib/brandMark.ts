/**
 * Sentinel mark geometry (48 × 48 viewBox): a burgundy shield guarding a white voice waveform.
 * Shared by the in-app logo, the favicon and the generated PNG app icons so they never drift.
 */
export const SHIELD_PATH = 'M24 3 41 9.2V22c0 10.6-7.2 18.6-17 22.6C14.2 40.6 7 32.6 7 22V9.2L24 3Z';
export const SHIELD_INNER_PATH =
  'M24 6.6 37.6 11.6V22c0 8.6-5.7 15.3-13.6 18.9C16.1 37.3 10.4 30.6 10.4 22V11.6L24 6.6Z';

/** Waveform bars: [x, y, height], width 3, fully rounded. Centre bar tallest, like a voice peak. */
export const WAVE_BARS: ReadonlyArray<readonly [number, number, number]> = [
  [13.5, 20, 6],
  [18, 16.5, 13],
  [22.5, 12.5, 21],
  [27, 16.5, 13],
  [31.5, 20, 6],
];

export const BRAND = {
  burgundy: '#6d001a',
  burgundyLight: '#b0153d',
  rose: '#e4566f',
  white: '#ffffff',
  black: '#000000',
} as const;
