// bigmap-canvas.js — F007 大地圖 Canvas2D 依 v6.3 SVG/JSON/YAML 重建 fork 試作：?bigmap=canvas 才載入。
// 來源：f007_map_v6_3.yaml/.json/.geojson（schema f007-map/1, v6.3, 2026-12-30）
//   + f007_map_v6_3_16x9_clipfix.svg（地理圖層：海/單面山/河/平原）。
// 狀態照來源：draft; no construction approved (#61)。px 為 SVG disc frame 0-1000
//   非公制、scale undefined；route px 為 Douglas-Peucker 簡化，SVG 持精確曲線。
// 與 demo 米制座標（Lectio 傳送門廣場 248,-142／瞭望塔 255,-254）無對應欄位：
//   v6.3 Lectio 在 px(796,520) 圓形核心 r58、轉移門同點；港區山城 1:1 約 184m
//   為 SVG 右側 inset，非 disc 座標。本檔不把 demo 座標硬套進 v6.3。
// 地理結構（SVG）：圓盤 r450@(500,500)；常夏海在南→東南；北部石灰岩單面山
//   北崖+南麓緩坡、極北山帶 backdrop 不可達；河由邊界泉源(664,100)經水口
//   (668,188)南流至海（JSON 無河 polyline，河線為 SVG 視覺近似，標 †）；
//   中部韋爾迪亞草原、西部森林/鞍部、西南骸骨草原、南部港灣鹽田/魚市。
// 路線（JSON px）：順風之路藍（平坦長、經沃爾普塔）、逆風之路橙（萊克西奧出發、
//   經特里布拉/鞍部、陡）、賭場北隘口支線虛線†、北路/萊克西奧南路/賭場道灰。
// website shell 試作未公開；無旗標 index 不載入，逐字現行。不改數值。
export const V63 = {"pins":[{"id":1,"name_zh":"迷宮塔","name_en":"Labyrinth Tower","px":[127,588],"category":"hostile_zone","inferred":false,"map_xy":[-136,29],"note":null},{"id":2,"name_zh":"骸骨草原","name_en":"Skeleton Prairie","px":[178,700],"category":"hostile_zone","inferred":false,"map_xy":null,"note":null},{"id":3,"name_zh":"搖晃巨岩之森","name_en":"Shaking Rock Forest","px":[300,452],"category":"wild_poi","inferred":false,"map_xy":null,"note":null},{"id":4,"name_zh":"哈林樹宮","name_en":"Halin Arboreal Palace","px":[346,340],"category":"wild_poi","inferred":false,"map_xy":null,"note":null},{"id":5,"name_zh":"特里布拉村","name_en":"Tribra Village","px":[240,486],"category":"settlement","inferred":false,"map_xy":[-107,98],"note":null},{"id":6,"name_zh":"鞍部山口","name_en":"Saddle Pass","px":[190,536],"category":"wild_poi","inferred":true,"map_xy":[-125,82],"note":"West Spur †; map.yaml y-north"},{"id":7,"name_zh":"韋爾迪亞草原","name_en":"Verdian Prairie","px":[520,572],"category":"wild_poi","inferred":false,"map_xy":null,"note":null},{"id":8,"name_zh":"沃爾普塔","name_en":"Volupta · Arena & Casino","px":[490,652],"category":"settlement","inferred":false,"map_xy":null,"note":"arena shown open, diameter 42 m (D26)"},{"id":9,"name_zh":"港灣與鹽田","name_en":"Harbor & Salt Pans","px":[404,796],"category":"service_economy","inferred":true,"map_xy":null,"note":"Harbor & Salt Pans †"},{"id":10,"name_zh":"驛站涼亭","name_en":"Waystation","px":[644,676],"category":"service_economy","inferred":false,"map_xy":null,"note":null},{"id":11,"name_zh":"萊克西奧都會","name_en":"Lectio Metropolis","px":[796,520],"category":"settlement","inferred":false,"map_xy":null,"note":"D1 gate at ring center; D14 metropolis"},{"id":12,"name_zh":"風車台","name_en":"Windmill Terrace","px":[700,522],"category":"service_economy","inferred":false,"map_xy":null,"note":"D37 replaces Quarry; windmill landmark exists in repo (second-city.js); pumping backup is a proposal; position schematic"},{"id":13,"name_zh":"邊界泉源","name_en":"Boundary Spring †","px":[664,100],"category":"wild_poi","inferred":true,"map_xy":null,"note":"D6 world rule; proposal"},{"id":14,"name_zh":"港區魚市","name_en":"Harbor Fish Market","px":[614,834],"category":"service_economy","inferred":false,"map_xy":null,"note":"D37 replaces Fishing Village; morning fish market and port labour +300 Col/day are repo-backed"}],"routes":[{"id":"tailwind_road","name_zh":"順風之路","name_en":"Tailwind Road","kind":"main_route","px":[[810,722],[750,704],[710,697],[674,694],[587,692],[490,700],[445,777],[420,811],[404,824],[396,827],[379,827],[361,822],[343,814],[303,788],[290,777],[268,751],[234,702],[220,677],[211,667],[202,661],[182,653],[130,640]],"note":"flat, long; passes Volupta"},{"id":"headwind_road","name_zh":"逆風之路","name_en":"Headwind Road","kind":"main_route","px":[[797,464],[536,482],[297,490],[259,496],[233,504],[193,532],[186,545],[169,611],[156,643],[152,649],[147,650],[130,640]],"map_waypoints":[[128,118],[60,112],[0,108],[-52,106],[-88,104],[-107,98],[-125,82],[-122,64],[-118,18],[-136,29]],"from_id":"lexio (rename to lectio pending, D15)","note":"D2; D40: old hand-picked north-edge waypoints (about 7% shorter than tailwind, climb about 35 m); replaces min-cost waypoints"},{"id":"headwind_casino_spur","name_zh":"賭場北隘口支線","name_en":"Casino North Gap Spur","kind":"optional_spur","px":[[490,484],[491,515],[493,548],[490,578]],"map_waypoints":[[0,108],[0,102],[0,96]],"note":"D18 proposal"},{"id":"north_track","name_zh":"北路（原採石場路）","name_en":"North Track","kind":"minor_road","px":[[760,240],[790,360],[796,411],[796,462]],"note":"dead end after quarry removal; unlabelled in map"},{"id":"lectio_south_road","name_zh":"萊克西奧南路","name_en":"Lectio South Road","kind":"minor_road","px":[[810,722],[804,638],[796,578]]},{"id":"volupta_casino_road","name_zh":"沃爾普塔賭場道","name_en":"Volupta Casino Road","kind":"minor_road","px":[[490,700],[499,644],[512,611],[518,603],[526,595],[560,580]]}],"areas":[{"id":"lectio_core","name_zh":"萊克西奧圓形核心區","center_px":[796,520],"radius_px":58},{"id":"volupta_arena","name_zh":"沃爾普塔鬥技場","center_px":[490,700],"radius_px":46},{"id":"world_disc","name_zh":"樓層圓盤","center_px":[500,500],"radius_px":450}],"points":[{"id":"teleport_gate","name_zh":"轉移門（跨層）","px":[796,520],"note":"D1 only cross-floor gate"},{"id":"water_gap","name_zh":"水口","px":[668,188],"inferred":true,"note":"D24 separate from #61 central gap"}]};
const ROUTE_STYLE = {
  tailwind_road:{color:'#2f6fb2',width:3.2,dash:[]},
  headwind_road:{color:'#e07b1f',width:3.2,dash:[]},
  headwind_casino_spur:{color:'#8a6d14',width:2,dash:[4,4]},
  north_track:{color:'#7a7264',width:2,dash:[]},
  lectio_south_road:{color:'#7a7264',width:2,dash:[]},
  volupta_casino_road:{color:'#7a7264',width:2,dash:[]},
};
function label(g,t,x,y,{align='left',color='#2b2620',size=11,bold=true}={}){
  g.font=`${bold?'bold ':''}${size}px sans-serif`;g.textAlign=align;g.textBaseline='middle';
  g.lineWidth=3;g.strokeStyle='rgba(243,234,216,0.92)';g.strokeText(t,x,y);
  g.fillStyle=color;g.fillText(t,x,y);
}
// 純繪圖：px frame 0-1000 等比置中，北朝上。
export function drawBigMapCanvas(g,w,h){
  const s=Math.min(w,h)/1000, ox=(w-1000*s)/2, oy=(h-1000*s)/2;
  const P=p=>[ox+p[0]*s,oy+p[1]*s];
  g.fillStyle='#20242c';g.fillRect(0,0,w,h);
  // 圓盤陸地
  let [cx,cy]=P([500,500]);
  g.fillStyle='#ddd6b8';g.beginPath();g.arc(cx,cy,450*s,0,7);g.fill();
  g.save();g.beginPath();g.arc(cx,cy,450*s,0,7);g.clip();
  // 北部單面山帶（SVG 地理層近似多邊形，非 JSON 資料）
  g.fillStyle='#c9bfa0';g.beginPath();
  [[80,430],[150,300],[320,190],[560,120],[800,150],[930,300],[900,360],[700,300],[480,260],[260,330],[120,470]]
    .forEach((p,i)=>{const q=P(p);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);});
  g.closePath();g.fill();
  g.fillStyle='#b7c49a';g.beginPath(); // 中部草原/森林綠帶近似
  [[180,560],[300,400],[520,360],[760,430],[820,600],[560,700],[300,680],[180,620]]
    .forEach((p,i)=>{const q=P(p);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);});
  g.closePath();g.fill();
  // 常夏海：南→東南（SVG；JSON 無海岸線資料，海岸為視覺近似）
  g.fillStyle='#8fc3d9';g.beginPath();
  [[60,900],[300,860],[560,850],[800,790],[950,700],[1000,760],[1000,1000],[0,1000],[0,940]]
    .forEach((p,i)=>{const q=P(p);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);});
  g.closePath();g.fill();
  // 河：邊界泉源→水口→萊克西奧西→海（SVG 視覺近似†，JSON 無 polyline）
  g.strokeStyle='#5b9bc4';g.lineWidth=Math.max(1.5,3*s);g.lineCap='round';g.beginPath();
  [[664,100],[668,188],[680,330],[700,520],[720,700],[760,830]].forEach((p,i)=>{const q=P(p);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);});
  g.stroke();
  // 區域圓（JSON areas）
  for(const a of V63.areas){ if(a.id==='world_disc')continue;
    const q=P(a.center_px);g.strokeStyle='rgba(90,80,60,0.55)';g.lineWidth=1.2;
    g.beginPath();g.arc(q[0],q[1],a.radius_px*s,0,7);g.stroke(); }
  // 路線（JSON routes px 逐點）
  for(const r of V63.routes){ const st=ROUTE_STYLE[r.id]||{color:'#555',width:2,dash:[]};
    g.strokeStyle=st.color;g.lineWidth=st.width;g.setLineDash(st.dash);g.beginPath();
    r.px.forEach((p,i)=>{const q=P(p);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);});g.stroke(); }
  g.setLineDash([]);
  g.restore();
  g.strokeStyle='#8a7d5c';g.lineWidth=1.5;g.beginPath();g.arc(cx,cy,450*s,0,7);g.stroke();
  // pins（JSON 14 點，編號+名，†=inferred）
  const fs=Math.max(9,Math.min(12,w/28));
  for(const pin of V63.pins){ const q=P(pin.px);
    g.fillStyle=pin.category==='settlement'?'#c0392b':pin.category==='hostile_zone'?'#7d3c98':'#2e7d6b';
    g.beginPath();g.arc(q[0],q[1],Math.max(6,9*s),0,7);g.fill();
    label(g,String(pin.id),q[0],q[1],{align:'center',color:'#fff',size:fs-1});
    const off={5:[10,-8,'left'],6:[-10,6,'right'],11:[-4,16,'center'],12:[-8,12,'right'],13:[10,0,'left'],14:[10,0,'left']}[pin.id];
    const right=pin.px[0]<760;
    const [dx,dy,al]=off||[right?10:-10,0,right?'left':'right'];
    label(g,pin.name_zh+(pin.inferred?'†':''),q[0]+dx,q[1]+dy,{align:al,size:fs});
  }
  label(g,'第7層大地圖 v6.3',10,14,{size:13,color:'#f3ead8'});
  label(g,'順風之路',10,h-30,{size:10,color:'#7fb2dd'});
  label(g,'逆風之路（萊克西奧出發）',10,h-14,{size:10,color:'#f0a35e'});
  label(g,'N ↑',w-16,14,{align:'center',size:12,color:'#f3ead8'});
  label(g,'px 非公制・draft',w-10,h-14,{align:'right',size:9,bold:false,color:'#cfc7ae'});
  return {scale:s,pins:V63.pins.length,routes:V63.routes.length};
}
export function openBigMapCanvas(){
  const wrap=document.createElement('div');wrap.id='bigmap-canvas-wrap';
  wrap.style.cssText='position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(11,11,15,0.72);padding:12px;box-sizing:border-box';
  const box=document.createElement('div');
  box.style.cssText='position:relative;width:min(560px,100%);background:#20242c;border:2px solid #c9a227;border-radius:10px;overflow:hidden';
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-label','第7層大地圖 v6.3：順風之路與逆風之路、萊克西奧、沃爾普塔、迷宮塔');
  canvas.style.cssText='display:block;width:100%';
  const close=document.createElement('button');close.textContent='✕';
  close.setAttribute('aria-label','關閉大地圖');
  close.style.cssText='position:absolute;top:6px;right:6px;width:44px;height:44px;border:1px solid #c9a227;border-radius:8px;background:rgba(20,18,14,0.85);color:#f3ead8;font-size:18px';
  close.onclick=()=>wrap.remove();box.append(canvas,close);wrap.append(box);document.body.append(wrap);
  const draw=()=>{const w=box.clientWidth,h=w;const dpr=Math.min(2,window.devicePixelRatio||1);
    canvas.width=w*dpr;canvas.height=h*dpr;canvas.style.height=h+'px';
    const g=canvas.getContext('2d');g.scale(dpr,dpr);drawBigMapCanvas(g,w,h);};
  draw();window.addEventListener('resize',draw,{once:true});return wrap;
}
