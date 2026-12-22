/**
 * The camera over the sailing map: looking north and down at a chart 1000
 * units wide, leaning back like a table model. The 3D sea and the HTML pins on
 * top of it both work from this, so they always line up.
 */
const LEAN = 0.74; // radians from straight down
const DEPTH = 1.25; // how much bigger the near edge looks than the far one

export interface MapCamera {
  /** Width over height of the picture. */
  aspect: number;
  /** Chart position (x east, y south) to a place in the picture, 0..1 from its top left. */
  place(x: number, y: number): [number, number];
  /** Camera position with the chart centred on the origin: up, and back to the south. */
  up: number;
  back: number;
  /** The view's edges at a distance of 1. */
  side: number;
  top: number;
  bottom: number;
}

export function mapCamera(height: number): MapCamera {
  const sin = Math.sin(LEAN);
  const cos = Math.cos(LEAN);
  const reach = (height / 2) * sin;
  const distance = (reach * (DEPTH + 1)) / (DEPTH - 1);
  // The far edge just fills the width; the near corners fall outside it.
  const side = 500 / (distance + reach);
  const top = ((height / 2) * cos) / (distance + reach);
  const bottom = -((height / 2) * cos) / (distance - reach);
  return {
    aspect: (2 * side) / (top - bottom),
    place(x, y) {
      const south = y - height / 2;
      const depth = distance - south * sin;
      return [((x - 500) / depth + side) / (2 * side), (top + (south * cos) / depth) / (top - bottom)];
    },
    up: distance * cos,
    back: distance * sin,
    side,
    top,
    bottom,
  };
}
