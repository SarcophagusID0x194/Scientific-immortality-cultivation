// 剑丸绕金丹转，到点向上飞。飞行中同化灵气会扣力量，力量耗尽就飞回。
import type { DrawItem, EntityId, Json, Module, World } from '../../../core/src/index.ts';
import { createWorld } from '../../../core/src/index.ts';
import { BODY_CELL, DHARMA_X, DHARMA_Y, stageIndexOf, stageOf, STAGES, type StageDef } from './stages.ts';

export const CFG = {
  w: 320,
  h: 560,
  bodyX: 160,
  dantianY: 408,
  targetX: 160,
  targetY: 78,
  hp0: 30,
  grow: 1.4,
  cap: 120,
  interval: 2.4,
  orbitR: 26,
  orbitW: 2.4,
  fly: 240,
  range0: 18,
  power0: 10,
  beat: 0.85,
  sync: 0.18,
  singN: 4,
  singR: 34,
  singHit: 16,
  coreEvery: 4,
  coreSpan: 0.9,
  coreRadius: 48,
  coreRadiusStep: 16,
  coreEff: 0.5,
  coreEffStep: 0.25,
  btnY: 528,
  btnH: 26,
  fieldT: 108,
  fieldB: 510,
};

/** 金木水火土。剑丸属金。消耗按 0.1 力量为单位。 */
const NAMES = ['金', '木', '水', '火', '土'];
const SW = 4;
const SH = 6;
const SC = SW * SH;
const LADDER = [2, 1, 0, -1, -2];
export const COLORS = ['#f0c14a', '#7dce6a', '#5eb6ff', '#ff6b4a', '#c4a574'];
const LOCKED = '#d7f7ff';
const COST = [0, 1, 1, 2, 1];
const SAVE_KEY = 'jianxiu-v7';
const SAVE_LEGACY = 'jianxiu-v6';

const num = (v: Json | undefined, d = 0): number => (typeof v === 'number' ? v : d);
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const wrap = (v: number): number => ((v % 1) + 1) % 1;
/** 两拍相差多少圈，0 到 0.5 */
const gap = (a: number, b: number): number => {
  const d = Math.abs(wrap(a) - wrap(b));
  return d > 0.5 ? 1 - d : d;
};
const flash = (phase: number): number => 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(phase * Math.PI * 2));

/** 展示用境界阶梯，不改玩法。每 10 修为升 1 重，每境 9 重。
 *  炼气 / 筑基 / 金丹 / 元婴 / 化神 / 炼虚 / 合体 / 大乘 / 渡劫。
 *  0 修为 = 炼气 · 第一重 0%。满阶停在 渡劫 · 第九重 100%。
 *  回满力量仍按 floor(cult/10)*5，与此表无关。
 */
const REALMS = ['炼气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫'];
const REALM_LAYERS = 9;
const REALM_STEP = 10;
const CN_LAYER = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
/** 底栏五项，规格按铸造英雄 1080 宽五等分缩到 320：每格 64，图标约 34，标签字号 11。 */
const TAB_ICON_Y = 532;
const TAB_LABEL_Y = 552;
const TAB_LIFT = 4;
/** 五入口原位：32 / 96 / 160 / 224 / 288。金丹槽保留为占位，点击无功能。 */
export const TAB_XS = [32, 96, 160, 224, 288] as const;
export const TAB_FATE_NAME = '金丹·本命';
export const TAB_CORE_PLACEHOLDER_ALPHA = 0.45;
const ENTRIES: { id: string; name: string; asset: string; x: number; iconY: number; labelY: number; disabled?: boolean }[] = [
  { id: 'nurture', name: '养剑', asset: 'icon-tab-nurture', x: TAB_XS[0], iconY: TAB_ICON_Y, labelY: TAB_LABEL_Y },
  { id: 'core', name: '金丹', asset: 'icon-tab-core', x: TAB_XS[1], iconY: TAB_ICON_Y, labelY: TAB_LABEL_Y, disabled: true },
  { id: 'fate', name: TAB_FATE_NAME, asset: 'icon-tab-fate', x: TAB_XS[2], iconY: TAB_ICON_Y, labelY: TAB_LABEL_Y },
  { id: 'talisman', name: '符箓', asset: 'icon-tab-talisman', x: TAB_XS[3], iconY: TAB_ICON_Y, labelY: TAB_LABEL_Y },
  { id: 'dharma', name: '法相', asset: 'icon-tab-dharma', x: TAB_XS[4], iconY: TAB_ICON_Y, labelY: TAB_LABEL_Y },
];
/** 切关箭头放在顶栏右侧，避开左上退出、头顶关卡名、底部入口。 */
const STAGE_PREV_X = 276;
const STAGE_NEXT_X = 304;
const STAGE_BTN_Y = 14;
/** 略放大法相 contain，中心下移，顶边仍让开头顶关卡名。掩码坐标仍按 stages 的 (160,92) 空间，绘制/判定时映射过来。 */
const VIEW_SCALE = 1.12;
const VIEW_X = 160;
const VIEW_Y = 100;
/** 只缩角色：跟当前关卡序号（第1–10劫，与头顶标题一致），不跟累计 tier。
 *  第 n 劫：S = 1 - 0.36 * (n - 1) / 9
 *  第1劫 S=1.00，第10劫 S=0.64。绕金丹 (160, 432) 收缩。
 *  敌人按同一关卡序号放大：第 n 劫 E = 1 + 0.5 * (n - 1) / 9
 *  第1劫 E=1.00（仍是 VIEW_SCALE=1.12、中心 (160,100)），第10劫 E=1.50。
 *  顶边钉在该法相第1劫的顶边，向下降放大，避免挡住顶栏；背景和 UI 不缩放。
 */
const CHAR_SCALE_MIN = 0.64;
const ENEMY_SCALE_MAX = 1.5;
/** 进入渡劫后角色缩到该劫 S 的时长；退出后回到场外原尺寸的时长。 */
export const CHAR_SHRINK_SPAN = 0.45;
export const CHAR_GROW_SPAN = 0.35;
/** 法相 1 级体型（角色原尺寸的 2 倍）；之后只随自身等级变大，不乘角色 S。 */
export const DHARMA_W0 = 216;
export const DHARMA_H0 = 212;
export const DHARMA_GROW = 0.24;
/** 法相出现渐入、退出淡出时长；稳定后保持半透明，角色在前可辨。 */
export const DHARMA_FADE_IN = 0.4;
export const DHARMA_FADE_OUT = 0.3;
export const DHARMA_ALPHA = 0.5;
/** 渐入起始体型比例（相对最终等级尺寸），结束时回到 1。 */
export const DHARMA_FADE_SCALE0 = 0.72;
const TRAIN_R = 28;
const REALM_LABEL_DY = 56;
const REALM_BAR_DY = 68;
const HUD_SLIDE_SPAN = 0.55;
const FOE_EVERY = 2.0;
const FOE_CAP = 5;
const FOE_HIT_R = 14;
/** 朝丹田匀速飞。旧值为 vx±18、vy=30–56（合速度约 35–60）。 */
const FOE_SPEED = 24;
const EXIT_X = 28;
const EXIT_Y = 16;
const INTENT_X = 36;
const INTENT_Y = 44;
const INTENT_W = 64;
const INTENT_H = 24;
const INTENT_NEED = 5;
const INTENT_SPAN = 5;
const INTENT_MUL = 10;
const FOE_ASSETS = ['minion-crane', 'minion-fox', 'minion-carp', 'minion-moth'] as const;
const TRIB_MAX = REALMS.length * REALM_LAYERS;
/** 选中已收服法相后的小幅加成，不改基础升级数值。 */
const DHARMA_BLESS: { pw: number; range: number; coreR: number; coreE: number; text: string }[] = [
  { pw: 2, range: 0, coreR: 0, coreE: 0, text: '力量 +0.2' },
  { pw: 0, range: 1, coreR: 0, coreE: 0, text: '范围 +1' },
  { pw: 1, range: 1, coreR: 0, coreE: 0, text: '力量 +0.1  范围 +1' },
  { pw: 0, range: 0, coreR: 8, coreE: 0, text: '脉动范围 +8' },
  { pw: 0, range: 0, coreR: 0, coreE: 0.05, text: '转换 +5%' },
  { pw: 2, range: 0, coreR: 0, coreE: 0, text: '力量 +0.2' },
  { pw: 0, range: 1, coreR: 0, coreE: 0, text: '范围 +1' },
  { pw: 0, range: 0, coreR: 0, coreE: 0.05, text: '转换 +5%' },
  { pw: 1, range: 1, coreR: 0, coreE: 0, text: '力量 +0.1  范围 +1' },
  { pw: 1, range: 0, coreR: 8, coreE: 0, text: '力量 +0.1  脉动范围 +8' },
];

function realmOf(cult: number): { name: string; layer: number; label: string; pct: number } {
  const v = Math.max(0, cult);
  const maxUnits = REALMS.length * REALM_LAYERS;
  const raw = v / REALM_STEP;
  if (raw >= maxUnits) {
    const name = REALMS[REALMS.length - 1];
    return { name, layer: REALM_LAYERS, label: `${name} · 第${CN_LAYER[REALM_LAYERS - 1]}重`, pct: 100 };
  }
  const idx = Math.floor(raw);
  const realm = Math.floor(idx / REALM_LAYERS);
  const layer = (idx % REALM_LAYERS) + 1;
  const start = idx * REALM_STEP;
  const pct = clamp(((v - start) / REALM_STEP) * 100, 0, 100);
  const name = REALMS[realm] ?? REALMS[0];
  return { name, layer, label: `${name} · 第${CN_LAYER[layer - 1]}重`, pct };
}

/** 第 n 劫的角色缩放。n 为 1–10（与头顶「第N劫」一致）。 */
export function charMulOf(stage: number): number {
  const n = stageIndexOf(stage) + 1;
  return 1 + (CHAR_SCALE_MIN - 1) * ((n - 1) / 9);
}

function charWantOf(world: World): number {
  return inTrib(world) ? charMulOf(num(world.vars.stage)) : 1;
}

function charMul(world: World): number {
  return clamp(num(world.vars.charS, 1), CHAR_SCALE_MIN, 1);
}

export function dharmaMulOf(lv: number): number {
  const L = Math.max(1, Math.min(10, Math.floor(lv)));
  return 1 + DHARMA_GROW * (L - 1) / 9;
}

function dharmaLvList(world: World): number[] {
  const raw = world.vars.dharmaLv;
  if (Array.isArray(raw) && raw.length >= 10) {
    return raw.slice(0, 10).map((n) => clamp(Math.floor(num(n)), 0, 10));
  }
  const cap = capturedOf(world);
  return cap.map((c) => (c === 1 ? 1 : 0));
}

export function dharmaLvOf(world: World, i: number): number {
  if (i < 0 || i > 9) return 0;
  return dharmaLvList(world)[i] ?? 0;
}

function setDharmaLv(world: World, list: number[]): void {
  world.vars.dharmaLv = list.map((n) => clamp(Math.floor(n), 0, 10));
}

function tickCharScale(world: World, dt: number): void {
  const want = charWantOf(world);
  const cur = charMul(world);
  const last = num(world.vars.charWant, cur);
  let from = num(world.vars.charFrom, cur);
  let t = num(world.vars.charT, 1);
  if (Math.abs(want - last) > 0.0001) {
    from = cur;
    world.vars.charFrom = from;
    world.vars.charWant = want;
    t = 0;
  }
  const span = want < from - 0.0001 ? CHAR_SHRINK_SPAN : CHAR_GROW_SPAN;
  if (Math.abs(from - want) < 0.0001) {
    world.vars.charS = want;
    world.vars.charT = 1;
    world.vars.charWant = want;
    return;
  }
  t = Math.min(1, t + dt / span);
  world.vars.charT = t;
  world.vars.charS = from + (want - from) * t;
  world.vars.charWant = want;
}

function charShrunk(world: World): boolean {
  return inTrib(world) && num(world.vars.charT, 0) >= 0.999 && Math.abs(charMul(world) - charWantOf(world)) < 0.005;
}

function canShowCompanion(world: World): boolean {
  return charShrunk(world) && stageIndexOf(num(world.vars.stage)) >= 4 && pickedOf(world) >= 0;
}

function tickCompanion(world: World, dt: number): void {
  const want = canShowCompanion(world) ? 1 : 0;
  if (want === 1) {
    const pick = pickedOf(world);
    world.vars.compPick = pick;
    world.vars.compLv = dharmaLvOf(world, pick) || 1;
  }
  const cur = clamp(num(world.vars.compK), 0, 1);
  const last = num(world.vars.compWant, cur);
  let from = num(world.vars.compFrom, cur);
  let t = num(world.vars.compT, 1);
  if (Math.abs(want - last) > 0.0001) {
    from = cur;
    world.vars.compFrom = from;
    world.vars.compWant = want;
    t = 0;
  }
  const span = want > from + 0.0001 ? DHARMA_FADE_IN : DHARMA_FADE_OUT;
  if (Math.abs(from - want) < 0.0001) {
    world.vars.compK = want;
    world.vars.compT = 1;
    world.vars.compWant = want;
    return;
  }
  t = Math.min(1, t + dt / span);
  world.vars.compT = t;
  world.vars.compK = from + (want - from) * t;
  world.vars.compWant = want;
}

function companionK(world: World): number {
  return clamp(num(world.vars.compK), 0, 1);
}

/** 第 n 劫的敌人放大倍数（相对第1劫现行尺寸）。 */
export function enemyMulOf(stage: number): number {
  const n = stageIndexOf(stage) + 1;
  return 1 + (ENEMY_SCALE_MAX - 1) * ((n - 1) / 9);
}

function enemyMul(world: World): number {
  return enemyMulOf(num(world.vars.stage));
}

function charAt(x: number, y: number, s: number): { x: number; y: number } {
  return { x: CFG.bodyX + (x - CFG.bodyX) * s, y: CFG.dantianY + (y - CFG.dantianY) * s };
}

function tribDoneOf(world: World): number {
  return Math.max(0, Math.floor(num(world.vars.tribDone)));
}

function inTrib(world: World): boolean {
  return num(world.vars.trib) === 1;
}

function canTrib(world: World): boolean {
  if (inTrib(world)) return false;
  const done = tribDoneOf(world);
  if (done >= TRIB_MAX) return num(world.vars.cult) >= TRIB_MAX * REALM_STEP;
  return num(world.vars.cult) >= (done + 1) * REALM_STEP;
}

/** 渡劫进度：用已渡层数显示当前重，满 10 修为（100%）即可再渡，不跟 realmOf 的“跨层归零”走。 */
function tribProg(world: World): { name: string; layer: number; label: string; pct: number } {
  const done = Math.min(tribDoneOf(world), TRIB_MAX);
  if (done >= TRIB_MAX) {
    const name = REALMS[REALMS.length - 1];
    return { name, layer: REALM_LAYERS, label: `${name} · 第${CN_LAYER[REALM_LAYERS - 1]}重`, pct: 100 };
  }
  const realm = Math.floor(done / REALM_LAYERS);
  const layer = (done % REALM_LAYERS) + 1;
  const start = done * REALM_STEP;
  const pct = clamp(((num(world.vars.cult) - start) / REALM_STEP) * 100, 0, 100);
  const name = REALMS[realm] ?? REALMS[0];
  return { name, layer, label: `${name} · 第${CN_LAYER[layer - 1]}重`, pct };
}

function capturedOf(world: World): number[] {
  const bits = Math.max(0, Math.floor(num(world.vars.capturedBits)));
  return Array.from({ length: 10 }, (_, i) => ((bits >> i) & 1) ? 1 : 0);
}

function setCaptured(world: World, cap: number[]): void {
  let bits = 0;
  for (let i = 0; i < 10; i++) if (cap[i]) bits |= 1 << i;
  world.vars.capturedBits = bits;
}

function pickedOf(world: World): number {
  const v = Math.floor(num(world.vars.picked, -1));
  if (v < 0 || v > 9) return -1;
  return capturedOf(world)[v] === 1 ? v : -1;
}

function blessOf(world: World): { pw: number; range: number; coreR: number; coreE: number; text: string } {
  const i = pickedOf(world);
  if (i < 0) return { pw: 0, range: 0, coreR: 0, coreE: 0, text: '' };
  return DHARMA_BLESS[i] ?? { pw: 0, range: 0, coreR: 0, coreE: 0, text: '' };
}

export function rangeOf(world: World): number {
  const base = num(world.vars.range, CFG.range0) + blessOf(world).range;
  if (num(world.vars.intentT) > 0) return base * INTENT_MUL;
  return base;
}

function intentChargeOf(world: World): number {
  return Math.max(0, Math.min(INTENT_NEED, Math.floor(num(world.vars.intent))));
}

function intentActive(world: World): boolean {
  return num(world.vars.intentT) > 0;
}

function intentReady(world: World): boolean {
  return inTrib(world) && !intentActive(world) && intentChargeOf(world) >= INTENT_NEED;
}

function clearIntent(world: World): void {
  world.vars.intent = 0;
  world.vars.intentT = 0;
}

function gainIntent(world: World): void {
  if (!inTrib(world) || intentActive(world)) return;
  world.vars.intent = Math.min(INTENT_NEED, intentChargeOf(world) + 1);
}

function tickIntent(world: World, dt: number): void {
  const left = num(world.vars.intentT);
  if (left <= 0) return;
  const next = left - dt;
  if (next <= 0) clearIntent(world);
  else world.vars.intentT = next;
}

function intentHit(x: number, y: number): boolean {
  return Math.abs(x - INTENT_X) <= INTENT_W / 2 + 4 && Math.abs(y - INTENT_Y) <= INTENT_H / 2 + 4;
}

function intentClick(world: World, x: number, y: number): boolean {
  if (!inTrib(world) || String(world.vars.panel) !== '') return false;
  if (!intentHit(x, y)) return false;
  if (intentActive(world) || !intentReady(world)) return true;
  world.vars.intentT = INTENT_SPAN;
  return true;
}

function hudK(world: World): number {
  return clamp(num(world.vars.hudSlide), 0, 1);
}

function entryPos(e: (typeof ENTRIES)[number], k: number): { x: number; iconY: number; labelY: number } {
  return { x: e.x, iconY: e.iconY + k * 90, labelY: e.labelY + k * 90 };
}

function entryIndexAt(world: World, x: number, y: number): number {
  const k = hudK(world);
  if (k > 0.55) return -1;
  for (let i = 0; i < ENTRIES.length; i++) {
    const p = entryPos(ENTRIES[i], k);
    if (Math.abs(x - p.x) <= 28 && y >= p.iconY - 18 && y <= p.labelY + 10) return i;
  }
  return -1;
}

const CLOSE_X = 300;
const CLOSE_Y = 24;
const SUBTAB_Y = 58;
const TITLE_Y = 24;
const TITLE_SIZE = 20;
const NAME_SIZE = 15;
const STAT_SIZE = 11;
const DESC_SIZE = 10;

/** 养剑全屏面板分区（仅此页）：banner ≈84、剑台 ≈202（36%）、升级|洗练 ≈224（40%），底栏留白。 */
export const NURTURE_BANNER_H = 84;
export const NURTURE_BANNER_CY = 42;
export const NURTURE_SWORD_Y0 = 84;
/** hud27 为 202（约 36% 全高）；再减 40% 后约 120（约 21.4% 全高）。 */
export const NURTURE_SWORD_H = 120;
export const NURTURE_SWORD_CY = 144;
export const NURTURE_RACK_Y = 166;
export const NURTURE_BLADE_Y = 148;
export const NURTURE_PILL_X = 160;
export const NURTURE_PILL_Y = 140;
export const NURTURE_PILL_BOB = 4;
export const NURTURE_PILL_OMEGA = 2.4;
export const NURTURE_STAT_Y = 216;
export const NURTURE_STAT_XS = [64, 160, 256] as const;
export const NURTURE_TAB_Y = 240;
export const NURTURE_TAB_H = 26;
export const NURTURE_TAB_W = 148;
export const NURTURE_TAB_LEFT_X = 80;
export const NURTURE_TAB_RIGHT_X = 240;
export const NURTURE_MOD_Y0 = 256;
export const NURTURE_MOD_H = 254;
export const NURTURE_MOD_BOTTOM = 510;
export const NURTURE_ROW_Y = [286, 342, 398] as const;
export const NURTURE_ROW_H = 52;
export const NURTURE_BTN_X = 274;
export const NURTURE_BTN_W = 58;
export const NURTURE_BTN_H = 44;
export const NURTURE_UP_DY = -8;
export const NURTURE_COST_DY = 10;
export const NURTURE_COST_ICON_DX = -8;
export const NURTURE_COST_TEXT_DX = 3;
export const NURTURE_COST = [100, 150, 200] as const;
export const NURTURE_COST_SIZE = 9;
export const NURTURE_UP_SIZE = 12;
/** 顶部双货币条：两枚「图标+名称+数量」收成一组，深色底条收拢包住这组，整条水平居中于 CFG.w/2；右侧离 × 关闭钮留空。 */
export const CURRENCY_BAR_W = 212;
export const CURRENCY_BAR_LEFT = CFG.w / 2 - CURRENCY_BAR_W / 2;
export const CURRENCY_BAR_RIGHT = CFG.w / 2 + CURRENCY_BAR_W / 2;
export const CURRENCY_BAR_H = 26;
export const CURRENCY_ICON = 18;
/** 组内相对间距沿用参考形态：图标→名称 +14，图标→数量 +42；两枚之间图标间距 96。整组按当前显示的单位数 0 左右对称居中。 */
export const CURRENCY_COPPER_ICON_X = 92;
export const CURRENCY_COPPER_LABEL_X = CURRENCY_COPPER_ICON_X + 14;
export const CURRENCY_COPPER_VALUE_X = CURRENCY_COPPER_ICON_X + 42;
export const CURRENCY_SPIRIT_ICON_X = CURRENCY_COPPER_ICON_X + 96;
export const CURRENCY_SPIRIT_LABEL_X = CURRENCY_SPIRIT_ICON_X + 14;
export const CURRENCY_SPIRIT_VALUE_X = CURRENCY_SPIRIT_ICON_X + 42;
export const CURRENCY_LABEL_SIZE = 12;
export const CURRENCY_VALUE_SIZE = 12;
/** 养剑 / 金丹本命面板标题：放在货币条下方、banner（高 84）下半部，不与货币条重叠。 */
export const NURTURE_TITLE_Y = 58;
export const NURTURE_GOLD_X = CURRENCY_COPPER_VALUE_X;
export const NURTURE_GOLD_Y = 24;
/** @deprecated 假金币已废弃；顶部改显示真实铜钱/灵石。保留导出以免旧测试硬引用崩掉。 */
export const NURTURE_GOLD_FAKE = 0;
export const NURTURE_SPIRIT_X = CURRENCY_SPIRIT_VALUE_X;
export const CURRENCY_SPIRIT_FROM_LV = 100;
export const FOE_COPPER = 2;
export const BOSS_COPPER = 50;
export const BOSS_SPIRIT = 1;
export const WASH_STAT_Y = 266;
export const WASH_CELL = 20;
export const WASH_GRID_Y0 = 278;
export const WASH_MEM_Y = 370;
export const WASH_LABEL_Y = 388;
export const WASH_BTN_Y = 438;
export const WASH_BTN_W = 52;
export const WASH_BTN_H = 54;
export const WASH_BTN_GAP = 8;
export const WASH_ICON_DY = -16;
export const DAN_AFF_HEAD_Y = 266;
export const DAN_AFF_Y0 = 300;
export const DAN_AFF_STEP = 42;
export const DAN_AFF_MINUS_X = 36;
export const DAN_AFF_PLUS_X = 284;
export const DAN_COST = [100, 150] as const;
/** 金丹·本命上半属性行：仅修为，图标 +「修为」+ 数值，与升级/相性切换无关。 */
export const DAN_STAT_Y = NURTURE_STAT_Y;
export const DAN_CULT_ICON_X = 124;
export const DAN_CULT_LABEL_X = 136;
export const DAN_CULT_VALUE_X = 170;

export const INK_BG = '#0c0c0c';
export const INK_CARD = '#161616';
export const INK_STROKE = '#4a4a4a';
export const INK_TEXT = '#f2f2f2';
export const INK_MUTED = '#9a9a9a';
export const INK_HINT = '#7a7a7a';
export const INK_BTN = '#111111';
export const INK_BTN_LINE = '#8a8a8a';
const INK_PLAQUE = '#d6d2c8';
const INK_CELLS = ['#e6e6e6', '#bdbdbd', '#8f8f8f', '#616161', '#3a3a3a'];

function panelDim(): DrawItem {
  return { id: 0, kind: 'rect', layer: 30, x: CFG.w / 2, y: CFG.h / 2, w: CFG.w, h: CFG.h, fill: '#0a1018' };
}

function closeBtn(): DrawItem[] {
  return [
    { id: 0, kind: 'rect', layer: 34, x: CLOSE_X, y: CLOSE_Y, w: 26, h: 26, fill: INK_BTN, stroke: INK_BTN_LINE, r: 6 },
    { id: 0, kind: 'text', layer: 35, x: CLOSE_X, y: CLOSE_Y, text: '×', size: 18, fill: INK_TEXT },
  ];
}

function closeHit(x: number, y: number): boolean {
  return Math.abs(x - CLOSE_X) <= 16 && Math.abs(y - CLOSE_Y) <= 16;
}

function panelChrome(title: string, _fill = INK_TEXT): DrawItem[] {
  return [
    { id: 0, kind: 'rect', layer: 30, x: CFG.w / 2, y: CFG.h / 2, w: CFG.w, h: CFG.h, fill: INK_BG },
    { id: 0, kind: 'rect', layer: 30, x: CFG.w / 2, y: CFG.h / 2, w: CFG.w - 4, h: CFG.h - 4, stroke: INK_STROKE },
    { id: 0, kind: 'text', layer: 31, x: CFG.w / 2, y: TITLE_Y, text: title, size: TITLE_SIZE, fill: INK_TEXT },
    ...closeBtn(),
  ];
}

/** 升级行按钮在条目右侧；养剑三行在子页签之下。 */
const PANEL_BTN_X = 252;
const PANEL_BTN_W = 72;
const PANEL_BTN_H = 30;
const FORGE_BTN_Y = [124, 210, 296] as const;
const CORE_CULT_Y = 108;
const CORE_BTN_Y = [194, 280] as const;
const HINT_FILL = INK_HINT;
const MUTED_FILL = INK_MUTED;
const CARD_FILL = INK_CARD;
const CARD_STROKE = INK_STROKE;
const CARD_H = 76;

function panelBtnHit(x: number, y: number, cy: number): boolean {
  return Math.abs(x - PANEL_BTN_X) <= PANEL_BTN_W / 2 + 2 && Math.abs(y - cy) <= PANEL_BTN_H / 2 + 4;
}

function panelBtn(y: number, _accent: string): DrawItem[] {
  return [
    { id: 0, kind: 'rect', layer: 32, x: PANEL_BTN_X, y, w: PANEL_BTN_W, h: PANEL_BTN_H, fill: INK_BTN, stroke: INK_BTN_LINE, r: 5 },
    { id: 0, kind: 'text', layer: 33, x: PANEL_BTN_X, y, text: '升级', size: 12, fill: INK_TEXT },
  ];
}

type RowGlyph = 'power' | 'range' | 'press' | 'cult' | 'pulse' | 'convert';

function rowGlyph(kind: RowGlyph, x: number, y: number, _accent: string): DrawItem[] {
  const asset = kind === 'cult' ? 'icon-cult' : kind === 'pulse' ? 'icon-pulse' : kind === 'convert' ? 'icon-convert' : kind === 'range' ? 'icon-range' : kind === 'press' ? 'icon-press' : 'icon-power';
  return [
    { id: 0, kind: 'rect', layer: 32, x, y, w: 32, h: 32, fill: INK_PLAQUE, r: 5 },
    { id: 0, kind: 'sprite', layer: 33, x, y, w: 22, h: 22, asset },
  ];
}

function upgradeRow(y: number, name: string, stat: string, desc: string, accent: string, showBtn = true, glyph: RowGlyph = 'power', lv = ''): DrawItem[] {
  const items: DrawItem[] = [
    { id: 0, kind: 'rect', layer: 31, x: CFG.w / 2, y, w: 296, h: CARD_H, fill: CARD_FILL, stroke: CARD_STROKE, r: 6 },
    ...rowGlyph(glyph, 42, y, accent),
    { id: 0, kind: 'text', layer: 33, x: 64, y: y - 16, text: name, size: NAME_SIZE, align: 'left', fill: INK_TEXT },
    { id: 0, kind: 'text', layer: 33, x: 64, y: y + 2, text: stat, size: STAT_SIZE, align: 'left', fill: INK_MUTED },
    { id: 0, kind: 'text', layer: 33, x: 64, y: y + 18, text: desc, size: DESC_SIZE, align: 'left', fill: HINT_FILL },
  ];
  if (lv) items.push({ id: 0, kind: 'text', layer: 33, x: 64 + name.length * 16 + 8, y: y - 16, text: lv, size: 11, align: 'left', fill: INK_MUTED });
  if (showBtn) items.push(...panelBtn(y, accent));
  return items;
}

interface Store {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

function storage(): Store | undefined {
  return (globalThis as { localStorage?: Store }).localStorage;
}


export type CurrencyKind = 'copper' | 'spirit';

export function copperOf(world: World): number {
  return Math.max(0, Math.floor(num(world.vars.copper)));
}

export function spiritOf(world: World): number {
  return Math.max(0, Math.floor(num(world.vars.spiritStone)));
}

export function addCopper(world: World, n: number): void {
  const add = Math.max(0, Math.floor(n));
  if (add <= 0) return;
  world.vars.copper = copperOf(world) + add;
}

export function addSpirit(world: World, n: number): void {
  const add = Math.max(0, Math.floor(n));
  if (add <= 0) return;
  world.vars.spiritStone = spiritOf(world) + add;
}

export function currencyKindForLv(lv: number): CurrencyKind {
  return Math.floor(lv) >= CURRENCY_SPIRIT_FROM_LV ? 'spirit' : 'copper';
}

/** 按单项当前等级扣款：lv<100 铜钱，否则灵石。不足则 false，余额不变。 */
export function trySpend(world: World, lv: number, cost: number): boolean {
  const amount = Math.max(0, Math.floor(cost));
  if (amount <= 0) return true;
  if (currencyKindForLv(lv) === 'spirit') {
    if (spiritOf(world) < amount) return false;
    world.vars.spiritStone = spiritOf(world) - amount;
    return true;
  }
  if (copperOf(world) < amount) return false;
  world.vars.copper = copperOf(world) - amount;
  return true;
}

function nurtureStatLv(world: World, i: number): number {
  if (i === 0) return Math.max(0, Math.floor((num(world.vars.pwMax, CFG.power0) - CFG.power0) / 10));
  if (i === 1) return Math.max(0, Math.floor(num(world.vars.range, CFG.range0) - CFG.range0));
  return Math.max(0, Math.floor(num(world.vars.press, 1) - 1));
}

const CRACK_SPAN = 0.28;
const REVEAL_SPAN = 0.4;
const SOLID_FILL_A = 0.28;
const SOLID_EDGE_A = 0.82;

function stageDef(world: World): StageDef {
  return stageOf(num(world.vars.stage));
}

function bodyCells(world: World): { x: number; y: number }[] {
  return stageDef(world).cells;
}

function bodyN0(world: World): number {
  return stageDef(world).cells.length;
}

function viewScale(world: World): number {
  return VIEW_SCALE * enemyMul(world);
}

function viewY(world: World): number {
  const stg = stageDef(world);
  const s = viewScale(world);
  const top0 = VIEW_Y - (stg.dh * VIEW_SCALE) / 2;
  return top0 + (stg.dh * s) / 2;
}

function cellAt(world: World, c: { x: number; y: number }): { x: number; y: number } {
  const s = viewScale(world);
  return { x: VIEW_X + (c.x - DHARMA_X) * s, y: viewY(world) + (c.y - DHARMA_Y) * s };
}

function cellSpan(world: World): number {
  return BODY_CELL * viewScale(world);
}

function switchStage(world: World, dir: number): void {
  world.vars.stage = stageIndexOf(stageIndexOf(num(world.vars.stage)) + dir);
  spawnBody(world);
  persist(world);
}

function stageBtnHit(x: number, y: number, cx: number): boolean {
  return Math.abs(x - cx) <= 14 && Math.abs(y - STAGE_BTN_Y) <= 12;
}

function stageClick(world: World, x: number, y: number): boolean {
  if (stageBtnHit(x, y, STAGE_PREV_X)) {
    switchStage(world, -1);
    return true;
  }
  if (stageBtnHit(x, y, STAGE_NEXT_X)) {
    switchStage(world, 1);
    return true;
  }
  return false;
}

function asNums(raw: Json | undefined, n: number, fill: number): number[] {
  if (Array.isArray(raw) && raw.length === n && raw.every((v) => typeof v === 'number')) return (raw as number[]).slice();
  return Array.from({ length: n }, () => fill);
}

function blockElOf(world: World): number[] {
  const list = asNums(world.vars.blockEl, bodyN0(world), 0);
  world.vars.blockEl = list;
  return list;
}

function blockStOf(world: World): number[] {
  const list = asNums(world.vars.blockSt, bodyN0(world), 1);
  world.vars.blockSt = list;
  return list;
}

function blockTOf(world: World): number[] {
  const list = asNums(world.vars.blockT, bodyN0(world), 0);
  world.vars.blockT = list;
  return list;
}

function remainCount(world: World): number {
  let n = 0;
  for (const st of blockStOf(world)) if (st > 0) n += 1;
  return n;
}

function solidCount(world: World): number {
  let n = 0;
  for (const st of blockStOf(world)) if (st === 1) n += 1;
  return n;
}

function spawnBody(world: World): void {
  const rng = world.rng('body');
  const cells = bodyCells(world);
  world.vars.blockEl = cells.map(() => rng.int(5));
  world.vars.blockSt = cells.map(() => 1);
  world.vars.blockT = cells.map(() => 0);
}

function enemyTitle(world: World): string {
  const st = stageDef(world);
  return `第${stageIndexOf(num(world.vars.stage)) + 1}劫 · ${st.name}`;
}

function findBlockAt(world: World, x: number, y: number): number {
  const st = blockStOf(world);
  const pad = cellSpan(world) / 2 + 2;
  let best = -1;
  let bestD = pad * pad;
  const cells = bodyCells(world);
  for (let i = 0; i < cells.length; i++) {
    if (st[i] !== 1) continue;
    const c = cellAt(world, cells[i]);
    const dx = x - c.x;
    const dy = y - c.y;
    if (Math.abs(dx) <= pad && Math.abs(dy) <= pad) {
      const d = dx * dx + dy * dy;
      if (d <= bestD) {
        best = i;
        bestD = d;
      }
    }
  }
  return best;
}

function nearestSolid(world: World, x: number, y: number): number {
  const st = blockStOf(world);
  let best = -1;
  let bestD = Infinity;
  const cells = bodyCells(world);
  for (let i = 0; i < cells.length; i++) {
    if (st[i] !== 1) continue;
    const c = cellAt(world, cells[i]);
    const d = (x - c.x) * (x - c.x) + (y - c.y) * (y - c.y);
    if (d < bestD) {
      best = i;
      bestD = d;
    }
  }
  return best;
}

function crackBlocks(world: World, start: number, n: number, ox: number, oy: number): number {
  const st = blockStOf(world);
  const t = blockTOf(world);
  if (start < 0 || st[start] !== 1 || n <= 0) return 0;
  const cells = bodyCells(world);
  const c0 = cellAt(world, cells[start]);
  let dx = CFG.targetX - ox;
  let dy = viewY(world) - oy;
  const len = Math.hypot(dx, dy);
  if (len < 1) {
    dx = 0;
    dy = -1;
  } else {
    dx /= len;
    dy /= len;
  }
  const more: { i: number; dot: number; dist: number }[] = [];
  for (let i = 0; i < cells.length; i++) {
    if (i === start || st[i] !== 1) continue;
    const c = cellAt(world, cells[i]);
    const vx = c.x - c0.x;
    const vy = c.y - c0.y;
    const dot = vx * dx + vy * dy;
    if (dot < -cellSpan(world) / 2) continue;
    more.push({ i, dot, dist: Math.hypot(vx, vy) });
  }
  more.sort((a, b) => b.dot - a.dot || a.dist - b.dist);
  const pick = [start, ...more.slice(0, Math.max(0, n - 1)).map((c) => c.i)];
  for (const i of pick) {
    st[i] = 2;
    t[i] = CRACK_SPAN;
  }
  world.vars.blockSt = st;
  world.vars.blockT = t;
  if (pick.length > 0) world.vars.revealT = REVEAL_SPAN;
  return pick.length;
}

function nextStage(world: World): void {
  const tier = num(world.vars.tier) + 1;
  world.vars.tier = tier;
  world.vars.yi = num(world.vars.yi) + tier;
  world.vars.stage = stageIndexOf(stageIndexOf(num(world.vars.stage)) + 1);
  spawnBody(world);
  persist(world);
}

function enterTrib(world: World): boolean {
  if (!canTrib(world)) return false;
  world.vars.trib = 1;
  world.vars.panel = '';
  for (const id of world.entities.query('foe')) world.entities.destroy(id);
  clearIntent(world);
  persist(world);
  return true;
}

function abortTrib(world: World): void {
  if (!inTrib(world)) return;
  world.vars.trib = 0;
  world.vars.panel = '';
  clearIntent(world);
  persist(world);
}

function exitHit(x: number, y: number): boolean {
  return Math.abs(x - EXIT_X) <= 28 && Math.abs(y - EXIT_Y) <= 14;
}

function exitClick(world: World, x: number, y: number): boolean {
  if (!inTrib(world) || String(world.vars.panel) !== '') return false;
  if (!exitHit(x, y)) return false;
  abortTrib(world);
  return true;
}

function finishTrib(world: World): void {
  if (!inTrib(world)) return;
  const st = stageIndexOf(num(world.vars.stage));
  const cap = capturedOf(world);
  const lv = dharmaLvList(world);
  if (cap[st] === 1 && lv[st] >= 1) lv[st] = Math.min(10, lv[st] + 1);
  else {
    cap[st] = 1;
    lv[st] = 1;
  }
  setCaptured(world, cap);
  setDharmaLv(world, lv);
  if (pickedOf(world) < 0) world.vars.picked = st;
  addCopper(world, BOSS_COPPER);
  addSpirit(world, BOSS_SPIRIT);
  world.vars.trib = 0;
  world.vars.tribDone = tribDoneOf(world) + 1;
  world.vars.panel = '';
  clearIntent(world);
  nextStage(world);
  persist(world);
}

function tribClick(world: World, x: number, y: number): boolean {
  if (inTrib(world)) return false;
  if (!canTrib(world)) return false;
  const barY = CFG.dantianY + REALM_BAR_DY;
  if (Math.abs(x - CFG.bodyX) <= 82 && Math.abs(y - barY) <= 18) {
    enterTrib(world);
    return true;
  }
  return false;
}

function tickHud(world: World, dt: number): void {
  const want = inTrib(world) ? 1 : 0;
  const cur = num(world.vars.hudSlide);
  const step = dt / HUD_SLIDE_SPAN;
  if (cur < want) world.vars.hudSlide = Math.min(want, cur + step);
  else if (cur > want) world.vars.hudSlide = Math.max(want, cur - step);
}

function nearestFoe(world: World, x: number, y: number): number {
  let best = -1;
  let bestD = Infinity;
  for (const id of world.entities.query('foe')) {
    const p = world.entities.get(id, 'pos');
    const f = world.entities.get(id, 'foe');
    if (!p || !f || num(f.hit) > 0) continue;
    const d = (num(p.x) - x) * (num(p.x) - x) + (num(p.y) - y) * (num(p.y) - y);
    if (d < bestD) {
      best = id;
      bestD = d;
    }
  }
  return best;
}

function hitsFoe(world: World, x: number, y: number): number {
  const id = nearestFoe(world, x, y);
  if (id < 0) return -1;
  const p = world.entities.get(id, 'pos');
  if (!p) return -1;
  if (Math.hypot(num(p.x) - x, num(p.y) - y) <= FOE_HIT_R) return id;
  return -1;
}

function strikeFoe(world: World, id: number): void {
  const bag = num(world.vars.bag);
  world.vars.bag = 0;
  world.vars.boom = 0.28;
  world.vars.mode = 'back';
  if (bag <= 0 || id < 0) {
    world.vars.hit = 0;
    return;
  }
  addCopper(world, FOE_COPPER);
  const p = world.entities.get(id, 'pos');
  const f = world.entities.get(id, 'foe');
  if (p) glowAt(world, num(p.x), num(p.y));
  if (f) f.hit = 0.16;
  else world.entities.destroy(id);
  world.vars.hit = 1;
}

function tickFoes(world: World, dt: number, rng: { next(): number; range(a: number, b: number): number; int(n: number): number }): void {
  let t = num(world.vars.foeT) - dt;
  if (t <= 0 && world.entities.query('foe').length < FOE_CAP) {
    const kind = rng.int(FOE_ASSETS.length);
    const x = rng.range(28, CFG.w - 28);
    const y = rng.range(16, 36);
    const dx0 = CFG.bodyX - x;
    const dy0 = CFG.dantianY - y;
    const d0 = Math.hypot(dx0, dy0) || 1;
    world.entities.create({
      pos: { x, y },
      vel: { vx: (dx0 / d0) * FOE_SPEED, vy: (dy0 / d0) * FOE_SPEED },
      foe: { kind, hit: 0 },
    });
    t = FOE_EVERY + rng.range(-0.5, 0.6);
  }
  world.vars.foeT = t;
  for (const id of world.entities.query('foe')) {
    const p = world.entities.get(id, 'pos');
    const v = world.entities.get(id, 'vel');
    const f = world.entities.get(id, 'foe');
    if (!p || !v || !f) continue;
    if (num(f.hit) > 0) {
      f.hit = num(f.hit) - dt;
      if (num(f.hit) <= 0) world.entities.destroy(id);
      continue;
    }
    const dx = CFG.bodyX - num(p.x);
    const dy = CFG.dantianY - num(p.y);
    const dist = Math.hypot(dx, dy);
    if (dist > 12) {
      v.vx = (dx / dist) * FOE_SPEED;
      v.vy = (dy / dist) * FOE_SPEED;
    }
    p.x = num(p.x) + num(v.vx) * dt;
    p.y = num(p.y) + num(v.vy) * dt;
    if (num(p.y) > CFG.h + 20 || num(p.x) < -20 || num(p.x) > CFG.w + 20) world.entities.destroy(id);
  }
}

function tickBody(world: World, dt: number): void {
  const st = blockStOf(world);
  const t = blockTOf(world);
  let breaking = 0;
  let solid = 0;
  for (let i = 0; i < st.length; i++) {
    if (st[i] === 2) {
      t[i] = num(t[i]) - dt;
      if (t[i] <= 0) st[i] = 0;
      else breaking += 1;
    } else if (st[i] === 1) solid += 1;
  }
  world.vars.blockSt = st;
  world.vars.blockT = t;
  world.vars.revealT = Math.max(0, num(world.vars.revealT) - dt);
  if (solid <= 0 && breaking <= 0) {
    if (inTrib(world)) finishTrib(world);
  }
}

function persist(world: World): void {
  const s = storage();
  if (!s) return;
  s.setItem(SAVE_KEY, JSON.stringify({
    yi: num(world.vars.yi),
    tier: num(world.vars.tier),
    stage: stageIndexOf(num(world.vars.stage)),
    press: num(world.vars.press, 1),
    blockEl: blockElOf(world),
    blockSt: blockStOf(world).map((s) => (s === 2 ? 0 : s)),
    pwMax: num(world.vars.pwMax),
    range: num(world.vars.range),
    pts: num(world.vars.pts),
    a0: num(world.vars.a0),
    a1: num(world.vars.a1),
    a2: num(world.vars.a2),
    a3: num(world.vars.a3),
    a4: num(world.vars.a4),
    b0: num(world.vars.b0),
    b1: num(world.vars.b1),
    b2: num(world.vars.b2),
    b3: num(world.vars.b3),
    b4: num(world.vars.b4),
    w0: num(world.vars.w0),
    w1: num(world.vars.w1),
    w2: num(world.vars.w2),
    w3: num(world.vars.w3),
    w4: num(world.vars.w4),
    cells: cellsOf(world),
    cult: num(world.vars.cult),
    coreR: num(world.vars.coreR),
    coreE: num(world.vars.coreE),
    tribDone: tribDoneOf(world),
    capturedBits: Math.floor(num(world.vars.capturedBits)),
    picked: pickedOf(world),
    dharmaLv: dharmaLvList(world),
    copper: copperOf(world),
    spiritStone: spiritOf(world),
  }));
}

function restore(world: World): void {
  world.vars.yi = 0;
  world.vars.tier = 0;
  world.vars.stage = 0;
  world.vars.press = 1;
  spawnBody(world);
  world.vars.pwMax = CFG.power0;
  world.vars.pw = CFG.power0;
  world.vars.range = CFG.range0;
  world.vars.bag = 0;
  world.vars.cool = CFG.interval;
  world.vars.ang = 0;
  world.vars.mode = 'orbit';
  world.vars.px = CFG.bodyX + CFG.orbitR;
  world.vars.py = CFG.dantianY;
  world.vars.boom = 0;
  world.vars.hit = 0;
  world.vars.filled = 0;
  world.vars.sPhase = 0;
  world.vars.sing = 0;
  world.vars.singWait = 0;
  world.vars.panel = '';
  world.vars.pts = 2;
  world.vars.a0 = 0;
  world.vars.a1 = 0;
  world.vars.a2 = 0;
  world.vars.a3 = 0;
  world.vars.a4 = 0;
  world.vars.b0 = 0;
  world.vars.b1 = 0;
  world.vars.b2 = 0;
  world.vars.b3 = 0;
  world.vars.b4 = 0;
  world.vars.w0 = 0;
  world.vars.w1 = 0;
  world.vars.w2 = 0;
  world.vars.w3 = 0;
  world.vars.w4 = 0;
  world.vars.cells = Array.from({ length: SC }, () => 0);
  world.vars.cult = 0;
  world.vars.coreR = 0;
  world.vars.coreE = 0;
  world.vars.copper = 0;
  world.vars.spiritStone = 0;
  world.vars.coreT = CFG.coreEvery;
  world.vars.pulse = 0;
  world.vars.pulseR = 0;
  world.vars.trib = 0;
  world.vars.tribDone = 0;
  world.vars.hudSlide = 0;
  world.vars.capturedBits = 0;
  world.vars.picked = -1;
  world.vars.dharmaLv = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  world.vars.charS = 1;
  world.vars.charFrom = 1;
  world.vars.charWant = 1;
  world.vars.charT = 1;
  world.vars.compK = 0;
  world.vars.compFrom = 0;
  world.vars.compWant = 0;
  world.vars.compT = 1;
  world.vars.compPick = -1;
  world.vars.compLv = 1;
  world.vars.foeT = 0.6;
  world.vars.nurtureTab = 'upgrade';
  world.vars.danTab = 'upgrade';
  world.vars.intent = 0;
  world.vars.intentT = 0;
  const raw = storage()?.getItem(SAVE_KEY) ?? storage()?.getItem(SAVE_LEGACY);
  if (!raw) return;
  try {
    const o = JSON.parse(raw) as Record<string, Json>;
    world.vars.yi = num(o.yi);
    world.vars.tier = num(o.tier);
    world.vars.stage = stageIndexOf(num(o.stage));
    world.vars.press = Math.max(1, num(o.press, 1));
    const n0 = bodyN0(world);
    if (Array.isArray(o.blockEl) && o.blockEl.length === n0 && Array.isArray(o.blockSt) && o.blockSt.length === n0) {
      world.vars.blockEl = o.blockEl.map((n) => clamp(Math.floor(num(n)), 0, 4));
      world.vars.blockSt = o.blockSt.map((n) => (num(n) === 1 ? 1 : 0));
      world.vars.blockT = bodyCells(world).map(() => 0);
    } else spawnBody(world);
    world.vars.pwMax = num(o.pwMax, CFG.power0);
    world.vars.range = num(o.range, CFG.range0);
    world.vars.pts = num(o.pts, 2);
    world.vars.a0 = num(o.a0);
    world.vars.a1 = num(o.a1);
    world.vars.a2 = num(o.a2);
    world.vars.a3 = num(o.a3);
    world.vars.a4 = num(o.a4);
    world.vars.b0 = num(o.b0);
    world.vars.b1 = num(o.b1);
    world.vars.b2 = num(o.b2);
    world.vars.b3 = num(o.b3);
    world.vars.b4 = num(o.b4);
    world.vars.w0 = num(o.w0);
    world.vars.w1 = num(o.w1);
    world.vars.w2 = num(o.w2);
    world.vars.w3 = num(o.w3);
    world.vars.w4 = num(o.w4);
    if (Array.isArray(o.cells) && o.cells.length === SC) world.vars.cells = o.cells.map((n) => num(n));
    world.vars.cult = num(o.cult);
    world.vars.coreR = num(o.coreR);
    world.vars.coreE = num(o.coreE);
    world.vars.copper = Math.max(0, Math.floor(num(o.copper)));
    world.vars.spiritStone = Math.max(0, Math.floor(num(o.spiritStone)));
    world.vars.tribDone = Math.max(0, Math.floor(num(o.tribDone)));
    world.vars.capturedBits = Math.max(0, Math.floor(num(o.capturedBits)));
    world.vars.picked = Math.floor(num(o.picked, -1));
    if (Array.isArray(o.dharmaLv) && o.dharmaLv.length >= 10) {
      setDharmaLv(world, o.dharmaLv.map((n) => num(n)));
    } else {
      setDharmaLv(world, capturedOf(world).map((c) => (c === 1 ? 1 : 0)));
    }
    world.vars.trib = 0;
    world.vars.hudSlide = 0;
    world.vars.charS = 1;
    world.vars.charFrom = 1;
    world.vars.charWant = 1;
    world.vars.charT = 1;
    world.vars.compK = 0;
    world.vars.compFrom = 0;
    world.vars.compWant = 0;
    world.vars.compT = 1;
    world.vars.compPick = -1;
    world.vars.compLv = 1;
    refill(world);
  } catch {
    spawnBody(world);
  }
}

function affinity(world: World, el: number): number {
  return clamp(num(world.vars['a' + el]), -2, 2);
}

/** 相性每高 1，消耗少 0.1；每低 1，多 0.1。最低到 0。 */
function cellsOf(world: World): number[] {
  const raw = world.vars.cells;
  if (Array.isArray(raw) && raw.length === SC && raw.every((n) => typeof n === 'number')) return raw as number[];
  const fresh = Array.from({ length: SC }, () => 0);
  world.vars.cells = fresh;
  return fresh;
}

function ladderOf(world: World): number[] {
  const counts = [0, 1, 2, 3, 4].map((i) => num(world.vars['b' + i]));
  if (counts.every((c) => c === counts[0])) return [0, 0, 0, 0, 0];
  const order = [0, 1, 2, 3, 4].sort((a, b) => counts[b] - counts[a] || a - b);
  const out = [0, 0, 0, 0, 0];
  let rank = 0;
  for (let i = 0; i < 5; i++) {
    if (i > 0 && counts[order[i]] < counts[order[i - 1]]) rank = i;
    out[order[i]] = LADDER[Math.min(rank, LADDER.length - 1)];
  }
  return out;
}

function costOf(world: World, el: number): number {
  return (COST[el] ?? 1) - affinity(world, el) - (ladderOf(world)[el] ?? 0);
}

function crackCount(cells: number[]): number {
  let n = 0;
  for (let y = 0; y < SH; y++) {
    for (let x = 0; x < SW; x++) {
      const i = y * SW + x;
      if (x + 1 < SW && cells[i] !== cells[i + 1]) n += 1;
      if (y + 1 < SH && cells[i] !== cells[i + SW]) n += 1;
    }
  }
  return n;
}

function imprint(world: World, el: number): void {
  const n = num(world.vars['b' + el]) + 1;
  world.vars['b' + el] = n;
  if (n % 6 === 0) world.vars['w' + el] = num(world.vars['w' + el]) + 1;
  const cells = cellsOf(world).slice();
  cells[world.rng('sword').int(cells.length)] = el;
  world.vars.cells = cells;
}

function wash(world: World, el: number): void {
  const have = num(world.vars['w' + el]);
  if (have <= 0) return;
  world.vars['w' + el] = have - 1;
  const cells = cellsOf(world);
  const rng = world.rng('wash');
  const next = cells.slice();
  const near = (i: number): number[] => {
    const x = i % SW;
    const y = Math.floor(i / SW);
    const o: number[] = [];
    if (x > 0) o.push(i - 1);
    if (x + 1 < SW) o.push(i + 1);
    if (y > 0) o.push(i - SW);
    if (y + 1 < SH) o.push(i + SW);
    return o;
  };
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === el) continue;
    const touch = near(i).some((j) => cells[j] === el);
    if (rng.chance(touch ? 0.6 : 0.15)) next[i] = el;
  }
  world.vars.cells = next;
}

function coreRadiusOf(world: World): number {
  return CFG.coreRadius + num(world.vars.coreR) * CFG.coreRadiusStep + blessOf(world).coreR;
}

function coreEffOf(world: World): number {
  return CFG.coreEff + num(world.vars.coreE) * CFG.coreEffStep + blessOf(world).coreE;
}

function refill(world: World): void {
  const bonus = Math.floor(num(world.vars.cult) / 10) * 5;
  world.vars.pw = num(world.vars.pwMax, CFG.power0) + bonus + blessOf(world).pw;
}

function isDanPanel(id: string): boolean {
  return id === 'core' || id === 'fate' || id === 'talent';
}

function toggleEntry(world: World, id: string): void {
  const cur = String(world.vars.panel);
  if (cur === id || (id === 'fate' && isDanPanel(cur))) world.vars.panel = '';
  else {
    world.vars.panel = id;
    if (id === 'nurture') world.vars.nurtureTab = 'upgrade';
    if (id === 'fate' || id === 'talent') world.vars.danTab = 'upgrade';
  }
}

function nurtureTabOf(world: World): string {
  return String(world.vars.nurtureTab) === 'wash' ? 'wash' : 'upgrade';
}

function subTabHit(x: number, y: number, cx: number): boolean {
  return Math.abs(x - cx) <= 50 && Math.abs(y - SUBTAB_Y) <= 16;
}

function entryClick(world: World, x: number, y: number): boolean {
  const i = entryIndexAt(world, x, y);
  if (i < 0) return false;
  if (ENTRIES[i].disabled) return true;
  toggleEntry(world, ENTRIES[i].id);
  return true;
}

function trainBody(world: World): void {
  if (num(world.vars.pulse) > 0) return;
  world.vars.pulse = CFG.coreSpan;
  world.vars.pulseR = 0;
}

function trainClick(world: World, x: number, y: number): boolean {
  if (Math.hypot(x - CFG.bodyX, y - CFG.dantianY) > TRAIN_R) return false;
  trainBody(world);
  return true;
}

function playClick(world: World, x: number, y: number): void {
  trainClick(world, x, y);
}

function coreClick(world: World, x: number, y: number): void {
  danClick(world, x, y);
}

function nurtureBtnHit(x: number, y: number, cy: number): boolean {
  return Math.abs(x - NURTURE_BTN_X) <= NURTURE_BTN_W / 2 + 2 && Math.abs(y - cy) <= NURTURE_BTN_H / 2 + 4;
}

function washBtnX(i: number): number {
  const total = 5 * WASH_BTN_W + 4 * WASH_BTN_GAP;
  const start = CFG.w / 2 - total / 2 + WASH_BTN_W / 2;
  return start + i * (WASH_BTN_W + WASH_BTN_GAP);
}

function nurtureTabHit(x: number, y: number): 'upgrade' | 'wash' | '' {
  if (Math.abs(y - NURTURE_TAB_Y) > NURTURE_TAB_H / 2 + 4) return '';
  if (Math.abs(x - NURTURE_TAB_LEFT_X) <= NURTURE_TAB_W / 2 + 2) return 'upgrade';
  if (Math.abs(x - NURTURE_TAB_RIGHT_X) <= NURTURE_TAB_W / 2 + 2) return 'wash';
  return '';
}

function washBtnAt(x: number, y: number): number {
  if (Math.abs(y - WASH_BTN_Y) > WASH_BTN_H / 2 + 4) return -1;
  for (let i = 0; i < 5; i++) {
    if (Math.abs(x - washBtnX(i)) <= WASH_BTN_W / 2 + 2) return i;
  }
  return -1;
}

function nurtureClick(world: World, x: number, y: number): void {
  if (closeHit(x, y)) {
    world.vars.panel = '';
    persist(world);
    return;
  }
  const tabHit = nurtureTabHit(x, y);
  if (tabHit) {
    world.vars.nurtureTab = tabHit;
    persist(world);
    return;
  }
  if (nurtureTabOf(world) === 'upgrade') {
    for (let i = 0; i < NURTURE_ROW_Y.length; i++) {
      if (nurtureBtnHit(x, y, NURTURE_ROW_Y[i])) {
        buy(world, i);
        persist(world);
        return;
      }
    }
    return;
  }
  const wi = washBtnAt(x, y);
  if (wi < 0) return;
  wash(world, wi);
  persist(world);
}

function talentClick(world: World, x: number, y: number): void {
  danClick(world, x, y);
}

function buy(world: World, i: number): void {
  const lv = nurtureStatLv(world, i);
  const cost = NURTURE_COST[i] ?? 100;
  if (!trySpend(world, lv, cost)) return;
  if (i === 0) {
    world.vars.pwMax = num(world.vars.pwMax, CFG.power0) + 10;
    world.vars.pw = num(world.vars.pw) + 10;
  } else if (i === 1) world.vars.range = num(world.vars.range) + 1;
  else if (i === 2) world.vars.press = num(world.vars.press, 1) + 1;
  persist(world);
}

function forgeClick(world: World, x: number, y: number): void {
  if (closeHit(x, y)) {
    world.vars.panel = '';
    persist(world);
    return;
  }
  if (panelBtnHit(x, y, FORGE_BTN_Y[0])) buy(world, 0);
  else if (panelBtnHit(x, y, FORGE_BTN_Y[1])) buy(world, 1);
  else if (panelBtnHit(x, y, FORGE_BTN_Y[2])) buy(world, 2);
}

function placePill(world: World): { x: number; y: number } {
  const ang = num(world.vars.ang);
  return {
    x: CFG.bodyX + Math.cos(ang) * CFG.orbitR,
    y: CFG.dantianY + Math.sin(ang) * CFG.orbitR,
  };
}

function field(world: World): Module {
  const rng = () => world.rng('qi');
  return {
    name: 'jianxiu',
    setup: (w) => {
      w.entities.define('pos', { x: 'number', y: 'number' });
      w.entities.define('vel', { vx: 'number', vy: 'number' });
      w.entities.define('mote', { el: 'number', freq: 'number', phase: 'number', locked: 'number', base: 'number', pull: 'number', carry: 'number', worth: 'number', px: 'number', py: 'number', stretch: 'number', follow: 'number' });
      w.entities.define('glow', { t: 'number', r: 'number' });
      w.entities.define('foe', { kind: 'number', hit: 'number' });
      w.events.on('pointer', (e) => {
        if (e.data.phase !== 'down') return;
        const x = num(e.data.x);
        const y = num(e.data.y);
        if (exitClick(w, x, y)) return;
        if (intentClick(w, x, y)) return;
        if (String(w.vars.panel) !== '' && closeHit(x, y)) {
          w.vars.panel = '';
          persist(w);
          return;
        }
        if (entryClick(w, x, y)) return;
        if (String(w.vars.panel) !== '') {
          // 全屏面板打开时，不落到切关/炼体/渡劫热区
        } else {
          if (tribClick(w, x, y)) return;
          if (trainClick(w, x, y)) return;
          if (stageClick(w, x, y)) return;
        }
        const panel = String(w.vars.panel);
        if (panel === 'nurture' || panel === 'forge') nurtureClick(w, x, y);
        else if (panel === 'core') coreClick(w, x, y);
        else if (panel === 'fate' || panel === 'talent') talentClick(w, x, y);
        else if (panel === 'dharma') dharmaClick(w, x, y);
        else if (panel === 'talisman') {
          if (closeHit(x, y)) {
            w.vars.panel = '';
            persist(w);
          }
        }
        else playClick(w, x, y);
      });
      w.update((world, dt) => {
        tickCharScale(world, dt);
        tickCompanion(world, dt);
        const panel = String(world.vars.panel);
        if (panel === 'forge' || panel === 'nurture' || panel === 'core' || panel === 'fate' || panel === 'talent' || panel === 'dharma' || panel === 'talisman') return;
        tickHud(world, dt);
        tickIntent(world, dt);
        if (!inTrib(world)) tickFoes(world, dt, rng());
        tickBody(world, dt);
        world.vars.boom = Math.max(0, num(world.vars.boom) - dt);
        world.vars.sPhase = wrap(num(world.vars.sPhase) + CFG.beat * dt);
        const beat = CFG.beat;
        const sp = num(world.vars.sPhase);
        if (num(world.vars.filled) === 0) {
          world.vars.filled = 1;
          for (let i = 0; i < CFG.cap; i++) spawn(world, rng());
        }
        let acc = num(world.vars.acc) + 6 * dt;
        while (acc >= 1) {
          acc -= 1;
          spawn(world, rng());
        }
        world.vars.acc = acc;

        for (const id of world.entities.query('mote')) {
          const p = world.entities.get(id, 'pos');
          const v = world.entities.get(id, 'vel');
          const m = world.entities.get(id, 'mote');
          if (!p || !v || !m) continue;
          if (num(m.locked) === 1 || num(m.carry) === 1) {
            m.freq = beat;
            m.phase = sp;
          } else m.phase = wrap(num(m.phase) + num(m.freq, 1) * dt);
          m.px = p.x;
          m.py = p.y;
          if (num(m.pull) === 1) {
            const dx = CFG.bodyX - num(p.x);
            const dy = CFG.dantianY - num(p.y);
            const dist = Math.hypot(dx, dy);
            const ease = 1 - Math.min(dist, 150) / 150;
            const speed = 40 + 65 * ease + 198 * ease * ease;
            if (dist <= speed * dt + 7) {
              glowAt(world, CFG.bodyX, CFG.dantianY);
              world.vars.cult = num(world.vars.cult) + num(m.worth);
              world.entities.destroy(id);
            } else {
              p.x = num(p.x) + (dx / dist) * speed * dt;
              p.y = num(p.y) + (dy / dist) * speed * dt;
            }
            continue;
          }
          if (num(m.carry) === 1) {
            m.stretch = Math.min(22, num(m.stretch, 2.2) + 16 * dt);
            const outbound = String(world.vars.mode) === 'up';
            const tx = outbound ? num(world.vars.px) : CFG.targetX;
            const ty = outbound ? num(world.vars.py) : 108;
            const dx = tx - num(p.x);
            const dy = ty - num(p.y);
            const dist = Math.hypot(dx, dy) || 1;
            const pull = Math.min(2800, 42000 / (dist + 14));
            v.vx = num(v.vx) + (dx / dist) * pull * dt;
            v.vy = num(v.vy) + (dy / dist) * pull * dt;
            const spd = Math.hypot(num(v.vx), num(v.vy));
            if (spd > 210) {
              v.vx = num(v.vx) / spd * 210;
              v.vy = num(v.vy) / spd * 210;
            }
            p.x = num(p.x) + num(v.vx) * dt;
            p.y = num(p.y) + num(v.vy) * dt;
            if (inTrib(world) && hitsEnemy(world, num(p.x), num(p.y))) {
              const ix = findBlockAt(world, num(p.x), num(p.y));
              if (ix >= 0) {
                if (crackBlocks(world, ix, 1, num(p.x), num(p.y)) > 0) gainIntent(world);
              }
              glowAt(world, num(p.x), num(p.y));
              world.entities.destroy(id);
            } else if (!inTrib(world)) {
              const hid = hitsFoe(world, num(p.x), num(p.y));
              if (hid >= 0) {
                glowAt(world, num(p.x), num(p.y));
                const f = world.entities.get(hid, 'foe');
                if (f) f.hit = 0.16;
                else world.entities.destroy(hid);
                world.entities.destroy(id);
              }
            }
            continue;
          }
          v.vx = clamp(num(v.vx) + rng().range(-30, 30) * dt, -28, 28);
          v.vy = clamp(num(v.vy) + rng().range(-30, 30) * dt, -28, 28);
          const x = num(p.x) + num(v.vx) * dt;
          const y = num(p.y) + num(v.vy) * dt;
          if (x < 6 || x > CFG.w - 6) v.vx = -num(v.vx);
          if (y < CFG.fieldT || y > CFG.fieldB) v.vy = -num(v.vy);
          p.x = clamp(x, 6, CFG.w - 6);
          p.y = clamp(y, CFG.fieldT, CFG.fieldB);
        }

        for (const id of world.entities.query('glow')) {
          const g = world.entities.get(id, 'glow');
          if (!g) continue;
          g.t = num(g.t) - dt;
          g.r = num(g.r, 4) + 36 * dt;
          if (num(g.t) <= 0) world.entities.destroy(id);
        }

        const mode = String(world.vars.mode);
        let px = num(world.vars.px);
        let py = num(world.vars.py);
        const tribNow = inTrib(world);
        if (mode === 'orbit') {
          world.vars.ang = num(world.vars.ang) + CFG.orbitW * dt;
          const slot = placePill(world);
          px = slot.x;
          py = slot.y;
          const cool = num(world.vars.cool) - dt;
          world.vars.cool = cool;
          if (cool <= 0) {
            if (tribNow || nearestFoe(world, px, py) >= 0) world.vars.mode = 'up';
            else world.vars.cool = 0.45;
          }
        } else {
          const back = mode === 'back';
          const slot = placePill(world);
          let tx = slot.x;
          let ty = slot.y;
          let foeId = -1;
          if (!back) {
            if (tribNow) {
              tx = CFG.targetX;
              ty = CFG.targetY;
            } else {
              foeId = nearestFoe(world, px, py);
              if (foeId < 0) {
                world.vars.mode = 'back';
              } else {
                const fp = world.entities.get(foeId, 'pos');
                if (fp) {
                  tx = num(fp.x);
                  ty = num(fp.y);
                }
              }
            }
          }
          const dx = tx - px;
          const dy = ty - py;
          const dist = Math.hypot(dx, dy);
          const step = CFG.fly * dt;
          if (dist <= step) {
            px = tx;
            py = ty;
            if (back || String(world.vars.mode) === 'back') {
              world.vars.mode = 'orbit';
              world.vars.cool = CFG.interval;
              refill(world);
            } else if (tribNow) strike(world);
            else strikeFoe(world, foeId);
          } else {
            px += (dx / dist) * step;
            py += (dy / dist) * step;
            if (!back && tribNow && findBlockAt(world, px, py) >= 0) {
              world.vars.px = px;
              world.vars.py = py;
              strike(world);
            } else if (!back && !tribNow) {
              const hid = hitsFoe(world, px, py);
              if (hid >= 0) {
                world.vars.px = px;
                world.vars.py = py;
                strikeFoe(world, hid);
              }
            }
          }
        }
        world.vars.px = px;
        world.vars.py = py;

        if (String(world.vars.mode) === 'up') {
        const reach = rangeOf(world);
        const near: { id: EntityId; d: number; el: number; phase: number; locked: number }[] = [];
        for (const id of world.entities.query('mote')) {
          const p = world.entities.get(id, 'pos');
          const m = world.entities.get(id, 'mote');
          if (!p || !m || num(m.locked) === 1) continue;
          const dx = num(p.x) - px;
          const dy = num(p.y) - py;
          const d = dx * dx + dy * dy;
          if (d <= reach * reach) near.push({ id, d, el: num(m.el), phase: num(m.phase), locked: 0 });
        }
        near.sort((a, b) => a.d - b.d);
        let pw = num(world.vars.pw);
        let turn = false;
        const lad = ladderOf(world);
        for (const mote of near) {
          if (gap(mote.phase, sp) > CFG.sync) continue;
          const cost = (COST[mote.el] ?? 1) - affinity(world, mote.el) - (lad[mote.el] ?? 0);
          if (pw < cost) {
            turn = true;
            continue;
          }
          const m = world.entities.get(mote.id, 'mote');
          if (!m) continue;
          pw -= cost;
          m.locked = 1;
          m.carry = 1;
          m.stretch = 2.2;
          m.freq = beat;
          m.phase = sp;
          world.vars.bag = num(world.vars.bag) + 1;
          imprint(world, mote.el);
          if (pw <= 0 && cost > 0) turn = true;
        }
        world.vars.pw = pw;
        if (turn) world.vars.mode = 'back';
        }
        knot(world, px, py);
        corePulse(world, dt);
      });
    },
  };
}

function knot(world: World, px: number, py: number): void {
  const mode = String(world.vars.mode);
  const moving = mode === 'up' || mode === 'back';
  if (num(world.vars.sing) !== 1) {
    const spot = cluster(world);
    if (!spot) return;
    world.vars.sing = 1;
    world.vars.singX = spot.x;
    world.vars.singY = spot.y;
    const dx = px - spot.x;
    const dy = py - spot.y;
    world.vars.singWait = dx * dx + dy * dy <= CFG.singHit * CFG.singHit ? 1 : 0;
    return;
  }
  const sx = num(world.vars.singX);
  const sy = num(world.vars.singY);
  const dx = px - sx;
  const dy = py - sy;
  const inside = dx * dx + dy * dy <= CFG.singHit * CFG.singHit;
  if (num(world.vars.singWait) === 1) {
    if (!inside) world.vars.singWait = 0;
    return;
  }
  if (!moving || !inside) return;
  const r2 = CFG.singR * CFG.singR;
  let n = 0;
  for (const id of world.entities.query('mote')) {
    const p = world.entities.get(id, 'pos');
    const m = world.entities.get(id, 'mote');
    if (!p || !m || num(m.locked) !== 1 || num(m.carry) === 1) continue;
    const ex = num(p.x) - sx;
    const ey = num(p.y) - sy;
    if (ex * ex + ey * ey > r2) continue;
    m.locked = 0;
    m.freq = num(m.base, num(m.freq));
    n += 1;
  }
  world.vars.bag = Math.max(0, num(world.vars.bag) - n);
  world.vars.sing = 0;
  world.vars.singWait = 0;
}

function cluster(world: World): { x: number; y: number } | undefined {
  const pts: { x: number; y: number }[] = [];
  for (const id of world.entities.query('mote')) {
    const p = world.entities.get(id, 'pos');
    const m = world.entities.get(id, 'mote');
    if (!p || !m || num(m.locked) !== 1 || num(m.carry) === 1) continue;
    pts.push({ x: num(p.x), y: num(p.y) });
  }
  if (pts.length < CFG.singN) return undefined;
  const r2 = CFG.singR * CFG.singR;
  let best: { x: number; y: number }[] | undefined;
  for (const a of pts) {
    const group = pts.filter((b) => {
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      return dx * dx + dy * dy <= r2;
    });
    if (group.length < CFG.singN) continue;
    if (!best || group.length > best.length) best = group;
  }
  if (!best) return undefined;
  let x = 0;
  let y = 0;
  for (const p of best) {
    x += p.x;
    y += p.y;
  }
  return { x: x / best.length, y: y / best.length };
}

function glowAt(world: World, x: number, y: number): void {
  world.entities.create({ pos: { x, y }, glow: { t: 0.28, r: 5 } });
}

function corePulse(world: World, dt: number): void {
  let left = num(world.vars.pulse);
  if (left <= 0) {
    const t = num(world.vars.coreT, CFG.coreEvery) - dt;
    world.vars.pulseR = 0;
    if (t > 0) {
      world.vars.coreT = t;
      return;
    }
    left = CFG.coreSpan;
  }
  const prev = num(world.vars.pulseR);
  left = Math.max(0, left - dt);
  const t = 1 - left / CFG.coreSpan;
  const grown = t * t * coreRadiusOf(world);
  world.vars.pulse = left;
  world.vars.pulseR = left > 0 ? grown : 0;
  const eff = coreEffOf(world);
  for (const id of world.entities.query('mote')) {
    const p = world.entities.get(id, 'pos');
    const m = world.entities.get(id, 'mote');
    if (!p || !m || num(m.pull) === 1 || num(m.carry) === 1) continue;
    const dx = num(p.x) - CFG.bodyX;
    const dy = num(p.y) - CFG.dantianY;
    const dist = Math.hypot(dx, dy);
    if (dist > prev && dist <= grown) {
      m.pull = 1;
      m.worth = eff;
      m.px = p.x;
      m.py = p.y;
    }
  }
  if (left <= 0) world.vars.coreT = CFG.coreEvery;
}

function strike(world: World): void {
  const bag = num(world.vars.bag);
  world.vars.bag = 0;
  world.vars.boom = 0.35;
  world.vars.mode = 'back';
  if (bag <= 0) {
    world.vars.hit = 0;
    return;
  }
  const press = Math.max(1, num(world.vars.press, 1));
  const factor = Math.max(0.4, 1 - crackCount(cellsOf(world)) * 0.025);
  const chance = press <= 1 ? 0 : ((press - 1) / press) * factor;
  const pierce = world.rng('pierce').chance(chance);
  const want = pierce ? press : 1;
  const i0 = nearestSolid(world, num(world.vars.px), num(world.vars.py));
  if (i0 < 0) {
    world.vars.hit = 0;
    return;
  }
  const have = solidCount(world);
  const n = Math.min(have, want);
  world.vars.hit = crackBlocks(world, i0, n, num(world.vars.px), num(world.vars.py));
  if (num(world.vars.hit) > 0) gainIntent(world);
}

function hitsEnemy(world: World, x: number, y: number): boolean {
  return findBlockAt(world, x, y) >= 0;
}

function spawn(world: World, rng: { next(): number; range(a: number, b: number): number }): void {
  if (world.entities.query('mote').length >= CFG.cap) return;
  const roll = rng.next();
  const el = roll < 0.22 ? 0 : roll < 0.44 ? 1 : roll < 0.66 ? 2 : roll < 0.84 ? 3 : 4;
  const x = rng.range(10, CFG.w - 10);
  const y = rng.range(CFG.fieldT, CFG.fieldB);
  const dir = rng.range(0, Math.PI * 2);
  const spd = rng.range(8, 22);
  const freq = rng.range(0.2, 1.6);
  world.entities.create({
    pos: { x, y },
    vel: { vx: Math.cos(dir) * spd, vy: Math.sin(dir) * spd },
    mote: { el, freq, phase: rng.next(), locked: 0, base: freq },
  });
}

export function createGame(): { world: World } {
  const world = createWorld({ seed: 11, cfg: { ...CFG } });
  world.use(field(world));
  world.setFlow({ initial: 'play', states: { play: { enter: restore } } });
  world.view = (w) => scene(w);
  return { world };
}


function swordAngle(world: World, px: number, py: number): number {
  const mode = String(world.vars.mode);
  if (mode === 'up') return Math.atan2(CFG.targetY - py, CFG.targetX - px);
  if (mode === 'back') return Math.atan2(CFG.dantianY - py, CFG.bodyX - px);
  const ang = num(world.vars.ang);
  return Math.atan2(Math.cos(ang), -Math.sin(ang));
}

export function scene(world: World): DrawItem[] {
  const px = num(world.vars.px, CFG.bodyX + CFG.orbitR);
  const py = num(world.vars.py, CFG.dantianY);
  const sp = num(world.vars.sPhase);
  const swordFlash = flash(sp);
  const items: DrawItem[] = [
    { id: 0, kind: 'rect', layer: -20, x: CFG.w / 2, y: CFG.h / 2, w: CFG.w, h: CFG.h, fill: '#0a0d18' },
    { id: 0, kind: 'sprite', layer: -18, x: CFG.w / 2, y: 188, w: 320, h: 80, asset: 'bg-cloud', alpha: 0.42 },
    { id: 0, kind: 'sprite', layer: -17, x: 70, y: 250, w: 80, h: 52, asset: 'bg-mist', alpha: 0.5 },
    { id: 0, kind: 'sprite', layer: -17, x: 250, y: 230, w: 90, h: 56, asset: 'bg-mist', alpha: 0.4, flip: 'x' },
    { id: 0, kind: 'sprite', layer: -16, x: CFG.w / 2, y: 400, w: 320, h: 52, asset: 'bg-mountain', alpha: 0.9 },
  ];
  if (inTrib(world) && String(world.vars.panel) === '') {
    items.push(
      { id: 0, kind: 'rect', layer: 20, x: EXIT_X, y: EXIT_Y, w: 48, h: 20, fill: INK_BTN, r: 4 },
      { id: 0, kind: 'rect', layer: 20, x: EXIT_X, y: EXIT_Y, w: 48, h: 20, stroke: INK_BTN_LINE, r: 4 },
      { id: 0, kind: 'text', layer: 21, x: EXIT_X, y: EXIT_Y, text: '退出', size: 11, fill: INK_TEXT },
    );
    const ready = intentReady(world);
    const on = intentActive(world);
    const fillAmt = on ? clamp(num(world.vars.intentT) / INTENT_SPAN, 0, 1) : intentChargeOf(world) / INTENT_NEED;
    const stroke = ready || on ? INK_TEXT : INK_STROKE;
    const label = on ? '剑意' : '剑意';
    items.push(
      { id: 0, kind: 'rect', layer: 20, x: INTENT_X, y: INTENT_Y, w: INTENT_W, h: INTENT_H, fill: INK_BTN, r: 4 },
      { id: 0, kind: 'rect', layer: 21, x: INTENT_X - INTENT_W / 2 + (INTENT_W * fillAmt) / 2, y: INTENT_Y, w: Math.max(0, INTENT_W * fillAmt), h: INTENT_H, fill: on || ready ? '#5a5a5a' : '#2a2a2a', r: 4 },
      { id: 0, kind: 'rect', layer: 21, x: INTENT_X, y: INTENT_Y, w: INTENT_W, h: INTENT_H, stroke, r: 4 },
      { id: 0, kind: 'text', layer: 22, x: INTENT_X, y: INTENT_Y, text: label, size: 11, fill: ready || on ? INK_TEXT : INK_MUTED },
    );
  }
  items.push(
    { id: 0, kind: 'text', layer: 20, x: STAGE_PREV_X, y: STAGE_BTN_Y, text: '‹', size: 16, fill: INK_MUTED },
    { id: 0, kind: 'text', layer: 20, x: STAGE_NEXT_X, y: STAGE_BTN_Y, text: '›', size: 16, fill: INK_MUTED },
  );
  const remain = solidCount(world);
  const n0 = bodyN0(world);
  const pct = n0 > 0 ? Math.floor((100 * remain) / n0) : 0;
  if (inTrib(world)) {
    items.push({ id: 0, kind: 'text', layer: 20, x: CFG.w / 2, y: 18, text: `${enemyTitle(world)}  ${pct}%`, size: 11, fill: INK_TEXT });
  } else {
    items.push({ id: 0, kind: 'text', layer: 20, x: CFG.w / 2, y: 18, text: `第${stageIndexOf(num(world.vars.stage)) + 1}劫 · 待机`, size: 11, fill: INK_MUTED });
  }
  const st = blockStOf(world);
  const els = blockElOf(world);
  const ts = blockTOf(world);
  const stg = stageDef(world);
  const dharmaFlicker = 0.825 + 0.125 * Math.sin(world.time.now() * 1.35);
  const evs = viewScale(world);
  const evy = viewY(world);
  if (inTrib(world)) {
    items.push({ id: 0, kind: 'sprite', layer: 6, x: VIEW_X, y: evy, w: stg.dw * evs, h: stg.dh * evs, asset: stg.asset, alpha: dharmaFlicker });
  }
  const cells = bodyCells(world);
  const span = cellSpan(world);
  const revealing = num(world.vars.revealT) > 0 && inTrib(world);
  if (inTrib(world)) for (let i = 0; i < cells.length; i++) {
    if (st[i] <= 0) continue;
    const c = cellAt(world, cells[i]);
    const el = clamp(els[i] ?? 0, 0, 4);
    const fill = COLORS[el];
    if (st[i] === 2) {
      const k = clamp(num(ts[i]) / CRACK_SPAN, 0, 1);
      const s = span * (0.72 + 0.38 * k);
      items.push({ id: 0, kind: 'rect', layer: 9, x: c.x, y: c.y, w: s + 6, h: s + 6, fill: '#fff4c4', alpha: 0.4 + 0.35 * k });
      items.push({ id: 0, kind: 'rect', layer: 9, x: c.x, y: c.y, w: s + 2, h: s + 2, fill, alpha: 0.88 + 0.1 * k });
      items.push({ id: 0, kind: 'rect', layer: 9, x: c.x, y: c.y, w: s, h: s, fill, alpha: 0.95 });
      items.push({ id: 0, kind: 'rect', layer: 9, x: c.x, y: c.y, w: s, h: s, stroke: '#f7fbff', alpha: 1 });
      items.push({ id: 0, kind: 'line', layer: 10, x: c.x - s * 0.32, y: c.y - s * 0.28, x2: c.x + s * 0.32, y2: c.y + s * 0.28, stroke: '#fffef8', w: 2, alpha: 0.95 });
      items.push({ id: 0, kind: 'line', layer: 10, x: c.x + s * 0.32, y: c.y - s * 0.28, x2: c.x - s * 0.32, y2: c.y + s * 0.28, stroke: '#fffef8', w: 2, alpha: 0.95 });
    } else if (revealing && st[i] === 1) {
      const s = Math.max(1, span - 1);
      items.push({ id: 0, kind: 'rect', layer: 7, x: c.x, y: c.y, w: s, h: s, fill, alpha: SOLID_FILL_A });
      items.push({ id: 0, kind: 'rect', layer: 7, x: c.x, y: c.y, w: s, h: s, stroke: fill, alpha: SOLID_EDGE_A });
    }
  }
  if (inTrib(world) && num(world.vars.boom) > 0) {
    const k = num(world.vars.boom) / 0.35;
    items.push(
      { id: 0, kind: 'sprite', layer: 8, x: CFG.targetX, y: CFG.targetY, w: 72, h: 50, asset: 'dharma', alpha: k },
      { id: 0, kind: 'sprite', layer: 9, x: CFG.targetX + 10, y: CFG.targetY - 8, w: 22, h: 22, asset: 'spark', alpha: k },
      { id: 0, kind: 'text', layer: 11, x: CFG.targetX, y: CFG.targetY + 36, text: `-${Math.floor(num(world.vars.hit))}`, size: 14, fill: INK_TEXT, alpha: k },
    );
  }
  const mode = String(world.vars.mode);
  for (const id of world.entities.query('mote')) {
    const p = world.entities.get(id, 'pos');
    const m = world.entities.get(id, 'mote');
    if (!p || !m) continue;
    const el = clamp(num(m.el), 0, 4);
    const on = num(m.locked) === 1 || num(m.carry) === 1 || num(m.pull) === 1;
    const k = flash(num(m.phase));
    if (num(m.pull) === 1) {
      const dx = num(p.x) - num(m.px);
      const dy = num(p.y) - num(m.py);
      const moving = Math.hypot(dx, dy);
      const ang = moving > 0.2 ? Math.atan2(dy, dx) : Math.atan2(CFG.dantianY - num(p.y), CFG.bodyX - num(p.x));
      const ux = Math.cos(ang);
      const uy = Math.sin(ang);
      const dist = Math.hypot(CFG.bodyX - num(p.x), CFG.dantianY - num(p.y));
      const haste = 1 - Math.min(dist, 150) / 150;
      const len = 3.6 + haste * 9 + Math.min(moving, 8);
      const girth = Math.max(0.35, (1.05 + k * 1.15) * (1 - 0.5 * haste));
      const steps = 7;
      items.push({ id: 0, kind: 'line', layer: 10, x: num(p.x) - ux * len * 0.5, y: num(p.y) - uy * len * 0.5, x2: num(p.x) + ux * len * 0.5, y2: num(p.y) + uy * len * 0.5, stroke: COLORS[el], w: 1, alpha: 0.45 });
      for (let s = 0; s < steps; s++) {
        const t = s / (steps - 1);
        const along = (t - 0.5) * len;
        const r = Math.max(0.3, girth * Math.sin(t * Math.PI));
        items.push({ id: 0, kind: 'circle', layer: 11, x: num(p.x) + ux * along, y: num(p.y) + uy * along, r, fill: COLORS[el], alpha: 0.4 + k * 0.55 });
      }
    } else if (num(m.carry) === 1) {
      const len = num(m.stretch, 2.2);
      const mx = num(p.x) - num(m.px);
      const my = num(p.y) - num(m.py);
      const ang = Math.hypot(mx, my) > 0.2 ? Math.atan2(my, mx) : Math.atan2(CFG.targetY - num(p.y), CFG.targetX - num(p.x));
      const ux = Math.cos(ang);
      const uy = Math.sin(ang);
      const steps = 7;
      for (let s = 0; s < steps; s++) {
        const t = s / (steps - 1);
        const along = (t - 0.5) * len;
        const girth = Math.sin(t * Math.PI) * (1.15 + k * 0.7);
        items.push({ id: 0, kind: 'circle', layer: 3, x: num(p.x) + ux * along, y: num(p.y) + uy * along, r: Math.max(0.35, girth), fill: LOCKED, alpha: 0.35 + k * 0.55 });
      }
    } else {
      items.push({ id, kind: 'circle', layer: 3, x: num(p.x), y: num(p.y), r: 1.15 + k * 1.7, fill: on ? '#f0c14a' : COLORS[el], alpha: 0.25 + k * 0.75 });
    }
  }

  for (const id of world.entities.query('foe')) {
    const p = world.entities.get(id, 'pos');
    const f = world.entities.get(id, 'foe');
    if (!p || !f) continue;
    const kind = clamp(Math.floor(num(f.kind)), 0, FOE_ASSETS.length - 1);
    const hurt = num(f.hit) > 0;
    const s = hurt ? 0.72 : 1;
    items.push({
      id,
      kind: 'sprite',
      layer: 6,
      x: num(p.x),
      y: num(p.y),
      w: 36 * s,
      h: 36 * s,
      asset: FOE_ASSETS[kind],
      alpha: hurt ? 0.5 : 0.96,
    });
  }
  const cs = charMul(world);
  const ck = companionK(world);
  const cPick = Math.floor(num(world.vars.compPick, -1));
  if (ck > 0.001 && cPick >= 0 && cPick < STAGES.length) {
    const behind = STAGES[cPick];
    const dm = dharmaMulOf(num(world.vars.compLv, 1) || 1);
    const sk = DHARMA_FADE_SCALE0 + (1 - DHARMA_FADE_SCALE0) * ck;
    items.push({
      id: 0,
      kind: 'sprite',
      layer: 2,
      x: CFG.bodyX,
      y: CFG.dantianY - 8,
      w: DHARMA_W0 * dm * sk,
      h: DHARMA_H0 * dm * sk,
      asset: behind.asset,
      alpha: DHARMA_ALPHA * ck,
    });
  }
  items.push(
    { id: 0, kind: 'sprite', layer: 4, x: charAt(CFG.bodyX, CFG.dantianY + 7, cs).x, y: charAt(CFG.bodyX, CFG.dantianY + 7, cs).y, w: 108 * cs, h: 106 * cs, asset: 'cultivator' },
    { id: 0, kind: 'sprite', layer: 5, x: CFG.bodyX, y: CFG.dantianY, w: 58 * charMul(world), h: 58 * charMul(world), asset: 'ring', alpha: 0.85, rot: sp * 0.35 },
    { id: 0, kind: 'sprite', layer: 12, x: CFG.bodyX, y: CFG.dantianY, w: (20 + swordFlash * 3) * charMul(world), h: (20 + swordFlash * 3) * charMul(world), asset: 'vortex', alpha: 0.75 + swordFlash * 0.25, rot: -sp * 1.2 },
    { id: 0, kind: 'sprite', layer: 13, x: px, y: py, w: 10, h: 10, asset: 'pill', rot: sp * 0.7, alpha: 0.7 + swordFlash * 0.3 },
  );
  if (mode === 'up' || mode === 'back') {
    items.push({ id: 0, kind: 'sprite', layer: 12, x: px, y: py, w: 11 + swordFlash * 3.5, h: 11 + swordFlash * 3.5, asset: 'spark', alpha: 0.4 + swordFlash * 0.45 });
  }
  if (intentActive(world)) {
    items.push({ id: 0, kind: 'circle', layer: 5, x: px, y: py, r: rangeOf(world), stroke: 'rgba(120,220,210,0.55)' });
  }
  for (const id of world.entities.query('glow')) {
    const p = world.entities.get(id, 'pos');
    const g = world.entities.get(id, 'glow');
    if (!p || !g) continue;
    items.push({ id: 0, kind: 'circle', layer: 16, x: num(p.x), y: num(p.y), r: num(g.r, 6), fill: '#fff4c4', alpha: Math.max(0, num(g.t) / 0.28) });
  }
  if (num(world.vars.pulse) > 0) {
    const pr = num(world.vars.pulseR);
    items.push({ id: 0, kind: 'sprite', layer: 6, x: CFG.bodyX, y: CFG.dantianY, w: pr * 2, h: pr * 2, asset: 'ring', alpha: 0.25 + num(world.vars.pulse) });
  }
  if (num(world.vars.sing) === 1) {
    const sx = num(world.vars.singX);
    const sy = num(world.vars.singY);
    const wobble = flash(sp * 5);
    items.push(
      { id: 0, kind: 'circle', layer: 14, x: sx, y: sy, r: 7 + wobble * 5, stroke: '#f2f2f2', alpha: 0.9 },
      { id: 0, kind: 'circle', layer: 14, x: sx, y: sy, r: 2.2, fill: '#07080c' },
      { id: 0, kind: 'text', layer: 15, x: sx, y: sy - 16, text: '奇点', size: 11, fill: '#f2f2f2' },
    );
  }

  const realm = tribProg(world);
  const kHud = hudK(world);
  const barW = 132;
  const realmLabelY = CFG.dantianY + REALM_LABEL_DY;
  const realmBarY = CFG.dantianY + REALM_BAR_DY;
  const ready = canTrib(world) && !inTrib(world);
  items.push({ id: 0, kind: 'text', layer: 21, x: CFG.bodyX, y: CFG.dantianY + 22, text: '炼体', size: 9, fill: INK_MUTED });
  if (!inTrib(world)) {
    if (ready) {
      items.push(
        { id: 0, kind: 'rect', layer: 20, x: CFG.bodyX, y: realmBarY, w: 168, h: 28, fill: INK_BTN, r: 6 },
        { id: 0, kind: 'rect', layer: 21, x: CFG.bodyX, y: realmBarY, w: 168, h: 28, stroke: INK_BTN_LINE, r: 6 },
        { id: 0, kind: 'text', layer: 21, x: CFG.bodyX, y: realmBarY, text: '渡劫', size: 14, fill: INK_TEXT },
      );
    } else {
      items.push(
        { id: 0, kind: 'text', layer: 20, x: CFG.bodyX, y: realmLabelY, text: realm.label, size: 11, fill: INK_MUTED },
        { id: 0, kind: 'rect', layer: 20, x: CFG.bodyX, y: realmBarY, w: barW, h: 6, fill: '#1a1a1a', r: 3 },
        { id: 0, kind: 'rect', layer: 21, x: CFG.bodyX - barW / 2 + (barW * realm.pct / 100) / 2, y: realmBarY, w: Math.max(0, barW * realm.pct / 100), h: 6, fill: '#c8c8c8', r: 3 },
        { id: 0, kind: 'text', layer: 21, x: CFG.bodyX + barW / 2 + 22, y: realmBarY, text: `${Math.floor(realm.pct)}%`, size: 10, fill: INK_HINT },
      );
    }
  }
  const open = String(world.vars.panel);
  if (open === 'nurture' || open === 'forge') items.push(...nurturePage(world));
  if (open === 'core') items.push(...corePage(world));
  if (open === 'fate' || open === 'talent') items.push(...talentPage(world));
  if (open === 'dharma') items.push(...dharmaPage(world));
  if (open === 'talisman') items.push(...talismanPage());
  for (let i = 0; i < ENTRIES.length; i++) {
    const e = ENTRIES[i];
    const p = entryPos(e, kHud);
    const on = !e.disabled && (open === e.id || (e.id === 'nurture' && open === 'forge') || (e.id === 'fate' && (open === 'talent' || open === 'core')));
    const lift = on && kHud < 0.2 ? TAB_LIFT : 0;
    const ix = p.x;
    const iy = p.iconY - lift;
    const ly = p.labelY - lift;
    const long = e.name.length > 3;
    const dim = e.disabled ? TAB_CORE_PLACEHOLDER_ALPHA : 1;
    if (on) {
      items.push({ id: 0, kind: 'rect', layer: 39, x: ix, y: iy + 10, w: long ? 70 : 52, h: 56, fill: '#141414', r: 6 });
    }
    items.push(
      { id: 0, kind: 'rect', layer: 40, x: ix, y: iy, w: 44, h: 40, fill: on ? '#1a1a1a' : '#101010', r: 6, alpha: dim },
      { id: 0, kind: 'rect', layer: 40, x: ix, y: iy, w: 44, h: 40, stroke: on ? INK_BTN_LINE : INK_STROKE, r: 6, alpha: dim },
      { id: 0, kind: 'rect', layer: 40, x: ix, y: iy, w: 28, h: 28, fill: INK_PLAQUE, r: 4, alpha: dim },
      { id: 0, kind: 'sprite', layer: 41, x: ix, y: iy, w: 26, h: 26, asset: e.asset, alpha: dim },
    );
    if (on) {
      items.push({ id: 0, kind: 'text', layer: 41, x: ix, y: ly, text: e.name, size: long ? 10 : 11, fill: INK_TEXT });
    }
  }
  return items;
}

function dharmaCell(i: number): { x: number; y: number } {
  const col = i % 5;
  const row = Math.floor(i / 5);
  return { x: 36 + col * 62, y: 118 + row * 118 };
}

function dharmaClick(world: World, x: number, y: number): void {
  if (closeHit(x, y)) {
    world.vars.panel = '';
    persist(world);
    return;
  }
  const cap = capturedOf(world);
  for (let i = 0; i < 10; i++) {
    const c = dharmaCell(i);
    if (Math.abs(x - c.x) <= 28 && Math.abs(y - c.y) <= 46 && cap[i] === 1) {
      world.vars.picked = i;
      refill(world);
      persist(world);
      return;
    }
  }
}

function dharmaPage(world: World): DrawItem[] {
  const cap = capturedOf(world);
  const pick = pickedOf(world);
  const items: DrawItem[] = [
    ...panelChrome('法相'),
    { id: 0, kind: 'text', layer: 31, x: CFG.w / 2, y: 52, text: '击败后收服。选中后，第5劫起在渡劫缩小完成后现身。体型随等级。', size: DESC_SIZE, fill: HINT_FILL },
  ];
  for (let i = 0; i < 10; i++) {
    const c = dharmaCell(i);
    const owned = cap[i] === 1;
    const on = pick === i;
    const stg = STAGES[i];
    const lv = dharmaLvOf(world, i);
    const stroke = on ? INK_TEXT : owned ? INK_BTN_LINE : INK_STROKE;
    const fill = on ? '#1a1a1a' : owned ? INK_CARD : '#0a0a0a';
    items.push(
      { id: 0, kind: 'rect', layer: 31, x: c.x, y: c.y, w: 56, h: 90, fill, r: 5 },
      { id: 0, kind: 'rect', layer: 31, x: c.x, y: c.y, w: 56, h: 90, stroke, r: 5 },
      { id: 0, kind: 'sprite', layer: 32, x: c.x, y: c.y - 12, w: 40, h: 48, asset: stg.asset, alpha: owned ? 1 : 0.22 },
      { id: 0, kind: 'text', layer: 33, x: c.x, y: c.y + 22, text: stg.name.replace('法相', ''), size: 11, fill: owned ? INK_TEXT : INK_HINT },
      { id: 0, kind: 'text', layer: 33, x: c.x, y: c.y + 34, text: on ? '选中' : owned ? '已收服' : '未收服', size: 9, fill: on ? INK_TEXT : owned ? INK_MUTED : INK_HINT },
    );
    if (owned && lv > 0) {
      items.push({ id: 0, kind: 'text', layer: 33, x: c.x, y: c.y + 44, text: lvLabel(lv, true), size: 9, fill: INK_MUTED });
    }
  }
  if (pick >= 0) {
    items.push({ id: 0, kind: 'text', layer: 33, x: CFG.w / 2, y: 420, text: `当前加成：${DHARMA_BLESS[pick].text}`, size: 13, fill: INK_MUTED });
  } else {
    items.push({ id: 0, kind: 'text', layer: 33, x: CFG.w / 2, y: 420, text: '尚未选中法相', size: 12, fill: HINT_FILL });
  }
  return items;
}

function forgePage(world: World): DrawItem[] {
  const pw = num(world.vars.pw, CFG.power0);
  const pwMax = num(world.vars.pwMax, CFG.power0);
  const reach = num(world.vars.range, CFG.range0);
  const press = num(world.vars.press, 1);
  const lvPw = Math.max(0, Math.floor((pwMax - CFG.power0) / 10));
  const lvRange = Math.max(0, Math.floor(reach - CFG.range0));
  const lvPress = Math.max(0, Math.floor(press - 1));
  const accent = '#7ee7ff';
  const items: DrawItem[] = [];
  items.push(...upgradeRow(FORGE_BTN_Y[0], '力量', `${(pw / 10).toFixed(1)}`, '同化附近灵气时消耗，耗尽则飞回。', accent, true, 'power', lvLabel(lvPw)));
  items.push(...upgradeRow(FORGE_BTN_Y[1], '范围', `${reach}`, '剑丸飞行时，可同化周围灵气的距离。', accent, true, 'range', lvLabel(lvRange)));
  items.push(...upgradeRow(FORGE_BTN_Y[2], '压强', `${press}`, '为 1 时打 1 块，再升或可贯穿相应块数。', accent, true, 'press', lvLabel(lvPress)));
  return items;
}

function corePage(world: World): DrawItem[] {
  return danPage(world);
}

function subTabs(active: string): DrawItem[] {
  const items: DrawItem[] = [];
  const tabs: { id: string; name: string; x: number }[] = [
    { id: 'upgrade', name: '升级', x: 90 },
    { id: 'wash', name: '洗练', x: 230 },
  ];
  for (const t of tabs) {
    const on = active === t.id;
    items.push(
      { id: 0, kind: 'rect', layer: 31, x: t.x, y: SUBTAB_Y, w: 96, h: 26, fill: on ? INK_CARD : INK_BTN, stroke: on ? INK_TEXT : INK_STROKE, r: 4 },
      { id: 0, kind: 'text', layer: 32, x: t.x, y: SUBTAB_Y, text: t.name, size: 13, fill: on ? INK_TEXT : INK_MUTED },
    );
  }
  return items;
}

function talismanPage(): DrawItem[] {
  return [
    ...panelChrome('符箓'),
    { id: 0, kind: 'rect', layer: 31, x: CFG.w / 2, y: 230, w: 268, h: 200, fill: CARD_FILL, stroke: CARD_STROKE, r: 8 },
    { id: 0, kind: 'rect', layer: 31, x: CFG.w / 2, y: 176, w: 72, h: 72, fill: INK_PLAQUE, r: 8 },
    { id: 0, kind: 'sprite', layer: 32, x: CFG.w / 2, y: 176, w: 56, h: 56, asset: 'icon-tab-talisman' },
    { id: 0, kind: 'text', layer: 32, x: CFG.w / 2, y: 228, text: '符箓建设中', size: 16, fill: INK_TEXT },
    { id: 0, kind: 'text', layer: 32, x: CFG.w / 2, y: 252, text: '功法尚未开启，先留此席。', size: DESC_SIZE, fill: HINT_FILL },
  ];
}


/** 顶部数量：千分位分隔（参考图 1,280）。 */
function fmtCurrency(n: number): string {
  return Math.floor(Math.max(0, n)).toLocaleString('en-US');
}

function currencyHud(world: World): DrawItem[] {
  const copper = copperOf(world);
  const spirit = spiritOf(world);
  const y = NURTURE_GOLD_Y;
  const barX = (CURRENCY_BAR_LEFT + CURRENCY_BAR_RIGHT) / 2;
  const barW = CURRENCY_BAR_RIGHT - CURRENCY_BAR_LEFT;
  const icon = CURRENCY_ICON;
  return [
    { id: 0, kind: 'rect', layer: 33, x: barX, y, w: barW, h: CURRENCY_BAR_H, fill: '#080808', stroke: '#5a5a5a', r: 6, alpha: 0.92 },
    // 左：铜钱
    { id: 0, kind: 'circle', layer: 34, x: CURRENCY_COPPER_ICON_X, y, r: icon / 2, fill: INK_PLAQUE },
    { id: 0, kind: 'sprite', layer: 35, x: CURRENCY_COPPER_ICON_X, y, w: icon - 2, h: icon - 2, asset: 'icon-gold' },
    { id: 0, kind: 'text', layer: 35, x: CURRENCY_COPPER_LABEL_X, y, text: '铜钱', size: CURRENCY_LABEL_SIZE, align: 'left', fill: INK_MUTED },
    { id: 0, kind: 'text', layer: 35, x: CURRENCY_COPPER_VALUE_X, y, text: fmtCurrency(copper), size: CURRENCY_VALUE_SIZE, align: 'left', fill: INK_TEXT },
    // 右：灵石（小「灵」牌）
    { id: 0, kind: 'rect', layer: 34, x: CURRENCY_SPIRIT_ICON_X, y, w: icon - 4, h: icon, fill: INK_PLAQUE, r: 2 },
    { id: 0, kind: 'text', layer: 35, x: CURRENCY_SPIRIT_ICON_X, y, text: '灵', size: 11, fill: '#1a1a1a' },
    { id: 0, kind: 'text', layer: 35, x: CURRENCY_SPIRIT_LABEL_X, y, text: '灵石', size: CURRENCY_LABEL_SIZE, align: 'left', fill: INK_MUTED },
    { id: 0, kind: 'text', layer: 35, x: CURRENCY_SPIRIT_VALUE_X, y, text: fmtCurrency(spirit), size: CURRENCY_VALUE_SIZE, align: 'left', fill: INK_TEXT },
  ];
}


function nurtureChrome(world: World): DrawItem[] {
  return [
    { id: 0, kind: 'rect', layer: 30, x: CFG.w / 2, y: CFG.h / 2, w: CFG.w, h: CFG.h, fill: INK_BG },
    { id: 0, kind: 'rect', layer: 30, x: CFG.w / 2, y: CFG.h / 2, w: CFG.w - 4, h: CFG.h - 4, stroke: INK_STROKE },
    { id: 0, kind: 'sprite', layer: 31, x: CFG.w / 2, y: NURTURE_BANNER_CY, w: CFG.w, h: NURTURE_BANNER_H, asset: 'banner-nurture', alpha: 0.92 },
    { id: 0, kind: 'rect', layer: 31, x: CFG.w / 2, y: 18, w: CFG.w, h: 36, fill: '#000000', alpha: 0.35 },
    { id: 0, kind: 'text', layer: 32, x: CFG.w / 2, y: NURTURE_TITLE_Y, text: '养剑', size: TITLE_SIZE, fill: INK_TEXT },
    ...currencyHud(world),
    { id: 0, kind: 'rect', layer: 34, x: CLOSE_X, y: CLOSE_Y, w: 26, h: 26, fill: INK_BTN, stroke: INK_BTN_LINE, r: 6 },
    { id: 0, kind: 'text', layer: 35, x: CLOSE_X, y: CLOSE_Y, text: '×', size: 18, fill: INK_TEXT },
  ];
}

function nurtureSwordStage(world: World): DrawItem[] {
  const bob = Math.sin(world.time.now() * NURTURE_PILL_OMEGA) * NURTURE_PILL_BOB;
  const px = NURTURE_PILL_X;
  const py = NURTURE_PILL_Y + bob;
  return [
    { id: 0, kind: 'rect', layer: 31, x: CFG.w / 2, y: NURTURE_SWORD_CY, w: 300, h: NURTURE_SWORD_H - 8, fill: '#101010', stroke: INK_STROKE, r: 6 },
    { id: 0, kind: 'sprite', layer: 31, x: CFG.w / 2, y: NURTURE_RACK_Y, w: 170, h: 77, asset: 'rack-nurture' },
    { id: 0, kind: 'sprite', layer: 32, x: CFG.w / 2, y: NURTURE_BLADE_Y, w: 196, h: 52, asset: 'sword-nurture' },
    { id: 0, kind: 'sprite', layer: 33, x: px, y: py, w: 22, h: 22, asset: 'pill', alpha: 0.16 },
    { id: 0, kind: 'sprite', layer: 33, x: px, y: py, w: 18, h: 18, asset: 'pill', alpha: 0.28 },
    { id: 0, kind: 'sprite', layer: 33, x: px, y: py, w: 14, h: 14, asset: 'pill', alpha: 0.95 },
  ];
}

function nurtureStatRow(world: World): DrawItem[] {
  const pw = num(world.vars.pw, CFG.power0);
  const reach = num(world.vars.range, CFG.range0);
  const press = num(world.vars.press, 1);
  const stats: { asset: string; text: string }[] = [
    { asset: 'icon-power', text: (pw / 10).toFixed(1) },
    { asset: 'icon-range', text: String(reach) },
    { asset: 'icon-press', text: String(press) },
  ];
  const items: DrawItem[] = [];
  const y = NURTURE_STAT_Y;
  for (let i = 0; i < stats.length; i++) {
    const x = NURTURE_STAT_XS[i];
    items.push(
      { id: 0, kind: 'rect', layer: 32, x: x - 16, y, w: 16, h: 16, fill: INK_PLAQUE, r: 3 },
      { id: 0, kind: 'sprite', layer: 33, x: x - 16, y, w: 14, h: 14, asset: stats[i].asset },
      { id: 0, kind: 'text', layer: 33, x: x - 4, y, text: stats[i].text, size: 12, align: 'left', fill: INK_TEXT },
    );
  }
  return items;
}

function nurtureTabs(active: string): DrawItem[] {
  const items: DrawItem[] = [];
  const tabs: { id: string; name: string; x: number }[] = [
    { id: 'upgrade', name: '升级', x: NURTURE_TAB_LEFT_X },
    { id: 'wash', name: '洗练', x: NURTURE_TAB_RIGHT_X },
  ];
  for (const t of tabs) {
    const on = active === t.id;
    items.push(
      { id: 0, kind: 'rect', layer: 31, x: t.x, y: NURTURE_TAB_Y, w: NURTURE_TAB_W, h: NURTURE_TAB_H, fill: on ? '#1a1a1a' : INK_BTN, stroke: on ? INK_TEXT : INK_STROKE, r: 4 },
      { id: 0, kind: 'text', layer: 32, x: t.x, y: NURTURE_TAB_Y, text: t.name, size: 13, fill: on ? INK_TEXT : INK_MUTED },
    );
  }
  return items;
}

/** 展示用等级：内部从 0 起的显示为 Lv.01 起；fromOne 表示内部已从 1 起。 */
function lvLabel(lv: number, fromOne = false): string {
  const raw = Math.max(0, Math.floor(lv));
  const n = fromOne ? Math.max(1, raw) : raw + 1;
  return `Lv.${n < 10 ? '0' : ''}${n}`;
}

function upgradeBuyBtn(world: World, y: number, cost: number, lv: number): DrawItem[] {
  const upY = y + NURTURE_UP_DY;
  const costY = y + NURTURE_COST_DY;
  const iconX = NURTURE_BTN_X + NURTURE_COST_ICON_DX;
  const textX = NURTURE_BTN_X + NURTURE_COST_TEXT_DX;
  const kind = currencyKindForLv(lv);
  const can = kind === 'spirit' ? spiritOf(world) >= cost : copperOf(world) >= cost;
  const btnFill = can ? INK_BTN : '#080808';
  const btnStroke = can ? INK_BTN_LINE : INK_MUTED;
  const labelFill = can ? INK_TEXT : INK_MUTED;
  const items: DrawItem[] = [
    { id: 0, kind: 'rect', layer: 32, x: NURTURE_BTN_X, y, w: NURTURE_BTN_W, h: NURTURE_BTN_H, fill: btnFill, stroke: btnStroke, r: 5 },
    { id: 0, kind: 'text', layer: 33, x: NURTURE_BTN_X, y: upY, text: '升级', size: NURTURE_UP_SIZE, fill: labelFill },
  ];
  if (kind === 'spirit') {
    items.push(
      { id: 0, kind: 'rect', layer: 33, x: iconX, y: costY, w: 9, h: 9, fill: INK_PLAQUE, r: 2 },
      { id: 0, kind: 'text', layer: 34, x: iconX, y: costY, text: '灵', size: 8, fill: INK_TEXT },
    );
  } else {
    items.push(
      { id: 0, kind: 'rect', layer: 33, x: iconX, y: costY, w: 9, h: 9, fill: INK_PLAQUE, r: 2 },
      { id: 0, kind: 'sprite', layer: 34, x: iconX, y: costY, w: 8, h: 8, asset: 'icon-gold' },
    );
  }
  items.push({ id: 0, kind: 'text', layer: 34, x: textX, y: costY, text: String(cost), size: NURTURE_COST_SIZE, align: 'left', fill: labelFill });
  return items;
}

function nurtureUpgradeCol(world: World): DrawItem[] {
  const pwMax = num(world.vars.pwMax, CFG.power0);
  const reach = num(world.vars.range, CFG.range0);
  const press = num(world.vars.press, 1);
  const rows: { name: string; lv: number; desc: string; asset: string }[] = [
    { name: '力量', lv: Math.max(0, Math.floor((pwMax - CFG.power0) / 10)), desc: '同化附近灵气时消耗，耗尽则飞回。', asset: 'icon-power' },
    { name: '范围', lv: Math.max(0, Math.floor(reach - CFG.range0)), desc: '剑丸飞行时，可同化周围灵气的距离。', asset: 'icon-range' },
    { name: '压强', lv: Math.max(0, Math.floor(press - 1)), desc: '为 1 时打 1 块，再升或可贯穿相应块数。', asset: 'icon-press' },
  ];
  const items: DrawItem[] = [];
  for (let i = 0; i < rows.length; i++) {
    const y = NURTURE_ROW_Y[i];
    const row = rows[i];
    items.push(
      { id: 0, kind: 'rect', layer: 32, x: CFG.w / 2, y, w: 296, h: NURTURE_ROW_H, fill: '#121212', stroke: INK_STROKE, r: 4 },
      { id: 0, kind: 'rect', layer: 32, x: 28, y, w: 22, h: 22, fill: INK_PLAQUE, r: 3 },
      { id: 0, kind: 'sprite', layer: 33, x: 28, y, w: 20, h: 20, asset: row.asset },
      { id: 0, kind: 'text', layer: 33, x: 44, y: y - 8, text: row.name, size: 13, align: 'left', fill: INK_TEXT },
      { id: 0, kind: 'text', layer: 33, x: 80, y: y - 8, text: lvLabel(row.lv), size: 11, align: 'left', fill: INK_MUTED },
      { id: 0, kind: 'text', layer: 33, x: 44, y: y + 9, text: row.desc, size: DESC_SIZE, align: 'left', fill: INK_HINT },
      ...upgradeBuyBtn(world, y, NURTURE_COST[i], row.lv),
    );
  }
  return items;
}

function nurtureWashCol(world: World): DrawItem[] {
  const cells = cellsOf(world);
  const cracks = crackCount(cells);
  const factor = Math.max(0.4, 1 - cracks * 0.025);
  const items: DrawItem[] = [
    { id: 0, kind: 'text', layer: 32, x: CFG.w / 2, y: WASH_STAT_Y, text: `裂纹 ${cracks}  伤害 ${Math.round(factor * 100)}%`, size: 11, fill: INK_MUTED },
  ];
  const size = WASH_CELL;
  const visW = SH;
  const visH = SW;
  const x0 = CFG.w / 2 - (visW * size) / 2;
  const y0 = WASH_GRID_Y0;
  const visOf = (lx: number, ly: number): { x: number; y: number } => {
    const vx = ly;
    const vy = visH - 1 - lx;
    return { x: x0 + vx * size + size / 2, y: y0 + vy * size + size / 2 };
  };
  for (let i = 0; i < cells.length; i++) {
    const lx = i % SW;
    const ly = Math.floor(i / SW);
    const at = visOf(lx, ly);
    const fill = COLORS[cells[i] ?? 0] ?? COLORS[0];
    items.push({ id: 0, kind: 'rect', layer: 32, x: at.x, y: at.y, w: size - 2, h: size - 2, fill, stroke: '#2a2a2a' });
    if (lx + 1 < SW && cells[i] !== cells[i + 1]) {
      const nxt = visOf(lx + 1, ly);
      const mx = (at.x + nxt.x) / 2;
      const my = (at.y + nxt.y) / 2;
      items.push({ id: 0, kind: 'line', layer: 33, x: mx - size / 2, y: my, x2: mx + size / 2, y2: my, stroke: '#070707', w: 2 });
    }
    if (ly + 1 < SH && cells[i] !== cells[i + SW]) {
      const nxt = visOf(lx, ly + 1);
      const mx = (at.x + nxt.x) / 2;
      const my = (at.y + nxt.y) / 2;
      items.push({ id: 0, kind: 'line', layer: 33, x: mx, y: my - size / 2, x2: mx, y2: my + size / 2, stroke: '#070707', w: 2 });
    }
  }
  const mem = [0, 1, 2, 3, 4].map((i) => `${NAMES[i]}${num(world.vars['b' + i])}`).join(' ');
  items.push({ id: 0, kind: 'text', layer: 32, x: CFG.w / 2, y: WASH_MEM_Y, text: mem, size: 10, fill: INK_HINT });
  items.push({ id: 0, kind: 'text', layer: 32, x: CFG.w / 2, y: WASH_LABEL_Y, text: '洗剑灵水', size: 12, fill: INK_MUTED });
  for (let i = 0; i < 5; i++) {
    const x = washBtnX(i);
    const have = num(world.vars['w' + i]);
    items.push(
      { id: 0, kind: 'rect', layer: 32, x, y: WASH_BTN_Y, w: WASH_BTN_W, h: WASH_BTN_H, fill: INK_BTN, stroke: INK_BTN_LINE, r: 4 },
      ...elIcon(i, x, WASH_BTN_Y + WASH_ICON_DY, have > 0),
      { id: 0, kind: 'text', layer: 33, x, y: WASH_BTN_Y + 2, text: NAMES[i], size: 11, fill: have > 0 ? INK_TEXT : INK_MUTED },
      { id: 0, kind: 'text', layer: 33, x, y: WASH_BTN_Y + 16, text: String(have), size: 10, fill: have > 0 ? INK_TEXT : INK_HINT },
    );
  }
  return items;
}

function nurturePage(world: World): DrawItem[] {
  const tab = nurtureTabOf(world);
  const items: DrawItem[] = [
    ...nurtureChrome(world),
    ...nurtureSwordStage(world),
    ...nurtureStatRow(world),
    ...nurtureTabs(tab),
  ];
  if (tab === 'wash') items.push(...nurtureWashCol(world));
  else items.push(...nurtureUpgradeCol(world));
  return items;
}

function talentPage(world: World): DrawItem[] {
  return danPage(world);
}

function elIcon(el: number, x: number, y: number, on: boolean): DrawItem[] {
  const c = COLORS[el] ?? COLORS[0];
  const alpha = on ? 1 : 0.4;
  const items: DrawItem[] = [
    { id: 0, kind: 'rect', layer: 33, x, y, w: 16, h: 16, fill: INK_PLAQUE, r: 3 },
  ];
  if (el === 0) {
    items.push({ id: 0, kind: 'circle', layer: 34, x, y, r: 5, fill: c, alpha });
  } else if (el === 1) {
    items.push(
      { id: 0, kind: 'circle', layer: 34, x, y: y - 2, r: 4.2, fill: c, alpha },
      { id: 0, kind: 'rect', layer: 34, x, y: y + 4, w: 3.2, h: 6, fill: c, alpha, r: 1 },
    );
  } else if (el === 2) {
    items.push(
      { id: 0, kind: 'circle', layer: 34, x, y: y + 1.5, r: 4.4, fill: c, alpha },
      { id: 0, kind: 'circle', layer: 34, x, y: y - 3, r: 3, fill: c, alpha },
    );
  } else if (el === 3) {
    items.push(
      { id: 0, kind: 'circle', layer: 34, x, y: y + 1, r: 4.2, fill: c, alpha },
      { id: 0, kind: 'circle', layer: 34, x, y: y - 3.5, r: 2.6, fill: c, alpha },
    );
  } else {
    items.push({ id: 0, kind: 'rect', layer: 34, x, y, w: 10, h: 10, fill: c, alpha, r: 1 });
  }
  return items;
}

function danTabOf(world: World): 'upgrade' | 'fate' {
  return String(world.vars.danTab) === 'fate' ? 'fate' : 'upgrade';
}

function danTabHit(x: number, y: number): 'upgrade' | 'fate' | '' {
  if (Math.abs(y - NURTURE_TAB_Y) > NURTURE_TAB_H / 2 + 4) return '';
  if (Math.abs(x - NURTURE_TAB_LEFT_X) <= NURTURE_TAB_W / 2 + 2) return 'upgrade';
  if (Math.abs(x - NURTURE_TAB_RIGHT_X) <= NURTURE_TAB_W / 2 + 2) return 'fate';
  return '';
}

function danAffRowAt(y: number): number {
  for (let i = 0; i < 5; i++) {
    if (Math.abs(y - (DAN_AFF_Y0 + i * DAN_AFF_STEP)) <= DAN_AFF_STEP / 2) return i;
  }
  return -1;
}

function danClick(world: World, x: number, y: number): void {
  if (closeHit(x, y)) {
    world.vars.panel = '';
    persist(world);
    return;
  }
  const tab = danTabHit(x, y);
  if (tab) {
    world.vars.danTab = tab;
    persist(world);
    return;
  }
  if (danTabOf(world) === 'upgrade') {
    if (nurtureBtnHit(x, y, NURTURE_ROW_Y[0])) {
      const lv = Math.max(0, Math.floor(num(world.vars.coreR)));
      if (trySpend(world, lv, DAN_COST[0])) world.vars.coreR = lv + 1;
    } else if (nurtureBtnHit(x, y, NURTURE_ROW_Y[1])) {
      const lv = Math.max(0, Math.floor(num(world.vars.coreE)));
      if (trySpend(world, lv, DAN_COST[1])) world.vars.coreE = lv + 1;
    }
    persist(world);
    return;
  }
  const i = danAffRowAt(y);
  if (i < 0) return;
  const key = 'a' + i;
  const cur = affinity(world, i);
  if (Math.abs(x - DAN_AFF_MINUS_X) <= 20 && cur > -2) {
    world.vars[key] = cur - 1;
    world.vars.pts = num(world.vars.pts) + 1;
    persist(world);
  } else if (Math.abs(x - DAN_AFF_PLUS_X) <= 20 && cur < 2 && num(world.vars.pts) > 0) {
    world.vars[key] = cur + 1;
    world.vars.pts = num(world.vars.pts) - 1;
    persist(world);
  }
}

function danChrome(world: World): DrawItem[] {
  return [
    { id: 0, kind: 'rect', layer: 30, x: CFG.w / 2, y: CFG.h / 2, w: CFG.w, h: CFG.h, fill: INK_BG },
    { id: 0, kind: 'rect', layer: 30, x: CFG.w / 2, y: CFG.h / 2, w: CFG.w - 4, h: CFG.h - 4, stroke: INK_STROKE },
    { id: 0, kind: 'rect', layer: 31, x: CFG.w / 2, y: NURTURE_BANNER_CY, w: CFG.w, h: NURTURE_BANNER_H, fill: '#101010' },
    { id: 0, kind: 'rect', layer: 31, x: CFG.w / 2, y: 18, w: CFG.w, h: 36, fill: '#000000', alpha: 0.35 },
    { id: 0, kind: 'text', layer: 32, x: CFG.w / 2, y: NURTURE_TITLE_Y, text: TAB_FATE_NAME, size: TITLE_SIZE, fill: INK_TEXT },
    ...currencyHud(world),
    { id: 0, kind: 'rect', layer: 34, x: CLOSE_X, y: CLOSE_Y, w: 26, h: 26, fill: INK_BTN, stroke: INK_BTN_LINE, r: 6 },
    { id: 0, kind: 'text', layer: 35, x: CLOSE_X, y: CLOSE_Y, text: '×', size: 18, fill: INK_TEXT },
  ];
}

function danStage(world: World): DrawItem[] {
  const bob = Math.sin(world.time.now() * NURTURE_PILL_OMEGA) * NURTURE_PILL_BOB;
  const cx = CFG.w / 2;
  const cy = NURTURE_SWORD_CY + 2;
  const coreX = cx;
  const coreY = cy + 4 + bob;
  return [
    { id: 0, kind: 'rect', layer: 31, x: cx, y: NURTURE_SWORD_CY, w: 300, h: NURTURE_SWORD_H - 8, fill: '#101010', stroke: INK_STROKE, r: 6 },
    { id: 0, kind: 'sprite', layer: 32, x: cx, y: cy, w: 86, h: 84, asset: 'cultivator' },
    { id: 0, kind: 'circle', layer: 33, x: coreX, y: coreY, r: 16, fill: '#f0c14a', alpha: 0.16 },
    { id: 0, kind: 'circle', layer: 33, x: coreX, y: coreY, r: 11, fill: '#f0c14a', alpha: 0.28 },
    { id: 0, kind: 'sprite', layer: 34, x: coreX, y: coreY, w: 36, h: 36, asset: 'ring', alpha: 0.8 },
    { id: 0, kind: 'sprite', layer: 35, x: coreX, y: coreY, w: 18, h: 18, asset: 'vortex', alpha: 0.95 },
  ];
}

function danStatRow(world: World): DrawItem[] {
  const cult = num(world.vars.cult);
  const y = DAN_STAT_Y;
  return [
    { id: 0, kind: 'rect', layer: 32, x: DAN_CULT_ICON_X, y, w: 16, h: 16, fill: INK_PLAQUE, r: 3 },
    { id: 0, kind: 'sprite', layer: 33, x: DAN_CULT_ICON_X, y, w: 14, h: 14, asset: 'icon-cult' },
    { id: 0, kind: 'text', layer: 33, x: DAN_CULT_LABEL_X, y, text: '修为', size: 13, align: 'left', fill: INK_TEXT },
    { id: 0, kind: 'text', layer: 33, x: DAN_CULT_VALUE_X, y, text: cult.toFixed(1), size: 13, align: 'left', fill: INK_TEXT },
  ];
}

function danTabs(active: string): DrawItem[] {
  const items: DrawItem[] = [];
  const tabs: { id: string; name: string; x: number }[] = [
    { id: 'upgrade', name: '升级', x: NURTURE_TAB_LEFT_X },
    { id: 'fate', name: '相性', x: NURTURE_TAB_RIGHT_X },
  ];
  for (const t of tabs) {
    const on = active === t.id;
    items.push(
      { id: 0, kind: 'rect', layer: 31, x: t.x, y: NURTURE_TAB_Y, w: NURTURE_TAB_W, h: NURTURE_TAB_H, fill: on ? '#1a1a1a' : INK_BTN, stroke: on ? INK_TEXT : INK_STROKE, r: 4 },
      { id: 0, kind: 'text', layer: 32, x: t.x, y: NURTURE_TAB_Y, text: t.name, size: 13, fill: on ? INK_TEXT : INK_MUTED },
    );
  }
  return items;
}

function danUpgradeCol(world: World): DrawItem[] {
  const lvR = Math.max(0, Math.floor(num(world.vars.coreR)));
  const lvE = Math.max(0, Math.floor(num(world.vars.coreE)));
  const rows: { name: string; lv: string; desc: string; asset: string; cost: number }[] = [
    { name: '脉动范围', lv: lvLabel(lvR), desc: '金丹脉动时，吸入周围灵气的范围。', asset: 'icon-pulse', cost: DAN_COST[0] },
    { name: '转换', lv: lvLabel(lvE), desc: '吸入的灵气按此效率换成修为。', asset: 'icon-convert', cost: DAN_COST[1] },
  ];
  const items: DrawItem[] = [];
  for (let i = 0; i < rows.length; i++) {
    const y = NURTURE_ROW_Y[i];
    const row = rows[i];
    items.push(
      { id: 0, kind: 'rect', layer: 32, x: CFG.w / 2, y, w: 296, h: NURTURE_ROW_H, fill: '#121212', stroke: INK_STROKE, r: 4 },
      { id: 0, kind: 'rect', layer: 32, x: 28, y, w: 22, h: 22, fill: INK_PLAQUE, r: 3 },
      { id: 0, kind: 'sprite', layer: 33, x: 28, y, w: 20, h: 20, asset: row.asset },
      { id: 0, kind: 'text', layer: 33, x: 44, y: y - 8, text: row.name, size: 13, align: 'left', fill: INK_TEXT },
      { id: 0, kind: 'text', layer: 33, x: 44, y: y + 9, text: row.desc, size: DESC_SIZE, align: 'left', fill: INK_HINT },
    );
    if (row.lv) items.push({ id: 0, kind: 'text', layer: 33, x: 44 + row.name.length * 16 + 8, y: y - 8, text: row.lv, size: 11, align: 'left', fill: INK_MUTED });
    const lvNum = i === 0 ? lvR : lvE;
    items.push(...upgradeBuyBtn(world, y, row.cost, lvNum));
  }
  return items;
}

function danFateCol(world: World): DrawItem[] {
  const items: DrawItem[] = [
    { id: 0, kind: 'text', layer: 32, x: CFG.w / 2, y: DAN_AFF_HEAD_Y, text: `可分配 ${num(world.vars.pts)}`, size: 13, fill: MUTED_FILL },
  ];
  for (let i = 0; i < 5; i++) {
    const y = DAN_AFF_Y0 + i * DAN_AFF_STEP;
    const aff = affinity(world, i);
    const cost = (costOf(world, i) / 10).toFixed(1);
    const canUp = num(world.vars.pts) > 0 && aff < 2;
    items.push(
      { id: 0, kind: 'rect', layer: 32, x: CFG.w / 2, y, w: 296, h: 40, fill: CARD_FILL, stroke: CARD_STROKE, r: 5 },
      { id: 0, kind: 'rect', layer: 32, x: DAN_AFF_MINUS_X, y, w: 32, h: 26, fill: INK_BTN, stroke: INK_BTN_LINE, r: 4 },
      { id: 0, kind: 'text', layer: 33, x: DAN_AFF_MINUS_X, y, text: '-', size: 16, fill: INK_TEXT },
      { id: 0, kind: 'text', layer: 33, x: 72, y, text: `${NAMES[i]}`, size: NAME_SIZE, align: 'left', fill: INK_TEXT },
      { id: 0, kind: 'text', layer: 33, x: 104, y, text: `${aff > 0 ? '+' : ''}${aff}`, size: STAT_SIZE, align: 'left', fill: INK_MUTED },
      { id: 0, kind: 'text', layer: 33, x: 210, y, text: `耗${cost}`, size: DESC_SIZE, fill: MUTED_FILL },
      { id: 0, kind: 'rect', layer: 32, x: DAN_AFF_PLUS_X, y, w: 32, h: 26, fill: INK_BTN, stroke: canUp ? INK_BTN_LINE : INK_STROKE, r: 4 },
      { id: 0, kind: 'text', layer: 33, x: DAN_AFF_PLUS_X, y, text: '+', size: 16, fill: canUp ? INK_TEXT : INK_HINT },
    );
  }
  return items;
}

function danPage(world: World): DrawItem[] {
  const tab = danTabOf(world);
  const items: DrawItem[] = [
    ...danChrome(world),
    ...danStage(world),
    ...danStatRow(world),
    ...danTabs(tab),
  ];
  if (tab === 'fate') items.push(...danFateCol(world));
  else items.push(...danUpgradeCol(world));
  return items;
}
