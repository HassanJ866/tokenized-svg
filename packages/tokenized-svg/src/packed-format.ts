export const packedFormat = Object.freeze({ version: 1, marker: 'TOKENSVG1' } as const);
const marker = new RegExp(`^\\s*${packedFormat.marker}(?:\\s|$)`, 'u');

export function isPacked(source: string): boolean {
  return typeof source === 'string' && marker.test(source);
}
