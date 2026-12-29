import { RISK_LEVELS, RISK_META } from "../../domain/risk";

export const COLOR_LUT_SIZE = 1025;
const STEPS_PER_LEVEL = 256;

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): Rgb {
  const normalized = hex.replace("#", "");
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

const STOP_RGB = RISK_LEVELS.map((level) => hexToRgb(RISK_META[level].hex));

export function scoreColor(score: number): Rgb {
  const clamped = Math.min(4, Math.max(0, score));
  const lower = Math.floor(clamped);
  if (clamped === lower) {
    return { ...STOP_RGB[lower] };
  }
  const lowerRgb = STOP_RGB[lower];
  const upperRgb = STOP_RGB[Math.min(4, lower + 1)];
  const fraction = clamped - lower;
  return {
    r: Math.round(lowerRgb.r + (upperRgb.r - lowerRgb.r) * fraction),
    g: Math.round(lowerRgb.g + (upperRgb.g - lowerRgb.g) * fraction),
    b: Math.round(lowerRgb.b + (upperRgb.b - lowerRgb.b) * fraction),
  };
}

function buildColorLut(): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(COLOR_LUT_SIZE * 3);
  for (let index = 0; index < COLOR_LUT_SIZE; index += 1) {
    const color = scoreColor(index / STEPS_PER_LEVEL);
    lut[index * 3] = color.r;
    lut[index * 3 + 1] = color.g;
    lut[index * 3 + 2] = color.b;
  }
  return lut;
}

export const COLOR_LUT = buildColorLut();

export function lutIndexForScore(score: number): number {
  const clamped = Math.min(4, Math.max(0, score));
  return Math.max(
    0,
    Math.min(COLOR_LUT_SIZE - 1, Math.round(clamped * STEPS_PER_LEVEL)),
  );
}
