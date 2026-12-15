/**
 * The map format shared by every game on the Locator page.
 * A map has a whole-map overview (an image with clickable region shapes) and, per region, a zoomed view: an image with one marker per place.
 */
/** A place marker on a zoomed view. wild:false means the game has the place but lists no spawns for it. */
export interface Marker { id: string; name: string; x: number; y: number; wild: boolean; a?: 'start' | 'end' }
/** A zoomed view. u scales circle and label sizes to the zoom of the view. */
export interface RegionView { image: string; w: number; h: number; view: string; u: number; markers: Marker[] }
/** A clickable region on the overview: an SVG path or an ellipse [cx, cy, rx, ry], plus where its label goes. */
export interface Shape {
  id: string; name: string;
  /** SVG path, polygon points ("x,y x,y ..."), ellipse [cx, cy, rx, ry] or rectangle [x0, y0, x1, y1], in image pixels */
  path?: string; points?: string; ellipse?: [number, number, number, number]; rect?: [number, number, number, number];
  /** where the name is written on the map; no label when absent */
  label?: [number, number];
  /** 'off': clickable but grayed (a place with no spawns); 'gone': hover only, not clickable (not in this game) */
  state?: 'off' | 'gone';
  /** hover text (defaults to the name) */
  title?: string;
  /** the first shape of a place that is made of several, so only one of them is a tab stop */
  tab?: boolean;
}
export interface Overview {
  image: string; w: number; h: number; shapes: Shape[];
  /** viewBox of the whole-map view (defaults to the full image) */
  view?: string;
  /** label font size in image pixels (default 24) */
  labelSize?: number;
  /** pixel-art maps are scaled without smoothing */
  pixelated?: boolean;
  /** 'tiles': shapes are invisible cells that only light up (a grid of places) instead of dashed outlines */
  variant?: 'tiles';
}
export interface MapSpec {
  /** accessible name of the map */
  name: string;
  overview: Overview;
  /** zoomed view per region id; a region without one stays on the overview */
  regions: Record<string, RegionView>;
  /** viewBox to use on the overview when a region without its own view is zoomed (defaults to the whole image) */
  zoomBoxes?: Record<string, string>;
  /** explanation shown under a zoomed view, per region id (falls back to `note`) */
  notes?: Record<string, string>;
  note?: string;
}

export const marker = (id: string, name: string, x: number, y: number, wild = true, a?: 'start' | 'end'): Marker => ({ id, name, x, y, wild, a });
