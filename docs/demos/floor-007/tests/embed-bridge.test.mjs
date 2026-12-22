// embed-bridge.test.mjs — #630 三件回歸測試（pending bet／登入略過／降繪）
// 跑法：node docs/demos/floor-007/tests/embed-bridge.test.mjs
import assert from 'node:assert/strict';
import {
  createPendingBetStore, pendingBetRestoreAction, loginSkipped,
  allowedEmbedOrigins, createRenderThrottle, handleEmbedMessage,
  PENDING_BET_KEY, MENU_THROTTLE_FPS,
} from '../embed-bridge.js';

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

// --- pending bet: 下注寫入、結算清除、重載還原 ---
const mem = new Map();
const storage = {
  getItem: (k) => mem.get(k) ?? null,
  setItem: (k, v) => mem.set(k, v),
  removeItem: (k) => mem.delete(k),
};
const store = createPendingBetStore(storage);
ok(store.read() === null, 'empty store reads null');
ok(pendingBetRestoreAction(null).action === 'none', 'no record -> none');

const b = store.begin('crab', 100, 1700000000000);
ok(b.state === 'placing', 'begin writes placing');
ok(JSON.parse(mem.get(PENDING_BET_KEY)).side === 'crab', 'record persisted with side/amount/time');
// 扣款後 confirm 前死掉 -> refund，不可結算贏派彩
let act = pendingBetRestoreAction(store.read());
ok(act.action === 'refund' && act.amount === 100, 'placing on load -> refund stake');

store.confirm(b);
act = pendingBetRestoreAction(store.read());
ok(act.action === 'restore' && act.side === 'crab' && act.amount === 100,
  'placed on load -> restore bet for settlement');

store.clear();
ok(store.read() === null, 'settle clears record');
ok(pendingBetRestoreAction({ kind: 'arena', side: 'x', amount: 100, placedAt: 1, state: 'placed' }).action === 'none',
  'invalid side rejected');
ok(pendingBetRestoreAction({ kind: 'arena', side: 'hound', amount: -5, placedAt: 1, state: 'placed' }).action === 'none',
  'invalid amount rejected');
mem.set(PENDING_BET_KEY, '{broken json');
ok(store.read() === null, 'corrupt record reads null, no crash');

// --- 登入略過參數 ---
ok(loginSkipped(new URLSearchParams('login=off')), '?login=off skips');
ok(loginSkipped(new URLSearchParams('menu=off')), '?menu=off skips (same path)');
ok(loginSkipped(new URLSearchParams('proof=1')), '?proof skips');
ok(!loginSkipped(new URLSearchParams('')), 'default shows login');
ok(!loginSkipped(new URLSearchParams('login=on')), 'login=on does not skip');

// --- 選單降繪 postMessage ---
const params = new URLSearchParams('embedOrigin=https://host.example, https://other.example');
const allowed = allowedEmbedOrigins(params, 'https://floor.example');
ok(allowed.has('https://floor.example') && allowed.has('https://host.example')
  && allowed.has('https://other.example'), 'same-origin + allowlist');
ok(!allowed.has('https://evil.example'), 'unlisted origin not allowed');

const throttle = createRenderThrottle();
ok(throttle.shouldSkip(0) === false && throttle.shouldSkip(16) === false, 'no throttle renders every frame');
let reply = handleEmbedMessage({ type: 'sao:menu', open: true }, 'https://evil.example', allowed, throttle, () => null);
ok(reply === null && throttle.fps === 0, 'foreign origin ignored');
reply = handleEmbedMessage({ type: 'sao:menu', open: true }, 'https://host.example', allowed, throttle, () => null);
ok(reply.fps === MENU_THROTTLE_FPS && throttle.fps === MENU_THROTTLE_FPS, 'menu open throttles');
ok(throttle.shouldSkip(1000) === false, 'first throttled frame renders');
ok(throttle.shouldSkip(1016) === true, 'frame inside interval skipped');
ok(throttle.shouldSkip(1000 + 1000 / MENU_THROTTLE_FPS) === false, 'frame at interval renders');
reply = handleEmbedMessage({ type: 'sao:menu', open: false }, 'https://host.example', allowed, throttle, () => null);
ok(reply.fps === 0 && throttle.shouldSkip(2000) === false && throttle.shouldSkip(2016) === false,
  'menu close restores full rate');
reply = handleEmbedMessage({ type: 'sao:pending-bet?' }, 'https://host.example', allowed, throttle,
  () => ({ kind: 'arena', side: 'hound', amount: 100, placedAt: 1, state: 'placed' }));
ok(reply.type === 'sao:pending-bet' && reply.pendingBet.side === 'hound', 'host can query pending bet');
ok(handleEmbedMessage({ type: 'nope' }, 'https://host.example', allowed, throttle, () => null) === null,
  'unknown type ignored');
ok(handleEmbedMessage(null, 'https://host.example', allowed, throttle, () => null) === null,
  'null data ignored');

console.log(`embed-bridge: ${n} checks passed`);
