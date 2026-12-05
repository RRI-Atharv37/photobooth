import { hexLuminance } from '../../lib/color';
import type { FrameStyleId } from '../look/types';

export const FRAME_COLORS: Record<FrameStyleId, string> = {
  'booth-white': '#f4f1ea',
  cream: '#efe6d2',
  black: '#121212',
  'white-rounded': '#ffffff',
};

export const FRAME_STYLE_ORDER: FrameStyleId[] = ['booth-white', 'cream', 'black', 'white-rounded'];

export const FRAME_STYLE_NAMES: Record<FrameStyleId, string> = {
  'booth-white': 'Booth white',
  cream: 'Cream',
  black: 'Black',
  'white-rounded': 'Rounded',
};

export const BORDER_SWATCHES: { color: string; name: string }[] = [
  { color: '#f4f1ea', name: 'Booth white' },
  { color: '#efe6d2', name: 'Cream' },
  { color: '#ffffff', name: 'White' },
  { color: '#f4d6d8', name: 'Blush' },
  { color: '#cfe3f1', name: 'Sky' },
  { color: '#d3ead8', name: 'Mint' },
  { color: '#f6e7a8', name: 'Butter' },
  { color: '#ddd3ee', name: 'Lavender' },
  { color: '#141414', name: 'Ink' },
];

const INK = '#141414';
const PAPER = '#f6f2ea';

export function inkFor(borderColor: string): string {
  return hexLuminance(borderColor) > 0.4 ? INK : PAPER;
}
