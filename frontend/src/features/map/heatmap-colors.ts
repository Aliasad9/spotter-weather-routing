import { RISK_LEVELS, RISK_META } from "../../domain/risk";

export const COLOR_LUT_SIZE = 1025;
const STEPS_PER_LEVEL = 256;

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface Hsl {
  h: number;
  s: number;
  l: number;
}

function hexToRgb(hex: string): Rgb {
  const normalized = hex.replace("#", "");
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const l = (max + min) / 2;
  if (delta === 0) {
    return { h: 0, s: 0, l: l * 100 };
  }
  const s = delta / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === red) {
    h = ((green - blue) / delta) % 6;
  } else if (max === green) {
    h = (blue - red) / delta + 2;
  } else {
    h = (red - green) / delta + 4;
  }
  h *= 60;
  if (h < 0) {
    h += 360;
  }
  return { h, s: s * 100, l: l * 100 };
}

function hslToRgb(hue: number, saturation: number, lightness: number): Rgb {
  const h = ((hue % 360) + 360) % 360;
  const s = saturation / 100;
  const l = lightness / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

const STOP_RGB = RISK_LEVELS.map((level) => hexToRgb(RISK_META[level].hex));
const STOP_HSL = unwrapHues(STOP_RGB.map((rgb) => rgbToHsl(rgb)));

function unwrapHues(stops: Hsl[]): Hsl[] {
  const result = stops.map((stop) => ({ ...stop }));
  for (let index = 1; index < result.length; index += 1) {
    const previous = result[index - 1];
    while (result[index].h - previous.h > 180) {
      result[index].h -= 360;
    }
    while (result[index].h - previous.h < -180) {
      result[index].h += 360;
    }
  }
  return result;
}

export function scoreColor(score: number): Rgb {
  const clamped = Math.min(4, Math.max(0, score));
  const lower = Math.floor(clamped);
  if (clamped === lower) {
    return { ...STOP_RGB[lower] };
  }
  const lowerHsl = STOP_HSL[lower];
  const upperHsl = STOP_HSL[Math.min(4, lower + 1)];
  const fraction = clamped - lower;
  return hslToRgb(
    lowerHsl.h + (upperHsl.h - lowerHsl.h) * fraction,
    lowerHsl.s + (upperHsl.s - lowerHsl.s) * fraction,
    lowerHsl.l + (upperHsl.l - lowerHsl.l) * fraction,
  );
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
