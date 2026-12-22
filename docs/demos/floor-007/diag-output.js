// diag-output.js — 診斷輸出（第七層）
// 把既有量測（boot-marks 時間線、__F007_PERF__、frameStats FPS）整理成
// 一份可複製的 JSON，貼回來就能判冷啟動／FPS／calls，不憑感覺。
// 全部本地：歷史只存 localStorage，不上傳；玩家按「複製診斷」才離開裝置。
//
// controllable 定義：bootMarks 的 interactive（首幀渲染完成且場景可操作），
// 不含玩家停留在主選單／LINK START 登入畫面的等待——場景在選單背景載入，
// 登入等待屬使用者時間，不計入冷啟動。
export const DIAG_VERSION = 'floor-007-2026-12-22-diag-output';
const HISTORY_KEY = 'f007_coldstart_history';
const HISTORY_CAP = 10;

const sec = (ms) => (ms == null || !Number.isFinite(ms) ? null : Math.round(ms) / 1000);
const round1 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);

export function readColdStartHistory(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage?.getItem(HISTORY_KEY) || '[]');
    return Array.isArray(list) ? list.slice(-HISTORY_CAP) : [];
  } catch { return []; }
}

// 冷啟動里程碑（秒，相對導覽開始）：html＝loading overlay 就位（t0），
// three＝模組載入完成，firstFrame＝首幀，controllable＝interactive。
export function coldStartSec({ t0 = 0, timeline = {} } = {}) {
  const at = (name) => (timeline[name] == null ? null : sec(t0 + timeline[name]));
  return {
    html: sec(t0),
    three: at('modules-loaded'),
    firstFrame: at('first-frame'),
    controllable: at('interactive'),
  };
}

// 本次冷啟動完成（controllable 有值）後寫入歷史一次，上限 10 筆。
export function recordColdStart(entry, storage = globalThis.localStorage) {
  if (!entry || entry.controllable == null) return readColdStartHistory(storage);
  const list = [...readColdStartHistory(storage), entry].slice(-HISTORY_CAP);
  try { storage?.setItem(HISTORY_KEY, JSON.stringify(list)); } catch { /* 隱私模式寫不進：診斷照常輸出，只是無歷史 */ }
  return list;
}

export function collectDiag({
  perf = {},
  timeline = {},
  t0 = 0,
  fpsAvg = null,
  history = [],
  viewport = null,
  dpr = null,
  ua = '',
  now = new Date(),
} = {}) {
  return {
    version: DIAG_VERSION,
    generatedAt: now.toISOString(),
    coldStartSec: coldStartSec({ t0, timeline }),
    coldStartHistory: history,
    // spawn 為 epoch 毫秒（與其他線 schema 一致）：由 timeOrigin + t0 + interactive
    // 回推出生時刻，不用複製當下的 Date.now()，否則每次複製時間戳都變。
    funnel: { spawn: timeline.interactive == null ? null
      : Math.round((globalThis.performance?.timeOrigin ?? Date.now()) + t0 + timeline.interactive) },
    fpsAvg: round1(fpsAvg),
    drawCalls: perf.calls ?? null,
    triangles: perf.triangles ?? null,
    quality: perf.tier ? `${perf.tier} L${perf.level ?? 0}` : null,
    zone: {
      hallInside: Boolean(perf.hallInside),
      exploreOn: Boolean(perf.exploreOn),
      pos: Array.isArray(perf.pos) ? perf.pos.map(round1) : null,
    },
    viewport,
    dpr,
    ua,
  };
}

// 複製：clipboard API 與 1.5 秒逾時競速（某些瀏覽器 promise 會懸著不回），
// 失敗退回舊式 textarea + execCommand；再失敗回 false，由呼叫端顯示文字手動複製。
export async function copyText(text, nav = globalThis.navigator, doc = globalThis.document) {
  try {
    if (nav?.clipboard?.writeText) {
      await Promise.race([
        nav.clipboard.writeText(text),
        new Promise((_, reject) => setTimeout(() => reject(new Error('clipboard timeout')), 1500)),
      ]);
      return true;
    }
    throw new Error('clipboard unavailable');
  } catch {
    try {
      const ta = doc.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      doc.body.appendChild(ta);
      ta.select();
      const ok = doc.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }
}

// 接線：perfHud 內的「📋 複製診斷」鈕。按下立即回饋，結果寫在鈕旁；
// 複製失敗把 JSON 顯示在 fallback 文字框供手動複製。
// 同時每秒取樣 __F007_PERF__.fps（近 60 秒平均），並在冷啟動完成後記歷史一次。
export function installDiagOutput({ button, feedback, fallback, getPerf, getFps, getTimeline, t0 = 0 } = {}) {
  if (!button) return null;
  const fpsSamples = [];
  let recorded = false;
  const tick = () => {
    const fps = getFps?.() ?? getPerf?.()?.fps;
    if (Number.isFinite(fps) && fps > 0) {
      fpsSamples.push(fps);
      if (fpsSamples.length > 60) fpsSamples.shift();
    }
    if (!recorded) {
      const entry = coldStartSec({ t0, timeline: getTimeline?.() || {} });
      if (entry.controllable != null) {
        recordColdStart({ at: new Date().toISOString(), ...entry });
        recorded = true;
      }
    }
  };
  const timer = setInterval(tick, 1000);
  tick();

  const build = () => collectDiag({
    perf: getPerf?.() || {},
    timeline: getTimeline?.() || {},
    t0,
    fpsAvg: fpsSamples.length ? fpsSamples.reduce((a, b) => a + b, 0) / fpsSamples.length : null,
    history: readColdStartHistory(),
    viewport: `${innerWidth}x${innerHeight}`,
    dpr: devicePixelRatio || 1,
    ua: navigator.userAgent,
  });

  button.addEventListener('click', async () => {
    if (feedback) feedback.textContent = '複製中…';
    const text = JSON.stringify(build(), null, 2);
    const ok = await copyText(text);
    if (feedback) feedback.textContent = ok ? '診斷資料已複製' : '複製失敗，請手動複製下方文字';
    if (fallback) {
      fallback.hidden = ok;
      if (!ok) { fallback.value = text; fallback.select?.(); }
    }
  });

  return { build, dispose: () => clearInterval(timer) };
}
