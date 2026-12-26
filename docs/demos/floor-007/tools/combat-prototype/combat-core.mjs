// combat 純邏輯核心原型（fork 試驗，2026-12-26）
// 無 DOM / 無 three / 無計時器：時間由呼叫端注入（tick / now），確定性可測。
// 數字停放：window / cooldown / coeff / threshold 一律由 config 注入，無預設調校值。
// S43/S32 邊界未定：本原型不接 demo、不取代/包裝任何既有模組，僅驗介面形狀。
// 借抽象機制：telegraph、精準彈反窗、架勢破防；不借名稱/常數/IP。

export const ActorState = Object.freeze({
  NORMAL: 'normal',
  GUARD: 'guard',
  PARRY: 'parry',
  DODGE: 'dodge',
  POST_MOTION: 'post_motion',
  STUN: 'stun',
});

export const TelegraphType = Object.freeze({
  PARRYABLE: 'parryable',
  UNPARRYABLE: 'unparryable',
});

// cancel 表（介面草案）：allow [normal,guard]->[parry,dodge]；deny post_motion（不變量）
const CANCEL_ALLOW = Object.freeze({
  [ActorState.NORMAL]: Object.freeze([ActorState.PARRY, ActorState.DODGE, ActorState.GUARD]),
  [ActorState.GUARD]: Object.freeze([ActorState.PARRY, ActorState.DODGE, ActorState.NORMAL]),
  [ActorState.PARRY]: Object.freeze([]),
  [ActorState.DODGE]: Object.freeze([]),
  [ActorState.POST_MOTION]: Object.freeze([]), // invariant: 不可取消
  [ActorState.STUN]: Object.freeze([]),
});

export function canCancel(from, to) {
  return (CANCEL_ALLOW[from] ?? []).includes(to);
}

/**
 * Telegraph 生命週期：show -> progress* -> land | cancel
 * 渲染（顏色/形狀）由呼叫端沿用 ground-warn，本核心只管狀態與型別。
 */
export function createTelegraph({ type, colorToken } = {}) {
  if (!Object.values(TelegraphType).includes(type)) {
    throw new TypeError(`telegraph.type 必須是 parryable|unparryable，收到 ${type}`);
  }
  let phase = 'idle'; // idle|showing|landed|cancelled
  return Object.freeze({
    type,
    colorToken: colorToken ?? null, // 色值停放，呼叫端傳 token
    get phase() { return phase; },
    show() { if (phase === 'idle') phase = 'showing'; return phase; },
    progress() { return phase === 'showing'; },
    land() { if (phase === 'showing') phase = 'landed'; return phase; },
    cancel() { if (phase === 'showing') phase = 'cancelled'; return phase; },
  });
}

/**
 * 彈反窗：open/close 由注入時間判定；assist slowmo 只回報請求，
 * 與 feel hitStop 的疊加規則未定（草案 conflict），本核心不自創規則。
 */
export function createParryWindow({ openAt, closeAt, assist = null } = {}) {
  if (!(Number.isFinite(openAt) && Number.isFinite(closeAt) && closeAt > openAt)) {
    throw new TypeError('parryWindow 需要有限 openAt < closeAt（數值由呼叫端注入，停放）');
  }
  return Object.freeze({
    openAt, closeAt,
    assist, // {slowmo: boolean, cooldown: parked} 原樣保存
    isOpen(now) { return now >= openAt && now < closeAt; },
    judge(now, telegraphType) {
      if (telegraphType === TelegraphType.UNPARRYABLE) return 'unparryable';
      return this.isOpen(now) ? 'parried' : 'missed_window';
    },
  });
}

/** 架勢：value 累積至 threshold（注入）即 break -> stun + switch_window。coeff 停放。 */
export function createPosture({ threshold } = {}) {
  if (!(Number.isFinite(threshold) && threshold > 0)) {
    throw new TypeError('posture.threshold 必須由呼叫端注入正數（停放，無預設）');
  }
  let value = 0;
  let broken = false;
  return {
    get value() { return value; },
    get broken() { return broken; },
    apply(amount) {
      if (broken) return { broken: true, switchWindow: true };
      value += amount;
      if (value >= threshold) broken = true;
      return { broken, switchWindow: broken };
    },
    reset() { value = 0; broken = false; },
  };
}

/**
 * Actor 狀態機。
 * 不變量：post_motion 不可被任何 cancel 離開，只能由 tick 到期 -> normal；
 * Switch 只補位（switch 旗標），不取消 post_motion 本身。
 */
export function createActor({ postMotionDuration } = {}) {
  if (!(Number.isFinite(postMotionDuration) && postMotionDuration > 0)) {
    throw new TypeError('postMotionDuration 必須由呼叫端注入正數（停放，無預設）');
  }
  let state = ActorState.NORMAL;
  let stateEndsAt = null;
  let switchReady = false;

  return {
    get state() { return state; },
    get switchReady() { return switchReady; },

    /** 嘗試 cancel 轉移；post_motion 一律拒絕（invariant）。 */
    tryCancel(to) {
      if (!canCancel(state, to)) return { ok: false, from: state, to, reason: state === ActorState.POST_MOTION ? 'post_motion_locked' : 'not_allowed' };
      state = to;
      stateEndsAt = null;
      return { ok: true, state };
    },

    /** 進入 post_motion（攻擊出手後）；到期前不可取消。 */
    enterPostMotion(now) {
      state = ActorState.POST_MOTION;
      stateEndsAt = now + postMotionDuration;
      return { state, endsAt: stateEndsAt };
    },

    /** Switch 只補位：標記可換人，不改變 post_motion 鎖。 */
    requestSwitch() {
      switchReady = true;
      return { switchReady, stateUnchanged: state };
    },

    /** 時間推進：唯一離開 post_motion 的路徑（到期 -> normal）。 */
    tick(now) {
      if (state === ActorState.POST_MOTION && stateEndsAt !== null && now >= stateEndsAt) {
        state = ActorState.NORMAL;
        stateEndsAt = null;
        switchReady = false;
      }
      return state;
    },
  };
}

/** slowmo vs hitStop 疊加：規則未定，明示 unresolved，不自創。 */
export function resolveTimeScale({ slowmoRequested = false, hitStopRequested = false } = {}) {
  if (slowmoRequested && hitStopRequested) return { status: 'unresolved_conflict', slowmoRequested, hitStopRequested };
  return { status: 'single_request', slowmoRequested, hitStopRequested };
}
