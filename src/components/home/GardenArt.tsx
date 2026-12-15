import React from 'react';

/** Flat garden pieces for the path home. Colours match PIPPIN-DESIGN.md; no gradients, no shadows. */

type P = { x: number; y: number; s?: number };

const G = ({ x, y, s = 1, children }: P & { children: React.ReactNode }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>
);

export const Tree = ({ x, y, s = 1, fruit = true }: P & { fruit?: boolean }) => (
  <G x={x} y={y} s={s}>
    <ellipse cx="0" cy="4" rx="30" ry="7" fill="#DDEBD3" />
    <path d="M0 2L0 -44" stroke="#7A5C46" strokeWidth="10" strokeLinecap="round" />
    <circle cx="0" cy="-58" r="26" fill="#3DBE6B" />
    <circle cx="-20" cy="-46" r="15" fill="#6FD68F" />
    <circle cx="21" cy="-48" r="15" fill="#25994F" />
    {fruit && (
      <>
        <circle cx="-9" cy="-64" r="5" fill="#F5564A" />
        <circle cx="12" cy="-70" r="5" fill="#F5564A" />
        <circle cx="18" cy="-50" r="5" fill="#F5564A" />
      </>
    )}
  </G>
);

export const Bush = ({ x, y, s = 1, berries = false }: P & { berries?: boolean }) => (
  <G x={x} y={y} s={s}>
    <ellipse cx="0" cy="2" rx="26" ry="5" fill="#DDEBD3" />
    <circle cx="-14" cy="-8" r="13" fill="#2FAE5E" />
    <circle cx="2" cy="-14" r="16" fill="#3DBE6B" />
    <circle cx="17" cy="-7" r="12" fill="#6FD68F" />
    {berries && (
      <>
        <circle cx="-12" cy="-6" r="3.6" fill="#F5564A" />
        <circle cx="6" cy="-16" r="3.6" fill="#F5564A" />
        <circle cx="18" cy="-5" r="3.6" fill="#F5564A" />
      </>
    )}
  </G>
);

export const Flower = ({ x, y, s = 1, color = '#F5564A' }: P & { color?: string }) => (
  <G x={x} y={y} s={s}>
    <path d="M0 0L0 -13" stroke="#25994F" strokeWidth="2.6" strokeLinecap="round" />
    {[0, 1.257, 2.513, 3.77, 5.026].map((a) => (
      <circle key={a} cx={Math.round(5.5 * Math.cos(a))} cy={Math.round(5.5 * Math.sin(a)) - 14} r="4.2" fill={color} />
    ))}
    <circle cx="0" cy="-14" r="3.2" fill="#FFC93C" />
  </G>
);

export const Bud = ({ x, y, s = 1 }: P) => (
  <G x={x} y={y} s={s}>
    <path d="M0 0L0 -11" stroke="#25994F" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="0" cy="-13" r="3.6" fill="#F9B4AE" />
  </G>
);

export const Sprout = ({ x, y, s = 1 }: P) => (
  <G x={x} y={y} s={s}>
    <ellipse cx="0" cy="3" rx="20" ry="5" fill="#DDEBD3" />
    <path d="M0 2L0 -22" stroke="#25994F" strokeWidth="4.5" strokeLinecap="round" />
    <path d="M0 -14C-12 -14 -20 -21 -21 -30 -9 -32 -1 -25 0 -14Z" fill="#3DBE6B" />
    <path d="M0 -17C12 -19 20 -27 20 -35 8 -36 0 -28 0 -17Z" fill="#6FD68F" />
  </G>
);

export const Mound = ({ x, y, s = 1, seed = true }: P & { seed?: boolean }) => (
  <G x={x} y={y} s={s}>
    <ellipse cx="0" cy="2" rx="30" ry="9" fill="#D9C79F" />
    <ellipse cx="0" cy="-2" rx="24" ry="9" fill="#E6D3B0" />
    {seed && (
      <>
        <path d="M0 -8L0 -16" stroke="#8A988D" strokeWidth="3" strokeLinecap="round" />
        <path d="M0 -14C-5 -14 -8 -17 -9 -21 -3 -22 0 -19 0 -14Z" fill="#B9C9B0" />
      </>
    )}
  </G>
);

export const Tuft = ({ x, y }: P) => (
  <path d={`M${x} ${y} l-4 -9 M${x} ${y} l1 -11 M${x} ${y} l5 -8`} stroke="#8FD9A5" strokeWidth="2.6" strokeLinecap="round" fill="none" />
);

export const Pond = ({ x, y, s = 1 }: P) => (
  <G x={x} y={y} s={s}>
    <ellipse cx="0" cy="0" rx="46" ry="22" fill="#E9DFC4" />
    <ellipse cx="0" cy="0" rx="40" ry="17" fill="#BFE6F7" />
    <ellipse cx="-13" cy="-3" rx="12" ry="5" fill="#fff" opacity=".7" />
    <ellipse cx="13" cy="5" rx="9" ry="4" fill="#6FD68F" />
  </G>
);

/** Pip, the mascot. Placeholder art until Noah supplies the real artwork. */
export const PipArt = ({ x, y, s = 1, eyes = 'idle' }: P & { eyes?: 'idle' | 'happy' }) => (
  <G x={x} y={y} s={s}>
    <ellipse cx="50" cy="96" rx="26" ry="5" fill="#DDEBD3" />
    <path d="M50 22L50 34" stroke="#25994F" strokeWidth="5" strokeLinecap="round" />
    <path d="M50 26C38 26 30 19 29 11 41 9 49 16 50 26Z" fill="#3DBE6B" />
    <path d="M50 24C62 23 70 15 70 8 58 7 50 15 50 24Z" fill="#6FD68F" />
    <ellipse cx="50" cy="62" rx="34" ry="32" fill="#F0D9A8" />
    <path d="M50 30C32 30 18 44 17 62 27 60 28 39 50 30Z" fill="#E3C68E" />
    {eyes === 'idle' ? (
      <>
        <ellipse cx="38" cy="58" rx="8.5" ry="10" fill="#fff" />
        <ellipse cx="62" cy="58" rx="8.5" ry="10" fill="#fff" />
        <circle cx="39" cy="60" r="4.3" fill="#2A231E" />
        <circle cx="63" cy="60" r="4.3" fill="#2A231E" />
        <path d="M43 76Q50 82 57 76" stroke="#2A231E" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      </>
    ) : (
      <>
        <path d="M31 57Q38 49 45 57M55 57Q62 49 69 57" stroke="#2A231E" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        <path d="M40 72Q50 84 60 72Z" fill="#2A231E" />
      </>
    )}
  </G>
);

export type GrowthStage = 'seed' | 'sapling' | 'tree' | 'fruiting';

/** One small tree for the Grove card: how grown it is depends on how much of a unit is finished. */
export const GroveTree = ({ stage, size = 52 }: { stage: GrowthStage; size?: number }) => (
  <svg width={size} height={Math.round(size * 1.19)} viewBox="0 0 100 119" aria-hidden="true">
    <ellipse cx="50" cy="104" rx="34" ry="8" fill="#E3D6B8" />
    {stage === 'seed' && (
      <>
        <ellipse cx="50" cy="96" rx="22" ry="8" fill="#E6D3B0" />
        <path d="M50 92L50 82" stroke="#8A988D" strokeWidth="4" strokeLinecap="round" />
        <path d="M50 84C44 84 40 80 39 75 45 74 50 78 50 84Z" fill="#B9C9B0" />
      </>
    )}
    {stage === 'sapling' && (
      <>
        <path d="M50 102L50 74" stroke="#25994F" strokeWidth="5" strokeLinecap="round" />
        <path d="M50 80C38 80 30 72 29 63 41 61 49 70 50 80Z" fill="#3DBE6B" />
        <path d="M50 78C62 76 70 68 70 60 58 59 50 68 50 78Z" fill="#6FD68F" />
      </>
    )}
    {(stage === 'tree' || stage === 'fruiting') && (
      <>
        <path d="M50 102L50 56" stroke="#7A5C46" strokeWidth="10" strokeLinecap="round" />
        <circle cx="50" cy="42" r="23" fill="#3DBE6B" />
        <circle cx="30" cy="54" r="14" fill="#6FD68F" />
        <circle cx="70" cy="52" r="14" fill="#25994F" />
      </>
    )}
    {stage === 'fruiting' && (
      <>
        <circle cx="40" cy="36" r="5.5" fill="#F5564A" />
        <circle cx="60" cy="30" r="5.5" fill="#F5564A" />
        <circle cx="66" cy="50" r="5.5" fill="#F5564A" />
      </>
    )}
  </svg>
);
