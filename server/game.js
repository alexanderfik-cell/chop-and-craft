import { randomUUID } from "node:crypto";

export const WORLD_W = 2400;
export const WORLD_H = 1800;
const EDGE = 70;
export const ZONES = {
  glade: { id: "glade", name: "Центральная поляна", bg: "#162b1e", grid: "rgba(255,255,255,0.03)", portals: [
    { id: "forest_n", to: "forest", targetX: 1200, targetY: WORLD_H - 350, x: 1200, y: EDGE, r: 76, label: "Лес ↑", color: "#22c55e" },
    { id: "forest_e", to: "forest", targetX: 350, targetY: 900, x: WORLD_W - EDGE, y: 900, r: 76, label: "Лес →", color: "#22c55e" },
    { id: "forest_s", to: "forest", targetX: 1200, targetY: 350, x: 1200, y: WORLD_H - EDGE, r: 76, label: "Лес ↓", color: "#22c55e" },
    { id: "forest_w", to: "forest", targetX: WORLD_W - 350, targetY: 900, x: EDGE, y: 900, r: 76, label: "Лес ←", color: "#22c55e" },
    { id: "to_cave", to: "cave", targetX: WORLD_W - 500, targetY: 900, x: 735, y: 780, r: 65, label: "Вход в Пещеру", color: "#a855f7" }
  ] },
  forest: { id: "forest", name: "Густой лес", bg: "#0f2217", grid: "rgba(34,197,94,0.04)", portals: [
    { id: "back_n", to: "glade", targetX: 1200, targetY: EDGE + 100, x: 1200, y: 150, r: 76, label: "На Поляну ↑", color: "#38bdf8" },
    { id: "back_e", to: "glade", targetX: WORLD_W - EDGE - 100, targetY: 900, x: WORLD_W - 150, y: 900, r: 76, label: "На Поляну →", color: "#38bdf8" },
    { id: "back_s", to: "glade", targetX: 1200, targetY: WORLD_H - EDGE - 100, x: 1200, y: WORLD_H - 150, r: 76, label: "На Поляну ↓", color: "#38bdf8" },
    { id: "back_w", to: "glade", targetX: EDGE + 100, targetY: 900, x: 150, y: 900, r: 76, label: "На Поляну ←", color: "#38bdf8" }
  ] },
  cave: { id: "cave", name: "Тёмная пещера", bg: "#161421", grid: "rgba(168,85,247,0.04)", portals: [
    { id: "cave_back", to: "glade", targetX: 800, targetY: 850, x: WORLD_W - 150, y: 900, r: 65, label: "На Поляну →", color: "#38bdf8" }
  ] }
};

export const RECIPES = [
  { id: "axe", name: "Топор", desc: "Дерево x2.5", cost: { wood: 10, stone: 5 }, type: "tool", item: { id: "axe", name: "Топор", icon: "🪓" } },
  { id: "pickaxe", name: "Кирка", desc: "Камень/руда x2.5", cost: { wood: 10, stone: 5 }, type: "tool", item: { id: "pickaxe", name: "Кирка", icon: "⛏️" } },
  { id: "sword", name: "Меч", desc: "Урон 36", cost: { wood: 8, iron: 5 }, type: "tool", item: { id: "sword", name: "Меч", icon: "🗡️" } },
  { id: "wall", name: "Деревянная стена", desc: "Начальная защита", cost: { wood: 8 }, type: "build", buildType: "wall" },
  { id: "turret", name: "Турель", desc: "Стреляет в зомби", cost: { wood: 15, stone: 10, iron: 5 }, type: "build", buildType: "turret" },
  { id: "heal", name: "Аптечка", desc: "+50 HP", cost: { wood: 6 }, type: "instant", action: "heal" },
  { id: "repair", name: "Ремонт Башни", desc: "+150 HP Башне", cost: { wood: 10, stone: 10 }, type: "instant", action: "repair" }
];
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function spawnNodes(zoneId) {
  const nodes = [];
  const add = (kind, count, r, hp, minX, maxX, minY, maxY) => {
    for (let i = 0; i < count; i++) nodes.push({ id: randomUUID(), kind, x: rand(minX, maxX), y: rand(minY, maxY), r, hp, maxHp: hp, damageStage: 0, respawnAt: 0 });
  };
  if (zoneId === "glade") { add("tree", 16, 34, 60, 250, 2150, 200, 1600); add("rock", 6, 30, 80, 280, 2120, 220, 1580); }
  if (zoneId === "forest") add("tree", 40, 36, 70, 180, 2220, 150, 1650);
  if (zoneId === "cave") { add("rock", 24, 32, 90, 160, 2200, 150, 1650); add("iron", 16, 30, 120, 160, 2200, 150, 1650); add("crystal", 12, 30, 110, 160, 2200, 150, 1650); }
  return nodes;
}

export function createChopCraftGame(roomPlayers) {
  const players = {};
  roomPlayers.forEach((p, idx) => {
    const a = (idx / Math.max(1, roomPlayers.length)) * Math.PI * 2;
    players[p.id] = { id: p.id, name: p.name, zone: "glade", x: 1200 + Math.cos(a) * 150, y: 900 + Math.sin(a) * 150, angle: 0, hp: 100, maxHp: 100, deadUntil: 0, attackAnim: 0, selectedSlot: 0, slots: [{ id: "hand", name: "Рука", icon: "✊" }, null, null, null, null, null], resources: { wood: 0, stone: 0, iron: 0, crystal: 0 }, portalCooldownUntil: 0, keys: { w: false, a: false, s: false, d: false } };
  });
  return { status: "playing", wave: 1, nextWaveAt: Date.now() + 25000, waveVotes: [], tower: { zone: "glade", x: 1200, y: 900, r: 72, hp: 1000, maxHp: 1000 }, nodes: { glade: spawnNodes("glade"), forest: spawnNodes("forest"), cave: spawnNodes("cave") }, structures: { glade: [], forest: [], cave: [] }, zombies: [], graves: [], bullets: [], log: ["CHOP & CRAFT запущен! Защищайте Башню и исследуйте Лес и Пещеру."], players };
}
function addLog(g, t) { g.log.push(t); if (g.log.length > 5) g.log.shift(); }
function spawnWave(g) {
  const count = 3 + g.wave * 2;
  for (let i = 0; i < count; i++) {
    const side = rand(0, 3), x = side === 1 ? WORLD_W - 80 : side === 3 ? 80 : rand(100, WORLD_W - 100), y = side === 0 ? 80 : side === 2 ? WORLD_H - 80 : rand(100, WORLD_H - 100);
    g.zombies.push({ id: randomUUID(), zone: "glade", x, y, r: 22, hp: 45 + g.wave * 12, maxHp: 45 + g.wave * 12, speed: 85 + Math.min(45, g.wave * 4), damage: 8 + g.wave * 2, attackCd: 0 });
  }
  if (g.zombies.filter(z => z.zone === "forest").length < 5) for (let i = 0; i < 4; i++) g.zombies.push({ id: randomUUID(), zone: "forest", x: rand(450, WORLD_W - 150), y: rand(150, WORLD_H - 150), r: 22, hp: 65, maxHp: 65, speed: 105, damage: 12, attackCd: 0 });
  if (g.zombies.filter(z => z.zone === "cave").length < 5) for (let i = 0; i < 4; i++) g.zombies.push({ id: randomUUID(), zone: "cave", x: rand(150, WORLD_W - 450), y: rand(150, WORLD_H - 150), r: 24, hp: 95, maxHp: 95, speed: 110, damage: 16, attackCd: 0 });
}

export function handleWaveVote(g, pid) {
  if (!g || g.status !== "playing") return { ok: false, error: "Игра недоступна." };
  if (!g.players[pid]) return { ok: false, error: "Игрок не найден." };
  if (!g.waveVotes.includes(pid)) g.waveVotes.push(pid);
  const total = Object.keys(g.players).length;
  if (total > 0 && g.waveVotes.length >= total) {
    spawnWave(g); g.waveStartedAt = Date.now();addLog(g, `Все готовы! Волна #${g.wave} началась.`); g.wave++; g.waveVotes = []; g.nextWaveAt = Date.now() + 35000;
    return { ok: true, started: true };
  }
  return { ok: true, started: false };
}

export function handlePlayerAttack(g, pid, angle) {
  const p = g.players[pid]; if (!p || g.status !== "playing" || p.deadUntil > Date.now()) return;
  p.angle = angle; p.attackAnim = Date.now() + 180;
  const itemId = p.slots[p.selectedSlot]?.id || "hand", hx = p.x + Math.cos(angle) * 55, hy = p.y + Math.sin(angle) * 55;
  const zDmg = itemId === "sword" ? 36 : itemId === "axe" ? 22 : 12;
  for (let i = g.zombies.length - 1; i >= 0; i--) { const z = g.zombies[i]; if (z.zone === p.zone && Math.hypot(z.x - hx, z.y - hy) <= z.r + 48) { z.hp -= zDmg; z.x += Math.cos(angle) * 24; z.y += Math.sin(angle) * 24; if (z.hp <= 0) { g.zombies.splice(i, 1); p.resources.wood += 2; } } }
  for (const n of g.nodes[p.zone] || []) if (n.hp > 0 && Math.hypot(n.x - hx, n.y - hy) <= n.r + 48) {
    let dmg = 10; if (n.kind === "tree" && itemId === "axe") dmg = 26; if (["rock", "iron", "crystal"].includes(n.kind) && itemId === "pickaxe") dmg = 26;
    n.hp -= dmg; n.damageStage = Math.min(4, Math.floor((1 - Math.max(0, n.hp) / n.maxHp) * 5));
    if (n.hp <= 0) { n.hp = 0; n.damageStage = 0; n.respawnAt = Date.now() + 18000; if (n.kind === "tree") p.resources.wood += rand(4, 7); if (n.kind === "rock") p.resources.stone += rand(3, 6); if (n.kind === "iron") p.resources.iron += rand(2, 4); if (n.kind === "crystal") p.resources.crystal += rand(2, 3); }
    break;
  }
}

export function handlePlayerCraft(g, pid, recipeId) {
  const p = g.players[pid]; if (!p || g.status !== "playing" || p.deadUntil > Date.now()) return { ok: false, error: "Вы мертвы" };
  const r = RECIPES.find(x => x.id === recipeId); if (!r) return { ok: false, error: "Рецепт не найден" };
  for (const [k, v] of Object.entries(r.cost)) if ((p.resources[k] || 0) < v) return { ok: false, error: "Мало ресурсов" };
  if (r.type === "tool") { if (p.slots.some(s => s?.id === r.item.id)) return { ok: false, error: "Уже есть" }; const idx = p.slots.findIndex(s => s === null); if (idx === -1) return { ok: false, error: "Нет слотов" }; for (const [k, v] of Object.entries(r.cost)) p.resources[k] -= v; p.slots[idx] = { ...r.item }; p.selectedSlot = idx; return { ok: true }; }
  if (r.type === "build") { for (const [k, v] of Object.entries(r.cost)) p.resources[k] -= v; const x = clamp(p.x + Math.cos(p.angle) * 65, 80, WORLD_W - 80), y = clamp(p.y + Math.sin(p.angle) * 65, 80, WORLD_H - 80); g.structures[p.zone].push({ id: randomUUID(), ownerId: pid, kind: r.buildType, tier: "wood", x, y, r: r.buildType === "wall" ? 28 : 24, hp: 200, maxHp: 200, shootCd: 0 }); return { ok: true }; }
  if (r.action === "heal") { if (p.hp >= p.maxHp) return { ok: false, error: "HP полное" }; for (const [k, v] of Object.entries(r.cost)) p.resources[k] -= v; p.hp = Math.min(p.maxHp, p.hp + 50); return { ok: true }; }
  if (r.action === "repair") { if (p.zone !== "glade" || dist(p, g.tower) > 220) return { ok: false, error: "Подойдите к Башне" }; for (const [k, v] of Object.entries(r.cost)) p.resources[k] -= v; g.tower.hp = Math.min(g.tower.maxHp, g.tower.hp + 150); addLog(g, `${p.name} починил Башню (+150 HP).`); return { ok: true }; }
  return { ok: false, error: "Ошибка" };
}

export function handleWallUpgrade(g, pid, wallId) {
  const p = g.players[pid], wall = (g.structures[p?.zone] || []).find(s => s.id === wallId && s.kind === "wall");
  if (!p || !wall || wall.ownerId !== pid) return { ok: false, error: "Это не ваша стена." };
  if (dist(p, wall) > 115) return { ok: false, error: "Подойдите ближе к своей стене." };
  const cost = wall.tier === "wood" ? { wood: 5, stone: 5 } : wall.tier === "stone" ? { stone: 5, crystal: 10 } : null;
  if (!cost) return { ok: false, error: "Стена уже кристаллическая." };
  for (const [k, v] of Object.entries(cost)) if ((p.resources[k] || 0) < v) return { ok: false, error: "Не хватает ресурсов для улучшения." };
  for (const [k, v] of Object.entries(cost)) p.resources[k] -= v;
  wall.tier = wall.tier === "wood" ? "stone" : "crystal";
  wall.maxHp = wall.tier === "stone" ? 360 : 600; wall.hp = Math.min(wall.maxHp, wall.hp + (wall.tier === "stone" ? 160 : 240));
  addLog(g, `${p.name} улучшил стену: ${wall.tier === "stone" ? "каменная" : "кристаллическая"}.`);
  return { ok: true };
}

// Grid A* pathing: walls block movement; when no route exists zombies attack the nearest wall on the blocked route.
const CELL = 60;
function cellKey(x, y) { return `${x},${y}`; }
function findPath(z, target, walls) {
  const sx = clamp(Math.round(z.x / CELL), 1, Math.floor(WORLD_W / CELL) - 1), sy = clamp(Math.round(z.y / CELL), 1, Math.floor(WORLD_H / CELL) - 1);
  const tx = clamp(Math.round(target.x / CELL), 1, Math.floor(WORLD_W / CELL) - 1), ty = clamp(Math.round(target.y / CELL), 1, Math.floor(WORLD_H / CELL) - 1);
  const blocked = (x, y) => walls.some(w => Math.hypot(w.x - x * CELL, w.y - y * CELL) < w.r + 30);
  const start = { x: sx, y: sy }, goal = { x: tx, y: ty }, q = [start], came = new Map([[cellKey(sx, sy), null]]); let found = false;
  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  while (q.length && came.size < 5000) { const cur = q.shift(); if (Math.hypot(cur.x - tx, cur.y - ty) <= 1) { found = true; break; } for (const [dx,dy] of dirs) { const x=cur.x+dx,y=cur.y+dy,k=cellKey(x,y); if (x<1||y<1||x>=WORLD_W/CELL-1||y>=WORLD_H/CELL-1||came.has(k)||blocked(x,y)) continue; came.set(k,cur); q.push({x,y}); } }
  if (!found) return null;
  let cur = goal; if (!came.has(cellKey(cur.x,cur.y))) { const near = [...came.keys()].map(k=>k.split(",").map(Number)).sort((a,b)=>Math.hypot(a[0]-tx,a[1]-ty)-Math.hypot(b[0]-tx,b[1]-ty))[0]; if (!near) return null; cur={x:near[0],y:near[1]}; }
  let prev = came.get(cellKey(cur.x,cur.y)); while (prev && cellKey(prev.x,prev.y)!==cellKey(sx,sy)) { cur=prev; prev=came.get(cellKey(cur.x,cur.y)); }
  return { x: cur.x * CELL, y: cur.y * CELL };
}
function collidesWall(x, y, radius, walls) { return walls.find(w => Math.hypot(x-w.x,y-w.y) < radius + w.r); }

export function tickChopCraftGame(g, dt) {
  if (!g || g.status !== "playing") return;
  const now = Date.now();
  if (g.zombies.length > 0 && g.waveStartedAt && now - g.waveStartedAt >= 90000) {
  spawnWave(g);
  addLog(g, `⏩ Автопропуск! Началась волна #${g.wave}.`);
  g.wave++;
  g.waveVotes = [];
  g.waveStartedAt = now;
}
  if (g.zombies.length === 0 && now >= g.nextWaveAt) { g.nextWaveAt = now + 35000; addLog(g, "Все зомби побеждены. Можно вызвать следующую волну голосованием."); }
  for (const list of Object.values(g.nodes)) for (const n of list) if (n.hp <= 0 && now >= n.respawnAt) { n.hp = n.maxHp; n.damageStage = 0; }

  for (const p of Object.values(g.players)) {
    if (p.deadUntil > 0) { if (now >= p.deadUntil) { p.deadUntil = 0; p.hp = p.maxHp; p.zone = "glade"; p.x = 1200 + rand(-80,80); p.y = 1020; } else continue; }
    const dx=(p.keys.d?1:0)-(p.keys.a?1:0), dy=(p.keys.s?1:0)-(p.keys.w?1:0);
    if (dx || dy) {
      const l=Math.hypot(dx,dy), rawX=p.x+dx/l*250*dt, rawY=p.y+dy/l*250*dt, walls=(g.structures[p.zone]||[]).filter(s=>s.kind==="wall");
      if (p.zone === "glade") {
        if (rawX < 24) { p.zone="forest"; p.x=WORLD_W-300; p.y=clamp(rawY,100,WORLD_H-100); }
        else if (rawX > WORLD_W-24) { p.zone="forest"; p.x=300; p.y=clamp(rawY,100,WORLD_H-100); }
        else if (rawY < 24) { p.zone="forest"; p.x=clamp(rawX,100,WORLD_W-100); p.y=300; }
        else if (rawY > WORLD_H-24) { p.zone="forest"; p.x=clamp(rawX,100,WORLD_W-100); p.y=WORLD_H-300; }
        else { const nx=clamp(rawX,24,WORLD_W-24),ny=clamp(rawY,24,WORLD_H-24); if(!collidesWall(nx,p.y,22,walls))p.x=nx; if(!collidesWall(p.x,ny,22,walls))p.y=ny; }
      } else {
        const nx=clamp(rawX,24,WORLD_W-24),ny=clamp(rawY,24,WORLD_H-24);
        if(!collidesWall(nx,p.y,22,walls))p.x=nx; if(!collidesWall(p.x,ny,22,walls))p.y=ny;
      }
    }
    for (const pt of ZONES[p.zone]?.portals || []) if (now >= (p.portalCooldownUntil || 0) && Math.hypot(p.x-pt.x,p.y-pt.y)<=pt.r) {
      const fromZone = p.zone;
      p.zone = pt.to;
      p.portalCooldownUntil = now + 900;
      if (fromZone === "forest") {
        if (pt.id === "back_w") { p.x = 80; p.y = clamp(p.y, 100, WORLD_H - 100); }
        else if (pt.id === "back_e") { p.x = WORLD_W - 80; p.y = clamp(p.y, 100, WORLD_H - 100); }
        else if (pt.id === "back_n") { p.x = clamp(p.x, 100, WORLD_W - 100); p.y = 80; }
        else if (pt.id === "back_s") { p.x = clamp(p.x, 100, WORLD_W - 100); p.y = WORLD_H - 80; }
      } else { p.x = pt.targetX; p.y = pt.targetY; }
      break;
    }
    for (let i=g.graves.length-1;i>=0;i--) { const gr=g.graves[i]; if(gr.zone===p.zone&&gr.ownerId===p.id&&Math.hypot(p.x-gr.x,p.y-gr.y)<=44){p.slots=gr.slots.map(s=>s?{...s}:null);p.selectedSlot=gr.selectedSlot;for(const k of ["wood","stone","iron","crystal"])p.resources[k]+=(gr.resources[k]||0);g.graves.splice(i,1);addLog(g,`${p.name} вернул свои вещи с могилки!`);break;} }
  }

  for (const [zid,list] of Object.entries(g.structures)) for (const st of list) if(st.kind==="turret"){st.shootCd-=dt;if(st.shootCd<=0){const t=g.zombies.find(z=>z.zone===zid&&dist(st,z)<=340);if(t){st.shootCd=.85;t.hp-=20;g.bullets.push({zone:zid,x1:st.x,y1:st.y,x2:t.x,y2:t.y,until:now+120});if(t.hp<=0)g.zombies=g.zombies.filter(z=>z.id!==t.id);}}}
  g.bullets=g.bullets.filter(b=>b.until>now);

  for (const z of g.zombies) {
    z.attackCd=Math.max(0,z.attackCd-dt);
    let target=null,best=Infinity;
    for(const p of Object.values(g.players))if(p.zone===z.zone&&p.deadUntil===0&&dist(z,p)<best){best=dist(z,p);target=p;}
    if(!target&&z.zone==="glade"){target={...g.tower,isTower:true};best=dist(z,g.tower);} if(!target)continue;
    const walls=(g.structures[z.zone]||[]).filter(s=>s.kind==="wall"&&s.hp>0), nearWall=walls.filter(w=>dist(z,w)<dist(z,target)+120).sort((a,b)=>dist(z,a)-dist(z,b))[0];
    const path=findPath(z,target,walls);
    if(path){const ang=Math.atan2(path.y-z.y,path.x-z.x); if(best>(target.r||24)+z.r+6){const nx=z.x+Math.cos(ang)*z.speed*dt,ny=z.y+Math.sin(ang)*z.speed*dt;if(!collidesWall(nx,ny,z.r,walls)){z.x=nx;z.y=ny;}}else if(z.attackCd<=0){z.attackCd=1;if(target.isTower){g.tower.hp=Math.max(0,g.tower.hp-z.damage);if(g.tower.hp<=0){g.status="gameover";addLog(g,"Башня разрушена!");}}else{target.hp-=z.damage;if(target.hp<=0){target.hp=0;target.deadUntil=now+4000;g.graves.push({id:randomUUID(),ownerId:target.id,ownerName:target.name,zone:target.zone,x:target.x,y:target.y,selectedSlot:target.selectedSlot,slots:target.slots.map(s=>s?{...s}:null),resources:{...target.resources}});target.slots=[{id:"hand",name:"Рука",icon:"✊"},null,null,null,null,null];target.selectedSlot=0;target.resources={wood:0,stone:0,iron:0,crystal:0};addLog(g,`${target.name} погиб! Могилка ждёт владельца.`);}}}}
    else if(nearWall&&z.attackCd<=0){z.attackCd=1;nearWall.hp-=z.damage;if(nearWall.hp<=0){g.structures[z.zone]=g.structures[z.zone].filter(s=>s.id!==nearWall.id);addLog(g,"Зомби разрушили стену!");}}
  }
}

export function publicGameFor(g, viewerId) {
  if (!g) return null; const zid=g.players[viewerId]?.zone||"glade",players={};
  for(const [id,p] of Object.entries(g.players))if(p.zone===zid||id===viewerId)players[id]={id:p.id,name:p.name,zone:p.zone,x:p.x,y:p.y,angle:p.angle,hp:p.hp,maxHp:p.maxHp,deadUntil:p.deadUntil,attackAnim:p.attackAnim,selectedSlot:p.selectedSlot,slots:id===viewerId?p.slots:[],heldItem:p.slots[p.selectedSlot]||null,resources:id===viewerId?p.resources:null};
  const zoneNodes=g.nodes[zid]||[],zoneStructures=g.structures[zid]||[],myWalls=zoneStructures.filter(s=>s.kind==="wall"&&s.ownerId===viewerId);
  const nearestWall=myWalls.map(w=>({id:w.id,distance:dist(g.players[viewerId],w),tier:w.tier})).sort((a,b)=>a.distance-b.distance)[0];
  return {status:g.status,world:{w:WORLD_W,h:WORLD_H},zone:ZONES[zid],wave:g.wave,nextWaveIn:g.zombies.length===0?Math.max(0,Math.ceil((g.nextWaveAt-Date.now())/1000)):null,waveVoteCount:g.waveVotes.length,waveVoteTotal:Object.keys(g.players).length,hasVoted:g.waveVotes.includes(viewerId),tower:zid==="glade"?g.tower:{hp:g.tower.hp,maxHp:g.tower.maxHp},nodes:zoneNodes.filter(n=>n.hp>0).map(n=>({id:n.id,kind:n.kind,x:n.x,y:n.y,r:n.r,damageStage:n.damageStage})),structures:zoneStructures,zombies:g.zombies.filter(z=>z.zone===zid),graves:g.graves.filter(gr=>gr.zone===zid).map(gr=>({id:gr.id,ownerId:gr.ownerId,ownerName:gr.ownerName,x:gr.x,y:gr.y})),bullets:g.bullets.filter(b=>b.zone===zid),recipes:RECIPES,log:g.log,nearestWall:nearestWall&&nearestWall.distance<=115?nearestWall:null,players};
}
