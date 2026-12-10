import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const stylesheet = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const declaration = /^\s*--([a-z-]+):\s*(?:light-dark\((#[\da-f]{6}),\s*(#[\da-f]{6})\)|(#[\da-f]{6}));/gim;
const palette = new Map(Array.from(stylesheet.matchAll(declaration), ([, name, light, dark, shared]) => [
  name, { light: shared ?? light, dark: shared ?? dark },
]));

const textColors = {
  text: ['page', 'surface', 'input', 'hover'],
  muted: ['page', 'surface', 'input', 'hover'],
  'selected-text': ['surface', 'hover', 'selected'],
  'disabled-text': ['disabled'],
  'on-primary': ['primary', 'primary-hover'],
  error: ['surface', 'error-surface'],
  warning: ['surface', 'warning-surface'],
  success: ['success-surface'],
  'sidebar-text': ['sidebar', 'sidebar-hover', 'sidebar-active'],
  'sidebar-link': ['sidebar', 'sidebar-hover'],
  'sidebar-muted': ['sidebar'],
  'sidebar-mark-text': ['sidebar-mark'],
};

const controlColors = {
  border: ['page', 'surface'],
  'control-border': ['surface', 'input', 'hover', 'disabled'],
  'selected-border': ['surface', 'input', 'hover', 'selected'],
  focus: ['page', 'surface', 'input', 'hover', 'selected', 'error-surface', 'warning-surface', 'success-surface'],
  primary: ['page', 'surface'],
  'primary-hover': ['page', 'surface'],
  error: ['input', 'hover', 'selected'],
  'sidebar-line': ['sidebar', 'sidebar-active', 'sidebar-hover'],
  'sidebar-focus': ['sidebar', 'sidebar-active', 'sidebar-hover'],
  'sidebar-icon': ['sidebar', 'sidebar-active', 'sidebar-hover'],
};

function luminance(hex) {
  const weights = [0.2126, 0.7152, 0.0722];
  return hex.slice(1).match(/.{2}/g).reduce((sum, channel, index) => {
    const value = Number.parseInt(channel, 16) / 255;
    const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    return sum + linear * weights[index];
  }, 0);
}

function verifyContrast(theme, roles, minimum) {
  for (const [foregroundName, backgrounds] of Object.entries(roles)) {
    for (const backgroundName of backgrounds) {
      const foreground = palette.get(foregroundName)?.[theme];
      const background = palette.get(backgroundName)?.[theme];
      assert.ok(foreground, `Falta --${foregroundName}`);
      assert.ok(background, `Falta --${backgroundName}`);
      const first = luminance(foreground);
      const second = luminance(background);
      const ratio = (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
      assert.ok(ratio >= minimum, `--${foregroundName} sobre --${backgroundName}: ${ratio.toFixed(2)}:1`);
    }
  }
}

for (const theme of ['light', 'dark']) {
  test(`contraste WCAG AA para texto en modo ${theme}`, () => verifyContrast(theme, textColors, 4.5));
  test(`contraste WCAG AA para controles en modo ${theme}`, () => verifyContrast(theme, controlColors, 3));
}
