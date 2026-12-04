import {
  EIGHTHS_PER_FOOT,
  EIGHTHS_PER_INCH,
  type EighthInches,
} from "@subgrade/geometry";

function parseInchesExpression(raw: string): number | null {
  const cleaned = raw.trim().replace(/"$/, "").trim();
  if (!cleaned) {
    return null;
  }

  // Pure fraction: e.g. "3/8"
  const pureFracMatch = /^(\d+)\s*\/\s*(\d+)$/.exec(cleaned);
  if (pureFracMatch) {
    const num = Number(pureFracMatch[1]);
    const den = Number(pureFracMatch[2]);
    if (den <= 0 || !Number.isFinite(num) || !Number.isFinite(den)) {
      return null;
    }
    return num / den;
  }

  // Whole + fraction: e.g. "6 3/8" or "6-3/8"
  const mixedMatch = /^(\d+)(?:\s+|-)(\d+)\s*\/\s*(\d+)$/.exec(cleaned);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den <= 0 || !Number.isFinite(whole) || !Number.isFinite(num) || !Number.isFinite(den)) {
      return null;
    }
    return whole + num / den;
  }

  // Integer or decimal inches: e.g. "96" or "12.5"
  if (/^\d+(?:\.\d+)?$/.test(cleaned)) {
    const value = Number(cleaned);
    return Number.isFinite(value) ? value : null;
  }

  return null;
}

/**
 * Parses user-typed architectural feet-inches strings into exact positive `EighthInches`.
 * Examples:
 * - `"12'"` -> `1152`
 * - `"12'6"` / `"12'-6\""` -> `1200`
 * - `"14'-6 3/8\""` -> `1395`
 * - `"96"` / `"96\""` -> `768`
 * - `"10.5'"` -> `1008`
 *
 * Returns `null` for negative, zero, or unparseable strings.
 */
export function parseArchitecturalLength(input: string): EighthInches | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  // Reject any negative sign anywhere (leading or embedded like "12' -3")
  if (trimmed.startsWith("-") || /\s-\d/.test(trimmed)) {
    return null;
  }

  const footQuoteIdx = trimmed.indexOf("'");
  if (footQuoteIdx !== -1) {
    // Reject multiple foot markers
    if (trimmed.indexOf("'", footQuoteIdx + 1) !== -1) {
      return null;
    }

    const feetRaw = trimmed.slice(0, footQuoteIdx).trim();
    if (!/^\d+(?:\.\d+)?$/.test(feetRaw)) {
      return null;
    }
    const feet = Number(feetRaw);
    if (!Number.isFinite(feet)) {
      return null;
    }

    let rest = trimmed.slice(footQuoteIdx + 1).trim();
    if (rest.startsWith("-")) {
      rest = rest.slice(1).trim();
      if (!rest) {
        return null;
      }
    }

    let inches = 0;
    if (rest.length > 0) {
      // Disallow fractional feet combined with extra inches (e.g. "10.5' 6")
      if (feetRaw.includes(".")) {
        return null;
      }
      const parsedInches = parseInchesExpression(rest);
      if (parsedInches === null) {
        return null;
      }
      inches = parsedInches;
    }

    const totalEighths = Math.round(
      feet * EIGHTHS_PER_FOOT + inches * EIGHTHS_PER_INCH,
    );
    return totalEighths > 0 ? totalEighths : null;
  }

  const parsedInches = parseInchesExpression(trimmed);
  if (parsedInches === null) {
    return null;
  }
  const totalEighths = Math.round(parsedInches * EIGHTHS_PER_INCH);
  return totalEighths > 0 ? totalEighths : null;
}
