import React from 'react';
import type { IslesTerrain } from '../../../shared/types/isles.js';
import { Emblem, INK, PAPER, PLAYER_COLORS } from './look.js';

/** The drawings on the island. A hexagon has sides of 100 and its middle at 0,0. */

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

const Fir: React.FC<{ x: number; y: number; size?: number }> = ({ x, y, size = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-4 18H4V30H-4Z" fill={INK} />
    <path d="M0-34 15-10H8L20 9H12L24 24H-24L-12 9H-20L-8-10H-15Z" fill="#1f4330" {...line} strokeWidth={4} />
    <path d="M0-26V18L-15 18-3 5-11 4 1-14Z" fill="#86ad62" />
  </g>
);

const Sheep: React.FC<{ x: number; y: number; size?: number; flip?: boolean }> = ({ x, y, size = 1, flip }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -size : size} ${size})`} {...line} strokeWidth={4.500}>
    <path d="M-10 12V23M8 12V23" />
    <path d="M-16 13C-27 12-28-1-20-4-21-15-9-19-3-13 4-20 17-15 16-6 24-2 22 12 11 13Z" fill={PAPER} />
    <path d="M15-7C22-12 31-7 31 0 31 8 25 12 20 9 15 6 13-2 15-7Z" fill={INK} strokeWidth={2} />
  </g>
);

const Ear: React.FC<{ x: number; y: number; lean?: number; size?: number }> = ({ x, y, lean = 0, size = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${lean}) scale(${size})`}>
    <path d="M0 44V-16" {...line} strokeWidth={8} fill="none" />
    <path d="M0 43V-16" stroke="#f8dc86" strokeWidth={3} />
    <g fill="#f8dc86" {...line} strokeWidth={3}>
      <path d="M0-15C-7-21-6-30 0-35 6-30 7-21 0-15Z" />
      {[-14, 0].map((dy) => (
        <path
          key={dy}
          d={`M-1 ${dy + 14}C-13 ${dy + 13}-17 ${dy + 5}-16 ${dy - 4}-7 ${dy - 3}-1 ${dy + 4}-1 ${dy + 14}ZM1 ${dy + 14}C13 ${dy + 13} 17 ${dy + 5} 16 ${dy - 4} 7 ${dy - 3} 1 ${dy + 4} 1 ${dy + 14}Z`}
        />
      ))}
    </g>
  </g>
);

const Mound: React.FC<{ x: number; y: number; w: number; h: number; tone: string }> = ({ x, y, w, h, tone }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M${-w} 0C${-w * 0.9} ${-h * 0.9} ${-w * 0.4} ${-h} 0 ${-h}S${w * 0.9} ${-h * 0.9} ${w} 0Z`} fill={tone} {...line} />
    <path
      d={`M${-w * 0.62} ${-h * 0.32}H${-w * 0.1}M${w * 0.12} ${-h * 0.32}H${w * 0.6}M${-w * 0.36} ${-h * 0.62}H${w * 0.3}`}
      stroke="#ffd3b4"
      strokeWidth={4.500}
      strokeLinecap="round"
    />
  </g>
);

const Peak: React.FC<{ x: number; y: number; w: number; h: number }> = ({ x, y, w, h }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M${-w} 0 0 ${-h} ${w} 0Z`} fill="#4a5563" {...line} />
    <path d={`M0 ${-h} ${w * 0.38} ${-h * 0.62} ${w * 0.12} ${-h * 0.68} ${-w * 0.08} ${-h * 0.5} ${-w * 0.2} ${-h * 0.66} ${-w * 0.4} ${-h * 0.6}Z`} fill={PAPER} {...line} strokeWidth={3.500} />
    <path d={`M${w * 0.42} ${-h * 0.32} ${w * 0.56} ${-h * 0.12}M${w * 0.16} ${-h * 0.36} ${w * 0.3} ${-h * 0.12}`} stroke="#aab6c4" strokeWidth={4} strokeLinecap="round" />
  </g>
);

export const TERRAIN_ART: Record<IslesTerrain, React.ReactNode> = {
  wood: (
    <>
      <Fir x={-32} y={-46} size={0.8} />
      <Fir x={31} y={-46} size={0.8} />
      <Fir x={0} y={-50} size={1} />
      <Fir x={-61} y={0} size={0.95} />
      <Fir x={61} y={0} size={0.95} />
    </>
  ),
  brick: (
    <>
      <Mound x={0} y={-24} w={48} h={52} tone="#d06a42" />
      <Mound x={-50} y={22} w={34} h={44} tone="#e0814f" />
      <Mound x={50} y={22} w={34} h={44} tone="#e0814f" />
    </>
  ),
  wool: (
    <>
      <path d="M-78-22Q-40-46 0-30T78-24" stroke="#6c8439" strokeWidth={5} fill="none" strokeLinecap="round" />
      <Sheep x={-14} y={-52} size={0.92} />
      <Sheep x={-58} y={8} size={0.84} flip />
      <Sheep x={56} y={2} size={0.84} />
      <path
        d="M34-52l4-11 4 11M46-48l4-11 4 11M-44-44l3-9 4 9M-28 74l4-10 4 10M18 78l4-10 4 10"
        stroke="#50682a"
        strokeWidth={4.500}
        fill="none"
        strokeLinejoin="round"
      />
    </>
  ),
  grain: (
    <>
      <Ear x={-34} y={-34} lean={-8} size={0.95} />
      <Ear x={34} y={-34} lean={8} size={0.95} />
      <Ear x={0} y={-44} size={1.05} />
      <Ear x={-64} y={6} lean={-10} size={0.88} />
      <Ear x={64} y={6} lean={10} size={0.88} />
    </>
  ),
  ore: (
    <>
      <Peak x={0} y={-12} w={46} h={74} />
      <Peak x={-48} y={24} w={36} h={58} />
      <Peak x={48} y={24} w={36} h={58} />
    </>
  ),
  desert: (
    <>
      <circle cx={32} cy={-44} r={17} fill="#e9a23b" {...line} strokeWidth={4} />
      <path d="M-84 6Q-46-34-6-2T84-6V46Q40 22 0 42T-84 44Z" fill="#e3d1a6" {...line} strokeWidth={4} />
      <path d="M-60 60Q-20 40 14 58T66 56M-34 18Q-8 6 14 18" stroke="#a58d5b" strokeWidth={4.500} fill="none" strokeLinecap="round" />
      <path
        d="M-34 6V-36M-34-8H-48V-22M-34-16H-21V-30"
        stroke={INK}
        strokeWidth={15}
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M-34 6V-36M-34-8H-48V-22M-34-16H-21V-30"
        stroke="#5f8a4a"
        strokeWidth={7}
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </>
  ),
};

const HOUSE = 'M-21 20V-7L0-26 21-7V20Z';
const TOWN = 'M-34 22V-4L-15-21-15-38 0-51 15-38V-8H34V22Z';

/** Cream around the ink, so a piece stands out on every ground. */
const Solid: React.FC<{ d: string; fill: string }> = ({ d, fill }) => (
  <>
    <path d={d} stroke={PAPER} strokeWidth={13} strokeLinejoin="round" fill="none" />
    <path d={d} fill={fill} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
  </>
);

export const Village: React.FC<{ color: number }> = ({ color }) => (
  <>
    <Solid d={HOUSE} fill={PLAYER_COLORS[color]} />
    <Emblem color={color} y={4} size={8.500} />
  </>
);

export const Town: React.FC<{ color: number }> = ({ color }) => (
  <>
    <Solid d={TOWN} fill={PLAYER_COLORS[color]} />
    <path d="M-15-8V22M15-8V22" stroke={INK} strokeWidth={4} />
    <Emblem color={color} y={-17} size={9.500} />
    <path d="M-28 6H-22M22 6H28M-5 22V8H5V22" stroke={INK} strokeWidth={5} fill={INK} />
  </>
);

/** Lies along the x axis, for a path of 100. */
export const Road: React.FC<{ color: number }> = ({ color }) => (
  <>
    <path d="M-29 0H29" stroke={PAPER} strokeWidth={25} strokeLinecap="round" />
    <path d="M-29 0H29" stroke={INK} strokeWidth={19} strokeLinecap="round" />
    <path d="M-29 0H29" stroke={PLAYER_COLORS[color]} strokeWidth={11} strokeLinecap="round" />
  </>
);

/** Under black sails, above the number of its hexagon. */
export const PirateShip: React.FC = () => (
  <g strokeLinejoin="round" transform="translate(0 -30)">
    <path
      d="M-36 14H36L25 33H-25ZM-5 10V-46M-5-42C20-38 30-22 26 0H-5ZM-11-30C-26-22-30-10-28 2H-11Z"
      stroke={PAPER}
      strokeWidth={13}
      fill={PAPER}
    />
    <path d="M-5 12V-46" stroke={INK} strokeWidth={6} />
    <path d="M-36 14H36L25 33H-25Z" fill="#7d2b22" stroke={INK} strokeWidth={5} />
    <path d="M-2-42C20-38 30-22 26 0H-2ZM-11-30C-26-22-30-10-28 2H-11Z" fill={INK} stroke={INK} strokeWidth={4} />
    <path d="M-5-46-22-51-5-56Z" fill="#c8392f" stroke={INK} strokeWidth={3} />
    <g fill={PAPER}>
      <path d="M11-28A9 9 0 0 1 17-12V-8H5V-12A9 9 0 0 1 11-28Z" />
    </g>
    <g fill={INK}>
      <circle cx={7.500} cy={-18} r={2.600} />
      <circle cx={14.500} cy={-18} r={2.600} />
    </g>
  </g>
);
