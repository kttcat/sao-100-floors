// F007 情報棋局最小原型 — deterministic core (browser + node)
// 規格: private kttcat/muse-rules-index #79。無隨機下注: seed 只決定開局重排,
// 對局中老手按習慣 deterministic 行動, 同局面必同結果。
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.ChessIntel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var W = 6, H = 7, AP_MAX = 20;
  var HABITS = [
    { id: 'midline', name: '搶中線', text: '落後必搶中線: 先往中央兩欄靠, 到中線後直線逼近委託人。' },
    { id: 'charger', name: '直線衝鋒', text: '與委託人同欄時衝 2 格, 否則橫移 1 格對齊委託人欄位。' },
    { id: 'hunter', name: '獵牽制者', text: '優先逼近最近的怪物子; 每第 3 回合改斜線逼近委託人(雙攻前搖)。' }
  ];
  function rng(seed) { // mulberry32, 只用於開局重排
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clone(s) { return JSON.parse(JSON.stringify(s)); }
  function key(x, y) { return x + ',' + y; }

  function newGame(seed) {
    var r = rng(seed);
    var cols = [0, 1, 2, 3, 4, 5];
    // Fisher-Yates with seeded rng: 重排老手欄位與習慣配對
    for (var i = cols.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1)); var t = cols[i]; cols[i] = cols[j]; cols[j] = t;
    }
    var habits = [0, 1, 2];
    for (var k = habits.length - 1; k > 0; k--) {
      var m = Math.floor(r() * (k + 1)); var u = habits[k]; habits[k] = habits[m]; habits[m] = u;
    }
    var clientCol = 2 + Math.floor(r() * 2); // 2 or 3
    return {
      seed: seed, turn: 0, ap: AP_MAX, status: 'playing', log: [], intelBought: 0, augments: [], pendingAugment: null, pinBonus: 0, shield: false, intelFree: false,
      client: { x: clientCol, y: H - 1 },
      guards: [{ x: clientCol - 1, y: H - 1, alive: true }, { x: clientCol + 1, y: H - 1, alive: true }],
      dealer: { x: 5, y: 0 }, // 莊家子: 不攻擊, 怪物子相鄰時情報免費
      enemies: [0, 1, 2].map(function (n) {
        return { x: cols[n * 2], y: 1 + (n % 2), habit: habits[n], pinned: 0, immune: false, revealed: false };
      })
    };
  }
  function occupied(s, x, y, ignore) {
    if (s.client.x === x && s.client.y === y && ignore !== 'client') return 'client';
    for (var i = 0; i < s.guards.length; i++)
      if (s.guards[i].alive && s.guards[i].x === x && s.guards[i].y === y && ignore !== 'g' + i) return 'g' + i;
    for (var j = 0; j < s.enemies.length; j++)
      if (s.enemies[j].x === x && s.enemies[j].y === y && ignore !== 'e' + j) return 'e' + j;
    if (s.dealer.x === x && s.dealer.y === y) return 'dealer';
    return null;
  }
  function sign(n) { return n > 0 ? 1 : n < 0 ? -1 : 0; }

  // 老手下一步(純函數): 回傳目標格, 不改 state。情報揭露與實際行動共用此函數,
  // 保證「買滿情報必能預測每一步」。
  function enemyIntent(s, idx, forTurn) {
    if (forTurn === undefined) forTurn = s.turn + 1;
    var e = s.enemies[idx];
    if (e.pinned > 0) return { x: e.x, y: e.y, pinned: true };
    var c = s.client, nx = e.x, ny = e.y;
    if (e.habit === 0) { // 搶中線
      if (e.x < 2) nx = e.x + 1; else if (e.x > 3) nx = e.x - 1;
      else { ny = e.y + sign(c.y - e.y); nx = e.x + sign(c.x - e.x); if (Math.abs(c.x - e.x) > 0 && ny !== e.y) nx = e.x; }
    } else if (e.habit === 1) { // 直線衝鋒
      if (e.x === c.x) ny = e.y + 2 * sign(c.y - e.y);
      else nx = e.x + sign(c.x - e.x);
    } else { // 獵牽制者
      if (forTurn % 3 === 0) { nx = e.x + sign(c.x - e.x); ny = e.y + sign(c.y - e.y); }
      else {
        var best = null, bd = 99;
        s.guards.forEach(function (g) {
          if (!g.alive) return;
          var d = Math.abs(g.x - e.x) + Math.abs(g.y - e.y);
          if (d < bd) { bd = d; best = g; }
        });
        var tgt = best || c;
        if (Math.abs(tgt.x - e.x) >= Math.abs(tgt.y - e.y)) nx = e.x + sign(tgt.x - e.x);
        else ny = e.y + sign(tgt.y - e.y);
      }
    }
    nx = Math.max(0, Math.min(W - 1, nx)); ny = Math.max(0, Math.min(H - 1, ny));
    // 被其他老手/莊家擋住則停留(deterministic)
    var occ = occupied(s, nx, ny, 'e' + idx);
    if (occ && occ !== 'client' && occ[0] !== 'g') { nx = e.x; ny = e.y; }
    return { x: nx, y: ny, pinned: false };
  }

  // 同時結算: 先由同一局面算出全部意圖, 撞格時序號小者先到、其餘停留。
  // UI 顯示的預測與實際行動共用此函數, 保證買滿情報可預測每一步。
  function intents(s, forTurn) {
    var claimed = {}, out = [];
    for (var i = 0; i < s.enemies.length; i++) {
      var it = enemyIntent(s, i, forTurn);
      var k = it.x + ',' + it.y;
      if (!it.pinned && claimed[k] && (it.x !== s.enemies[i].x || it.y !== s.enemies[i].y))
        it = { x: s.enemies[i].x, y: s.enemies[i].y, pinned: false, blocked: true };
      claimed[k] = true; out.push(it);
    }
    return out;
  }
  function enemyPhase(s) {
    var its = intents(s, s.turn); // turn 已遞增
    for (var i = 0; i < s.enemies.length; i++) {
      var e = s.enemies[i];
      if (e.pinned > 0) { e.pinned--; if (e.pinned === 0) e.immune = true; continue; }
      e.x = its[i].x; e.y = its[i].y; e.immune = false;
    }
    // 同時結算後才判逮住/棄子, 與 intents 預測一致
    s.enemies.forEach(function (e) {
      s.guards.forEach(function (g) {
        if (g.alive && g.x === e.x && g.y === e.y) { g.alive = false; s.log.push('怪物子棄子擋下老手'); }
      });
      if (e.x === s.client.x && e.y === s.client.y) { if (s.shield) { s.shield = false; e.y = Math.max(0, e.y - 2); s.log.push('提燈庇護抵擋一次'); } else { s.status = 'lost'; s.log.push('委託人被老手逮住'); } }
    });
  }

  // action: {type:'move',piece:'client'|'g0'|'g1',x,y} | {type:'pin',guard:0|1,enemy:n}
  //       | {type:'intel',enemy:n} | {type:'wait'}
  // 情報即步數: intel 耗 1 AP 且不觸發老手行動(買情報是思考, 不是落子);
  // 但 AP 總量有限, 買越多能走的步越少。莊家子相鄰怪物子時情報免費。
  var AUGMENTS = [
    { id: 'ap4', name: '潮汐步', text: '行動點 +4' },
    { id: 'pin1', name: '鐵索', text: '牽制持續 +1 回合' },
    { id: 'shield', name: '提燈庇護', text: '委託人被逮住時抵擋一次' },
    { id: 'intel', name: '情報網', text: '情報全免費' },
    { id: 'revive', name: '喚回', text: '復活一隻怪物子（無陣亡則 +2 行動點）' }
  ];
  function augmentChoices(s) {
    var r = rng(s.seed + s.turn * 7919), pool = AUGMENTS.slice(), out = [];
    for (var i = 0; i < 3; i++) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0].id);
    return out;
  }
  function intelPrice(s) {
    if (s.intelBought === 0 || s.intelFree) return 0; // 首購免費
    var near = s.guards.some(function (g) {
      return g.alive && Math.abs(g.x - s.dealer.x) + Math.abs(g.y - s.dealer.y) === 1;
    });
    return near ? 0 : 1;
  }
  function applyAction(s0, a) {
    var s = clone(s0);
    if (s.status !== 'playing') return { ok: false, reason: 'game-over', state: s0 };
    if (a.type === 'augment') {
      if (!s.pendingAugment || s.pendingAugment.indexOf(a.id) < 0) return { ok: false, reason: 'bad-augment', state: s0 };
      s.augments.push(a.id); s.pendingAugment = null;
      if (a.id === 'ap4') s.ap += 4;
      else if (a.id === 'pin1') s.pinBonus += 1;
      else if (a.id === 'shield') s.shield = true;
      else if (a.id === 'intel') s.intelFree = true;
      else if (a.id === 'revive') { var dead = s.guards.find(function (g) { return !g.alive; });
        if (dead) { dead.alive = true; dead.x = s.client.x; dead.y = Math.min(H - 1, s.client.y + 1); } else s.ap += 2; }
      s.log.push('強化: ' + a.id);
      return { ok: true, state: s };
    }
    if (s.pendingAugment) return { ok: false, reason: 'choose-augment', state: s0 };
    if (a.type === 'intel') {
      var e = s.enemies[a.enemy];
      if (!e || e.revealed) return { ok: false, reason: 'already-revealed', state: s0 };
      var price = intelPrice(s);
      if (s.ap < price) return { ok: false, reason: 'no-ap', state: s0 };
      s.ap -= price; s.intelBought++; e.revealed = true;
      s.log.push('情報: 老手' + (a.enemy + 1) + ' 習慣「' + HABITS[e.habit].name + '」');
      if (s.ap <= 0) s.status = 'lost';
      return { ok: true, state: s };
    }
    if (s.ap < 1) return { ok: false, reason: 'no-ap', state: s0 };
    if (a.type === 'move') {
      var p = a.piece === 'client' ? s.client : s.guards[Number(a.piece[1])];
      if (!p || p.alive === false) return { ok: false, reason: 'dead', state: s0 };
      if (Math.abs(a.x - p.x) + Math.abs(a.y - p.y) !== 1) return { ok: false, reason: 'not-adjacent', state: s0 };
      if (a.x < 0 || a.x >= W || a.y < 0 || a.y >= H) return { ok: false, reason: 'oob', state: s0 };
      if (occupied(s, a.x, a.y, a.piece)) return { ok: false, reason: 'occupied', state: s0 };
      p.x = a.x; p.y = a.y;
    } else if (a.type === 'pin') {
      var g = s.guards[a.guard], en = s.enemies[a.enemy];
      if (!g || !g.alive || !en) return { ok: false, reason: 'bad-pin', state: s0 };
      if (Math.abs(g.x - en.x) + Math.abs(g.y - en.y) !== 1) return { ok: false, reason: 'not-adjacent', state: s0 };
      if (en.pinned > 0 || en.immune) return { ok: false, reason: 'pin-immune', state: s0 };
      en.pinned = 2 + (s.pinBonus || 0); s.log.push('牽制老手' + (a.enemy + 1) + ' 兩回合');
    } else if (a.type !== 'wait') return { ok: false, reason: 'unknown', state: s0 };
    s.ap -= 1; s.turn += 1;
    if (s.client.y === 0) { s.status = 'won'; s.log.push('護送委託人到對岸'); return { ok: true, state: s }; }
    enemyPhase(s);
    if (s.status === 'playing' && (s.turn === 3 || s.turn === 6)) s.pendingAugment = augmentChoices(s);
    if (s.status === 'playing' && s.ap <= 0) { s.status = 'lost'; s.log.push('行動點耗盡'); }
    return { ok: true, state: s };
  }

  function legalActions(s) {
    if (s.pendingAugment) return s.pendingAugment.map(function (id) { return { type: 'augment', id: id }; });
    var acts = [{ type: 'wait' }];
    var pieces = ['client', 'g0', 'g1'];
    pieces.forEach(function (pid) {
      var p = pid === 'client' ? s.client : s.guards[Number(pid[1])];
      if (!p || p.alive === false) return;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var x = p.x + d[0], y = p.y + d[1];
        if (x >= 0 && x < W && y >= 0 && y < H && !occupied(s, x, y, pid))
          acts.push({ type: 'move', piece: pid, x: x, y: y });
      });
    });
    s.guards.forEach(function (g, gi) {
      if (!g.alive) return;
      s.enemies.forEach(function (e, ei) {
        if (Math.abs(g.x - e.x) + Math.abs(g.y - e.y) === 1 && e.pinned === 0 && !e.immune)
          acts.push({ type: 'pin', guard: gi, enemy: ei });
      });
    });
    return acts;
  }
  function stateKey(s) {
    return [s.client.x, s.client.y,
      s.guards.map(function (g) { return g.alive ? g.x + ',' + g.y : 'x'; }).join(';'),
      s.enemies.map(function (e) { return e.x + ',' + e.y + ',' + e.pinned + ',' + (e.immune ? 1 : 0); }).join(';'),
      s.turn % 3, s.ap, (s.pendingAugment||[]).join(','), s.pinBonus, s.shield?1:0].join('|');
  }
  // BFS 證明可通關(不買情報)。回傳最短行動序列或 null。
  function solve(seed, maxAp) {
    var start = newGame(seed); if (maxAp) start.ap = maxAp;
    var seen = {}; seen[stateKey(start)] = true;
    var queue = [{ s: start, path: [], score: start.client.y * 10 }];
    var iter = 0;
    while (queue.length && iter++ < 200000) {
      queue.sort(function (a, b) { return a.score - b.score; });
      var cur = queue.shift();
      var acts = legalActions(cur.s);
      for (var i = 0; i < acts.length; i++) {
        var r = applyAction(cur.s, acts[i]);
        if (!r.ok) continue;
        var path = cur.path.concat([acts[i]]);
        if (r.state.status === 'won') return path;
        if (r.state.status !== 'playing') continue;
        var k = stateKey(r.state);
        if (!seen[k]) { seen[k] = true;
          queue.push({ s: r.state, path: path, score: r.state.client.y * 10 + path.length - r.state.guards.filter(function(g){return g.alive;}).length * 2 }); }
      }
    }
    return null;
  }
  return { W: W, H: H, AP_MAX: AP_MAX, HABITS: HABITS, newGame: newGame,
    applyAction: applyAction, enemyIntent: enemyIntent, intents: intents, intelPrice: intelPrice,
    legalActions: legalActions, solve: solve, clone: clone, AUGMENTS: AUGMENTS, augmentChoices: augmentChoices };
});
