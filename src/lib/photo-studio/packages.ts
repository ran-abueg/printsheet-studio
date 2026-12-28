export const DPI = 300;
export const sizes = {
  '2x2': { label: '2 × 2', width: 50.8, height: 50.8 },
  '1x1': { label: '1 × 1', width: 25.4, height: 25.4 },
  passport: { label: 'Passport', width: 35, height: 45 },
  '1.5x1.5': { label: '1.5 × 1.5', width: 38.1, height: 38.1 },
  '8R': { label: '8R', width: 203.2, height: 254 },
  '5R': { label: '5R', width: 127, height: 177.8 },
  '4R': { label: '4R', width: 101.6, height: 152.4 },
  '3R': { label: '3R', width: 88.9, height: 127 },
  wallet: { label: 'Wallet', width: 63.5, height: 88.9 },
} as const;
export type SizeKey = keyof typeof sizes;
export type Package = {
  id: string;
  name: string;
  price: number;
  items: { size: SizeKey; count: number }[];
  tag?: string;
};
export const packages: Package[] = [
  {
    id: 'p1',
    name: 'Package 1',
    price: 70,
    items: [
      { size: '2x2', count: 4 },
      { size: '1x1', count: 8 },
    ],
    tag: 'POPULAR',
  },
  {
    id: 'p2',
    name: 'Package 2',
    price: 70,
    items: [
      { size: '2x2', count: 4 },
      { size: 'passport', count: 3 },
    ],
  },
  {
    id: 'p3',
    name: 'Package 3',
    price: 70,
    items: [
      { size: '1x1', count: 8 },
      { size: 'passport', count: 6 },
    ],
  },
  {
    id: 'ca',
    name: 'Combo Package A',
    price: 75,
    items: [
      { size: '2x2', count: 3 },
      { size: '1x1', count: 4 },
      { size: 'passport', count: 3 },
    ],
  },
  {
    id: 'cb',
    name: 'Combo Package B',
    price: 75,
    items: [
      { size: '2x2', count: 2 },
      { size: '1x1', count: 4 },
      { size: '1.5x1.5', count: 6 },
    ],
  },
  ...(['8R', '5R', '4R', '3R', 'wallet'] as SizeKey[]).map((size, i) => ({
    id: size,
    name: sizes[size].label + ' Print',
    price: [65, 45, 35, 25, 15][i],
    items: [{ size, count: 1 }],
  })),
];
export const papers = {
  A4: { width: 210, height: 297 },
  Letter: { width: 215.9, height: 279.4 },
  '4R': { width: 101.6, height: 152.4 },
  '5R': { width: 127, height: 177.8 },
};
export type PaperKey = keyof typeof papers;
export const peso = (n: number) => `₱${n}`;
