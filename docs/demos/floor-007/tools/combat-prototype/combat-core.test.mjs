// node:test — 測試值僅驗形狀，非調校數值（數字停放）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ActorState, TelegraphType, canCancel,
  createTelegraph, createParryWindow, createPosture, createActor, resolveTimeScale,
} from './combat-core.mjs';

test('invariant: post_motion 不可取消至任何狀態（窮舉）', () => {
  for (const to of Object.values(ActorState)) {
    assert.equal(canCancel(ActorState.POST_MOTION, to), false, `post_motion -> ${to} 必須拒絕`);
    const a = createActor({ postMotionDuration: 100 });
    a.enterPostMotion(0);
    const r = a.tryCancel(to);
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'post_motion_locked');
    assert.equal(a.state, ActorState.POST_MOTION);
  }
});

test('post_motion 只能 tick 到期離開；到期前 tick 不離開', () => {
  const a = createActor({ postMotionDuration: 100 });
  a.enterPostMotion(0);
  assert.equal(a.tick(99), ActorState.POST_MOTION);
  assert.equal(a.tick(100), ActorState.NORMAL);
});

test('Switch 只補位，不取消 post_motion', () => {
  const a = createActor({ postMotionDuration: 100 });
  a.enterPostMotion(0);
  const r = a.requestSwitch();
  assert.equal(r.switchReady, true);
  assert.equal(r.stateUnchanged, ActorState.POST_MOTION);
  assert.equal(a.state, ActorState.POST_MOTION);
});

test('cancel 表：normal/guard -> parry/dodge 允許', () => {
  assert.equal(canCancel('normal', 'parry'), true);
  assert.equal(canCancel('normal', 'dodge'), true);
  assert.equal(canCancel('guard', 'parry'), true);
  assert.equal(canCancel('guard', 'dodge'), true);
  const a = createActor({ postMotionDuration: 100 });
  assert.equal(a.tryCancel('parry').ok, true);
});

test('telegraph 生命週期 show/progress/land 與 cancel', () => {
  const t = createTelegraph({ type: TelegraphType.PARRYABLE, colorToken: 'token-a' });
  assert.equal(t.show(), 'showing');
  assert.equal(t.progress(), true);
  assert.equal(t.land(), 'landed');
  const t2 = createTelegraph({ type: TelegraphType.UNPARRYABLE });
  t2.show();
  assert.equal(t2.cancel(), 'cancelled');
  assert.throws(() => createTelegraph({ type: 'bogus' }), TypeError);
});

test('parryWindow：窗內 parried、窗外 missed、unparryable 不可彈', () => {
  const w = createParryWindow({ openAt: 10, closeAt: 20, assist: { slowmo: true, cooldown: 'parked' } });
  assert.equal(w.judge(15, 'parryable'), 'parried');
  assert.equal(w.judge(20, 'parryable'), 'missed_window');
  assert.equal(w.judge(15, 'unparryable'), 'unparryable');
  assert.throws(() => createParryWindow({ openAt: 20, closeAt: 10 }), TypeError);
});

test('posture：達 threshold break + switch_window；threshold 無預設', () => {
  const p = createPosture({ threshold: 50 });
  assert.deepEqual(p.apply(30), { broken: false, switchWindow: false });
  assert.deepEqual(p.apply(20), { broken: true, switchWindow: true });
  assert.throws(() => createPosture({}), TypeError);
});

test('數字停放：缺注入值一律 throw，無隱藏預設', () => {
  assert.throws(() => createActor({}), TypeError);
  assert.throws(() => createParryWindow({}), TypeError);
});

test('slowmo vs hitStop 疊加明示 unresolved，不自創規則', () => {
  assert.equal(resolveTimeScale({ slowmoRequested: true, hitStopRequested: true }).status, 'unresolved_conflict');
  assert.equal(resolveTimeScale({ slowmoRequested: true }).status, 'single_request');
});
