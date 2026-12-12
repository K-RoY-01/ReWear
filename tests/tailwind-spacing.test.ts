import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Regression: `h-4.5 w-4.5` compiled to nothing because Tailwind 3 has no 4.5 step in its default
 * spacing scale. On an `appearance-none` checkbox that removed the only thing giving it a size, so
 * "Remember me" rendered as a dot and the control looked missing. Nothing warns about a class that
 * does not exist — it is simply absent from the CSS — so the guard has to be here.
 *
 * 4.5 is now defined in tailwind.config.js; the rest are Tailwind's own fractional steps.
 */
const ALLOWED_SPACING_DECIMALS = new Set(['0.5', '1.5', '2.5', '3.5', '4.5']);

function sourceFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) sourceFiles(path, found);
    else if (/\.tsx?$/.test(path)) found.push(path);
  }
  return found;
}

describe('tailwind spacing utilities', () => {
  it('only uses fractional height/width steps that exist in the config', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles('src')) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/\b[hw]-(\d+\.\d+)\b/g)) {
        if (!ALLOWED_SPACING_DECIMALS.has(match[1])) offenders.push(`${file}: ${match[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
