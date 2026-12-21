import L from 'leaflet';

import {
  FEATURE_COLORS,
  type FeatureColor,
  type FeatureColorStyle,
  type MapFeature,
} from '../../domain/feature';
import type { DraftGeometry } from './types';

/**
 * Presentation helpers for the PetaKerja map.
 *
 * Everything in this file is pure with respect to the DOM: icons are built from
 * palette hex values, numbers and static SVG only. User-provided text (feature
 * names / ids) is never interpolated into HTML strings — MapCanvas applies it
 * with `setAttribute` / Leaflet options after a layer has been mounted.
 */

/** Base pin glyph size. The SVG viewBox is 44 x 56 and the tip sits at y=52.5. */
export const PIN_BASE_SIZE = {
  width: 40,
  height: 51,
  anchorX: 20,
  anchorY: 48,
} as const;

/** Slightly larger glyph for the selected pin so the ring stays balanced. */
export const PIN_SELECTED_SIZE = {
  width: 48,
  height: 61,
  anchorX: 24,
  anchorY: 57,
} as const;

/** Square box that hosts a numbered draft vertex badge (centred on the vertex). */
export const DRAFT_HANDLE_ICON_SIZE = 28;

const PIN_OUTLINE_PATH =
  'M22 2.5C12.6 2.5 5 10.1 5 19.5C5 28.5 12.7 39.2 19 48.2C20 49.6 21 51.2 22 52.5C23 51.2 24 49.6 25 48.2C31.3 39.2 39 28.5 39 19.5C39 10.1 31.4 2.5 22 2.5Z';

function getPalette(): Record<string, FeatureColorStyle | undefined> {
  return FEATURE_COLORS as Record<string, FeatureColorStyle | undefined>;
}

/**
 * Resolves the colour style for a feature defensively. Data coming from
 * Firebase/local storage is normalised upstream, but a stale/malformed colour
 * key should never crash the canvas or produce an unstyled pin.
 */
export function resolveFeatureColor(feature: MapFeature): FeatureColorStyle {
  const table = getPalette();
  const fallbackKey: FeatureColor =
    feature.type === 'polygon'
      ? 'ocean'
      : feature.type === 'polyline'
        ? 'forest'
        : 'clay';
  return table[feature.color] ?? table[fallbackKey] ?? FEATURE_COLORS.forest;
}

/** Colour used while drawing a new point, line, or area. */
export function getDraftColorHex(type: DraftGeometry['type']): string {
  const key: FeatureColor =
    type === 'polygon' ? 'ocean' : type === 'polyline' ? 'forest' : 'clay';
  return FEATURE_COLORS[key].hex;
}

/**
 * Shared accessible name for every selectable feature, used by:
 * - the inner button of a pin (browse mode),
 * - the wide invisible hit path of a polyline/polygon.
 */
export function getSelectLabel(name: string): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  return `Pilih objek: ${trimmed || 'Tanpa nama'}`;
}

function buildPinMarkup(colorHex: string, selected: boolean): string {
  const ring = selected
    ? '<circle cx="22" cy="20" r="9.7" fill="none" stroke="#FAF5E7" stroke-width="1.8" opacity="0.96"/>'
    : '';
  const dotRadius = selected ? 5.5 : 6.3;
  const outlineWidth = selected ? 3.1 : 2.6;

  return [
    `<span class="pk-pin__visual" style="--pk-color:${colorHex}">`,
    '<svg class="pk-pin__svg" viewBox="0 0 44 56" aria-hidden="true" focusable="false">',
    `<path class="pk-pin__outline" d="${PIN_OUTLINE_PATH}" fill="${colorHex}" stroke="#FFFEFA" stroke-width="${outlineWidth}" stroke-linejoin="round"/>`,
    '<ellipse class="pk-pin__gloss" cx="16.6" cy="13.6" rx="5.6" ry="3.2" fill="#FFFFFF" opacity="0.22" transform="rotate(-28 16.6 13.6)"/>',
    `<circle cx="22" cy="20" r="${dotRadius}" fill="#FAF5E7" stroke="rgba(13,59,47,0.10)" stroke-width="1"/>`,
    ring,
    '</svg>',
    '</span>',
  ].join('');
}

/**
 * Custom teardrop pin (no Leaflet marker images). `interactive` adds a real
 * `<button>` as the accessible target in browse mode; in draw mode the pin is
 * rendered as decorative markup only so taps fall through to the map.
 */
export function createPinIcon(
  feature: MapFeature,
  selected: boolean,
  interactive: boolean,
): L.DivIcon {
  const color = resolveFeatureColor(feature);
  const size = selected ? PIN_SELECTED_SIZE : PIN_BASE_SIZE;

  const control = interactive
    ? `<button type="button" class="pk-pin__button">${buildPinMarkup(color.hex, selected)}</button>`
    : `<span class="pk-pin__button pk-pin__button--static" aria-hidden="true">${buildPinMarkup(color.hex, selected)}</span>`;

  return L.divIcon({
    className: selected ? 'pk-pin pk-pin--selected' : 'pk-pin',
    html: `<span class="pk-pin__shell">${control}</span>`,
    iconSize: [size.width, size.height],
    iconAnchor: [size.anchorX, size.anchorY],
  });
}

function buildDraftHandleMarkup(
  label: number,
  colorHex: string,
  variant: 'vertex' | 'last' | 'ghost',
): string {
  const classes = ['pk-draft-handle'];
  if (variant === 'last') classes.push('pk-draft-handle--last');
  if (variant === 'ghost') classes.push('pk-draft-handle--ghost');
  if (label >= 100) classes.push('pk-draft-handle--wide');
  return [
    `<span class="${classes.join(' ')}" style="--pk-color:${colorHex}" aria-hidden="true">`,
    `<span class="pk-draft-handle__label">${label}</span>`,
    '</span>',
  ].join('');
}

function draftHandleIcon(html: string, variant: 'vertex' | 'last' | 'ghost'): L.DivIcon {
  const size = DRAFT_HANDLE_ICON_SIZE;
  const classNames = ['pk-draft-handle-icon'];
  if (variant === 'last') classNames.push('pk-draft-handle-icon--last');
  if (variant === 'ghost') classNames.push('pk-draft-handle-icon--ghost');
  return L.divIcon({
    className: classNames.join(' '),
    html,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/** Numbered handle for a draft vertex. The last vertex gets a filled emphasis. */
export function createDraftHandleIcon(
  label: number,
  colorHex: string,
  isLast: boolean,
): L.DivIcon {
  const variant = isLast ? 'last' : 'vertex';
  return draftHandleIcon(buildDraftHandleMarkup(label, colorHex, variant), variant);
}

/** Ghost handle that follows the pointer while hovering in a draw mode. */
export function createGhostHandleIcon(label: number, colorHex: string): L.DivIcon {
  return draftHandleIcon(buildDraftHandleMarkup(label, colorHex, 'ghost'), 'ghost');
}
