import { hexToHsl, hslToHex } from '@/lib/color';

describe('colour conversions', () => {
  it('round-trips colours through HSL', () => {
    for (const hex of ['#E5484D', '#0090FF', '#FFFFFF', '#1C2024', '#46A758']) {
      expect(hslToHex(hexToHsl(hex))).toBe(hex);
    }
  });

  it('reads hue, saturation and lightness', () => {
    expect(hexToHsl('#FF0000')).toEqual({ h: 0, s: 1, l: 0.5 });
    expect(hexToHsl('#808080').s).toBe(0);
    expect(hslToHex({ h: 120, s: 1, l: 0.25 })).toBe('#008000');
  });
});
