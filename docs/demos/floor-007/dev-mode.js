// dev-mode.js — 開發者模式（?dev=1 閘門，預設關）：座標/FPS/calls、傳送、飛行。純邏輯可測。
export const DEV_TELEPORTS = [
  { id:'spawn', label:'出生點', x:0, z:58 },
  { id:'viewpoint', label:'Lectio 觀景點', x:255, z:-246 },
  { id:'intel', label:'巷尾情報點', x:238, z:-231.7 },
  { id:'lectio', label:'Lectio 主城', x:255, z:-205 },
];
export function parseDevFlag(search){ try{ return new URLSearchParams(search).get('dev')==='1'; }catch{ return false; } }
export function flyVertical(keys){ return (keys.has('Space')?1:0) - ((keys.has('ControlLeft')||keys.has('KeyC'))?1:0); }
export function formatDevHud({x,y,z,fps,calls,fly}){ return `DEV x:${x.toFixed(1)} y:${y.toFixed(1)} z:${z.toFixed(1)} FPS:${Math.round(fps)} calls:${calls} fly:${fly?'ON (Space↑ C↓)':'OFF (F)'}`; }
// 測試入口機位（?view=<id>，白名單）：固定機位截圖/量測用，與玩家 dev 傳送分開。
// yaw 0 = 面向北方（-z）；pitch 正值微抬頭。hall 為大廳地下 cell 出生點（HALL_CONFIG 同步值）。
export const TEST_VIEWS = [
  { id:'beach', label:'海濱步道望主城', x:0, y:2.1, z:88, yaw:0, pitch:.02 },
  { id:'arena', label:'鬥技場南入口望場心', x:0, y:2.1, z:34, yaw:0, pitch:-.02 },
  { id:'casino', label:'賭場正面望圓頂', x:0, y:2.1, z:-44, yaw:0, pitch:.1 },
  { id:'hall', label:'賭場大廳出生點', x:0, y:-79, z:-88.4, yaw:0, pitch:-.05 },
];
export function parseTestView(search){
  try{
    const id = new URLSearchParams(search).get('view');
    return TEST_VIEWS.find(v => v.id === id) ?? null;
  }catch{ return null; }
}
