// dual-battle.js — F007 雙戰場試點 fork：?dual=1 才載入，無旗標逐字現行。
// 內：自走棋競技；外：西北哈林森林樹宮探索。同一 roster 分兵、同一經濟。
// schema 對齊 gallery registry（id/name/en/category/forms）再擴怪物欄位。
export const MONSTERS = [
  { id:'npc-1', name:'鬣犬', en:'Hyena', category:'怪物', forms:['一般'], cost:1, power:3, faction:'捕捉隊', race:'獸', role:'前鋒' },
  { id:'npc-2', name:'巨蟹', en:'Crab', category:'怪物', forms:['一般'], cost:2, power:5, faction:'捕捉隊', race:'甲殼', role:'守衛' },
  { id:'npc-3', name:'樹宮斥候', en:'Tree scout', category:'怪物', forms:['一般'], cost:2, power:4, faction:'情報屋', race:'精靈', role:'情報' },
  { id:'npc-4', name:'商會護衛', en:'Guild guard', category:'怪物', forms:['一般'], cost:3, power:7, faction:'商會', race:'人', role:'守衛' },
  { id:'npc-5', name:'鈷藍騎士', en:'Cobalt knight', category:'怪物', forms:['一般'], cost:4, power:10, faction:'鈷藍家', race:'人', role:'前鋒' },
  { id:'npc-6', name:'橄欖飼育獸', en:'Olive beast', category:'怪物', forms:['一般'], cost:3, power:8, faction:'橄欖家', race:'獸', role:'支援' },
];
export const ECON = { startGold:10, rounds:24, baseIncome:5, interestCap:5, refreshCost:2, outerGold:3, outerChip:1, outerEvery:3 };
export function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
export function shopFor(seed, round){ const r=rng(seed*1000+round); return Array.from({length:5},()=>MONSTERS[Math.floor(r()*MONSTERS.length)].id); }
export function threeChoice(seed, round){ const pool=['晶片・攻','晶片・守','情報・揭示商店','情報・揭示羈絆','經濟・+4金','經濟・免費刷新']; const r=rng(seed*77+round); const out=[]; while(out.length<3){ const x=pool[Math.floor(r()*pool.length)]; if(!out.includes(x)) out.push(x); } if(out.every(x=>x.startsWith('經濟'))) out[0]='晶片・攻'; return out; }
export function createState(seed=7){ return { seed, round:1, gold:ECON.startGold, chips:0, roster:[], outer:[], shop:shopFor(seed,1), refreshed:false, outerUsedRound:0, log:[] }; }
export function innerPower(s){ return s.roster.filter((_,i)=>!s.outer.includes(i)).reduce((a,id)=>a+MONSTERS.find(m=>m.id===id).power,0); }
export function outerAvailable(s){ return s.round%ECON.outerEvery===0 && s.outerUsedRound!==s.round && !s.refreshed; }
export function doOuter(s){ if(!outerAvailable(s)||s.outer.length<1) return {ok:false,msg:'外層需每3回合、未刷新、至少分兵1隻'}; s.gold+=ECON.outerGold; s.chips+=ECON.outerChip; s.outerUsedRound=s.round; s.refreshed=true; s.log.push(`R${s.round} 西北探索 +3金 +1晶片（佔刷新）`); return {ok:true}; }
export function refresh(s){ if(s.refreshed||s.gold<ECON.refreshCost) return {ok:false}; s.gold-=ECON.refreshCost; s.refreshed=true; s.shop=shopFor(s.seed,s.round+100); return {ok:true}; }
export function buy(s,idx){ const m=MONSTERS.find(x=>x.id===s.shop[idx]); if(!m||s.gold<m.cost) return {ok:false}; s.gold-=m.cost; s.roster.push(m.id); s.shop[idx]=null; return {ok:true}; }
export function endRound(s){ const opp=4+s.round*2; const win=innerPower(s)>=opp; const interest=Math.min(ECON.interestCap,Math.floor(s.gold/10)); s.gold+=ECON.baseIncome+interest+(win?1:0); s.log.push(`R${s.round} 內戰場 ${innerPower(s)} vs ${opp} ${win?'勝':'敗'}`); s.round++; s.refreshed=false; s.outer=[]; s.shop=shopFor(s.seed,s.round); return {win,opp}; }
export function openDualBattle(seed=7){
  const s=createState(seed);
  const wrap=document.createElement('div'); wrap.id='f007Dual';
  wrap.style.cssText='position:fixed;inset:0;z-index:41;background:#10161f;color:#f3ead8;font-family:sans-serif;overflow:auto;padding:12px;box-sizing:border-box';
  document.body.appendChild(wrap);
  const name=id=>MONSTERS.find(m=>m.id===id)?.name||'—';
  function render(){
    const next3=threeChoice(s.seed,Math.ceil(s.round/6)*6);
    wrap.innerHTML=`<header style="display:flex;justify-content:space-between;align-items:center"><b>⚔ 雙戰場試點 seed=${s.seed}（公開）</b><button id="dbClose" style="min-height:44px;padding:8px 14px">關閉</button></header>
    <p>回合 ${s.round}/24・金 ${s.gold}・晶片 ${s.chips}・內戰力 ${innerPower(s)}（分兵 ${s.outer.length} 隻去西北）</p>
    <h3>🏟 內・自走棋競技 商店（刷新2金）</h3>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${s.shop.map((id,i)=>id?`<button data-buy="${i}" style="min-height:52px;padding:8px">${name(id)}<br>${MONSTERS.find(m=>m.id===id).cost}金・戰力${MONSTERS.find(m=>m.id===id).power}</button>`:'<span style="padding:8px">已購</span>').join('')}</div>
    <p><button id="dbRefresh" style="min-height:44px;padding:8px 14px" ${s.refreshed?'disabled':''}>刷新商店 2金</button>
    <button id="dbEnd" style="min-height:44px;padding:8px 14px">結束回合・內戰場結算</button></p>
    <h3>🌲 外・西北哈林森林樹宮（每3回合 +3金/+1晶片，佔刷新）</h3>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${s.roster.map((id,i)=>`<button data-outer="${i}" style="min-height:44px;padding:8px;${s.outer.includes(i)?'outline:3px solid #7fb069':''}">${s.outer.includes(i)?'🌲':'🏟'} ${name(id)}</button>`).join('')||'尚無棋子，先購物'}</div>
    <p><button id="dbOuter" style="min-height:44px;padding:8px 14px">派分兵探索（${outerAvailable(s)?'可執行':'本回合不可'}）</button></p>
    <h3>🎴 三選一預覽（seed公開，下一池）</h3><p>${next3.join(' ｜ ')}</p>
    <pre style="white-space:pre-wrap;font-size:13px">${s.log.slice(-6).join('\n')}</pre>`;
    wrap.querySelector('#dbClose').onclick=()=>wrap.remove();
    wrap.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{buy(s,+b.dataset.buy);render();});
    wrap.querySelectorAll('[data-outer]').forEach(b=>b.onclick=()=>{const i=+b.dataset.outer; s.outer=s.outer.includes(i)?s.outer.filter(x=>x!==i):[...s.outer,i]; render();});
    wrap.querySelector('#dbRefresh').onclick=()=>{refresh(s);render();};
    wrap.querySelector('#dbOuter').onclick=()=>{const r=doOuter(s); if(!r.ok)s.log.push(r.msg); render();};
    wrap.querySelector('#dbEnd').onclick=()=>{endRound(s);render();};
  }
  render(); return {state:s,close:()=>wrap.remove()};
}
