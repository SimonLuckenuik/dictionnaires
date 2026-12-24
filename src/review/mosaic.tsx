import { motion } from 'motion/react';

/** Tiles on each side, and tiles in a mosaic. */
export const SIDE = 6;
export const TILES = SIDE * SIDE;

/** Ground, then four colours. */
const PALETTES = [
  ['#f4efe2', '#12808a', '#ffd65c', '#f2694b', '#1d3461'],
  ['#ffe9d6', '#b3355c', '#ffb238', '#2f6f73', '#4b1d3f'],
  ['#e6f2ec', '#2c7a5b', '#ffcf56', '#e0563f', '#17406d'],
  ['#e9ecfb', '#3d52b5', '#ff9d5c', '#26a69a', '#20204f'],
  ['#fdf0c4', '#d1495b', '#00798c', '#edae49', '#003d5b'],
  ['#eaf4fb', '#1b6ca8', '#f7c948', '#8e4a9e', '#12355b'],
];

const SHAPES = [
  'M0 0H20A20 20 0 0 1 0 20Z',
  'M0 0H20V20Z',
  'M0 20A20 20 0 0 1 20 0A20 20 0 0 1 0 20Z',
  'M10 0L20 10L10 20L0 10Z',
  'M0 0H20A20 20 0 0 1 0 20ZM0 0V12A12 12 0 0 0 12 0Z',
  'M0 0H10V10H20V20H10V10H0Z',
];

export interface Tile { x: number; y: number; path: string; inner: string; turn: number; ground: string; ink: string; spot: string; flip: string }

/** The same pattern every time for a language and level. A quarter is drawn at random, then mirrored. */
export function design(lang: string, level: number): { tiles: Tile[]; colours: string[] } {
  let seed = 2166136261;
  for (const c of `${lang}/${level}`) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]!;
  const colours = PALETTES[(Math.floor(random() * PALETTES.length) + level) % PALETTES.length]!;
  const half = SIDE / 2;
  const quarter = Array.from({ length: half * half }, () => {
    const ground = pick([colours[0]!, colours[0]!, colours[1]!, colours[4]!]);
    const ink = pick(colours.filter((c) => c !== ground));
    return { path: pick(SHAPES), inner: random() < 0.35 ? 'M10 6L14 10L10 14L6 10Z' : '', turn: Math.floor(random() * 4) * 90, ground, ink, spot: pick(colours.filter((c) => c !== ink)) };
  });
  const tiles: (Tile & { far: number })[] = [];
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const qx = x < half ? x : SIDE - 1 - x;
      const qy = y < half ? y : SIDE - 1 - y;
      const flip = `scale(${x < half ? 1 : -1} ${y < half ? 1 : -1})`;
      const middle = (SIDE - 1) / 2;
      // Grows from the middle, so it looks finished at every step.
      const far = Math.max(Math.abs(x - middle), Math.abs(y - middle)) * 10 + (Math.atan2(y - middle, x - middle) + Math.PI) / 7;
      tiles.push({ x, y, ...quarter[qy * half + qx]!, flip, far });
    }
  return { tiles: tiles.sort((a, b) => a.far - b.far), colours };
}

export function TileArt({ tile }: { tile: Tile }) {
  return (
    <g transform={`${tile.flip} rotate(${tile.turn}) translate(-10 -10)`}>
      <rect width="20" height="20" fill={tile.ground} />
      <path d={tile.path} fill={tile.ink} fillRule="evenodd" />
      {tile.inner && <path d={tile.inner} fill={tile.spot} />}
    </g>
  );
}

interface Props { lang: string; level: number; count: number; className?: string; animate?: boolean; party?: boolean; label?: string }

/** Mosaic with its first `count` tiles. With `animate`, a new tile drops in once it has flown over. */
export function Mosaic({ lang, level, count, className, animate, party, label }: Props) {
  const { tiles } = design(lang, level);
  return (
    <svg viewBox="-1 -1 127 127" className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {tiles.map((tile, i) => {
        const at = `translate(${tile.x * 21 + 10} ${tile.y * 21 + 10})`;
        return (
          <g key={`${level}-${i}`} transform={at}>
            <rect x="-10" y="-10" width="20" height="20" rx="1.5" fill="#ffffff" opacity="0.09" data-slot={i} />
            {i < count &&
              (animate || party ? (
                <motion.g
                  initial={party || i === count - 1 ? { scale: 0, rotate: -90 } : false}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 17, delay: party ? i * 0.022 : 0.42 }}
                >
                  <TileArt tile={tile} />
                </motion.g>
              ) : (
                <TileArt tile={tile} />
              ))}
          </g>
        );
      })}
    </svg>
  );
}
