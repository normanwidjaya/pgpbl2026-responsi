import { describe, expect, it } from 'vitest';
import {
  formatArea,
  formatCoordinate,
  formatCoordinateShort,
  formatDistance,
  formatHectares,
  formatLatitude,
  formatLongitude,
} from '../format';

const coordinate = { latitude: -7.7713, longitude: 110.3778 };

describe('formatDistance', () => {
  it('uses metres below one kilometre and kilometres above', () => {
    expect(formatDistance(0)).toBe('0 m');
    expect(formatDistance(840)).toBe('840 m');
    expect(formatDistance(999)).toBe('999 m');
    expect(formatDistance(1000)).toBe('1 km');
    expect(formatDistance(1240)).toBe('1,24 km');
    expect(formatDistance(12345)).toBe('12,35 km');
  });

  it('handles invalid values', () => {
    expect(formatDistance(Number.NaN)).toBe('—');
    expect(formatDistance(-10)).toBe('—');
  });
});

describe('formatArea', () => {
  it('switches between m², hectares and km²', () => {
    expect(formatArea(0)).toBe('0 m²');
    expect(formatArea(8500)).toBe('8.500 m²');
    expect(formatArea(25_000)).toBe('2,5 ha');
    expect(formatArea(1_500_000)).toBe('1,5 km²');
  });
});

describe('formatHectares', () => {
  it('always stays in hectares, even for sums above one square kilometre', () => {
    expect(formatHectares(436.2309)).toBe('436,23 ha');
    expect(formatHectares(430.8423)).toBe('430,84 ha');
    expect(formatHectares(3.2337)).toBe('3,23 ha');
    expect(formatHectares(12.5, 1)).toBe('12,5 ha');
  });

  it('handles invalid values', () => {
    expect(formatHectares(Number.NaN)).toBe('—');
    expect(formatHectares(-1)).toBe('—');
  });
});

describe('coordinate formatting', () => {
  it('formats Indonesian hemispheres and decimal commas', () => {
    expect(formatLatitude(-7.7713)).toBe('7,77130° LS');
    expect(formatLatitude(3.5)).toBe('3,50000° LU');
    expect(formatLongitude(110.3778)).toBe('110,37780° BT');
    expect(formatLongitude(-110.3778)).toBe('110,37780° BB');
  });

  it('formats a full coordinate for screen readers and labels', () => {
    expect(formatCoordinate(coordinate)).toBe(
      '7,77130° LS, 110,37780° BT',
    );
  });

  it('formats a compact coordinate for dense list rows', () => {
    expect(formatCoordinateShort(coordinate)).toBe(
      '7,7713° LS · 110,3778° BT',
    );
  });
});
