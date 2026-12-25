// Printing needs the original file, not the smaller copy shown on screen.
export const PRINT_DPI = 150; // sharp at the distance people view a wall picture from

/** Address of the full-size original, or null when the source does not offer one. */
export function originalFile(item) {
  if (item.original) return item.original;
  if (item.from === 'unsplash') {
    const url = new URL(item.image);
    for (const resize of ['w', 'fit', 'crop', 'cs']) url.searchParams.delete(resize);
    url.searchParams.set('fm', 'jpg');
    url.searchParams.set('q', '95');
    return url.href;
  }
  if (item.from !== 'commons' || !item.image.includes('/commons/thumb/')) return null;
  return item.image.replace('//thumb.', '//upload.').replace('/commons/thumb/', '/commons/').replace(/\/[^/]*$/, '');
}

/** Widest print in centimetres that still looks sharp. */
export const printWidth = (item) => Math.floor((item.width / PRINT_DPI) * 2.54);
