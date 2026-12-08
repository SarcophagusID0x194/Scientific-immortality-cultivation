import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CFG, createGame, scene, charMulOf, enemyMulOf, rangeOf, CHAR_SHRINK_SPAN, CHAR_GROW_SPAN, DHARMA_W0, DHARMA_H0, DHARMA_FADE_IN, DHARMA_FADE_OUT, DHARMA_ALPHA, DHARMA_FADE_SCALE0, dharmaMulOf, dharmaLvOf, NURTURE_BTN_X, NURTURE_BTN_W, NURTURE_BTN_H, NURTURE_ROW_Y, NURTURE_GOLD_FAKE, NURTURE_GOLD_X, NURTURE_GOLD_Y, NURTURE_SPIRIT_X, NURTURE_TITLE_Y, CURRENCY_COPPER_VALUE_X, CURRENCY_SPIRIT_VALUE_X, CURRENCY_BAR_RIGHT, CURRENCY_BAR_LEFT, CURRENCY_BAR_W, CURRENCY_BAR_H, CURRENCY_ICON, CURRENCY_COPPER_ICON_X, NURTURE_MOD_BOTTOM, NURTURE_PILL_X, NURTURE_SWORD_H, NURTURE_SWORD_CY, NURTURE_STAT_Y, NURTURE_STAT_XS, NURTURE_TAB_Y, NURTURE_TAB_W, NURTURE_TAB_LEFT_X, NURTURE_TAB_RIGHT_X, NURTURE_COST, NURTURE_COST_ICON_DX, NURTURE_COST_TEXT_DX, NURTURE_COST_SIZE, NURTURE_UP_SIZE, NURTURE_UP_DY, NURTURE_COST_DY, WASH_BTN_Y, WASH_BTN_W, WASH_BTN_GAP, WASH_CELL, WASH_LABEL_Y, DAN_AFF_Y0, DAN_AFF_STEP, DAN_AFF_PLUS_X, DAN_COST, DAN_STAT_Y, DAN_CULT_ICON_X, DAN_CULT_LABEL_X, DAN_CULT_VALUE_X, TAB_XS, TAB_FATE_NAME, TAB_CORE_PLACEHOLDER_ALPHA, INK_TEXT, INK_MUTED, INK_BTN, COLORS, copperOf, spiritOf, trySpend, currencyKindForLv, addCopper, addSpirit, CURRENCY_SPIRIT_FROM_LV, FOE_COPPER, BOSS_COPPER, BOSS_SPIRIT } from '../src/game.ts';
import { STAGES } from '../src/stages.ts';

function boot() {
  const { world } = createGame();
  world.backend = { name: 'fake', begin: () => {}, draw: () => {}, end: () => {} };
  world.step();
  return world;
}

function bootTrib() {
  const { world } = createGame();
  world.backend = { name: 'fake', begin: () => {}, draw: () => {}, end: () => {} };
  world.vars.cult = 10;
  world.vars.trib = 1;
  world.vars.hudSlide = 0;
  world.step();
  return world;
}

function settleChar(world: ReturnType<typeof boot>, span = CHAR_SHRINK_SPAN + DHARMA_FADE_IN + 0.1): void {
  const hud = world.vars.hudSlide;
  let t = 0;
  while (t < span) {
    world.step();
    t += world.time.dt;
  }
  world.vars.hudSlide = hud;
}


function washBtnX(i: number): number {
  const total = 5 * WASH_BTN_W + 4 * WASH_BTN_GAP;
  const start = CFG.w / 2 - total / 2 + WASH_BTN_W / 2;
  return start + i * (WASH_BTN_W + WASH_BTN_GAP);
}

function aimBoss(world: ReturnType<typeof boot>): void {
  world.vars.trib = 1;
}

function put(world: ReturnType<typeof boot>, el: number, x: number, y: number, phase: number) {
  return world.entities.create({
    pos: { x, y },
    vel: { vx: 0, vy: 0 },
    mote: { el, freq: CFG.beat, phase, locked: 0, base: CFG.beat },
  });
}

test('天赋提高火的相性后，同化火更省力量', () => {
  const world = boot();
  world.step([{ name: 'pointer', data: { x: TAB_XS[2], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'fate');
  assert.equal(world.vars.danTab, 'upgrade');
  world.step([{ name: 'pointer', data: { x: NURTURE_TAB_RIGHT_X, y: NURTURE_TAB_Y, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.danTab, 'fate');
  world.step([{ name: 'pointer', data: { x: DAN_AFF_PLUS_X, y: DAN_AFF_Y0 + 3 * DAN_AFF_STEP, phase: 'down', pick: 0 } }]);
  world.step([{ name: 'pointer', data: { x: DAN_AFF_PLUS_X, y: DAN_AFF_Y0 + 3 * DAN_AFF_STEP, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.a3, 2);
  assert.equal(world.vars.pts, 0);
  world.vars.panel = '';
  clear(world);
  aimBoss(world);
  world.vars.mode = 'up';
  world.vars.pw = 1;
  world.vars.range = 8;
  world.vars.px = 160;
  world.vars.py = 300;
  world.vars.sPhase = 0.1;
  const y = 300 - CFG.fly / 60;
  const fire = put(world, 3, 160, y, 0.1);
  world.step();
  assert.equal(world.entities.get(fire, 'mote')?.locked, 1);
  assert.equal(world.vars.pw, 1);
  assert.equal(world.vars.mode, 'up');
});

test('刷到的属性写上剑，裂纹变多；灵水能把裂纹洗少', () => {
  const world = boot();
  clear(world);
  aimBoss(world);
  world.vars.mode = 'up';
  world.vars.pw = 10;
  world.vars.range = 8;
  world.vars.px = 160;
  world.vars.py = 300;
  world.vars.sPhase = 0.2;
  const y = 300 - CFG.fly / 60;
  put(world, 1, 160, y, 0.2);
  world.step();
  const cells = world.vars.cells as number[];
  assert.ok(cells.includes(1));
  assert.equal(world.vars.b1, 1);
  const mixed = Array.from({ length: 24 }, (_, i) => (i % 4 < 2 ? 0 : 1));
  world.vars.cells = mixed;
  world.vars.w0 = 3;
  world.vars.panel = 'nurture';
  world.vars.nurtureTab = 'wash';
  const before = mixed.filter((n, i) => i % 4 === 1 && mixed[i + 1] === 1).length;
  for (let i = 0; i < 3; i++) world.step([{ name: 'pointer', data: { x: washBtnX(0), y: WASH_BTN_Y, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.w0, 0);
  const after = world.vars.cells as number[];
  const woodLeft = after.filter((n) => n === 1).length;
  assert.ok(woodLeft < 12);
  assert.ok(before >= 0);
});

test('忆阻按刷到的多少排阶梯，少的亲和下降', () => {
  const world = boot();
  clear(world);
  aimBoss(world);
  world.vars.b0 = 8;
  world.vars.b1 = 5;
  world.vars.b2 = 2;
  world.vars.b3 = 1;
  world.vars.b4 = 0;
  world.vars.mode = 'up';
  world.vars.pw = 2;
  world.vars.range = 8;
  world.vars.px = 160;
  world.vars.py = 300;
  world.vars.sPhase = 0.1;
  const y = 300 - CFG.fly / 60;
  const fire = put(world, 3, 160, y, 0.1);
  world.step();
  assert.equal(world.entities.get(fire, 'mote')?.locked, 0);
  assert.equal(world.vars.mode, 'back');
});

function burst(world: ReturnType<typeof boot>): void {
  world.vars.coreT = 0;
  world.vars.pulse = 0;
  const n = Math.ceil((CFG.coreSpan + 2.4) / world.time.dt);
  for (let i = 0; i < n; i++) world.step();
}

test('金丹光圈吸走范围内的灵气，换成修为', () => {
  const world = boot();
  clear(world);
  const near = world.entities.create({ pos: { x: CFG.bodyX, y: CFG.dantianY - 16 }, vel: { vx: 0, vy: 0 }, mote: { el: 0, freq: 1, phase: 0, locked: 0, base: 1 } });
  const far = world.entities.create({ pos: { x: CFG.bodyX, y: CFG.dantianY - 70 }, vel: { vx: 0, vy: 0 }, mote: { el: 0, freq: 1, phase: 0, locked: 0, base: 1 } });
  burst(world);
  assert.equal(world.entities.alive(near), false);
  assert.equal(world.entities.alive(far), true);
  assert.ok(Number(world.vars.cult) >= CFG.coreEff - 0.001);
  world.vars.coreR = 3;
  const mote = world.entities.get(far, 'pos');
  if (mote) {
    mote.x = CFG.bodyX;
    mote.y = CFG.dantianY - 55;
  }
  const vel = world.entities.get(far, 'vel');
  if (vel) {
    vel.vx = 0;
    vel.vy = 0;
  }
  burst(world);
  assert.equal(world.entities.alive(far), false);
});

test('转换效率越高，同样的灵气换成越多修为', () => {
  const world = boot();
  clear(world);
  world.vars.coreE = 2;
  world.entities.create({ pos: { x: CFG.bodyX + 10, y: CFG.dantianY }, vel: { vx: 0, vy: 0 }, mote: { el: 2, freq: 1, phase: 0, locked: 0, base: 1 } });
  burst(world);
  const eff = CFG.coreEff + 2 * CFG.coreEffStep;
  const cult = Number(world.vars.cult);
  assert.ok(cult >= eff - 0.001);
  assert.ok(Math.abs(cult / eff - Math.round(cult / eff)) < 0.02);
});

test('金丹吸入的灵气保持原色，靠近时更快并沿轨迹拉长', () => {
  const world = boot();
  clear(world);
  const far = world.entities.create({
    pos: { x: CFG.bodyX, y: CFG.dantianY - 100 },
    vel: { vx: 0, vy: 0 },
    mote: { el: 1, freq: 1, phase: 0, locked: 0, base: 1, pull: 1, worth: 0, px: CFG.bodyX, py: CFG.dantianY - 100 },
  });
  const near = world.entities.create({
    pos: { x: CFG.bodyX, y: CFG.dantianY - 30 },
    vel: { vx: 0, vy: 0 },
    mote: { el: 2, freq: 1, phase: 0, locked: 0, base: 1, pull: 1, worth: 0, px: CFG.bodyX, py: CFG.dantianY - 30 },
  });
  world.step();
  const pf = world.entities.get(far, 'pos');
  const pn = world.entities.get(near, 'pos');
  assert.ok(pf && pn);
  const movedFar = 100 - Math.abs(Number(pf.y) - CFG.dantianY);
  const movedNear = 30 - Math.abs(Number(pn.y) - CFG.dantianY);
  assert.ok(movedFar > 0);
  assert.ok(movedNear > movedFar);
  const dots = scene(world).filter((it) => {
    if (it.kind !== 'circle' || (it as { layer?: number }).layer !== 11) return false;
    const y = Number((it as { y?: number }).y);
    return Math.abs(y - Number(pn.y)) < 16 && Math.abs(Number((it as { x?: number }).x) - CFG.bodyX) < 8;
  }) as { fill?: string }[];
  assert.ok(dots.length >= 3);
  assert.ok(dots.every((it) => it.fill === '#5eb6ff'));
});

test('梭形灵气撞到敌人就消失', () => {
  const world = bootTrib();
  clear(world);
  world.vars.mode = 'back';
  const mote = world.entities.create({
    pos: { x: CFG.targetX, y: 150 },
    vel: { vx: 0, vy: -40 },
    mote: { el: 0, freq: CFG.beat, phase: 0, locked: 1, base: CFG.beat, carry: 1, stretch: 4, px: CFG.targetX, py: 150 },
  });
  for (let i = 0; i < 90; i++) world.step();
  assert.equal(world.entities.alive(mote), false);
});

test('被剑丸笼罩的灵气会沿轨迹飞向目标', () => {
  const world = bootTrib();
  clear(world);
  world.vars.mode = 'up';
  world.vars.pw = 10;
  world.vars.range = 20;
  world.vars.px = 160;
  world.vars.py = 300;
  world.vars.sPhase = 0.2;
  const mote = put(world, 0, 164, 296, 0.2);
  world.step();
  assert.equal(world.entities.get(mote, 'mote')?.carry, 1);
  const caught = world.entities.get(mote, 'pos');
  const x0 = Number(caught?.x);
  const y0p = Number(caught?.y);
  for (let i = 0; i < 30; i++) world.step();
  const p = world.entities.get(mote, 'pos');
  const body = world.entities.get(mote, 'mote');
  if (p && body) {
    const moved = Math.hypot(Number(p.x) - x0, Number(p.y) - y0p);
    assert.ok(moved > 12);
    assert.ok(Number(body.stretch) > 6);
    const sx = Number(world.vars.px);
    const sy = Number(world.vars.py);
    assert.ok(Math.hypot(Number(p.x) - sx, Number(p.y) - sy) < 90);
  } else assert.equal(world.entities.alive(mote), false);
});

test('点升级提高力量、范围和压强', () => {
  const world = boot();
  world.vars.copper = 1000;
  const pw = Number(world.vars.pw);
  const range = Number(world.vars.range);
  world.step([{ name: 'pointer', data: { x: TAB_XS[0], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'nurture');
  assert.equal(world.vars.nurtureTab, 'upgrade');
  world.step([{ name: 'pointer', data: { x: NURTURE_BTN_X, y: NURTURE_ROW_Y[0], phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.pw, pw + 10);
  world.step([{ name: 'pointer', data: { x: NURTURE_BTN_X, y: NURTURE_ROW_Y[1], phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.range, range + 1);
  world.step([{ name: 'pointer', data: { x: NURTURE_BTN_X, y: NURTURE_ROW_Y[2], phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.press, 2);
  assert.equal(copperOf(world), 1000 - NURTURE_COST[0] - NURTURE_COST[1] - NURTURE_COST[2]);
});

test('金丹面板点升级提高脉动范围和转换', () => {
  const world = boot();
  world.vars.copper = 1000;
  world.step([{ name: 'pointer', data: { x: TAB_XS[2], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'fate');
  assert.equal(world.vars.danTab, 'upgrade');
  const r0 = Number(world.vars.coreR);
  const e0 = Number(world.vars.coreE);
  world.step([{ name: 'pointer', data: { x: NURTURE_BTN_X, y: NURTURE_ROW_Y[0], phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.coreR, r0 + 1);
  world.step([{ name: 'pointer', data: { x: NURTURE_BTN_X, y: NURTURE_ROW_Y[1], phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.coreE, e0 + 1);
  assert.equal(world.vars.panel, 'fate');
  assert.equal(copperOf(world), 1000 - DAN_COST[0] - DAN_COST[1]);
});

test('四个入口互斥切换，再点同一入口关闭', () => {
  const world = boot();
  world.step([{ name: 'pointer', data: { x: TAB_XS[0], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'nurture');
  assert.equal(world.vars.nurtureTab, 'upgrade');
  world.step([{ name: 'pointer', data: { x: TAB_XS[0], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, '');
  world.step([{ name: 'pointer', data: { x: TAB_XS[1], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, '');
  world.step([{ name: 'pointer', data: { x: TAB_XS[2], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'fate');
  assert.equal(world.vars.danTab, 'upgrade');
  world.step([{ name: 'pointer', data: { x: TAB_XS[1], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'fate');
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '金丹' && Number((it as { y?: number }).y) >= 548));
  world.step([{ name: 'pointer', data: { x: TAB_XS[0], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'nurture');
});

test('炼体在脉动空闲时立刻开一次吸纳，进行中再点无效', () => {
  const world = boot();
  world.vars.pulse = 0;
  world.vars.pulseR = 0;
  world.vars.coreT = CFG.coreEvery;
  const cx = CFG.bodyX;
  const cy = CFG.dantianY;
  world.step([{ name: 'pointer', data: { x: TAB_XS[2], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'fate');
  assert.equal(Number(world.vars.pulse), 0);
  world.vars.panel = '';
  world.step([{ name: 'pointer', data: { x: cx, y: cy, phase: 'down', pick: 0 } }]);
  const left = Number(world.vars.pulse);
  assert.ok(left > 0);
  assert.ok(left <= CFG.coreSpan);
  assert.equal(world.vars.panel, '');
  world.step([{ name: 'pointer', data: { x: cx, y: cy, phase: 'down', pick: 0 } }]);
  assert.ok(Math.abs(Number(world.vars.pulse) - (left - world.time.dt)) < 1e-9);
  const idle = boot();
  idle.vars.pulse = 0;
  idle.vars.pulseR = 0;
  idle.vars.coreT = CFG.coreEvery;
  idle.step([{ name: 'pointer', data: { x: 160, y: 548, phase: 'down', pick: 0 } }]);
  assert.equal(Number(idle.vars.pulse), 0);
});

function solidOf(world: ReturnType<typeof boot>): number {
  const st = world.vars.blockSt as number[];
  return st.filter((s) => s === 1).length;
}

function hitCluster(press: number, state: number): number {
  const { world } = createGame();
  world.backend = { name: 'fake', begin: () => {}, draw: () => {}, end: () => {} };
  world.vars.trib = 1;
  world.step();
  world.vars.press = press;
  world.vars.bag = 4;
  world.vars.mode = 'up';
  world.vars.px = CFG.targetX;
  world.vars.py = CFG.targetY + 1;
  world.rng('pierce').setState(state);
  const before = solidOf(world);
  world.step();
  return before - solidOf(world);
}

test('压强 1 只打掉表面一块', () => {
  for (let s = 1; s <= 30; s++) assert.equal(hitCluster(1, s), 1);
});

test('压强高时要么打 1 块，要么贯穿相应块数', () => {
  const drops = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => hitCluster(4, s * 17));
  assert.ok(drops.every((d) => d === 1 || d === 4));
  assert.ok(drops.includes(1));
  assert.ok(drops.includes(4));
});

function dharmaSpr(world: ReturnType<typeof boot>): { x: number; y: number; w: number; h: number; asset?: string } {
  const it = scene(world).find((item) => {
    const asset = (item as { asset?: string }).asset ?? '';
    return item.kind === 'sprite' && asset.startsWith('dharma-');
  });
  assert.ok(it);
  return it as { x: number; y: number; w: number; h: number; asset?: string };
}

function crackRects(world: ReturnType<typeof boot>) {
  return scene(world).filter((it) => it.kind === 'rect' && (it as { layer?: number }).layer === 9);
}

function solidRects(world: ReturnType<typeof boot>) {
  return scene(world).filter((it) => it.kind === 'rect' && (it as { layer?: number }).layer === 7);
}

function remainCenters(world: ReturnType<typeof boot>): { x: number; y: number }[] {
  const seen = new Map<string, { x: number; y: number }>();
  for (const it of [...solidRects(world), ...crackRects(world)]) {
    const x = Number((it as { x?: number }).x);
    const y = Number((it as { y?: number }).y);
    seen.set(`${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`, { x, y });
  }
  return [...seen.values()];
}

function assertRemainVisible(world: ReturnType<typeof boot>): void {
  const st = world.vars.blockSt as number[];
  const remain = st.filter((s) => s > 0).length;
  const solid = st.filter((s) => s === 1).length;
  const cracking = st.filter((s) => s === 2).length;
  assert.ok(remain > 0);
  assert.equal(remainCenters(world).length, remain);
  if (solid > 0) assert.ok(solidRects(world).length >= solid);
  if (cracking > 0) assert.ok(crackRects(world).length >= cracking);
  const spr = dharmaSpr(world);
  const pad = 2;
  for (const p of remainCenters(world)) {
    assert.ok(p.x >= spr.x - spr.w / 2 - pad && p.x <= spr.x + spr.w / 2 + pad);
    assert.ok(p.y >= spr.y - spr.h / 2 - pad && p.y <= spr.y + spr.h / 2 + pad);
  }
}

function crackCenters(world: ReturnType<typeof boot>): { x: number; y: number }[] {
  const seen = new Map<string, { x: number; y: number }>();
  for (const it of crackRects(world)) {
    const x = Number((it as { x?: number }).x);
    const y = Number((it as { y?: number }).y);
    seen.set(`${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`, { x, y });
  }
  return [...seen.values()];
}

function assertCrackAligns(world: ReturnType<typeof boot>, expect: number): void {
  const spr = dharmaSpr(world);
  const st = world.vars.blockSt as number[];
  const cracking = st.filter((s) => s === 2).length;
  assert.equal(cracking, expect);
  const pts = crackCenters(world);
  assert.equal(pts.length, expect);
  assert.ok(crackRects(world).length >= expect);
  const pad = 2;
  for (const p of pts) {
    assert.ok(p.x >= spr.x - spr.w / 2 - pad && p.x <= spr.x + spr.w / 2 + pad);
    assert.ok(p.y >= spr.y - spr.h / 2 - pad && p.y <= spr.y + spr.h / 2 + pad);
  }
}

function strikeAt(world: ReturnType<typeof boot>, press: number, state?: number): void {
  world.vars.press = press;
  world.vars.bag = 4;
  world.vars.mode = 'up';
  world.vars.px = CFG.targetX;
  world.vars.py = CFG.targetY + 1;
  if (state !== undefined) world.rng('pierce').setState(state);
  world.step();
}

test('平时不画完好格，击中后剩余格同时显现', () => {
  const world = bootTrib();
  const dharma = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'dharma-axe');
  assert.ok(dharma);
  assert.equal(crackRects(world).length, 0);
  assert.equal(solidRects(world).length, 0);
  assert.equal(solidOf(world), STAGES[0].cells.length);

  strikeAt(world, 1);
  assertCrackAligns(world, 1);
  assertRemainVisible(world);
  assert.ok(solidOf(world) > 0);
  assert.ok(solidRects(world).length > crackRects(world).length);

  let t = 0;
  while (t < 0.45) {
    world.step();
    t += world.time.dt;
  }
  assert.equal((world.vars.blockSt as number[]).filter((s) => s === 2).length, 0);
  assert.equal(crackRects(world).length, 0);
  assert.equal(solidRects(world).length, 0);
  assert.ok(solidOf(world) > 0);

  let pierced = 0;
  for (let s = 1; s <= 8; s++) {
    const w = bootTrib();
    strikeAt(w, 4, s * 17);
    const n = (w.vars.blockSt as number[]).filter((v) => v === 2).length;
    if (n === 4) {
      pierced = n;
      assertCrackAligns(w, 4);
      assertRemainVisible(w);
      break;
    }
  }
  assert.equal(pierced, 4);
});

test('第1劫击打后破损格与法相对齐', () => {
  const world = bootTrib();
  assert.equal(enemyMulOf(0), 1);
  const spr = dharmaSpr(world);
  assert.ok(Math.abs(spr.w - STAGES[0].dw * 1.12) < 0.02);
  assert.equal(spr.y, 100);
  strikeAt(world, 1);
  assertCrackAligns(world, 1);
  assertRemainVisible(world);
});

test('第10劫击打后破损格与放大后的法相对齐', () => {
  const world = bootTrib();
  world.vars.stage = 9;
  assert.equal(enemyMulOf(9), 1.5);
  const spr = dharmaSpr(world);
  assert.ok(Math.abs(spr.w - STAGES[9].dw * 1.12 * 1.5) < 0.02);
  assert.ok(spr.y > 100);
  assert.equal(crackRects(world).length, 0);
  assert.equal(solidRects(world).length, 0);
  strikeAt(world, 1);
  assertCrackAligns(world, 1);
  assertRemainVisible(world);
  let pierced = 0;
  for (let s = 1; s <= 8; s++) {
    const w = bootTrib();
    w.vars.stage = 9;
    strikeAt(w, 4, s * 17);
    const n = (w.vars.blockSt as number[]).filter((v) => v === 2).length;
    if (n === 4) {
      pierced = n;
      assertCrackAligns(w, 4);
      assertRemainVisible(w);
      break;
    }
  }
  assert.equal(pierced, 4);
});

function clear(world: ReturnType<typeof boot>): void {
  for (const id of world.entities.query('mote')) world.entities.destroy(id);
}

test('节拍接近才同化：闪法改成剑丸的，并扣对应力量', () => {
  const world = boot();
  clear(world);
  aimBoss(world);
  world.vars.mode = 'up';
  world.vars.pw = 10;
  world.vars.range = 8;
  world.vars.px = 160;
  world.vars.py = 300;
  world.vars.sPhase = 0.2;
  const y = 300 - CFG.fly / 60;
  const metal = put(world, 0, 160, y, 0.2);
  const wood = put(world, 1, 162, y, 0.2);
  const fire = put(world, 3, 158, y, 0.2);
  const off = put(world, 0, 164, y, 0.7);
  world.step();
  assert.equal(world.entities.get(metal, 'mote')?.locked, 1);
  assert.equal(world.entities.get(wood, 'mote')?.locked, 1);
  assert.equal(world.entities.get(fire, 'mote')?.locked, 1);
  assert.equal(world.entities.get(off, 'mote')?.locked, 0);
  assert.equal(world.entities.get(metal, 'mote')?.freq, CFG.beat);
  assert.equal(world.vars.pw, 7);
  assert.equal(world.vars.bag, 3);
});

test('飞回金丹后力量加满', () => {
  const world = boot();
  world.vars.pwMax = 20;
  world.vars.pw = 0;
  world.vars.mode = 'back';
  world.vars.ang = 0;
  world.vars.px = CFG.bodyX + CFG.orbitR;
  world.vars.py = CFG.dantianY;
  world.step();
  assert.equal(world.vars.mode, 'orbit');
  assert.equal(world.vars.pw, 20);
});

function lockAt(world: ReturnType<typeof boot>, x: number, y: number, base = 1.2) {
  return world.entities.create({
    pos: { x, y },
    vel: { vx: 0, vy: 0 },
    mote: { el: 0, freq: CFG.beat, phase: 0, locked: 1, base },
  });
}

test('同拍的点挤在一起会长出奇点', () => {
  const world = boot();
  clear(world);
  world.vars.mode = 'orbit';
  for (let i = 0; i < CFG.singN; i++) lockAt(world, 160 + i, 220);
  world.step();
  assert.equal(world.vars.sing, 1);
  assert.ok(Math.hypot(Number(world.vars.singX) - 162, Number(world.vars.singY) - 220) < 20);
});

test('剑丸飞过奇点，这些点的闪法散掉', () => {
  const world = boot();
  clear(world);
  aimBoss(world);
  const ids = [];
  for (let i = 0; i < CFG.singN; i++) ids.push(lockAt(world, 158 + i, 250));
  world.vars.sing = 1;
  world.vars.singX = 160;
  world.vars.singY = 250;
  world.vars.singWait = 0;
  world.vars.mode = 'up';
  world.vars.px = 160;
  world.vars.py = 250;
  world.vars.bag = CFG.singN;
  world.step();
  assert.equal(world.vars.sing, 0);
  assert.equal(world.vars.bag, 0);
  for (const id of ids) {
    const m = world.entities.get(id, 'mote');
    assert.equal(m?.locked, 0);
    assert.equal(m?.freq, 1.2);
  }
});

test('力量不够同化火时，火留着，剑丸飞回', () => {
  const world = boot();
  clear(world);
  aimBoss(world);
  world.vars.mode = 'up';
  world.vars.pw = 1;
  world.vars.range = 8;
  world.vars.px = 160;
  world.vars.py = 300;
  const y = 300 - CFG.fly / 60;
  world.vars.sPhase = 0.1;
  const fire = put(world, 3, 160, y, 0.1);
  world.step();
  assert.equal(world.entities.alive(fire), true);
  assert.equal(world.vars.mode, 'back');
  assert.equal(world.vars.pw, 1);
});

test('切关换成下一尊法相并重新填满方块，不改养剑和累计数值', () => {
  const world = bootTrib();
  world.vars.yi = 7;
  world.vars.tier = 2;
  world.vars.pts = 2;
  world.vars.press = 3;
  const imprint = (world.vars.cells as number[]).slice();
  const st = world.vars.blockSt as number[];
  assert.equal(st.length, STAGES[0].cells.length);
  st[0] = 0;
  world.vars.blockSt = st;
  world.step([{ name: 'pointer', data: { x: 304, y: 14, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.stage, 1);
  assert.equal(world.vars.yi, 7);
  assert.equal(world.vars.tier, 2);
  assert.equal(world.vars.press, 3);
  assert.equal(world.vars.pts, 2);
  assert.deepEqual(world.vars.cells, imprint);
  const st2 = world.vars.blockSt as number[];
  assert.equal(st2.length, STAGES[1].cells.length);
  assert.ok(st2.every((s) => s === 1));
  const title = scene(world).find((it) => it.kind === 'text' && String((it as { text?: string }).text).includes('枪劫法相'));
  assert.ok(title);
  const spr = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'dharma-spear');
  assert.ok(spr);
});

test('点上一劫从第1劫循环到第10劫', () => {
  const world = bootTrib();
  world.step([{ name: 'pointer', data: { x: 276, y: 14, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.stage, 9);
  const st = world.vars.blockSt as number[];
  assert.equal(st.length, STAGES[9].cells.length);
  assert.ok(st.every((s) => s === 1));
  const title = scene(world).find((it) => it.kind === 'text' && String((it as { text?: string }).text).includes('琵琶法相'));
  assert.ok(title);
});

test('通关进入下一尊，累计数值按新劫数增加；第10劫后再循环回第1劫', () => {
  const world = bootTrib();
  world.vars.stage = 9;
  world.vars.tier = 9;
  world.vars.yi = 45;
  world.vars.blockEl = STAGES[9].cells.map(() => 0);
  world.vars.blockSt = STAGES[9].cells.map(() => 0);
  world.vars.blockT = STAGES[9].cells.map(() => 0);
  world.step();
  assert.equal(world.vars.stage, 0);
  assert.equal(world.vars.tier, 10);
  assert.equal(world.vars.yi, 55);
  assert.equal(world.vars.trib, 0);
  assert.equal(world.vars.tribDone, 1);
  assert.equal((Number(world.vars.capturedBits) >> 9) & 1, 1);
  const st = world.vars.blockSt as number[];
  assert.equal(st.length, STAGES[0].cells.length);
  assert.ok(st.every((s) => s === 1));
});


function spr(world: ReturnType<typeof boot>, asset: string): { x: number; y: number; w: number; h: number } {
  const it = scene(world).find((item) => item.kind === 'sprite' && (item as { asset?: string }).asset === asset);
  assert.ok(it);
  return it as { x: number; y: number; w: number; h: number };
}

test('不绘制剑丸范围圈', () => {
  const world = boot();
  const reach = Number(world.vars.range ?? CFG.range0);
  const rings = scene(world).filter((it) => {
    if (it.kind !== 'circle') return false;
    const r = Number((it as { r?: number }).r);
    const stroke = (it as { stroke?: string }).stroke;
    return !!stroke && !!(it as { fill?: string }).fill === false && Math.abs(r - reach) < 0.01;
  });
  assert.equal(rings.length, 0);
  assert.ok(!scene(world).some((it) => String((it as { stroke?: string }).stroke || '').includes('120,220,210')));
  world.vars.range = reach + 10;
  const rings2 = scene(world).filter((it) => it.kind === 'circle' && Math.abs(Number((it as { r?: number }).r) - (reach + 10)) < 0.01 && (it as { stroke?: string }).stroke);
  assert.equal(rings2.length, 0);
  const pill = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'pill') as { w?: number; h?: number };
  assert.ok(pill);
  assert.equal(pill.w, 10);
  assert.equal(pill.h, 10);
});

test('第1劫角色为原大小，入口在原位，敌人与背景不缩放', () => {
  const world = bootTrib();
  assert.equal(world.vars.stage, 0);
  assert.equal(charMulOf(0), 1);
  assert.equal(enemyMulOf(0), 1);
  const cult = spr(world, 'cultivator');
  assert.equal(cult.w, 108);
  assert.equal(cult.h, 106);
  assert.equal(cult.x, CFG.bodyX);
  assert.equal(cult.y, CFG.dantianY + 7);
  const cloud = spr(world, 'bg-cloud');
  assert.equal(cloud.w, 320);
  assert.equal(cloud.y, 188);
  const axe = spr(world, 'dharma-axe');
  assert.ok(Math.abs(axe.w - STAGES[0].dw * 1.12) < 0.02);
  assert.equal(axe.y, 100);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'icon-train'));
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '炼体' && Number((it as { y?: number }).y) === CFG.dantianY + 22));
  world.step([{ name: 'pointer', data: { x: TAB_XS[0], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'nurture');
  assert.equal(world.vars.nurtureTab, 'upgrade');
});

test('第10劫角色缩到最小，敌人放大，入口、背景尺度与第1劫相同', () => {
  const low = bootTrib();
  const high = bootTrib();
  high.vars.stage = 9;
  settleChar(high);
  assert.equal(charMulOf(9), 0.64);
  assert.equal(enemyMulOf(9), 1.5);
  const c0 = spr(low, 'cultivator');
  const c1 = spr(high, 'cultivator');
  assert.ok(c1.w < c0.w);
  assert.ok(Math.abs(c1.w - c0.w * 0.64) < 0.01);
  assert.equal(c1.x, CFG.bodyX);
  const cloud0 = spr(low, 'bg-cloud');
  const cloud1 = spr(high, 'bg-cloud');
  assert.equal(cloud0.w, cloud1.w);
  assert.equal(cloud0.y, cloud1.y);
  const mtn0 = spr(low, 'bg-mountain');
  const mtn1 = spr(high, 'bg-mountain');
  assert.equal(mtn0.w, mtn1.w);
  const e0 = spr(low, 'dharma-axe');
  const e1 = spr(high, 'dharma-pipa');
  assert.ok(Math.abs(e0.w - STAGES[0].dw * 1.12) < 0.02);
  assert.equal(e0.y, 100);
  assert.ok(Math.abs(e1.w - STAGES[9].dw * 1.12 * 1.5) < 0.02);
  assert.ok(e1.y > e0.y);
  assert.ok(e1.y + e1.h / 2 < 436);
  high.step([{ name: 'pointer', data: { x: TAB_XS[0], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(high.vars.panel, 'nurture');
  high.vars.panel = '';
  high.vars.pulse = 0;
  high.vars.pulseR = 0;
  high.step([{ name: 'pointer', data: { x: CFG.bodyX, y: CFG.dantianY, phase: 'down', pick: 0 } }]);
  assert.ok(Number(high.vars.pulse) > 0);
});

test('切关按第1–10劫缩小角色、放大敌人，不跟累计 tier；UI尺度不变', () => {
  const world = bootTrib();
  world.vars.tier = 40;
  assert.equal(charMulOf(Number(world.vars.stage)), 1);
  assert.equal(enemyMulOf(Number(world.vars.stage)), 1);
  const c0 = spr(world, 'cultivator').w;
  const scale0 = spr(world, 'dharma-axe').w / STAGES[0].dw;
  const y0 = spr(world, 'dharma-axe').y;
  assert.ok(Math.abs(scale0 - 1.12) < 0.02);
  world.step([{ name: 'pointer', data: { x: 276, y: 14, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.stage, 9);
  assert.equal(world.vars.tier, 40);
  assert.equal(charMulOf(9), 0.64);
  assert.equal(enemyMulOf(9), 1.5);
  settleChar(world);
  assert.ok(Math.abs(spr(world, 'cultivator').w - c0 * 0.64) < 0.01);
  assert.ok(Math.abs(spr(world, 'dharma-pipa').w / STAGES[9].dw - scale0 * 1.5) < 0.02);
  assert.ok(spr(world, 'dharma-pipa').y > y0);
  world.step([{ name: 'pointer', data: { x: 304, y: 14, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.stage, 0);
  assert.equal(charMulOf(0), 1);
  assert.equal(enemyMulOf(0), 1);
  settleChar(world, CHAR_GROW_SPAN + 0.1);
  assert.equal(spr(world, 'cultivator').w, c0);
  assert.ok(Math.abs(spr(world, 'dharma-axe').w / STAGES[0].dw - 1.12) < 0.02);
  assert.equal(spr(world, 'dharma-axe').y, y0);
});

test('未渡劫时没有大怪，进度未满不出现渡劫按钮', () => {
  const world = boot();
  assert.equal(world.vars.trib, 0);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe'));
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '渡劫'));
  assert.ok(scene(world).some((it) => it.kind === 'text' && String((it as { text?: string }).text).includes('炼气')));
  world.vars.cult = 7;
  const pct = scene(world).find((it) => it.kind === 'text' && String((it as { text?: string }).text).includes('%'));
  assert.ok(pct);
  assert.ok(String((pct as { text?: string }).text).startsWith('70'));
});

test('进度满一层后进度条变成渡劫按钮，点击进入关卡出现大怪', () => {
  const world = boot();
  world.vars.cult = 10;
  const btn = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '渡劫');
  assert.ok(btn);
  assert.equal(Number((btn as { y?: number }).y), CFG.dantianY + 68);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe'));
  world.step([{ name: 'pointer', data: { x: 160, y: CFG.dantianY + 68, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.trib, 1);
  assert.ok(scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe'));
  assert.ok(scene(world).some((it) => it.kind === 'text' && String((it as { text?: string }).text).includes('斧劫法相')));
});

test('渡劫时下半屏入口全部向下滑出，清关后从下滑回并进入下一层', () => {
  const world = boot();
  world.vars.cult = 10;
  const icon = (w: ReturnType<typeof boot>, asset: string) => scene(w).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === asset) as { x?: number; y?: number };
  const assets = ['icon-tab-nurture', 'icon-tab-core', 'icon-tab-fate', 'icon-tab-talisman', 'icon-tab-dharma'];
  const xs0 = assets.map((a) => Number(icon(world, a)?.x));
  const ys0 = assets.map((a) => Number(icon(world, a)?.y));
  world.step([{ name: 'pointer', data: { x: 160, y: CFG.dantianY + 68, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.trib, 1);
  let t = 0;
  while (t < 0.6) {
    world.step();
    t += world.time.dt;
  }
  assert.ok(Number(world.vars.hudSlide) >= 0.99);
  for (let i = 0; i < assets.length; i++) {
    const it = icon(world, assets[i]);
    assert.equal(Number(it?.x), xs0[i]);
    assert.ok(Number(it?.y) > 560);
    assert.ok(Number(it?.y) > ys0[i] + 60);
  }
  world.vars.blockSt = (world.vars.blockSt as number[]).map(() => 0);
  world.vars.blockT = (world.vars.blockT as number[]).map(() => 0);
  world.step();
  assert.equal(world.vars.trib, 0);
  assert.equal(world.vars.tribDone, 1);
  assert.equal(world.vars.stage, 1);
  assert.equal((Number(world.vars.capturedBits) >> 0) & 1, 1);
  assert.equal(world.vars.picked, 0);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' || (it as { asset?: string }).asset === 'dharma-spear'));
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '渡劫'));
  t = 0;
  while (t < 0.6) {
    world.step();
    t += world.time.dt;
  }
  assert.ok(Number(world.vars.hudSlide) <= 0.01);
  for (let i = 0; i < assets.length; i++) {
    const it = icon(world, assets[i]);
    assert.equal(Number(it?.x), xs0[i]);
    assert.equal(Number(it?.y), ys0[i]);
  }
});

test('未渡劫时剑丸打最近的小怪，渡劫中打大怪格子', () => {
  const world = boot();
  clear(world);
  const a = world.entities.create({ pos: { x: 80, y: 180 }, vel: { vx: 0, vy: 0 }, foe: { kind: 0, hit: 0 } });
  const b = world.entities.create({ pos: { x: 200, y: 120 }, vel: { vx: 0, vy: 0 }, foe: { kind: 1, hit: 0 } });
  world.vars.mode = 'up';
  world.vars.bag = 1;
  world.vars.px = 160;
  world.vars.py = 200;
  world.vars.cool = 0;
  world.step();
  const pa = world.entities.get(a, 'pos');
  const pb = world.entities.get(b, 'pos');
  const sx = Number(world.vars.px);
  const sy = Number(world.vars.py);
  const da = Math.hypot(Number(pa?.x) - sx, Number(pa?.y) - sy);
  const db = Math.hypot(Number(pb?.x) - sx, Number(pb?.y) - sy);
  assert.ok(da < db);
  for (let i = 0; i < 80 && Number(world.entities.get(a, 'foe')?.hit) === 0 && world.entities.alive(a); i++) world.step();
  const fa = world.entities.get(a, 'foe');
  assert.ok(!world.entities.alive(a) || Number(fa?.hit) > 0);
  assert.equal(world.entities.alive(b), true);
  assert.equal(Number(world.entities.get(b, 'foe')?.hit), 0);

  const trib = bootTrib();
  clear(trib);
  trib.entities.create({ pos: { x: 160, y: 200 }, vel: { vx: 0, vy: 0 }, foe: { kind: 0, hit: 0 } });
  const before = solidOf(trib);
  strikeAt(trib, 1);
  assert.ok(solidOf(trib) < before);
});

test('小怪会不时从上方飞入', () => {
  const world = boot();
  clear(world);
  world.vars.foeT = 0;
  let found = 0;
  for (let i = 0; i < 180; i++) {
    world.step();
    const foes = world.entities.query('foe');
    if (foes.length > 0) {
      found = foes.length;
      const p = world.entities.get(foes[0], 'pos');
      assert.ok(p);
      assert.ok(Number(p.y) < 200);
      break;
    }
  }
  assert.ok(found > 0);
});

test('法相入口打开面板，未收服不可选，收服后可选中并加属性', () => {
  const world = boot();
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '法相'));
  const icon = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-tab-dharma') as { x?: number; y?: number };
  assert.equal(icon?.x, TAB_XS[4]);
  assert.equal(icon?.y, 532);
  world.step([{ name: 'pointer', data: { x: TAB_XS[4], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'dharma');
  const entry = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '法相' && Number((it as { x?: number }).x) === TAB_XS[4]) as { x?: number; y?: number };
  assert.equal(entry?.x, TAB_XS[4]);
  assert.ok(Number(entry?.y) >= 548 && Number(entry?.y) <= 552);
  const locked = scene(world).filter((it) => it.kind === 'text' && (it as { text?: string }).text === '未收服');
  assert.equal(locked.length, 10);
  world.step([{ name: 'pointer', data: { x: 36, y: 118, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.picked, -1);
  world.vars.panel = '';
  const pw0 = Number(world.vars.pw);
  const range0 = Number(world.vars.range ?? CFG.range0);
  world.vars.capturedBits = 1;
  world.vars.panel = 'dharma';
  world.step();
  const owned = scene(world).filter((it) => it.kind === 'text' && (it as { text?: string }).text === '已收服');
  const still = scene(world).filter((it) => it.kind === 'text' && (it as { text?: string }).text === '未收服');
  assert.equal(owned.length, 1);
  assert.equal(still.length, 9);
  world.step([{ name: 'pointer', data: { x: 36, y: 118, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.picked, 0);
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '选中'));
  assert.ok(scene(world).some((it) => it.kind === 'text' && String((it as { text?: string }).text).includes('力量 +0.2')));
  assert.equal(Number(world.vars.range ?? CFG.range0), range0);
  assert.equal(Number(world.vars.pw), pw0 + 2);
});

test('第5劫起才在角色背后画出当前选中法相，尺寸为角色的两倍', () => {
  const world = boot();
  world.vars.capturedBits = 1;
  world.vars.picked = 0;
  world.vars.stage = 3;
  const c3 = spr(world, 'cultivator');
  assert.equal(c3.w, 108);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2));
  world.vars.stage = 4;
  const cOver = spr(world, 'cultivator');
  assert.equal(cOver.w, 108);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2));
  world.vars.cult = 50;
  world.vars.trib = 1;
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2));
  settleChar(world);
  const c5 = spr(world, 'cultivator');
  assert.ok(Math.abs(c5.w - 108 * charMulOf(4)) < 0.02);
  const behind = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2) as { w?: number; h?: number; x?: number; y?: number };
  assert.ok(behind);
  const dm = dharmaMulOf(dharmaLvOf(world, 0) || 1);
  assert.ok(Math.abs(Number(behind.w) - DHARMA_W0 * dm) < 0.02);
  assert.ok(Math.abs(Number(behind.h) - DHARMA_H0 * dm) < 0.02);
  assert.ok(Math.abs(Number((behind as { alpha?: number }).alpha) - DHARMA_ALPHA) < 0.01);
  assert.ok(Number(behind.w) > c5.w);
  assert.equal(behind.x, CFG.bodyX);
  world.vars.picked = -1;
  settleChar(world, DHARMA_FADE_OUT + 0.1);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2));
});

test('小怪生成后朝主角较慢飞来', () => {
  const world = boot();
  clear(world);
  const id = world.entities.create({ pos: { x: 80, y: 30 }, vel: { vx: 0, vy: 0 }, foe: { kind: 0, hit: 0 } });
  const p0 = world.entities.get(id, 'pos');
  const x0 = Number(p0?.x);
  const y0 = Number(p0?.y);
  const d0 = Math.hypot(CFG.bodyX - x0, CFG.dantianY - y0);
  world.step();
  const p1 = world.entities.get(id, 'pos');
  const v = world.entities.get(id, 'vel');
  assert.ok(p1 && v);
  const speed = Math.hypot(Number(v.vx), Number(v.vy));
  assert.ok(Math.abs(speed - 24) < 0.01);
  const d1 = Math.hypot(CFG.bodyX - Number(p1.x), CFG.dantianY - Number(p1.y));
  assert.ok(d1 < d0);
  const moveX = Number(p1.x) - x0;
  const moveY = Number(p1.y) - y0;
  const toX = CFG.bodyX - x0;
  const toY = CFG.dantianY - y0;
  const dot = moveX * toX + moveY * toY;
  assert.ok(dot > 0);
  assert.ok(Number(p1.y) > y0);
});

test('渡劫中左上角显示退出，点后离开关卡且不推进进度、保留剩余格子', () => {
  const world = boot();
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '退出'));
  world.vars.cult = 10;
  world.vars.capturedBits = 4;
  world.vars.picked = 2;
  world.vars.yi = 7;
  world.vars.tier = 2;
  world.vars.stage = 0;
  world.step([{ name: 'pointer', data: { x: 160, y: CFG.dantianY + 68, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.trib, 1);
  const btn = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '退出') as { x?: number; y?: number };
  assert.ok(btn);
  assert.equal(btn.x, 28);
  assert.equal(btn.y, 16);
  const title = scene(world).find((it) => it.kind === 'text' && String((it as { text?: string }).text).includes('斧劫法相')) as { x?: number };
  assert.ok(title);
  assert.ok(Number(title.x) > 80);
  const before = solidOf(world);
  strikeAt(world, 1);
  const remain = solidOf(world);
  assert.ok(remain < before);
  world.step([{ name: 'pointer', data: { x: 28, y: 16, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.trib, 0);
  assert.equal(world.vars.tribDone, 0);
  assert.equal(world.vars.stage, 0);
  assert.equal(world.vars.tier, 2);
  assert.equal(world.vars.yi, 7);
  assert.equal(world.vars.capturedBits, 4);
  assert.equal(world.vars.picked, 2);
  assert.equal(solidOf(world), remain);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe'));
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '退出'));
  world.step([{ name: 'pointer', data: { x: 160, y: CFG.dantianY + 68, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.trib, 1);
  assert.equal(solidOf(world), remain);
  assert.ok(scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe'));
});

test('打开面板时不显示退出，界面文案不含剑意', () => {
  const world = boot();
  const texts = (w: ReturnType<typeof boot>) => scene(w).filter((it) => it.kind === 'text').map((it) => String((it as { text?: string }).text || ''));
  assert.ok(texts(world).every((s) => !s.includes('剑意')));
  world.vars.cult = 10;
  world.vars.trib = 1;
  world.vars.hudSlide = 1;
  world.vars.panel = '';
  assert.ok(texts(world).some((s) => s === '退出'));
  assert.ok(texts(world).some((s) => s === '剑意'));
  assert.ok(!texts(world).some((s) => s.startsWith('剑意 ')));
  world.vars.panel = 'forge';
  assert.ok(!texts(world).some((s) => s === '退出'));
  assert.ok(!texts(world).some((s) => s.includes('剑意')));
  world.vars.panel = '';
  world.vars.trib = 0;
  world.vars.hudSlide = 0;
  assert.ok(!texts(world).some((s) => s === '退出'));
  assert.ok(!texts(world).some((s) => s.includes('剑意')));
});

test('渡劫中每次命中积蓄剑意，未满不可释放', () => {
  const world = bootTrib();
  const base = rangeOf(world);
  assert.equal(world.vars.intent, 0);
  const btn = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '剑意') as { x?: number; y?: number; fill?: string };
  assert.ok(btn);
  assert.equal(btn.x, 36);
  assert.equal(btn.y, 44);
  assert.equal(btn.fill, INK_MUTED);
  strikeAt(world, 1);
  assert.equal(world.vars.intent, 1);
  world.step([{ name: 'pointer', data: { x: 36, y: 44, phase: 'down', pick: 0 } }]);
  assert.equal(Number(world.vars.intentT), 0);
  assert.equal(rangeOf(world), base);
  strikeAt(world, 1);
  strikeAt(world, 1);
  assert.equal(world.vars.intent, 3);
  assert.ok(!scene(world).some((it) => it.kind === 'circle' && String((it as { stroke?: string }).stroke || '').includes('120,220,210')));
});

test('携带灵气打到大怪格子也积蓄剑意', () => {
  const world = bootTrib();
  clear(world);
  world.vars.mode = 'back';
  const mote = world.entities.create({
    pos: { x: CFG.targetX, y: 150 },
    vel: { vx: 0, vy: -40 },
    mote: { el: 0, freq: CFG.beat, phase: 0, locked: 1, base: CFG.beat, carry: 1, stretch: 4, px: CFG.targetX, py: 150 },
  });
  const before = Number(world.vars.intent);
  for (let i = 0; i < 90 && world.entities.alive(mote); i++) world.step();
  assert.equal(world.entities.alive(mote), false);
  assert.equal(Number(world.vars.intent), before + 1);
});

test('剑意积满可释放，范围临时变为十倍，到期或退出后恢复', () => {
  const world = bootTrib();
  const base = rangeOf(world);
  world.vars.intent = 5;
  const ready = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '剑意') as { fill?: string };
  assert.equal(ready?.fill, INK_TEXT);
  world.step([{ name: 'pointer', data: { x: 36, y: 44, phase: 'down', pick: 0 } }]);
  assert.ok(Number(world.vars.intentT) > 4.9);
  assert.equal(rangeOf(world), base * 10);
  const ring = scene(world).find((it) => it.kind === 'circle' && String((it as { stroke?: string }).stroke || '').includes('120,220,210')) as { r?: number };
  assert.ok(ring);
  assert.ok(Math.abs(Number(ring.r) - base * 10) < 0.01);
  const left = Number(world.vars.intentT);
  world.step([{ name: 'pointer', data: { x: 36, y: 44, phase: 'down', pick: 0 } }]);
  assert.ok(Math.abs(Number(world.vars.intentT) - (left - world.time.dt)) < 1e-9 || Number(world.vars.intentT) === left);
  assert.equal(rangeOf(world), base * 10);
  let t = 0;
  while (t < 5.2 && Number(world.vars.intentT) > 0) {
    world.step();
    t += world.time.dt;
  }
  assert.equal(Number(world.vars.intentT), 0);
  assert.equal(Number(world.vars.intent), 0);
  assert.equal(rangeOf(world), base);
  assert.ok(!scene(world).some((it) => it.kind === 'circle' && String((it as { stroke?: string }).stroke || '').includes('120,220,210')));

  world.vars.intent = 5;
  world.step([{ name: 'pointer', data: { x: 36, y: 44, phase: 'down', pick: 0 } }]);
  assert.equal(rangeOf(world), base * 10);
  world.step([{ name: 'pointer', data: { x: 28, y: 16, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.trib, 0);
  assert.equal(Number(world.vars.intentT), 0);
  assert.equal(Number(world.vars.intent), 0);
  assert.equal(rangeOf(world), base);
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '剑意'));
});

test('底栏五项原位，金丹为占位，本命打开合并页', () => {
  const world = boot();
  const names = ['养剑', '金丹', TAB_FATE_NAME, '符箓', '法相'];
  const assets = ['icon-tab-nurture', 'icon-tab-core', 'icon-tab-fate', 'icon-tab-talisman', 'icon-tab-dharma'];
  for (let i = 0; i < names.length; i++) {
    const ic = scene(world).find((n) => n.kind === 'sprite' && (n as { asset?: string }).asset === assets[i]) as { x?: number; y?: number; alpha?: number };
    assert.ok(ic, assets[i]);
    assert.equal(ic.x, TAB_XS[i]);
    assert.equal(ic.y, 532);
    assert.ok(!scene(world).some((n) => n.kind === 'text' && (n as { text?: string }).text === names[i]));
  }
  const coreIcon = scene(world).find((n) => n.kind === 'sprite' && (n as { asset?: string }).asset === 'icon-tab-core') as { alpha?: number; x?: number };
  assert.equal(Number(coreIcon?.alpha), TAB_CORE_PLACEHOLDER_ALPHA);
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '炼剑'));
  world.step([{ name: 'pointer', data: { x: TAB_XS[1], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, '');
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '金丹'));
  world.step([{ name: 'pointer', data: { x: TAB_XS[0], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'nurture');
  world.step([{ name: 'pointer', data: { x: TAB_XS[1], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'nurture');
  world.step([{ name: 'pointer', data: { x: TAB_XS[2], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'fate');
  assert.equal(world.vars.danTab, 'upgrade');
  const dockName = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === TAB_FATE_NAME && Number((it as { y?: number }).y) >= 548 && Number((it as { y?: number }).y) <= 552) as { x?: number };
  assert.equal(Number(dockName?.x), TAB_XS[2]);
  const coreBeside = scene(world).find((n) => n.kind === 'sprite' && (n as { asset?: string }).asset === 'icon-tab-core') as { x?: number; y?: number };
  assert.equal(coreBeside?.x, TAB_XS[1]);
  assert.equal(coreBeside?.y, 532);
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '金丹'));
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '脉动范围'));
  world.step([{ name: 'pointer', data: { x: TAB_XS[1], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'fate');
  world.step([{ name: 'pointer', data: { x: TAB_XS[3], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'talisman');
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '符箓建设中'));
  world.step([{ name: 'pointer', data: { x: TAB_XS[4], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'dharma');
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '法相'));
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '养剑'));
  world.step([{ name: 'pointer', data: { x: TAB_XS[4], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, '');
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '法相'));
});

test('养剑面板含升级与洗练子页，炼剑升级仍可用', () => {
  const world = boot();
  world.vars.copper = 1000;
  const pw = Number(world.vars.pw);
  const reach = Number(world.vars.range ?? CFG.range0);
  world.step([{ name: 'pointer', data: { x: TAB_XS[0], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'nurture');
  assert.equal(world.vars.nurtureTab, 'upgrade');
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '升级'));
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '洗练'));
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '力量'));
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === 'Lv.01'));
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '同化附近灵气时消耗，耗尽则飞回。'));
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '洗剑灵水'));
  const gold0 = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-gold') as { y?: number };
  assert.ok(gold0);
  assert.equal(Number(gold0.y), NURTURE_GOLD_Y);
  world.step([{ name: 'pointer', data: { x: NURTURE_BTN_X, y: NURTURE_ROW_Y[0], phase: 'down', pick: 0 } }]);
  assert.equal(Number(world.vars.pw), pw + 10);
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === 'Lv.02'));
  world.step([{ name: 'pointer', data: { x: NURTURE_BTN_X, y: NURTURE_ROW_Y[1], phase: 'down', pick: 0 } }]);
  assert.equal(Number(world.vars.range), reach + 1);
  const bladeY = Number((scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'sword-nurture') as { y?: number }).y);
  const statY = Number((scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-power' && Number((it as { y?: number }).y) === NURTURE_STAT_Y) as { y?: number }).y);
  world.step([{ name: 'pointer', data: { x: NURTURE_TAB_RIGHT_X, y: NURTURE_TAB_Y, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.nurtureTab, 'wash');
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '洗剑灵水'));
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '力量'));
  const blade = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'sword-nurture') as { y?: number };
  assert.ok(blade);
  assert.equal(Number(blade.y), bladeY);
  assert.ok(scene(world).some((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-gold' && Number((it as { y?: number }).y) === NURTURE_GOLD_Y));
  assert.ok(scene(world).some((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-power' && Number((it as { y?: number }).y) === statY));
});

test('进入渡劫后境界条与渡劫按钮立刻消失，退出后立刻出现在原位', () => {
  const world = boot();
  world.vars.cult = 10;
  const barY = CFG.dantianY + 68;
  const btn0 = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '渡劫') as { y?: number };
  assert.ok(btn0);
  assert.equal(Number(btn0.y), barY);
  world.step([{ name: 'pointer', data: { x: 160, y: barY, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.trib, 1);
  const realmHud = (w: ReturnType<typeof boot>) => scene(w).filter((it) => {
    const y = Number((it as { y?: number }).y);
    return y === barY || y === CFG.dantianY + 56;
  });
  const gone = (w: ReturnType<typeof boot>) => {
    assert.ok(!scene(w).some((it) => it.kind === 'text' && (it as { text?: string }).text === '渡劫'));
    assert.equal(realmHud(w).length, 0);
  };
  gone(world);
  world.vars.hudSlide = 0.5;
  gone(world);
  const nur = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-tab-nurture') as { x?: number; y?: number };
  assert.equal(Number(nur?.x), TAB_XS[0]);
  assert.ok(Number(nur?.y) > 532);
  world.vars.hudSlide = 1;
  gone(world);
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '退出'));
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '剑意'));
  world.step([{ name: 'pointer', data: { x: 28, y: 16, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.trib, 0);
  assert.ok(Number(world.vars.hudSlide) > 0.8);
  const btn1 = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '渡劫') as { y?: number };
  assert.ok(btn1);
  assert.equal(Number(btn1.y), barY);
  const nurOut = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-tab-nurture') as { x?: number; y?: number };
  assert.equal(Number(nurOut?.x), TAB_XS[0]);
  assert.ok(Number(nurOut?.y) > 560);
});

test('角色与渡劫按钮上移，不与底栏重叠；未选中底栏不显示名字', () => {
  const world = boot();
  assert.equal(CFG.dantianY, 408);
  const cult = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'cultivator') as { y?: number };
  assert.equal(Number(cult?.y), CFG.dantianY + 7);
  const train = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '炼体') as { y?: number };
  assert.equal(Number(train?.y), CFG.dantianY + 22);
  world.vars.cult = 10;
  const btn = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '渡劫') as { y?: number };
  assert.ok(btn);
  assert.equal(Number(btn.y), CFG.dantianY + 68);
  assert.ok(Number(btn.y) + 14 <= 512);
  for (const name of ['养剑', '金丹', '本命', TAB_FATE_NAME, '符箓', '法相']) {
    assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === name));
  }
  world.step([{ name: 'pointer', data: { x: TAB_XS[0], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'nurture');
  const labels = scene(world).filter((it) => {
    const y = Number((it as { y?: number }).y);
    return it.kind === 'text' && y >= 548 && y <= 552 && ['养剑', '金丹', '本命', TAB_FATE_NAME, '符箓', '法相'].includes(String((it as { text?: string }).text));
  });
  assert.equal(labels.length, 1);
  assert.equal((labels[0] as { text?: string }).text, '养剑');
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '×'));
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '返回'));
  world.step([{ name: 'pointer', data: { x: 300, y: 24, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, '');
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '养剑'));
});

test('未渡劫角色始终等大且无法相，进关后先缩小再出法相', () => {
  const world = boot();
  world.vars.stage = 9;
  world.vars.capturedBits = 1;
  world.vars.picked = 0;
  world.vars.dharmaLv = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.equal(spr(world, 'cultivator').w, 108);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2));
  world.vars.cult = 100;
  world.step([{ name: 'pointer', data: { x: 160, y: CFG.dantianY + 68, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.trib, 1);
  const mid = spr(world, 'cultivator').w;
  assert.ok(mid <= 108);
  assert.ok(mid > 108 * charMulOf(9) + 1);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2));
  settleChar(world);
  const small = spr(world, 'cultivator').w;
  assert.ok(Math.abs(small - 108 * charMulOf(9)) < 0.02);
  const behind = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2) as { w?: number };
  assert.ok(behind);
  assert.ok(Math.abs(Number(behind.w) - DHARMA_W0 * dharmaMulOf(1)) < 0.02);
  assert.ok(Math.abs(Number((behind as { alpha?: number }).alpha) - DHARMA_ALPHA) < 0.01);
  assert.ok(Number(behind.w) > small);
  world.step([{ name: 'pointer', data: { x: 28, y: 16, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.trib, 0);
  const fading = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2) as { alpha?: number } | undefined;
  if (fading) assert.ok(Number(fading.alpha) < DHARMA_ALPHA - 0.01);
  settleChar(world, Math.max(CHAR_GROW_SPAN, DHARMA_FADE_OUT) + 0.1);
  assert.equal(spr(world, 'cultivator').w, 108);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2));
});

test('第1至4劫进关只缩小不出法相；法相体型只随等级不随角色S', () => {
  const world = boot();
  world.vars.capturedBits = 1;
  world.vars.picked = 0;
  world.vars.dharmaLv = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  world.vars.stage = 3;
  world.vars.cult = 50;
  world.vars.trib = 1;
  settleChar(world);
  assert.ok(Math.abs(spr(world, 'cultivator').w - 108 * charMulOf(3)) < 0.02);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2));
  world.vars.trib = 0;
  settleChar(world, CHAR_GROW_SPAN + 0.1);
  world.vars.stage = 9;
  world.vars.trib = 1;
  world.vars.dharmaLv = [10, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  settleChar(world);
  const tiny = spr(world, 'cultivator').w;
  assert.ok(Math.abs(tiny - 108 * 0.64) < 0.02);
  const hi = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2) as { w?: number };
  assert.ok(hi);
  assert.ok(Math.abs(Number(hi.w) - DHARMA_W0 * dharmaMulOf(10)) < 0.02);
  const w1 = DHARMA_W0 * dharmaMulOf(1);
  assert.ok(Number(hi.w) > w1 + 8);
  assert.ok(Number(hi.w) > tiny);
  world.vars.panel = 'dharma';
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === 'Lv.10'));
  world.vars.panel = '';
  world.vars.trib = 0;
  settleChar(world, CHAR_GROW_SPAN + 0.1);
  assert.equal(spr(world, 'cultivator').w, 108);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2));
});

test('法相缩小完成后再渐入，稳定半透明，退出淡出', () => {
  const world = boot();
  world.vars.capturedBits = 1;
  world.vars.picked = 0;
  world.vars.dharmaLv = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  world.vars.stage = 4;
  world.vars.cult = 50;
  world.vars.trib = 1;
  let t = 0;
  const hud = world.vars.hudSlide;
  while (t < CHAR_SHRINK_SPAN - 0.05) {
    world.step();
    t += world.time.dt;
  }
  world.vars.hudSlide = hud;
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2));
  const midSpan = 0.15;
  let t2 = 0;
  while (t2 < 0.05 + midSpan) {
    world.step();
    t2 += world.time.dt;
  }
  world.vars.hudSlide = hud;
  const mid = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2) as { w?: number; alpha?: number };
  assert.ok(mid);
  const fullW = DHARMA_W0 * dharmaMulOf(1);
  assert.ok(Number(mid.alpha) > 0.02);
  assert.ok(Number(mid.alpha) < DHARMA_ALPHA - 0.05);
  assert.ok(Number(mid.w) < fullW - 1);
  assert.ok(Number(mid.w) > fullW * DHARMA_FADE_SCALE0 - 1);
  settleChar(world, DHARMA_FADE_IN + 0.1);
  const done = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2) as { w?: number; h?: number; alpha?: number };
  assert.ok(done);
  assert.ok(Math.abs(Number(done.alpha) - DHARMA_ALPHA) < 0.01);
  assert.ok(Math.abs(Number(done.w) - fullW) < 0.02);
  assert.ok(Math.abs(Number(done.h) - DHARMA_H0 * dharmaMulOf(1)) < 0.02);
  world.vars.trib = 0;
  world.step();
  const out = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2) as { alpha?: number } | undefined;
  assert.ok(out);
  assert.ok(Number(out.alpha) < DHARMA_ALPHA - 0.01);
  settleChar(world, DHARMA_FADE_OUT + 0.1);
  assert.ok(!scene(world).some((it) => (it as { asset?: string }).asset === 'dharma-axe' && Number((it as { layer?: number }).layer) === 2));
});

test('养剑全屏为黑白分栏：banner、横剑与漂浮剑丸、假金币，且不挡底栏', () => {
  const world = boot();
  world.vars.copper = 500;
  world.step([{ name: 'pointer', data: { x: TAB_XS[0], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'nurture');
  const items = scene(world);
  assert.ok(items.some((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'banner-nurture'));
  const stage = items.find((it) => it.kind === 'rect' && Number((it as { y?: number }).y) === NURTURE_SWORD_CY && Number((it as { h?: number }).h) === NURTURE_SWORD_H - 8) as { h?: number };
  assert.ok(stage);
  assert.ok(Math.abs(Number(stage.h) - 112) < 0.1);
  assert.ok(items.some((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'sword-nurture'));
  assert.ok(items.some((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'rack-nurture'));
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === '养剑' && Number((it as { y?: number }).y) === NURTURE_TITLE_Y));
  const close = items.find((it) => it.kind === 'text' && (it as { text?: string }).text === '×') as { x?: number; y?: number };
  assert.ok(close);
  assert.equal(Number(close.x), 300);
  assert.equal(Number(close.y), 24);
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === 'Lv.01'));
  assert.ok(!items.some((it) => it.kind === 'text' && (it as { text?: string }).text === 'Lv.00'));
  const gold = items.find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-gold' && Number((it as { y?: number }).y) === NURTURE_GOLD_Y) as { x?: number; y?: number };
  assert.ok(gold);
  assert.ok(Number(gold.y) <= 36);
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === String(copperOf(world)) && Number((it as { x?: number }).x) === CURRENCY_COPPER_VALUE_X && Number((it as { y?: number }).y) === NURTURE_GOLD_Y));
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === '灵' && Number((it as { y?: number }).y) === NURTURE_GOLD_Y));
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === String(spiritOf(world)) && Number((it as { x?: number }).x) === CURRENCY_SPIRIT_VALUE_X && Number((it as { y?: number }).y) === NURTURE_GOLD_Y));
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === '铜钱' && Number((it as { y?: number }).y) === NURTURE_GOLD_Y));
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === '灵石' && Number((it as { y?: number }).y) === NURTURE_GOLD_Y));
  assert.ok(NURTURE_TITLE_Y - 10 > NURTURE_GOLD_Y + CURRENCY_BAR_H / 2);
  // 双货币条：底条水平居中于 CFG.w/2，且收拢包住两枚货币（不再从左边铺满）
  const bar = items.find((it) => it.kind === 'rect' && Number((it as { layer?: number }).layer) === 33 && Number((it as { y?: number }).y) === NURTURE_GOLD_Y && (it as { fill?: string }).fill === '#080808') as { x?: number; w?: number };
  assert.ok(bar, 'currency bar');
  assert.equal(Number(bar.x), CFG.w / 2);
  assert.equal(Number(bar.w), CURRENCY_BAR_W);
  assert.ok(CURRENCY_BAR_LEFT > 6 && CURRENCY_BAR_RIGHT < 300 - 13, 'bar clear of left edge and × button');
  const contentL = CURRENCY_COPPER_ICON_X - CURRENCY_ICON / 2;
  const contentR = CURRENCY_SPIRIT_VALUE_X + 7;
  assert.ok(contentL > CURRENCY_BAR_LEFT && contentR < CURRENCY_BAR_RIGHT);
  assert.ok(Math.abs((contentL + contentR) / 2 - CFG.w / 2) <= 1.5, 'currency cluster centered');
  const pw0 = (Number(world.vars.pw) / 10).toFixed(1);
  const reach0 = String(world.vars.range ?? CFG.range0);
  const press0 = String(world.vars.press ?? 1);
  for (let i = 0; i < 3; i++) {
    const asset = (['icon-power', 'icon-range', 'icon-press'] as const)[i];
    const icon = items.find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === asset && Number((it as { y?: number }).y) === NURTURE_STAT_Y) as { x?: number };
    assert.ok(icon, asset);
  }
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === pw0 && Number((it as { y?: number }).y) === NURTURE_STAT_Y));
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === reach0 && Number((it as { y?: number }).y) === NURTURE_STAT_Y));
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === press0 && Number((it as { y?: number }).y) === NURTURE_STAT_Y));
  const rowBand = (y: number) => Math.abs(y - NURTURE_ROW_Y[0]) <= 24 || Math.abs(y - NURTURE_ROW_Y[1]) <= 24 || Math.abs(y - NURTURE_ROW_Y[2]) <= 24;
  assert.ok(!items.some((it) => it.kind === 'text' && (it as { text?: string }).text === pw0 && rowBand(Number((it as { y?: number }).y))));
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === '同化附近灵气时消耗，耗尽则飞回。'));
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === '剑丸飞行时，可同化周围灵气的距离。'));
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === '为 1 时打 1 块，再升或可贯穿相应块数。'));
  const upTab = items.find((it) => it.kind === 'rect' && Number((it as { x?: number }).x) === NURTURE_TAB_LEFT_X && Number((it as { y?: number }).y) === NURTURE_TAB_Y) as { w?: number };
  const washTab = items.find((it) => it.kind === 'rect' && Number((it as { x?: number }).x) === NURTURE_TAB_RIGHT_X && Number((it as { y?: number }).y) === NURTURE_TAB_Y) as { w?: number };
  assert.ok(upTab && washTab);
  assert.equal(Number(upTab.w), NURTURE_TAB_W);
  assert.equal(Number(washTab.w), NURTURE_TAB_W);
  assert.ok(items.some((it) => it.kind === 'text' && (it as { text?: string }).text === '力量'));
  assert.ok(!items.some((it) => it.kind === 'text' && (it as { text?: string }).text === '洗剑灵水'));
  const pills = items.filter((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'pill' && Number((it as { x?: number }).x) === NURTURE_PILL_X);
  assert.ok(pills.length >= 1);
  const y0 = Number((pills[0] as { y?: number }).y);
  let t = 0;
  while (t < 0.6) {
    world.step();
    t += world.time.dt;
  }
  const pills2 = scene(world).filter((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'pill' && Number((it as { x?: number }).x) === NURTURE_PILL_X);
  assert.ok(Math.abs(Number((pills2[0] as { y?: number }).y) - y0) > 0.2);
  const btns = scene(world).filter((it) => it.kind === 'rect' && Number((it as { x?: number }).x) === NURTURE_BTN_X && Number((it as { y?: number }).y) >= NURTURE_ROW_Y[0] - 1);
  assert.ok(btns.length >= 3);
  assert.ok(btns.every((it) => String((it as { fill?: string }).fill) === INK_BTN));
  assert.ok(btns.every((it) => Number((it as { h?: number }).h) === NURTURE_BTN_H && Number((it as { w?: number }).w) === NURTURE_BTN_W));
  assert.ok(NURTURE_BTN_X > 250);
  assert.ok(NURTURE_BTN_H > 22);
  for (let i = 0; i < 3; i++) {
    const y = NURTURE_ROW_Y[i];
    const costY = y + NURTURE_COST_DY;
    const upY = y + NURTURE_UP_DY;
    const cost = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === String(NURTURE_COST[i]) && Number((it as { y?: number }).y) === costY) as { x?: number; size?: number };
    assert.ok(cost);
    assert.equal(Number(cost.size), NURTURE_COST_SIZE);
    assert.ok(Math.abs(Number(cost.x) - NURTURE_BTN_X) <= NURTURE_BTN_W / 2);
    assert.ok(costY > upY);
    const label = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '升级' && Number((it as { y?: number }).y) === upY && Number((it as { x?: number }).x) === NURTURE_BTN_X) as { size?: number };
    assert.ok(label);
    assert.equal(Number(label.size), NURTURE_UP_SIZE);
    assert.ok(NURTURE_COST_SIZE < NURTURE_UP_SIZE);
    const left = NURTURE_BTN_X - NURTURE_BTN_W / 2;
    assert.ok(!scene(world).some((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-gold' && Number((it as { y?: number }).y) === y && Number((it as { x?: number }).x) < left));
    assert.ok(scene(world).some((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-gold' && Number((it as { y?: number }).y) === costY && Math.abs(Number((it as { x?: number }).x) - (NURTURE_BTN_X + NURTURE_COST_ICON_DX)) < 1));
  }
  const tab = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-tab-nurture') as { y?: number };
  assert.ok(tab);
  assert.ok(Number(tab.y) >= 528);
  const bladeY = Number((scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'sword-nurture') as { y?: number }).y);
  world.step([{ name: 'pointer', data: { x: NURTURE_TAB_RIGHT_X, y: NURTURE_TAB_Y, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.nurtureTab, 'wash');
  const after = scene(world);
  assert.ok(after.some((it) => it.kind === 'text' && (it as { text?: string }).text === '洗剑灵水'));
  assert.ok(!after.some((it) => it.kind === 'text' && (it as { text?: string }).text === '力量'));
  const blade2 = after.find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'sword-nurture') as { y?: number };
  assert.equal(Number(blade2.y), bladeY);
  assert.ok(after.some((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-gold' && Number((it as { y?: number }).y) === NURTURE_GOLD_Y));
  assert.ok(after.some((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-power' && Number((it as { y?: number }).y) === NURTURE_STAT_Y));
  const cells = after.filter((it) => it.kind === 'rect' && Number((it as { w?: number }).w) === WASH_CELL - 2 && Number((it as { y?: number }).y) >= NURTURE_TAB_Y);
  assert.equal(cells.length, 24);
  const xs = [...new Set(cells.map((it) => Number((it as { x?: number }).x)))].sort((a, b) => a - b);
  const ys = [...new Set(cells.map((it) => Number((it as { y?: number }).y)))].sort((a, b) => a - b);
  assert.equal(xs.length, 6);
  assert.equal(ys.length, 4);
  assert.ok(xs[xs.length - 1] - xs[0] > ys[ys.length - 1] - ys[0]);
  world.vars.cells = Array.from({ length: 24 }, (_, i) => i % 5);
  world.step();
  const colored = scene(world).filter((it) => it.kind === 'rect' && Number((it as { w?: number }).w) === WASH_CELL - 2 && Number((it as { y?: number }).y) >= NURTURE_TAB_Y);
  assert.equal(colored.length, 24);
  const fills = colored.map((it) => String((it as { fill?: string }).fill));
  for (const c of COLORS) assert.ok(fills.includes(c), c);
  assert.ok(fills.every((f) => (COLORS as readonly string[]).includes(f)));
  assert.ok(!fills.includes('#e6e6e6') && !fills.includes('#bdbdbd') && !fills.includes('#8f8f8f'));
  world.vars.w0 = 3; world.vars.w1 = 1; world.vars.w2 = 2; world.vars.w3 = 0; world.vars.w4 = 4;
  world.step();
  const washUi = scene(world);
  const qtys = [3, 1, 2, 0, 4];
  const names = ['金', '木', '水', '火', '土'];
  for (let i = 0; i < 5; i++) {
    const x = washBtnX(i);
    assert.ok(washUi.some((it) => it.kind === 'text' && (it as { text?: string }).text === names[i] && Math.abs(Number((it as { x?: number }).x) - x) < 2));
    assert.ok(washUi.some((it) => it.kind === 'text' && (it as { text?: string }).text === String(qtys[i]) && Math.abs(Number((it as { x?: number }).x) - x) < 2 && Number((it as { y?: number }).y) > WASH_LABEL_Y));
    const mark = washUi.find((it) => (it.kind === 'circle' || it.kind === 'rect') && String((it as { fill?: string }).fill) === COLORS[i] && Number((it as { y?: number }).y) > WASH_LABEL_Y);
    assert.ok(mark, names[i] + ' icon');
  }
  assert.ok(after.every((it) => {
    const text = String((it as { text?: string }).text || '');
    if (text !== '洗剑灵水' && text !== String(copperOf(world)) && text !== String(spiritOf(world)) && text !== '灵' && text !== '洗练') return true;
    return Number((it as { y?: number }).y) < NURTURE_MOD_BOTTOM || text === '洗练';
  }));
  world.step([{ name: 'pointer', data: { x: 300, y: 24, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, '');
});

test('金丹本命上半只显示修为，升级列表不再有修为行', () => {
  const world = boot();
  world.vars.cult = 10;
  world.step([{ name: 'pointer', data: { x: TAB_XS[2], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'fate');
  assert.equal(world.vars.danTab, 'upgrade');
  const icon = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-cult') as { x?: number; y?: number };
  assert.equal(Number(icon?.x), DAN_CULT_ICON_X);
  assert.equal(Number(icon?.y), DAN_STAT_Y);
  const label = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '修为') as { x?: number; y?: number };
  assert.equal(Number(label?.x), DAN_CULT_LABEL_X);
  assert.equal(Number(label?.y), DAN_STAT_Y);
  const value = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '10.0') as { x?: number; y?: number };
  assert.equal(Number(value?.x), DAN_CULT_VALUE_X);
  assert.equal(Number(value?.y), DAN_STAT_Y);
  assert.ok(!scene(world).some((it) => it.kind === 'sprite' && ((it as { asset?: string }).asset === 'icon-pulse' || (it as { asset?: string }).asset === 'icon-convert') && Number((it as { y?: number }).y) === DAN_STAT_Y));
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '修为' && Number((it as { y?: number }).y) !== DAN_STAT_Y));
  assert.ok(!scene(world).some((it) => it.kind === 'text' && String((it as { text?: string }).text).includes('吸入灵气获得')));
  const pulse = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '脉动范围') as { y?: number };
  const conv = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '转换') as { y?: number };
  assert.equal(Number(pulse?.y), NURTURE_ROW_Y[0] - 8);
  assert.equal(Number(conv?.y), NURTURE_ROW_Y[1] - 8);
  const upBtns = scene(world).filter((it) => it.kind === 'text' && (it as { text?: string }).text === '升级' && Number((it as { x?: number }).x) === NURTURE_BTN_X);
  assert.equal(upBtns.length, 2);
  world.step([{ name: 'pointer', data: { x: NURTURE_TAB_RIGHT_X, y: NURTURE_TAB_Y, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.danTab, 'fate');
  const icon2 = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-cult') as { x?: number; y?: number };
  assert.equal(Number(icon2?.x), DAN_CULT_ICON_X);
  assert.equal(Number(icon2?.y), DAN_STAT_Y);
  const label2 = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '修为') as { x?: number; y?: number };
  assert.equal(Number(label2?.x), DAN_CULT_LABEL_X);
  assert.equal(Number(label2?.y), DAN_STAT_Y);
  const value2 = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '10.0') as { x?: number; y?: number };
  assert.equal(Number(value2?.x), DAN_CULT_VALUE_X);
  assert.equal(Number(value2?.y), DAN_STAT_Y);
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '脉动范围'));
});

test('金丹本命等面板与底栏均为水墨黑白，默认等级 Lv.01', () => {
  const world = boot();
  world.vars.copper = 500;
  const tab = scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'icon-tab-nurture');
  assert.ok(tab);
  world.step([{ name: 'pointer', data: { x: TAB_XS[2], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'fate');
  assert.equal(world.vars.danTab, 'upgrade');
  const coreTitle = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === TAB_FATE_NAME && Number((it as { y?: number }).y) === NURTURE_TITLE_Y) as { fill?: string };
  assert.equal(coreTitle?.fill, INK_TEXT);
  const dockName = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === TAB_FATE_NAME && Number((it as { y?: number }).y) >= 548 && Number((it as { y?: number }).y) <= 552) as { x?: number };
  assert.equal(Number(dockName?.x), TAB_XS[2]);
  const coreBeside = scene(world).find((n) => n.kind === 'sprite' && (n as { asset?: string }).asset === 'icon-tab-core') as { x?: number; y?: number };
  assert.equal(coreBeside?.x, TAB_XS[1]);
  assert.equal(coreBeside?.y, 532);
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === 'Lv.01'));
  assert.ok(!scene(world).some((it) => it.kind === 'text' && String((it as { text?: string }).text).includes('第0级')));
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '脉动范围'));
  assert.ok(scene(world).some((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'cultivator' && Number((it as { y?: number }).y) < 200));
  const coreBtn = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '升级' && Number((it as { x?: number }).x) === NURTURE_BTN_X);
  assert.ok(coreBtn);
  const r0 = Number(world.vars.coreR);
  world.step([{ name: 'pointer', data: { x: NURTURE_BTN_X, y: NURTURE_ROW_Y[0], phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.coreR, r0 + 1);
  assert.ok(scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === 'Lv.02'));
  const charY = Number((scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'cultivator' && Number((it as { y?: number }).y) < 200) as { y?: number }).y);
  world.step([{ name: 'pointer', data: { x: NURTURE_TAB_RIGHT_X, y: NURTURE_TAB_Y, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'fate');
  assert.equal(world.vars.danTab, 'fate');
  const fateTitle = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === TAB_FATE_NAME && Number((it as { y?: number }).y) === NURTURE_TITLE_Y) as { fill?: string };
  assert.equal(fateTitle?.fill, INK_TEXT);
  assert.ok(scene(world).some((it) => it.kind === 'text' && String((it as { text?: string }).text).includes('可分配')));
  assert.ok(!scene(world).some((it) => it.kind === 'text' && (it as { text?: string }).text === '脉动范围'));
  const charY2 = Number((scene(world).find((it) => it.kind === 'sprite' && (it as { asset?: string }).asset === 'cultivator' && Number((it as { y?: number }).y) < 200) as { y?: number }).y);
  assert.equal(charY2, charY);
  world.step([{ name: 'pointer', data: { x: TAB_XS[3], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'talisman');
  const fu = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '符箓' && Number((it as { y?: number }).y) === 24) as { fill?: string };
  assert.equal(fu?.fill, INK_TEXT);
  world.step([{ name: 'pointer', data: { x: TAB_XS[4], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, 'dharma');
  const dharmaTitle = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '法相' && Number((it as { y?: number }).y) === 24) as { fill?: string };
  assert.equal(dharmaTitle?.fill, INK_TEXT);
  world.step([{ name: 'pointer', data: { x: TAB_XS[4], y: 532, phase: 'down', pick: 0 } }]);
  assert.equal(world.vars.panel, '');
  const trib = scene(world).find((it) => it.kind === 'text' && (it as { text?: string }).text === '渡劫') as { fill?: string };
  assert.ok(!trib || trib.fill === INK_TEXT);
});


test('currencyKindForLv：未满 100 铜钱，满 100 起灵石', () => {
  assert.equal(currencyKindForLv(0), 'copper');
  assert.equal(currencyKindForLv(99), 'copper');
  assert.equal(currencyKindForLv(CURRENCY_SPIRIT_FROM_LV), 'spirit');
  assert.equal(currencyKindForLv(150), 'spirit');
});

test('trySpend：铜钱不足失败且不扣；够则扣；高等级改扣灵石', () => {
  const world = boot();
  assert.equal(copperOf(world), 0);
  assert.equal(spiritOf(world), 0);
  assert.equal(trySpend(world, 0, 100), false);
  assert.equal(copperOf(world), 0);
  world.vars.copper = 150;
  assert.equal(trySpend(world, 0, 100), true);
  assert.equal(copperOf(world), 50);
  world.vars.spiritStone = 3;
  assert.equal(trySpend(world, CURRENCY_SPIRIT_FROM_LV, 2), true);
  assert.equal(spiritOf(world), 1);
  assert.equal(copperOf(world), 50);
  assert.equal(trySpend(world, CURRENCY_SPIRIT_FROM_LV, 5), false);
  assert.equal(spiritOf(world), 1);
});

test('没钱点升级不升；有钱才升', () => {
  const world = boot();
  const pw = Number(world.vars.pw);
  world.step([{ name: 'pointer', data: { x: TAB_XS[0], y: 532, phase: 'down', pick: 0 } }]);
  world.step([{ name: 'pointer', data: { x: NURTURE_BTN_X, y: NURTURE_ROW_Y[0], phase: 'down', pick: 0 } }]);
  assert.equal(Number(world.vars.pw), pw);
  world.vars.copper = NURTURE_COST[0];
  world.step([{ name: 'pointer', data: { x: NURTURE_BTN_X, y: NURTURE_ROW_Y[0], phase: 'down', pick: 0 } }]);
  assert.equal(Number(world.vars.pw), pw + 10);
  assert.equal(copperOf(world), 0);
});

test('旧档缺铜钱灵石字段按 0；击杀小怪加铜钱常量', () => {
  const world = boot();
  assert.equal(copperOf(world), 0);
  assert.equal(spiritOf(world), 0);
  addCopper(world, FOE_COPPER);
  addSpirit(world, BOSS_SPIRIT);
  addCopper(world, BOSS_COPPER);
  assert.equal(copperOf(world), FOE_COPPER + BOSS_COPPER);
  assert.equal(spiritOf(world), BOSS_SPIRIT);
});
