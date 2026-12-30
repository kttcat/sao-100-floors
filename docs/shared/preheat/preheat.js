// Shared preheat panel + warmup queue (S52).
//
// A floor supplies zone labels and warmup tasks (shader compile,
// texture upload, zone build); this module owns scheduling and the
// panel only. It does not download files (that is steady-load, S51),
// does not touch saves, and does not depend on three.js.
//
// Panel rules: zone cells light up as they become ready; the
// progress denominator is the current want set (zones near the
// player), not every zone, so standing still never reads as stuck.
// The panel never blocks play (pointer-events none except the skip
// button), fades after the first batch settles, and never returns —
// later warmups run silently. A task that exhausts its retries is
// counted as failed (and reported via onError) instead of leaving
// the panel stuck forever.
//
// Queue rules: priority order (lower first), concurrency capped so
// a zone crossing cannot fire everything at once, failed tasks back
// off exponentially instead of retrying every tick, duplicate ids
// are refused while queued, running, or already ready.

export const PREHEAT_DEFAULTS = Object.freeze({
  maxConcurrent: 2,
  maxAttempts: 4,
  fadeDelayMs: 1500,
  title: '地圖預熱中',
});

export function createPreheat({
  zones = [],
  title = PREHEAT_DEFAULTS.title,
  maxConcurrent = PREHEAT_DEFAULTS.maxConcurrent,
  maxAttempts = PREHEAT_DEFAULTS.maxAttempts,
  fadeDelayMs = PREHEAT_DEFAULTS.fadeDelayMs,
  onError = null,
  doc = typeof document !== 'undefined' ? document : null,
  now = () => Date.now(),
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
} = {}) {
  const seen = new Set();
  const zoneList = zones.filter((z) => z && z.id && !seen.has(z.id) && seen.add(z.id));
  const ready = new Set();
  const failed = new Set();
  const loading = new Set();
  let want = new Set(zoneList.map((z) => z.id));
  const queue = []; // {id, run, priority, attempts, nextAt}
  let running = 0;
  let done = false; // first batch settled or skipped: panel never returns
  let destroyed = false;
  let hideTimer = null;
  let overlay = null;
  let styleEl = null;
  const reducedMotion = !!doc?.defaultView?.matchMedia?.(
    '(prefers-reduced-motion: reduce)').matches;

  function finish() {
    if (done) return;
    done = true;
    if (hideTimer) clearTimer(hideTimer);
    hideTimer = null;
    overlay?.classList.add('done');
  }

  function buildOverlay() {
    if (!doc || overlay || destroyed) return;
    styleEl = doc.createElement('style');
    styleEl.textContent = `
#sao-preheat{position:fixed;right:16px;bottom:16px;width:min(300px,80vw);
 padding:12px;background:rgba(12,13,16,.86);color:#e8e2d4;
 font:13px system-ui,sans-serif;border:1px solid #4a4a52;border-radius:10px;
 z-index:40;pointer-events:none;transition:opacity .6s,visibility 0s .6s}
#sao-preheat.done{opacity:0;visibility:hidden}
#sao-preheat.done #sao-preheat-skip{pointer-events:none}
#sao-preheat .title{font-weight:700;letter-spacing:.06em;margin-bottom:8px}
#sao-preheat-zones{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-bottom:8px}
#sao-preheat-zones .zone{min-height:34px;font-size:12px;border:1px solid #4a4a52;
 border-radius:6px;display:flex;align-items:center;justify-content:center;
 color:#8b8b93;background:#17181d;transition:all .5s;text-align:center;padding:2px}
#sao-preheat-zones .zone.loading{border-color:#c9a86a;color:#c9a86a}
#sao-preheat-zones .zone.on{border-color:#c9a86a;color:#14151a;background:#c9a86a}
#sao-preheat-zones .zone.failed{border-color:#8a4a4a;color:#c98a8a}
#sao-preheat-barwrap{height:6px;background:#26272e;border-radius:3px;overflow:hidden;margin-bottom:6px}
#sao-preheat-bar{height:100%;width:0;background:#c9a86a;transition:width .4s}
#sao-preheat-skip{pointer-events:auto;float:right;background:none;
 border:1px solid #e8e2d4;border-radius:6px;color:#e8e2d4;
 font:12px system-ui,sans-serif;padding:4px 10px;cursor:pointer}
@media (prefers-reduced-motion:reduce){
 #sao-preheat,#sao-preheat-zones .zone,#sao-preheat-bar{transition:none}}`;
    doc.head.appendChild(styleEl);
    overlay = doc.createElement('div');
    overlay.id = 'sao-preheat';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');
    const head = doc.createElement('div');
    head.className = 'title';
    head.textContent = title;
    const skip = doc.createElement('button');
    skip.id = 'sao-preheat-skip';
    skip.type = 'button';
    skip.textContent = '跳過';
    skip.onclick = () => finish();
    head.appendChild(skip);
    const grid = doc.createElement('div');
    grid.id = 'sao-preheat-zones';
    for (const z of zoneList) {
      const cell = doc.createElement('div');
      cell.className = 'zone';
      cell.dataset.zone = z.id;
      cell.textContent = z.label ?? z.id;
      grid.appendChild(cell);
    }
    const barWrap = doc.createElement('div');
    barWrap.id = 'sao-preheat-barwrap';
    const bar = doc.createElement('div');
    bar.id = 'sao-preheat-bar';
    barWrap.appendChild(bar);
    const ptext = doc.createElement('div');
    ptext.id = 'sao-preheat-ptext';
    ptext.textContent = '準備中…';
    overlay.append(head, grid, barWrap, ptext);
    doc.body.appendChild(overlay);
  }

  function counts() {
    const total = want.size;
    let doneCount = 0;
    let failedCount = 0;
    for (const id of want) {
      if (ready.has(id)) doneCount++;
      else if (failed.has(id)) failedCount++;
    }
    return { done: doneCount, failed: failedCount, total };
  }

  function update() {
    if (done || destroyed) return;
    const { done: doneCount, failed: failedCount, total } = counts();
    if (overlay) {
      for (const el of overlay.querySelectorAll('.zone')) {
        const id = el.dataset.zone;
        el.className = 'zone' +
          (ready.has(id) ? ' on'
            : failed.has(id) ? ' failed'
            : loading.has(id) ? ' loading' : '');
      }
      overlay.querySelector('#sao-preheat-bar').style.width =
        (total ? ((doneCount + failedCount) / total) * 100 : 0) + '%';
      overlay.querySelector('#sao-preheat-ptext').textContent =
        `已預熱 ${doneCount}/${total} 區` +
        (failedCount ? `（${failedCount} 區失敗）` : '');
    }
    if (hideTimer) clearTimer(hideTimer);
    hideTimer = null;
    if (total > 0 && doneCount + failedCount === total &&
        running === 0 && !queue.length) {
      hideTimer = setTimer(finish, reducedMotion ? 0 : fadeDelayMs);
    }
  }

  function pump() {
    if (destroyed) return;
    queue.sort((a, b) => a.priority - b.priority || a.nextAt - b.nextAt);
    while (running < maxConcurrent && queue.length) {
      const task = queue[0];
      if (task.nextAt > now()) {
        setTimer(pump, task.nextAt - now());
        break;
      }
      queue.shift();
      running++;
      loading.add(task.id);
      update();
      Promise.resolve()
        .then(task.run)
        .then(() => { ready.add(task.id); failed.delete(task.id); })
        .catch((err) => {
          task.attempts++;
          if (task.attempts < maxAttempts) {
            task.nextAt = now() + Math.min(8000, 500 * 2 ** task.attempts);
            queue.push(task);
          } else {
            failed.add(task.id);
            onError?.(task.id, err);
          }
        })
        .finally(() => {
          running--;
          loading.delete(task.id);
          pump();
          update();
        });
    }
  }

  return {
    start() { buildOverlay(); update(); },
    // want = zones near the player now; denominator follows it.
    setWant(ids) { want = new Set(ids); update(); },
    enqueue(id, run, priority = 0) {
      if (destroyed || ready.has(id) || loading.has(id) ||
          queue.some((t) => t.id === id)) return false;
      failed.delete(id);
      queue.push({ id, run, priority, attempts: 0, nextAt: 0 });
      pump();
      update();
      return true;
    },
    markReady(id) {
      ready.add(id);
      failed.delete(id);
      loading.delete(id);
      update();
    },
    skip: finish,
    destroy() {
      destroyed = true;
      if (hideTimer) clearTimer(hideTimer);
      hideTimer = null;
      overlay?.remove();
      styleEl?.remove();
      overlay = null;
      styleEl = null;
    },
    get done() { return done; },
    get progress() { return counts(); },
  };
}
