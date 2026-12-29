"use strict";

const $ = id => document.getElementById(id);
const tabs = ["陸上", "海上", "航空", "ヘリコプター", "宇宙"];
const types = [
  ["軽戦車", "中戦車", "重戦車", "駆逐戦車", "自走式対空砲", "対戦車ミサイル車両"],
  ["駆逐艦", "軽巡洋艦", "重巡洋艦", "巡洋戦艦", "戦艦", "潜水艦", "フリゲート", "魚雷艇", "砲艇", "駆潜艇", "装甲砲艇", "機雷敷設艦"],
  ["戦闘機", "ジェット戦闘機", "迎撃機", "重戦闘機", "攻撃機", "ジェット攻撃機", "爆撃機", "ジェット爆撃機", "急降下爆撃機", "雷撃機", "偵察無人機", "攻撃無人機"],
  ["攻撃ヘリコプター", "汎用ヘリコプター"],
  ["宇宙戦闘機", "宇宙攻撃機", "宇宙戦艦", "宇宙輸送船", "探査機", "宇宙ステーション"]
];
const ranks = "I II III IV V VI VII VIII IX X XI XII".split(" ");
const columns = 10;
const depth = 6;
const maxParents = 12;
const order = v => v.rank*depth + v.row;
let linking = false;
const icons = {
  link: "M5 4v12a4 4 0 1 0 4 4M5 14c0-6 13-2 13-9m-4 3 4-4 4 4",
  new: "M5 3h9l5 5v5M14 3v6h5M5 3v18h8m5-6v6m-3-3h6",
  folder: "M2 5h8l2 3h10v12H2z",
  save: "M3 3h14l4 4v14H3zM8 3v6h8V3M7 21v-8h10v8",
  export: "M12 16V3m-5 5 5-5 5 5M3 14v7h18v-7",
  undo: "M8 4 3 9l5 5M3 9h12a5 5 0 0 1 0 10H9",
  redo: "M16 4l5 5-5 5m5-5H9a5 5 0 0 0 0 10h6",
  plus: "M4 12h16M12 4v16", minus: "M4 12h16",
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  image: "M3 3h18v18H3zM3 17l6-6 4 4 3-3 5 5M16 7h.1",
  close: "M6 6l12 12M6 18 18 6",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4 0v-7",
  car: "M3 17v-6l3-6h12l3 6v6H3zm0-6h18M6 14h1m10 0h1M5 17v3m14-3v3",
  0: "M2 12h20l-3 6H5zM6 12l2-5h6l2 5m-2-4h9M6 15h12",
  1: "M2 13l10-3 10 3-4 6H6zM6 12V7h12v5M12 7V3m0 8v6",
  2: "M2 10l7 1L5 3h3l7 8h5q4 1 0 3h-5l-7 7H5l4-7H3z",
  3: "M3 16q1-7 8-6l4 4 7-6-1 6-7 3H5zM10 10V6M2 6h16M5 20h10",
  4: "M6 14Q10 4 21 3q0 10-11 15zM7 12H3l5-5h4m0 10v4l5-5v-3M3 21l3-3M15 9h.1"
};
function svg(tag, attrs) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
  return el;
}
function icon(key) {
  const el = svg("svg", {viewBox:"0 0 24 24", fill:"none", stroke:"currentColor",
    "stroke-width":1.8, "stroke-linejoin":"round", "stroke-linecap":"round", "aria-hidden":true});
  el.append(svg("path",{d:icons[key]}));
  return el;
}
function element(tag, text = "", cls = "") {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
}
document.querySelectorAll("[data-icon]").forEach(el => el.prepend(icon(el.dataset.icon)));
const atlas = new Image();
const blank = () => tabs.map(() => []);
let trees = blank();
let tab = 0, selected, scale = 1, dirty = false;
const list = () => trees[tab];
const current = () => list().find(v => v.id === selected);
const at = (rank,col,row=0) => list().find(v => v.rank === rank && v.col === col && v.row === row);
const title = v => v.name.trim() || "名称未設定";
const back = [], forward = [];
let timer;
function message(text) {
  const output = document.querySelector("output");
  output.textContent = text;
  output.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => output.hidden = true, 3500);
}
function snapshot() {
  return {trees:trees.map(items => items.map(v => ({...v}))), tab, selected};
}
function checkpoint() {
  back.push(snapshot());
  if (back.length > 40) back.shift();
  forward.length = 0;
  dirty = true;
  $("undo").disabled = false;
  $("redo").disabled = true;
}
function restore(from,to) {
  if (!from.length) return;
  to.push(snapshot());
  ({trees,tab,selected} = from.pop());
  dirty = true;
  render();
}
$("undo").onclick = () => restore(back,forward);
$("redo").onclick = () => restore(forward,back);
$("license").onclick = () => $("notice").showModal();
$("dismiss").onclick = () => $("notice").close();
document.addEventListener("keydown", e => {
  if ($("notice").open || $("shiftDialog").open) return;
  if (e.key === "Escape") {
    document.body.classList.remove("editing");
    linking = false;
    render();
  }
  if (!(e.ctrlKey || e.metaKey) || e.target.matches("input,textarea,select")) return;
  const key = e.key.toLowerCase();
  if (key === "z" || key === "y") {
    e.preventDefault();
    (key === "y" || e.shiftKey ? $("redo") : $("undo")).click();
  }
});
tabs.forEach((name,i) => {
  const button = element("button",name);
  button.prepend(icon(i));
  button.onclick = () => {
    linking = false;
    tab = i;
    selected = list()[0]?.id;
    $("viewport").scrollTo(0,0);
    render();
  };
  document.querySelector("nav").append(button);
});
function picture(v) {
  if (typeof v.image === "string") {
    const img = new Image();
    img.alt = "";
    img.src = v.image;
    return img;
  }
  const canvas = element("canvas");
  canvas.width = canvas.height = 410;
  const i = v.image;
  if (atlas.naturalWidth) {
    canvas.getContext("2d").drawImage(atlas,[0,410,817][i%3],Math.floor(i/3)*416,410,410,0,0,410,410);
  }
  return canvas;
}
function selectVehicle(v) {
  selected = v.id;
  document.body.classList.remove("wide");
  document.body.classList.add("editing");
  render();
}
function toggleEdge(a,b) {
  if (order(a) === order(b)) {
    message("上下の異なる段を選択してください");
    return;
  }
  const [source,target] = order(a)<order(b) ? [a,b] : [b,a];
  const remove = target.parents.includes(source.id);
  if (!remove && target.parents.length>=maxParents) {
    message("前提ビークルは1台につき12台までです");
    return render();
  }
  checkpoint();
  target.parents = remove ? target.parents.filter(id=>id!==source.id) : [...target.parents,source.id];
  render();
}
$("link").onclick = () => {
  linking = !linking;
  document.body.classList.remove("editing");
  render();
};
function add(rank,col,row=0) {
  linking = false;
  const last = Math.max(0,...list().filter(v=>v.rank===rank-1).map(v=>v.row));
  const previous = row ? at(rank,col,row-1) : at(rank-1,col,last);
  checkpoint();
  const v = {
    id:Math.max(0,...list().map(item => item.id))+1,
    rank, col, row, parents:previous ? [previous.id] : [],
    name:"新規ビークル", type:types[tab][0], br:1, image:null, notes:""
  };
  list().push(v);
  selectVehicle(v);
  document.querySelector(".active").scrollIntoView({block:"nearest",inline:"nearest"});
  $("name").select();
}
$("add").onclick = () => {
  for (let r=0; r<ranks.length; r++) {
    for (let c=0; c<Math.max(3,...list().map(v=>v.col+1)); c++) {
      if (!at(r,c)) return add(r,c);
    }
  }
  const next = Math.max(...list().map(v=>v.col))+1;
  if (next < columns) return add(0,next);
  for (let row=1;row<depth;row++) {
    for (let rank=0;rank<ranks.length;rank++) {
      for (let col=0;col<columns;col++) {
        if (!at(rank,col,row)) return add(rank,col,row);
      }
    }
  }
  message("全枠が使用中です");
};
$("remove").onclick = () => {
  checkpoint();
  trees[tab] = list().filter(v => v.id !== selected);
  list().forEach(v => { v.parents = v.parents.filter(id=>id!==selected); });
  selected = list()[0]?.id;
  document.body.classList.remove("editing");
  render();
};
$("close").onclick = () => {
  document.body.classList.remove("editing");
  document.body.classList.add("wide");
};
$("expand").onclick = () => {
  document.body.classList.toggle("wide");
  document.body.classList.toggle("editing");
};
function zoom(value) {
  scale = Math.min(1.6,Math.max(.4,Math.round(value*10)/10));
  $("reset").textContent = Math.round(scale*100)+"%";
  draw();
}
$("minus").onclick = () => zoom(scale-.1);
$("plus").onclick = () => zoom(scale+.1);
$("reset").onclick = () => zoom(1);

// The same coordinates drive the interactive grid and the PNG renderer.
function layout(print = false) {
  const cols = Math.max(print ? 1 : 3,...list().map(v=>v.col+1));
  const count = Math.min(ranks.length,Math.max(print ? 1 : 4,...list().map(v=>v.rank+(print?1:2))));
  const rows = [];
  const cells = new Map();
  for (const v of list()) cells.set(order(v)*columns+v.col,v);
  for (let rank = 0; rank < count; rank++) {
    const vehicles = list().filter(v => v.rank === rank);
    if (print && vehicles.length === 0) continue;
    const last = Math.max(0, ...vehicles.map(v => v.row));
    for (let row = 0; row <= last; row++) rows.push({rank, row});
  }
  const step = print ? 290 : Math.max(220,Math.min(330,($("viewport").clientWidth-122)/cols));
  const gap = Math.round(step*.1);
  const width = 122 + step*cols, height = 36 + rows.length*151;
  const x = c => 122 + c*step + gap/2;
  const y = r => 47 + r*151;
  const index = v => rows.findIndex(r=>order(r)===order(v));
  const arrows = [];
  const crossed = new Set();
  const byId = new Map(list().map(v=>[v.id,v]));
  for (const target of list()) {
    for (const id of target.parents) {
      const source = byId.get(id);
      const from = index(source), to = index(target);
      const a = x(source.col)+(step-gap)/2, b = x(target.col)+(step-gap)/2;
      const start = y(from)+92, end = y(to)-7;
      const points = [[a,start]];
      // Keep a direct vertical route through empty cells. Detour in a gutter if occupied.
      const between = rows.slice(from+1,to);
      const clear = col => between.every(r=>!cells.has(order(r)*columns+col));
      const col = clear(target.col) ? target.col : clear(source.col) ? source.col : null;
      let lane = b + (a>b || target.col===0 ? 1 : -1)*step/2;
      if (col!==null) {
        lane = x(col)+(step-gap)/2;
        between.forEach(r=>crossed.add(order(r)*columns+col));
      }
      const branch = start+22;
      const join = from+1===to ? branch : end-21;
      points.push([a,branch],[lane,branch],[lane,join],[b,join],[b,end],
        [b-5,end-6],[b,end],[b+5,end-6]);
      arrows.push({points,source,target});
    }
  }
  return {cols,rows,width,height,x,y,arrows,w:step-gap,index,cells,crossed};
}
function draw() {
  const tree = $("tree");
  const {cols,rows,width,height,x,y,arrows,w,cells,crossed} = layout();
  tree.style.zoom = scale;
  tree.style.width = width+"px";
  tree.style.height = height+"px";
  const lines = svg("svg",{width,height,fill:"none"});
  tree.replaceChildren(lines);
  rows.forEach(({rank,row},r)=>{
    const badge = element("div",row ? "第"+(row+1)+"段" : "Rank "+ranks[rank],"rank");
    if (!row) badge.prepend(element("b",ranks[rank]));
    badge.style.left = "14px";
    badge.style.top = y(r)+15+"px";
    tree.append(badge);
    if (r && !row) lines.append(svg("path",{d:"M8 "+(y(r)-32)+"H"+(width-8),stroke:"#374853"}));
    if (row+1<depth && rows[r+1]?.rank!==rank && !linking) {
      const more = element("button","＋ 段を追加","more");
      more.style.top = y(r)+52+"px";
      more.onclick = () => add(rank,0,row+1);
      tree.append(more);
    }
    for (let c=0; c<cols; c++) {
      const key = order({rank,row})*columns+c;
      const v = cells.get(key);
      const btn = element("button");
      Object.assign(btn.style,{left:x(c)+"px",top:y(r)+"px",width:w+"px"});
      if (v) {
        btn.className = v.id === selected ? "card active" : "card";
        btn.title = [title(v),v.type,v.notes].join("\n");
        const info = element("div");
        info.append(element("strong",title(v)),element("small",v.type),element("em","BR "+v.br.toFixed(1)));
        if (v.image !== null) btn.append(picture(v));
        btn.append(info);
        btn.onclick = () => {
          if (!linking) return selectVehicle(v);
          if (current() && selected!==v.id) return toggleEdge(current(),v);
          selected = selected===v.id ? undefined : v.id;
          render();
        };
      } else {
        if (linking) continue;
        btn.className = crossed.has(key) ? "slot crossed" : "slot";
        btn.append(icon("plus"));
        btn.title = "Rank "+ranks[rank]+"・"+(row+1)+"段・"+(c+1)+"列に追加";
        btn.setAttribute("aria-label",btn.title);
        btn.onclick = () => add(rank,c,row);
      }
      tree.append(btn);
    }
  });
  for (const {points,source,target} of arrows) {
    const highlight = linking && [source.id,target.id].includes(selected);
    lines.append(svg("polyline",{points:points.join(" "),stroke:highlight?"#ffe18d":"#76bcf3",
      "stroke-width":highlight?4:2.5,"stroke-linejoin":"round"}));
  }
}
new ResizeObserver(draw).observe($("viewport"));
function options(id, entries, value) {
  $(id).replaceChildren(...entries.map(([key,label]) => new Option(label,key)));
  $(id).value = value;
}
function shiftTargets() {
  return trees.filter((items, i) => i === tab || $("shiftScope").value === "all").flat();
}

function previewShift() {
  const items = shiftTargets();
  const delta = Number($("shiftAmount").value);
  $("shiftApply").disabled = !delta;
  if (!items.length) {
    $("shiftPreview").textContent = "対象のツリーにビークルがありません。";
    return;
  }
  if ($("shiftAmount").options.length === 1) {
    $("shiftPreview").textContent = "Rank I と XII が使用中のため、一括移動できません。";
    return;
  }
  const lines = [];
  trees.forEach((group, i) => {
    if (!group.length || (i !== tab && $("shiftScope").value !== "all")) return;
    const values = group.map(v => v.rank);
    const first = Math.min(...values);
    const last = Math.max(...values);
    const range = offset => first === last
      ? ranks[first + offset]
      : ranks[first + offset] + "〜" + ranks[last + offset];
    lines.push(tabs[i] + "（" + group.length + "台）　" + range(0) + " → " + range(delta));
  });
  $("shiftPreview").textContent = lines.join("\n");
}

function configureShift() {
  const values = shiftTargets().map(v => v.rank);
  const min = values.length ? -Math.min(...values) : 0;
  const max = values.length ? ranks.length - 1 - Math.max(...values) : 0;
  const entries = [];
  for (let delta = min; delta <= max; delta++) {
    entries.push([delta, delta > 0 ? "+" + delta : String(delta)]);
  }
  options("shiftAmount", entries, 0);
  $("shiftAmount").disabled = entries.length === 1;
  previewShift();
}

$("shift").onclick = () => {
  $("shiftScope").value = "current";
  $("shiftScope").options[0].textContent = tabs[tab] + "（現在のツリー）";
  configureShift();
  $("shiftDialog").showModal();
};
$("shiftScope").onchange = configureShift;
$("shiftAmount").onchange = previewShift;
$("shiftCancel").onclick = () => $("shiftDialog").close();
$("shiftApply").onclick = () => {
  const delta = Number($("shiftAmount").value);
  const items = shiftTargets();
  if (!delta || !items.length || !items.every(v => integer(v.rank + delta, ranks.length - 1))) return;
  checkpoint();
  for (const v of items) v.rank += delta;
  $("shiftDialog").close();
  render();
  document.querySelector(".card.active")?.scrollIntoView({block:"nearest", inline:"nearest"});
  message(items.length + "台のランクを移動しました");
};

function render() {
  document.querySelectorAll("nav button").forEach((el,i)=>el.setAttribute("aria-pressed",tab===i));
  $("undo").disabled = !back.length;
  $("redo").disabled = !forward.length;
  draw();
  const v = current();
  $("link").disabled = list().length<2 && !linking;
  $("link").setAttribute("aria-pressed",linking);
  $("hint").hidden = !linking;
  $("hint").textContent = !v ? "接続の基準となるカードを選択してください" :
    "「"+title(v)+"」と接続するカードを選択。再クリックで線を解除。基準の変更は選択中のカードをクリック。終了は「接続」または Esc";
  $("empty").textContent = linking ? "基準となるカードを選択してください" : "空き枠の「＋」からビークルを追加できます。";
  $("empty").hidden = !!v;
  $("editor").hidden = !v;
  if (!v) return;
  $("preview").hidden = v.image === null;
  $("preview").replaceChildren();
  if (v.image !== null) $("preview").append(picture(v));
  $("clear").disabled = v.image === null;
  $("name").value = v.name;
  $("br").value = v.br.toFixed(1);
  $("notes").value = v.notes;
  const known = types[tab].includes(v.type);
  options("type",[...types[tab].map(t=>[t,t]),["","その他"]],known ? v.type : "");
  $("custom").hidden = known;
  $("custom").value = known ? "" : v.type;
  options("rank",ranks.map((label,i)=>[i,label]),v.rank);
  options("col",Array.from({length:columns},(_,i)=>[i,i+1]),v.col);
  options("row",Array.from({length:depth},(_,i)=>[i,i+1]),v.row);
  const candidates = list().filter(p=>order(p)<order(v) && !v.parents.includes(p.id));
  options("parent",[[0,candidates.length ? "選択して追加" : "候補なし"],
    ...candidates.map(p=>[p.id,ranks[p.rank]+" · "+(p.row+1)+"段 · "+title(p)])],0);
  $("parent").disabled = !candidates.length;
  $("connections").replaceChildren();
  for (const p of list()) {
    const before = v.parents.includes(p.id);
    if (!before && !p.parents.includes(v.id)) continue;
    const remove = element("button",(before?"前提　":"派生　")+title(p)+"　×");
    remove.title = title(p)+" との接続を解除";
    remove.onclick = () => toggleEdge(v,p);
    $("connections").append(remove);
  }
}
for (const key of ["rank","row","col","parent","type"]) {
  $(key).onchange = e => {
    const v = current();
    const value = key === "type" ? e.target.value : Number(e.target.value);
    if (key === "parent") {
      if (value) toggleEdge(v,list().find(p=>p.id===value));
      return;
    }
    if (key !== "type") {
      const next = {...v,[key]:value};
      if (at(next.rank,next.col,next.row)) {
        message("この枠は使用中です。空き枠を選んでください");
        return render();
      }
      const invalid = list().some(item => (v.parents.includes(item.id) && order(item)>=order(next))
        || (item.parents.includes(v.id) && order(item)<=order(next)));
      if (invalid) {
        message("移動前に順序が逆転する前提関係を解除してください");
        return render();
      }
    }
    checkpoint();
    v[key] = value;
    render();
    if (key==="type" && !value) $("custom").focus();
    document.querySelector(".active").scrollIntoView({block:"nearest",inline:"nearest"});
  };
}
for (const id of ["name","custom","br","notes"]) {
  const field = $(id);
  let started = false;
  field.oninput = () => {
    if (id==="br" && (!field.value || !field.validity.valid)) return;
    if (!started) checkpoint();
    started = true;
    current()[id==="custom" ? "type" : id] = id==="br" ? Number(field.value) : field.value;
    draw();
  };
  field.onblur = () => {
    started = false;
    if (id==="br" && current()) field.value = current().br.toFixed(1);
  };
}
render();

const directory = "%APPDATA%\\Stormworks\\data\\vehicles";
$("path").onclick = async () => {
  try {
    await navigator.clipboard.writeText(directory);
    message("画像選択画面のアドレス欄に貼り付けてください");
  } catch {
    message("パスをコピーできませんでした。画像選択画面でフォルダを指定してください");
  }
};
const maxProject = 32 * 1024 * 1024;
function check(ok) {
  if (!ok) throw new Error("Invalid input");
}
async function loadImage(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
async function importPicture(file, target) {
  if (!file || !target) return;
  const url = URL.createObjectURL(file);
  try {
    check(["image/png","image/jpeg","image/webp"].includes(file.type) && file.size<=10*1024*1024);
    const img = await loadImage(url);
    check(img.width*img.height<=24000000);
    const factor = Math.min(1,640/Math.max(img.width,img.height));
    const canvas = element("canvas");
    canvas.width = Math.max(1,Math.round(img.width*factor));
    canvas.height = Math.max(1,Math.round(img.height*factor));
    canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
    const data = canvas.toDataURL("image/webp",.9);
    if (target !== current()) return;
    if (new Blob([JSON.stringify(trees)]).size + data.length - (target.image?.length || 0) > maxProject-100) {
      return message("保存容量の上限（32 MB）を超えます");
    }
    checkpoint();
    target.image = data;
    render();
  } catch {
    message("PNG・JPEG・WebP（10 MB、2400万画素以下）を選択してください");
  } finally {
    URL.revokeObjectURL(url);
  }
}
// Only read the selected image. File System Access handles can be blocked in AppData.
$("choose").onclick = () => $("picture").click();
$("picture").onchange = e => {
  importPicture(e.target.files[0],current());
  e.target.value = "";
};
$("clear").onclick = () => {
  checkpoint();
  current().image = null;
  render();
};
function download(blob,name) {
  const link = element("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
$("save").onclick = () => {
  const file = new Blob([JSON.stringify({version:2,trees})],{type:"application/json"});
  if (file.size>maxProject) return message("32 MBを超えています。画像を減らしてください");
  download(file,"StormTechTree.json");
  dirty = false;
};
function replaceProject(data) {
  if (dirty && !confirm("未保存の変更を破棄して全ツリーを置き換えますか？")) return;
  linking = false;
  trees = data;
  tab = Math.max(0,trees.findIndex(items=>items.length));
  selected = list()[0]?.id;
  back.length = forward.length = 0;
  dirty = false;
  $("viewport").scrollTo(0,0);
  render();
}
$("fresh").onclick = () => replaceProject(blank());
$("open").onclick = () => $("project").click();
const integer = (n,max) => Number.isInteger(n) && n>=0 && n<=max;
const short = (s,n) => typeof s==="string" && s.length<=n;
async function validate(data) {
  check([1,2].includes(data.version) && Array.isArray(data.trees) && data.trees.length===tabs.length);
  const result = blank();
  for (const [index,items] of data.trees.entries()) {
    check(Array.isArray(items) && items.length<=columns*ranks.length*depth);
    const group = result[index];
    for (const item of items) {
      const {id,name,type,rank,col,br,notes,image} = item;
      const row = data.version===1 ? 0 : item.row;
      const parents = data.version===1 ? (item.parent===0 ? [] : [item.parent]) : item.parents;
      check(Array.isArray(parents) && parents.length<=maxParents && new Set(parents).size===parents.length);
      check(parents.every(n=>integer(n,1000000000) && n>0));
      check(integer(id,1000000000) && id>0 && integer(row,depth-1));
      check(integer(rank,ranks.length-1) && integer(col,columns-1));
      check(!group.some(v=>v.id===id || (v.rank===rank && v.col===col && v.row===row)));
      check(short(name,48) && short(type,32) && short(notes,2000));
      check(Number.isFinite(br) && integer(br*10,999));
      if (image!==null && !integer(image,8)) {
        check(short(image,2400000) && /^data:image\/(webp|png);base64,[A-Za-z0-9+/]+=*$/.test(image));
        const img = await loadImage(image);
        check(img.width<=640 && img.height<=640);
      }
      group.push({id,name,type,rank,row,col,parents,br,notes,image});
    }
    const byId = new Map(group.map(v=>[v.id,v]));
    check(group.every(v=>v.parents.every(id=>byId.has(id) && order(byId.get(id))<order(v))));
  }
  return result;
}
$("project").onchange = async e => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    check(file.size<=maxProject);
    const data = await validate(JSON.parse(await file.text()));
    // Older projects reference the sample sheet by index.
    if (data.some(group=>group.some(v=>typeof v.image==="number"))) {
      if (!atlas.src) atlas.src = "vehicles.png";
      await atlas.decode();
    }
    replaceProject(data);
  } catch {
    message("保存ファイルが不正か、32 MBを超えています");
  }
};
window.addEventListener("beforeunload",e=>{
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
});
function drawExportGrid(ctx, grid) {
  const {width, height, rows, y, arrows} = grid;
  ctx.fillStyle = "#101820";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#263542";
  for (let top = 6; top < height; top += 13) {
    for (let left = 6; left < width; left += 13) {
      ctx.fillRect(left, top, 1.3, 1.3);
    }
  }

  rows.forEach(({rank, row}, i) => {
    if (row) return;
    if (i) {
      ctx.fillStyle = "#354857";
      ctx.fillRect(14, y(i) - 30, width - 28, 1);
    }
    ctx.save();
    ctx.translate(20, y(i) + 16);
    ctx.transform(1, 0, -0.25, 1, 0, 0);
    ctx.fillStyle = "#233340";
    ctx.fillRect(0, 0, 102, 30);
    const silver = ctx.createLinearGradient(0, 0, 32, 30);
    silver.addColorStop(0, "#e1f1fc");
    silver.addColorStop(1, "#839ba9");
    ctx.fillStyle = silver;
    ctx.fillRect(0, 0, 33, 30);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#14202b";
    ctx.font = '900 16px "Segoe UI", sans-serif';
    ctx.fillText(ranks[rank], 16.5, 15, 27);
    ctx.fillStyle = "#e2edf6";
    ctx.font = '600 14px "Segoe UI", sans-serif';
    ctx.fillText("Rank " + ranks[rank], 67, 15, 59);
    ctx.restore();
  });

  ctx.strokeStyle = "#76bcf3";
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  for (const {points} of arrows) {
    ctx.beginPath();
    points.forEach(point => ctx.lineTo(...point));
    ctx.stroke();
  }
}

function drawExportCard(ctx, v, img, grid) {
  const {x, y, w, index} = grid;
  ctx.save();
  ctx.translate(x(v.col), y(index(v)));
  const surface = ctx.createLinearGradient(0, 0, w, 92);
  surface.addColorStop(0, "#24333f");
  surface.addColorStop(1, "#19232d");
  ctx.beginPath();
  ctx.roundRect(0, 0, w, 92, 6);
  ctx.fillStyle = surface;
  ctx.shadowColor = "#0005";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#546a7b";
  ctx.stroke();

  if (img) {
    const factor = Math.min(108 / img.width, 82 / img.height);
    const iw = img.width * factor, ih = img.height * factor;
    ctx.drawImage(img, 60 - iw / 2, 46 - ih / 2, iw, ih);
  }
  const left = img ? 120 : 16;
  const available = w - left - 12;
  ctx.fillStyle = "#f3f7fc";
  ctx.font = '700 16px "Segoe UI", "Yu Gothic UI", sans-serif';
  ctx.fillText(title(v), left, 30, available);
  ctx.fillStyle = "#b1c3d0";
  ctx.font = '13px "Segoe UI", "Yu Gothic UI", sans-serif';
  ctx.fillText(v.type, left, 52, available);
  ctx.fillStyle = "#57bdff";
  ctx.font = "bold 14px Consolas, monospace";
  ctx.textAlign = "right";
  ctx.fillText("BR " + v.br.toFixed(1), w - 12, 77);
  ctx.restore();
}

$("export").onclick = async () => {
  if (!list().length) return message("ビークルを追加してください");
  const grid = layout(true);
  const {width, height} = grid;
  const category = tabs[tab];
  const items = list().map(v => ({...v}));
  const canvas = element("canvas");
  const ratio = Math.min(2, 15000 / height, Math.sqrt(26000000 / (width * height)));
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  ctx.imageSmoothingQuality = "high";
  drawExportGrid(ctx, grid);
  try {
    if (items.some(v => typeof v.image === "number")) await atlas.decode();
    for (const v of items) {
      let img = null;
      if (typeof v.image === "string") img = await loadImage(v.image);
      else if (v.image !== null) img = picture(v);
      drawExportCard(ctx, v, img, grid);
    }
    canvas.toBlob(blob => {
      if (blob) download(blob, "StormTechTree-" + category + ".png");
      else message("PNG生成に失敗しました");
    });
  } catch {
    message("書き出しに失敗しました。画像を確認してください");
  }
};
