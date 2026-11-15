import { Application } from 'pixi.js';
import { Game } from './engine/Game';

async function boot() {
  const app = new Application();
  await app.init({ resizeTo: window, background: '#000000', antialias: true });
  document.getElementById('app')!.appendChild(app.canvas);

  const game = new Game(app);
  await game.load();
  game.start();
}

boot();
