import '@fontsource/caveat/400.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/vt323/400.css';

export const STRIP_FONTS = {
  hand: 'Caveat, cursive',
  mono: '"Space Mono", monospace',
  digital: 'VT323, monospace',
} as const;

/** The sample text selects which unicode-range subsets get fetched, so it has to be the real text. */
export async function ensureStripFonts(sampleText: string): Promise<void> {
  await Promise.all([
    document.fonts.load(`34px ${STRIP_FONTS.hand}`, sampleText),
    document.fonts.load(`28px ${STRIP_FONTS.mono}`, sampleText),
    document.fonts.load(`44px ${STRIP_FONTS.digital}`, sampleText),
  ]);
}
