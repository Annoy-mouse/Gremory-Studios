import { Container } from 'pixi.js';

/** Cluster grid: symbol placement, cluster removal, tumble/refill. */
export class Grid extends Container {
  // TODO: set base grid size from the engine review; Six to Heaven uses the full 98-cell grid.
  async reveal(_board: unknown) {}
  async cascade(_step: unknown) {}
}
