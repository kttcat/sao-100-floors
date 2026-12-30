// Floor 007 preheat overlay + warmup queue (flag-gated by caller,
// e.g. ?preheat=1; not wired into index.html yet).
//
// Mechanism adapted from a tile-streaming preheat panel: zone cells
// light up as they become ready, a progress bar tracks the current
// want set (not every zone, so standing still never reads as stuck),
// the panel is skippable, never blocks play (pointer-events none
// except the skip button), fades 1.5s after the FIRST batch
// completes and never reappears — later streaming is silent.
//
// Warmup queue: priority order (nearest / most important first),
// concurrency capped so a zone crossing cannot fire everything at
// once, failed tasks back off exponentially instead of retrying
// every tick. Tasks are caller-supplied (shader compile, texture
// upload, zone build); this module owns scheduling + panel only.

export const PREHEAT_ZONES = [
  { id: 'volupta', label: '沃爾普塔' },
  { id: 'lectio', label: '萊克西奧' },
  { id: 'hilltown', label: '港區山城' },
  { id: 'tribula', label: '特里布拉' },
  { id: 'waystation', label: '驛站涼亭' },
  { id: 'harbor', label: '港灣鹽田' },
];

export function createPreheat({
  zones = PREHEAT_ZONES,
  maxConcurrent = 2,
  fadeDelayMs = 1500,
  doc = typeof document !== 'undefined' ? document : null,
  now = () => Date.now(),
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
} = {}) {
  const ready = new Set();
  const loading = new Set();
  let want = new Set(zones.map((z) => z.id));
  const queue = []; // {id, run, priority, attempts, nextAt}
  let running = 0;
  let done = false; // first batch finished or skipped: panel never returns
  let hideTimer = null;
  let overlay = null;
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
    if (!doc || overlay) return;
    const style = doc.createElement('style');
    style.textContent = `
#f007-preheat{position:fixed;right:16px;bottom:16px;width:min(300px,80vw);
 padding:12px;background:rgba(12,13,16,.86);color:#e8e2d4;
 font:13px system-ui,sans-serif;border:1px solid #4a4a52;border-radius:10px;
 z-index:40;pointer-events:none;transition:opacity .6s,visibility 0s .6s}
#f007-preheat.done{opacity:0;visibility:hidden}
#f007-preheat.done #f007-preheat-skip{pointer-events:none}
#f007-preheat .title{font-weight:700;letter-spacing:.06em;margin-bottom:8px}
#f007-preheat-zones{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-bottom:8px}
#f007-preheat-zones .zone{min-height:34px;font-size:12px;border:1px solid #4a4a52;
 border-radius:6px;display:flex;align-items:center;justify-content:center;
 color:#8b8b93;background:#17181d;transition:all .5s;text-align:center;padding:2px}
#f007-preheat-zones .zone.loading{border-color:#c9a86a;color:#c9a86a}
#f007-preheat-zones .zone.on{border-color:#c9a86a;color:#14151a;background:#c9a86a}
#f007-preheat-barwrap{height:6px;background:#26272e;border-radius:3px;overflow:hidden;margin-bottom:6px}
#f007-preheat-bar{height:100%;width:0;background:#c9a86a;transition:width .4s}
#f007-preheat-skip{pointer-events:auto;float:right;background:none;
 border:1px solid #e8e2d4;border-radius:6px;color:#e8e2d4;
 font:12px system-ui,sans-serif;padding:4px 10px;cursor:pointer}
@media (prefers-reduced-motion:reduce){
 #f007-preheat,#f007-preheat-zones .zone,#f007-preheat-bar{transition:none}}`;
    doc.head.appendChild(style);
    overlay = doc.createElement('div');
    overlay.id = 'f007-preheat';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');
    const cells = zones.map((z) =>
      `<div class="zone" data-zone="${z.id}">${z.label}</div>`).join('');
    overlay.innerHTML =
      `<div class="title">地圖預熱中 <button id="f007-preheat-skip">跳過</button></div>` +
      `<div id="f007-preheat-zones">${cells}</div>` +
      `<div id="f007-preheat-barwrap"><div id="f007-preheat-bar"></div></div>` +
      `<div id="f007-preheat-ptext">準備中…</div>`;
    doc.body.appendChild(overlay);
    overlay.querySelector('#f007-preheat-skip').onclick = () => finish();
  }

  function update() {
    if (done) return;
    const total = want.size;
    const doneCount = [...want].filter((id) => ready.has(id)).length;
    if (overlay) {
      for (const el of overlay.querySelectorAll('.zone')) {
        const id = el.dataset.zone;
        el.className = 'zone' +
          (ready.has(id) ? ' on' : loading.has(id) ? ' loading' : '');
      }
      overlay.querySelector('#f007-preheat-bar').style.width =
        (total ? (doneCount / total) * 100 : 0) + '%';
      overlay.querySelector('#f007-preheat-ptext').textContent =
        `已預熱 ${doneCount}/${total} 區`;
    }
    if (hideTimer) clearTimer(hideTimer);
    hideTimer = null;
    if (total > 0 && doneCount === total && running === 0 && !queue.length) {
      hideTimer = setTimer(finish, reducedMotion ? 0 : fadeDelayMs);
    }
  }

  function pump() {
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
        .then(() => { ready.add(task.id); })
        .catch(() => {
          task.attempts++;
          if (task.attempts < 4) {
            task.nextAt = now() + Math.min(8000, 500 * 2 ** task.attempts);
            queue.push(task);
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
      if (ready.has(id) || loading.has(id) ||
          queue.some((t) => t.id === id)) return false;
      queue.push({ id, run, priority, attempts: 0, nextAt: 0 });
      pump();
      update();
      return true;
    },
    markReady(id) { ready.add(id); loading.delete(id); update(); },
    skip: finish,
    get done() { return done; },
    get progress() {
      const total = want.size;
      const doneCount = [...want].filter((id) => ready.has(id)).length;
      return { done: doneCount, total };
    },
  };
}
