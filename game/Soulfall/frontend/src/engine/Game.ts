import { Application, Container } from 'pixi.js';
import { EventPlayer } from './EventPlayer';

export class Game {
  readonly stage = new Container();
  readonly player = new EventPlayer();

  constructor(private app: Application) {
    this.app.stage.addChild(this.stage);
  }

  async load() {
    // TODO: Assets.init / load bundles from public/assets
  }

  start() {
    // TODO: build Grid, UI, wire spin button to RGS / dev book replay
  }
}
