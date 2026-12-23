import { readFileSync } from 'node:fs';
import { filterDeficiencyDeuter, filterDeficiencyProt, filterDeficiencyTrit, parse, wcagContrast, type Color } from 'culori';
import { describe, expect, test } from 'vitest';

const css = readFileSync('src/app.css', 'utf8');
/** Colours of a theme, read from the style sheet so that this test cannot go out of date. */
function theme(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  return Object.fromEntries([...css.slice(start, css.indexOf('}', start)).matchAll(/--([\w-]+): (#\w{6})/g)].map((m) => [m[1], m[2]]));
}
const themes = { light: theme(':root'), dark: theme("[data-theme='dark']"), auto: theme("  [data-theme='system']"), contrast: theme("[data-theme='contrast']") };

const same = (c: string) => c;
const visions: Record<string, (c: string) => string | Color> = {
  'typical vision': same,
  'red-blind': (c) => filterDeficiencyProt(1)(parse(c)!),
  'green-blind': (c) => filterDeficiencyDeuter(1)(parse(c)!),
  'blue-blind': (c) => filterDeficiencyTrit(1)(parse(c)!),
};

const TEXT = [['ink', 'canvas'], ['ink', 'surface'], ['muted', 'canvas'], ['muted', 'surface'], ['accent', 'canvas'], ['accent', 'surface'], ['on-accent', 'accent'], ['on-mark', 'mark']];
const SHAPES = [['line', 'canvas'], ['line', 'surface']];

describe.each(Object.entries(themes))('%s theme', (name, colours) => {
  test.each(Object.entries(visions))('has enough contrast for %s', (_, see) => {
    const weak = (pairs: string[][], least: number) =>
      pairs.map(([a, b]) => ({ pair: `${a} on ${b}`, ratio: wcagContrast(see(colours[a!]!), see(colours[b!]!)) })).filter((p) => !(p.ratio >= least));
    expect(weak(TEXT, name === 'contrast' ? 7 : 4.5)).toEqual([]);
    expect(weak(SHAPES, 3)).toEqual([]);
  });
});
