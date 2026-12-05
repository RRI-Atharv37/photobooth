import type { FrameStyleId, LookId, RenderParams } from '../look/types';

export type TemplateId =
  'strip-4' | 'strip-3' | 'grid-4' | 'four-cut' | 'duo-columns' | 'duo-alternate';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SlotSpec {
  rect: Rect;
  aspect: number;
  owner: 'A' | 'B' | 'any';
}

export interface TemplateSpec {
  id: TemplateId;
  name: string;
  widthPx: number;
  heightPx: number;
  slots: SlotSpec[];
  footer: Rect | null;
  captionMode: 'under-slot' | 'footer' | 'none';
  copiesOnSheet: 1 | 2;
  collaborative: boolean;
}

export type DateStampMode = 'none' | 'footer' | 'digital-orange';
export type DecorSetId = 'none' | 'stars' | 'hearts' | 'tape' | 'sprockets';

export interface StripDesign {
  template: TemplateSpec;
  lookId: LookId;
  borderColor: string;
  frameStyle: FrameStyleId;
  captions: string[];
  dateStamp: DateStampMode;
  dateText: string;
  decor: DecorSetId;
  mirror: boolean;
  seed: number;
  copies: 1 | 2;
}

export interface SlotContent {
  source: ImageBitmap;
  clip: ImageBitmap[];
  params: Omit<RenderParams, 'outW' | 'outH' | 'quality'>;
}
