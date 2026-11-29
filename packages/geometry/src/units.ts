/**
 * Spatial coordinates are stored in exact integer eighth-inches (1 unit = 1/8")
 * to eliminate floating-point rounding drift during CAD operations.
 */
export type EighthInches = number;

export const EIGHTHS_PER_INCH = 8;
export const INCHES_PER_FOOT = 12;
export const EIGHTHS_PER_FOOT = EIGHTHS_PER_INCH * INCHES_PER_FOOT;

/** 1-inch coarse snap step in eighth-inches. */
export const COARSE_SNAP_EIGHTHS: EighthInches = 8;

/** 1/4-inch fine snap step in eighth-inches. */
export const FINE_SNAP_EIGHTHS: EighthInches = 2;

export function inchesToEighths(inches: number): EighthInches {
  return Math.round(inches * EIGHTHS_PER_INCH);
}

export function eighthsToInches(eighths: EighthInches): number {
  return eighths / EIGHTHS_PER_INCH;
}

export function feetToEighths(feet: number): EighthInches {
  return Math.round(feet * EIGHTHS_PER_FOOT);
}

export function feetInchesToEighths(feet: number, inches: number): EighthInches {
  return feetToEighths(feet) + inchesToEighths(inches);
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/**
 * Formats an integer eighth-inch measurement as an architectural feet-inches string,
 * e.g. `14'-6 3/8"` or `0'-8"`.
 */
export function formatArchitectural(eighths: EighthInches): string {
  const rounded = Math.round(eighths);
  const sign = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded);

  const feet = Math.floor(abs / EIGHTHS_PER_FOOT);
  const remainingEighths = abs % EIGHTHS_PER_FOOT;
  const wholeInches = Math.floor(remainingEighths / EIGHTHS_PER_INCH);
  const fracEighths = remainingEighths % EIGHTHS_PER_INCH;

  if (fracEighths === 0) {
    return `${sign}${feet}'-${wholeInches}"`;
  }

  const divisor = gcd(fracEighths, EIGHTHS_PER_INCH);
  const num = fracEighths / divisor;
  const den = EIGHTHS_PER_INCH / divisor;

  return `${sign}${feet}'-${wholeInches} ${num}/${den}"`;
}
