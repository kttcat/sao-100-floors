// Floor 007 embed bridge (#630 host-integration fixes).
//
// 1. Pending arena bet persistence: the 100 VC stake is deducted (and the
//    balance persisted via casino save) at bet time, but the bet itself used
//    to live only in a page variable — leaving the floor / reloading before
//    settlement silently ate the stake. The bet is now written to storage
//    around the deduction and restored on load, so it can still settle.
//    Write order: state 'placing' -> deduct+persist balance -> state
//    'placed'. A 'placing' record found on load means the page died inside
//    that synchronous window; it is refunded and cleared (bounded to the
//    stake) rather than settled, so no payout can be won without a stake.
// 2. Login skip: ?login=off (and the existing ?menu=off / ?proof) bypass
//    both the floor menu and the shared LINK START login, so an embedding
//    host that already logged the player in does not show login twice.
// 3. Menu render throttle: the host page can postMessage
//    { type: 'sao:menu', open: true|false } (or
//    { type: 'sao:render-throttle', fps: number }) to drop this floor to a
//    low frame rate while its menu covers the floor, and restore on close.
//    Origins: same-origin always; cross-origin hosts must be allowlisted
//    via ?embedOrigin=https://host.example (comma-separated for several).
//    The host may also query { type: 'sao:pending-bet?' } and receives
//    { type: 'sao:pending-bet', pendingBet } back at its own origin, so it
//    can warn/block before switching floors with an unsettled bet.
export const PENDING_BET_KEY = 'f007_pending_bet_v1';
export const ARENA_BET_AMOUNT = 100;
export const MENU_THROTTLE_FPS = 5;

export function validPendingBet(b) {
  return Boolean(b) && b.kind === 'arena'
    && (b.side === 'crab' || b.side === 'hound')
    && Number.isFinite(b.amount) && b.amount > 0
    && Number.isFinite(b.placedAt)
    && (b.state === 'placing' || b.state === 'placed');
}

export function createPendingBetStore(storage) {
  const read = () => {
    if (!storage) return null;
    try {
      const b = JSON.parse(storage.getItem(PENDING_BET_KEY) || 'null');
      return validPendingBet(b) ? b : null;
    } catch { return null; }
  };
  const write = (b) => {
    if (!storage) return false;
    try { storage.setItem(PENDING_BET_KEY, JSON.stringify(b)); return true; }
    catch { return false; }
  };
  return {
    read,
    begin(side, amount = ARENA_BET_AMOUNT, now = Date.now()) {
      const b = { kind: 'arena', side, amount, placedAt: now, state: 'placing' };
      return write(b) ? b : null;
    },
    confirm(b) { if (b) write({ ...b, state: 'placed' }); },
    clear() { if (storage) { try { storage.removeItem(PENDING_BET_KEY); } catch {} } },
  };
}

// Decide what a stored record means on load. Pure: caller applies effects.
// 'restore' -> bet survives, settle later. 'refund' -> died mid-placement,
// return the stake. 'none' -> nothing stored / invalid.
export function pendingBetRestoreAction(b) {
  if (!validPendingBet(b)) return { action: 'none' };
  if (b.state === 'placing') return { action: 'refund', amount: b.amount, side: b.side };
  return { action: 'restore', amount: b.amount, side: b.side };
}

export function loginSkipped(params) {
  return params.get('login') === 'off' || params.get('menu') === 'off' || params.has('proof');
}

export function allowedEmbedOrigins(params, selfOrigin) {
  const extra = (params.get('embedOrigin') || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  return new Set([selfOrigin, ...extra]);
}

// Frame gate for host-menu throttling. fps<=0 or null means no throttle.
export function createRenderThrottle() {
  let fps = 0;
  let lastRenderedAt = -Infinity;
  return {
    setFps(next) { fps = Number.isFinite(next) && next > 0 ? next : 0; },
    get fps() { return fps; },
    // True when this animation frame should be skipped (not rendered).
    shouldSkip(now) {
      if (!fps) { lastRenderedAt = now; return false; }
      if (now - lastRenderedAt >= 1000 / fps) { lastRenderedAt = now; return false; }
      return true;
    },
  };
}

// Handle one host message. Returns a reply object to post back, or null.
// Pure apart from the throttle mutation, so it is unit-testable.
export function handleEmbedMessage(data, origin, allowedOrigins, throttle, getPendingBet) {
  if (!allowedOrigins.has(origin)) return null;
  if (!data || typeof data.type !== 'string') return null;
  if (data.type === 'sao:menu') {
    throttle.setFps(data.open ? MENU_THROTTLE_FPS : 0);
    return { type: 'sao:menu-ack', open: Boolean(data.open), fps: throttle.fps };
  }
  if (data.type === 'sao:render-throttle') {
    throttle.setFps(data.fps);
    return { type: 'sao:render-throttle-ack', fps: throttle.fps };
  }
  if (data.type === 'sao:pending-bet?') {
    return { type: 'sao:pending-bet', pendingBet: getPendingBet ? getPendingBet() : null };
  }
  return null;
}
