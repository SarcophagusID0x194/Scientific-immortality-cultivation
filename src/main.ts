// 浏览器壳。逻辑在 game.ts。
import { attachInput, startLoop } from '../../../modules/input/browser/src/index.ts';
import { createCanvasBackend } from '../../../modules/render/canvas2d/src/index.ts';
import { CFG, createGame } from './game.ts';
import { ART_NAMES, loadArt } from './art.ts';

const SCALE = 2;

const canvas = document.getElementById('game') as unknown as CanvasLike;
canvas.width = CFG.w * SCALE;
canvas.height = CFG.h * SCALE;

const { world } = createGame();
world.camera = { x: CFG.w / 2, y: CFG.h / 2, zoom: SCALE, w: canvas.width, h: canvas.height };
const backend = createCanvasBackend(canvas, { background: '#0a0d18', onWarn: (m) => void world.log.warn('画面', m) });
world.backend = backend;

const debug = window as unknown as { __game: unknown };

loadArt().then((art) => {
  for (const name of ART_NAMES) backend.add(name, { img: art[name] });
  const driver = attachInput(canvas, world, {});
  const loop = startLoop(world, driver);
  debug.__game = { world, driver, loop, cfg: CFG, scale: SCALE };
});
