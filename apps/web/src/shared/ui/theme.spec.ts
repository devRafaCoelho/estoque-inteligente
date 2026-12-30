import { describe, expect, it } from 'vitest';
import theme, {
  APP_BACKGROUND_BOTTOM,
  APP_BACKGROUND_TOP,
  APP_HEADER_SURFACE,
  APP_OVERLAY_SURFACE,
  APP_PAGE_GRADIENT,
  APP_SURFACE,
  APP_TEXT_PRIMARY,
  BODY_FONT_FAMILY,
  DISPLAY_FONT_FAMILY,
} from './theme';

function channel(value: number) {
  const scaled = value / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const value = hex.replace('#', '');
  const red = channel(Number.parseInt(value.slice(0, 2), 16));
  const green = channel(Number.parseInt(value.slice(2, 4), 16));
  const blue = channel(Number.parseInt(value.slice(4, 6), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foreground: string, background: string) {
  const first = luminance(foreground);
  const second = luminance(background);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('theme', () => {
  it('uses a dark palette and the green page gradient', () => {
    expect(theme.palette.mode).toBe('dark');
    expect(theme.palette.background.default).toBe(APP_BACKGROUND_TOP);
    expect(theme.palette.background.default).not.toBe('#eef3ef');
    expect(theme.palette.background.paper).toBe(APP_SURFACE);
    expect(APP_PAGE_GRADIENT).toContain('#123626');
    expect(APP_PAGE_GRADIENT).toContain('#0E2A1C');
    expect(APP_BACKGROUND_BOTTOM).toBe('#0E2A1C');
  });

  it('uses Comic Neue for titles and Nunito for body text', () => {
    expect(theme.typography.h5?.fontFamily).toBe(DISPLAY_FONT_FAMILY);
    expect(theme.typography.h6?.fontFamily).toBe(DISPLAY_FONT_FAMILY);
    expect(theme.typography.fontFamily).toBe(BODY_FONT_FAMILY);
    expect(DISPLAY_FONT_FAMILY).toContain('Comic Neue');
    expect(BODY_FONT_FAMILY).toContain('Nunito');
  });

  it('keeps primary text contrast at least 4.5:1 on card and page', () => {
    expect(contrastRatio(APP_TEXT_PRIMARY, APP_SURFACE)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(
      contrastRatio(APP_TEXT_PRIMARY, APP_BACKGROUND_TOP),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(APP_TEXT_PRIMARY, APP_BACKGROUND_BOTTOM),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the touch header opaque and darker than the page [CA-01] [CA-08]', () => {
    expect(APP_HEADER_SURFACE).toBe('#081910');
    expect(APP_HEADER_SURFACE).not.toContain('rgba');
    expect(luminance(APP_HEADER_SURFACE)).toBeLessThan(
      luminance(APP_BACKGROUND_TOP),
    );
    expect(luminance(APP_HEADER_SURFACE)).toBeLessThan(
      luminance(APP_BACKGROUND_BOTTOM),
    );
    expect(
      contrastRatio(APP_TEXT_PRIMARY, APP_HEADER_SURFACE),
    ).toBeGreaterThanOrEqual(4.5);
    expect(theme.palette.background.paper).toBe('#143426');
  });

  it('lifts overlay surfaces above the page and keeps card paper [CA-01]', () => {
    expect(APP_OVERLAY_SURFACE).not.toBe(APP_SURFACE);
    expect(APP_OVERLAY_SURFACE).not.toBe(APP_BACKGROUND_TOP);
    expect(APP_OVERLAY_SURFACE).not.toBe(APP_BACKGROUND_BOTTOM);
    expect(APP_OVERLAY_SURFACE).not.toBe('#143426');
    expect(theme.palette.background.paper).toBe('#143426');
    expect(
      contrastRatio(APP_TEXT_PRIMARY, APP_OVERLAY_SURFACE),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
