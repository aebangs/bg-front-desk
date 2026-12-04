import { useMemo } from 'react';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
  label?: string;
}

/**
 * Deterministic 21x21 QR-style matrix SVG rendered completely client-side
 * with zero external image host dependencies.
 */
export function QrCodeSvg({
  value,
  size = 88,
  className = 'text-slate-900 dark:text-slate-100',
  label,
}: QrCodeSvgProps) {
  const modules = useMemo(() => {
    const dim = 21;
    const grid: boolean[][] = Array.from({ length: dim }, () =>
      Array.from({ length: dim }, () => false)
    );
    const reserved: boolean[][] = Array.from({ length: dim }, () =>
      Array.from({ length: dim }, () => false)
    );

    const drawFinder = (r0: number, c0: number) => {
      for (let r = -1; r <= 7; r += 1) {
        for (let c = -1; c <= 7; c += 1) {
          const rr = r0 + r;
          const cc = c0 + c;
          if (rr < 0 || rr >= dim || cc < 0 || cc >= dim) continue;
          reserved[rr][cc] = true;
          if (r === -1 || r === 7 || c === -1 || c === 7) {
            grid[rr][cc] = false;
          } else {
            const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
            const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
            grid[rr][cc] = onBorder || inCenter;
          }
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, dim - 7);
    drawFinder(dim - 7, 0);

    // Timing tracks
    for (let i = 8; i < dim - 8; i += 1) {
      reserved[6][i] = true;
      grid[6][i] = i % 2 === 0;
      reserved[i][6] = true;
      grid[i][6] = i % 2 === 0;
    }

    // Dark alignment anchor
    reserved[dim - 8][8] = true;
    grid[dim - 8][8] = true;

    // Seed PRNG deterministically from payload string
    let h1 = 2166136261 >>> 0;
    let h2 = 0x9e3779b9 >>> 0;
    for (let i = 0; i < value.length; i += 1) {
      const ch = value.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 16777619) >>> 0;
      h2 ^= (ch << (i % 8)) + i;
      h2 = Math.imul(h2, 2246822519) >>> 0;
    }

    let bitIdx = 0;
    const bytes = Array.from(value).map((ch) => ch.charCodeAt(0) & 0xff);
    for (let r = 0; r < dim; r += 1) {
      for (let c = 0; c < dim; c += 1) {
        if (reserved[r][c]) continue;
        h1 = (Math.imul(h1 ^ (r * 31 + c), 1664525) + 1013904223) >>> 0;
        const charBit =
          bytes.length > 0
            ? (bytes[bitIdx % bytes.length] >> (bitIdx % 8)) & 1
            : 0;
        const mixed = ((h1 >>> 16) ^ (h2 >>> (bitIdx % 16)) ^ charBit) & 1;
        grid[r][c] = mixed === 1;
        bitIdx += 1;
      }
    }

    return grid;
  }, [value]);

  const dim = modules.length;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${dim + 2} ${dim + 2}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
    >
      <rect x="0" y="0" width={dim + 2} height={dim + 2} rx="1.5" fill="#ffffff" />
      {modules.map((row, r) =>
        row.map((on, c) =>
          on ? (
            <rect
              key={`${r}-${c}`}
              x={c + 1}
              y={r + 1}
              width="1"
              height="1"
              fill="#0f172a"
            />
          ) : null
        )
      )}
    </svg>
  );
}
