/**
 * Region-painting document model shared by Coloring Studio and Nail Salon.
 * Geometry (ArtDocument) is immutable and versioned; a child's painting (ArtState) is stored separately and
 * references the geometry by id + revision. A simplified local form of the add-on plan's ColoringPageDocument.
 */
export interface PaintRegion {
  id: string;
  label?: string;
  /** SVG path data in artwork coordinates. */
  d: string;
  /** Optional SVG transform applied to `d` (used by the clip path too). */
  transform?: string;
  initialColor: string;
  paintable: boolean;
  /** Drawing order: higher draws over lower. */
  z: number;
}

export interface UnderlayShape {
  d: string;
  transform?: string;
  fill: string;
}

export interface ArtDocument {
  schemaVersion: 1;
  id: string;
  revision: number;
  title: string;
  category?: string;
  width: number;
  height: number;
  /** Visible window into the artwork (defaults to the whole 0,0,width,height). */
  viewBox?: [number, number, number, number];
  /** Sticker size in artwork units (defaults to 7% of the smaller side). */
  stickerSize?: number;
  backgroundColor: string;
  regions: PaintRegion[];
  /** Extra outline-only paths (whiskers, antennae…). Region borders are outlined automatically. */
  outline: string[];
  /** Regions tile the whole picture without overlapping (converted line art): no per-region outlines are needed. */
  partition?: boolean;
  /** Transparent line-art image drawn above all paint (converted pictures). */
  outlineImage?: string;
  /** Colour of each region in the sample picture shown to the child for reference (absent: derived from the geometry). */
  sampleFills?: Record<string, string>;
  /** Non-paintable artwork under the regions (e.g. the hand's skin). */
  underlay?: UnderlayShape[];
}

export interface PaintStroke {
  id: string;
  regionId: string;
  /** A colour, or 'erase' to show the region's base colour again. */
  color: string;
  /** In artwork units. */
  width: number;
  points: [number, number][];
}

export interface Sticker {
  id: string;
  regionId: string;
  glyph: string;
  x: number;
  y: number;
  size: number;
}

export interface ArtState {
  fills: Record<string, string>;
  strokes: PaintStroke[];
  stickers: Sticker[];
}

export type Tool = 'fill' | 'brush' | 'erase' | 'sticker';
