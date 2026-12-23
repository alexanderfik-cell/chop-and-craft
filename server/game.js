import { randomUUID } from "node:crypto";

export const WORLD_W = 2400;
export const WORLD_H = 1800;

export const ZONES = {
  glade: {
    id: "glade",
    name: "Центральная поляна",
    bg: "#162b1e",
    grid: "rgba(255,255,255,0.03)",
    portals: [
      { id: "to_forest", to: "forest", targetX: 220, targetY: 900, x: 2260, y: 900, r: 65, label: "Тропа в Лес ->", color: "#22c55e" },
      { id: "to_cave", to: "cave", targetX: 2180, targetY: 900, x: 140, y: 900, r: 65, label: "<- Вход в Пещеру", color: "#a855f7" }
    ]
  },
  forest: {
    id: "forest",
    name: "Густой лес",
    bg: "#0f2217",
    grid: "rgba(34,197,94,0.04)",
    portals: [
      { id: "forest_back", to: "glade", targetX: 2150, targetY: 900, x: 120, y: 900, r: 65, label: "<- На Поляну", color: "#38bdf8" }
    ]
  },
  cave: {
    id: "cave",
    name: "Тёмная пещера",
    bg: "#161421",
    grid: "rgba(168,85,247,0.04)",
    portals: [
      { id: "cave_back", to: "glade", targetX: 250, targetY: 900, x: 2280, y: 900, r: 65, label: "На Поляну ->", color: "#38bdf8" }
    ]
  }
};

export const RECIPES = [
  { id: "axe", name: "Топор", desc: "Дерево x2.5", cost: { wood: 10, stone: 5 }, type: "tool", item: { id: "axe", name: "Топор", icon: "🪓" } },
  { id: "pickaxe", name: "Кирка", desc: "Камень/руда x2.5", cost: { wood: 10, stone: 5 }, type: "tool", item: { id: "pickaxe", name: "Кирка", icon: "⛏️" } },
  { id: "sword", name: "Меч", desc: "Урон 36", cost: { wood: 8, iron: 5 }, type: "tool", item: { id: "sword", name: "Меч", icon: "🗡️" } },
  { id: "wall", name: "Стена", desc: "Защита базы", cost: { wood: 8 }, type: "build", buildType: "wall" },
  { id: "turret", name: "Турель", desc: "Стреляет в зомби", cost: { wood: 15, stone: 10, iron: 5 }, type: "build", buildType: "turret" },
  { id: "heal", name: "Аптечка", desc: "+50 HP", cost: { wood: 6 }, type: "instant", action: "heal" },
  { id: "repair", name: "Ремонт Башни", desc: "+150 HP Башне", cost: { wood: 10, stone: 10 }, type: "instant", action: "repair" }
];

const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function spawnNodes(zoneId) {
  const nodes = [];
  if (zoneId === "glade") {
    for (let i = 0; i < 16; i++) {
      let x = 300;
      let y = 300;
      while (Math.hypot(x - 1200, y - 900) < 320) {
        x = rand(250, WORLD_W - 250);
        y = rand(200, WORLD_H - 200);
      }
      nodes.push({ id: randomUUID(), kind: "tree", x, y, r: 34, hp: 60, maxHp: 60, respawnAt: 0 });
    }
    for (let i = 0; i < 6; i++) {
      let x = 300;
      let y = 300;
      while (Math.hypot(x - 1200, y - 900) < 320) {
        x = rand(280, WORLD_W - 280);
        y = rand(220, WORLD_H - 220);
      }
      nodes.push({ id: randomUUID(), kind: "rock", x, y, r: 30, hp: 80, maxHp: 80, respawnAt: 0 });
    }
  } else if (zoneId === "forest") {
    for (let i = 0; i < 40; i++) {
      nodes.push({ id: randomUUID(), kind: "tree", x: rand(260, WORLD_W - 180), y: rand(160, WORLD_H - 160), r: 36, hp: 70, maxHp: 70, respawnAt: 0 });
    }
  } else if (zoneId === "cave") {
    for (let i = 0; i < 24; i++) {
      nodes.push({ id: randomUUID(), kind: "rock", x: rand(200, WORLD_W - 260), y: rand(160, WORLD_H - 160), r: 32, hp: 90, maxHp: 90, respawnAt: 0 });
    }
    for (let i = 0; i < 16; i++) {
      nodes.push({ id: randomUUID(), kind: "iron", x: rand(200, WORLD_W - 260), y: rand(160, WORLD_H - 160), r: 30, hp: 120, maxHp: 120, respawnAt: 0 });
    }
  }
  return nodes;
}

export function createChopCraftGame(roomPlayers) {
  const players = {};
  roomPlayers.forEach((p, idx) => {
    const a = (idx / Math.max(1, roomPlayers.length)) * Math.PI * 2;
    players[p.id] = {
      id: p.id,
      name: p.name,
      zone: "glade",
      x: 1200 + Math.cos(a) * 150,
      y: 900 + Math.sin(a) * 150,
      angle: 0,
      hp: 100,
      maxHp: 100,
      deadUntil: 0,
      attackAnim: 0,
      selectedSlot: 0,
      slots: [{ id: "hand", name: "Рука", icon: "✊" }, null, null, null, null, null],
      resources: { wood: 0, stone: 0, iron: 0 },
      keys: { w: false, a: false, s: false, d: false }
    };
  });

  return {
    status: "playing",
    wave: 1,
    nextWaveAt: Date.now() + 25000,
    tower: { zone: "glade", x: 1200, y: 900, r: 72, hp: 1000, maxHp: 1000 },
    nodes: { glade: spawnNodes("glade"), forest: spawnNodes("forest"), cave: spawnNodes("cave") },
    structures: { glade: [], forest: [], cave: [] },
    zombies: [],
    graves: [],
    bullets: [],
    log: ["CHOP & CRAFT запущен! Защищайте Башню и исследуйте Лес и Пещеру."],
    players
  };
}

function addLog(g, t) {
  g.log.push(t);
  if (g.log.length > 5) g.log.shift();
}

function spawnWave(g) {
  const count = 3 + g.wave * 2;
  for (let i = 0; i < count; i++) {
    const side = rand(0, 3);
    const x = side === 1 ? WORLD_W - 80 : side === 3 ? 80 : rand(100, WORLD_W - 100);
    const y = side === 0 ? 80 : side === 2 ? WORLD_H - 80 : rand(100, WORLD_H - 100);
    g.zombies.push({
      id: randomUUID(),
      zone: "glade",
      x,
      y,
      r: 22,
      hp: 45 + g.wave * 12,
      maxHp: 45 + g.wave * 12,
      speed: 85 + Math.min(45, g.wave * 4),
      damage: 8 + g.wave * 2,
      attackCd: 0
    });
  }
  if (g.zombies.filter(z => z.zone === "forest").length < 5) {
    for (let i = 0; i < 4; i++) {
      g.zombies.push({ id: randomUUID(), zone: "forest", x: rand(450, WORLD_W - 150), y: rand(150, WORLD_H - 150), r: 22, hp: 65, maxHp: 65, speed: 105, damage: 12, attackCd: 0 });
    }
  }
  if (g.zombies.filter(z => z.zone === "cave").length < 5) {
    for (let i = 0; i < 4; i++) {
      g.zombies.push({ id: randomUUID(), zone: "cave", x: rand(150, WORLD_W - 450), y: rand(150, WORLD_H - 150), r: 24, hp: 95, maxHp: 95, speed: 110, damage: 16, attackCd: 0 });
    }
  }
}

export function handlePlayerAttack(g, pid, angle) {
  const p = g.players[pid];
  if (!p || g.status !== "playing" || p.deadUntil > Date.now()) return;
  p.angle = angle;
  p.attackAnim = Date.now() + 180;
  const itemId = p.slots[p.selectedSlot]?.id || "hand";
  const hx = p.x + Math.cos(angle) * 55;
  const hy = p.y + Math.sin(angle) * 55;

  const zDmg = itemId === "sword" ? 36 : itemId === "axe" ? 22 : 12;
  for (let i = g.zombies.length - 1; i >= 0; i--) {
    const z = g.zombies[i];
    if (z.zone === p.zone && Math.hypot(z.x - hx, z.y - hy) <= z.r + 48) {
      z.hp -= zDmg;
      z.x += Math.cos(angle) * 24;
      z.y += Math.sin(angle) * 24;
      if (z.hp <= 0) {
        g.zombies.splice(i, 1);
        p.resources.wood += 2;
      }
    }
  }

  for (const n of g.nodes[p.zone] || []) {
    if (n.hp > 0 && Math.hypot(n.x - hx, n.y - hy) <= n.r + 48) {
      let dmg = 10;
      if (n.kind === "tree" && itemId === "axe") dmg = 26;
      if ((n.kind === "rock" || n.kind === "iron") && itemId === "pickaxe") dmg = 26;
      n.hp -= dmg;
      if (n.hp <= 0) {
        n.hp = 0;
        n.respawnAt = Date.now() + 18000;
        if (n.kind === "tree") p.resources.wood += rand(4, 7);
        if (n.kind === "rock") p.resources.stone += rand(3, 6);
        if (n.kind === "iron") p.resources.iron += rand(2, 4);
      }
      break;
    }
  }
}

export function handlePlayerCraft(g, pid, recipeId) {
  const p = g.players[pid];
  if (!p || g.status !== "playing" || p.deadUntil > Date.now()) return { ok: false, error: "Вы мертвы" };
  const r = RECIPES.find(x => x.id === recipeId);
  if (!r) return { ok: false, error: "Рецепт не найден" };
  for (const [k, v] of Object.entries(r.cost)) {
    if ((p.resources[k] || 0) < v) return { ok: false, error: "Мало ресурсов" };
  }

  if (r.type === "tool") {
    if (p.slots.some(s => s?.id === r.item.id)) return { ok: false, error: "Уже есть" };
    const idx = p.slots.findIndex(s => s === null);
    if (idx === -1) return { ok: false, error: "Нет слотов" };
    for (const [k, v] of Object.entries(r.cost)) p.resources[k] -= v;
    p.slots[idx] = { ...r.item };
    p.selectedSlot = idx;
    return { ok: true };
  }
  if (r.type === "build") {
    for (const [k, v] of Object.entries(r.cost)) p.resources[k] -= v;
    g.structures[p.zone].push({
      id: randomUUID(),
      kind: r.buildType,
      x: Math.max(80, Math.min(WORLD_W - 80, p.x + Math.cos(p.angle) * 65)),
      y: Math.max(80, Math.min(WORLD_H - 80, p.y + Math.sin(p.angle) * 65)),
      r: r.buildType === "wall" ? 28 : 24,
      hp: 200,
      maxHp: 200,
      shootCd: 0
    });
    return { ok: true };
  }
  if (r.action === "heal") {
    if (p.hp >= p.maxHp) return { ok: false, error: "HP полное" };
    for (const [k, v] of Object.entries(r.cost)) p.resources[k] -= v;
    p.hp = Math.min(p.maxHp, p.hp + 50);
    return { ok: true };
  }
  if (r.action === "repair") {
    if (p.zone !== "glade" || dist(p, g.tower) > 220) return { ok: false, error: "Подойдите к Башне" };
    for (const [k, v] of Object.entries(r.cost)) p.resources[k] -= v;
    g.tower.hp = Math.min(g.tower.maxHp, g.tower.hp + 150);
    addLog(g, `${p.name} починил Башню (+150 HP).`);
    return { ok: true };
  }
  return { ok: false, error: "Ошибка" };
}

export function tickChopCraftGame(g, dt) {
  if (!g || g.status !== "playing") return;
  const now = Date.now();
  if (now >= g.nextWaveAt) {
    spawnWave(g);
    addLog(g, `Волна #${g.wave}!`);
    g.wave++;
    g.nextWaveAt = now + 35000;
  }

  for (const list of Object.values(g.nodes)) {
    for (const n of list) {
      if (n.hp <= 0 && now >= n.respawnAt) n.hp = n.maxHp;
    }
  }

  for (const p of Object.values(g.players)) {
    if (p.deadUntil > 0) {
      if (now >= p.deadUntil) {
        p.deadUntil = 0;
        p.hp = p.maxHp;
        p.zone = "glade";
        p.x = 1200 + rand(-80, 80);
        p.y = 1020;
      } else {
        continue;
      }
    }

    const dx = (p.keys.d ? 1 : 0) - (p.keys.a ? 1 : 0);
    const dy = (p.keys.s ? 1 : 0) - (p.keys.w ? 1 : 0);
    if (dx || dy) {
      const l = Math.hypot(dx, dy);
      p.x = Math.max(40, Math.min(WORLD_W - 40, p.x + (dx / l) * 250 * dt));
      p.y = Math.max(40, Math.min(WORLD_H - 40, p.y + (dy / l) * 250 * dt));
    }

    const portals = ZONES[p.zone]?.portals || [];
    for (const pt of portals) {
      if (Math.hypot(p.x - pt.x, p.y - pt.y) <= pt.r) {
        p.zone = pt.to;
        p.x = pt.targetX;
        p.y = pt.targetY;
        break;
      }
    }

    for (let i = g.graves.length - 1; i >= 0; i--) {
      const gr = g.graves[i];
      if (gr.zone === p.zone && gr.ownerId === p.id && Math.hypot(p.x - gr.x, p.y - gr.y) <= 44) {
        p.slots = gr.slots.map(s => (s ? { ...s } : null));
        p.selectedSlot = gr.selectedSlot;
        p.resources.wood += gr.resources.wood;
        p.resources.stone += gr.resources.stone;
        p.resources.iron += gr.resources.iron;
        g.graves.splice(i, 1);
        addLog(g, `${p.name} вернул свои вещи с могилки!`);
        break;
      }
    }
  }

  for (const [zid, list] of Object.entries(g.structures)) {
    for (const st of list) {
      if (st.kind !== "turret") continue;
      st.shootCd -= dt;
      if (st.shootCd <= 0) {
        const t = g.zombies.find(z => z.zone === zid && dist(st, z) <= 340);
        if (t) {
          st.shootCd = 0.85;
          t.hp -= 20;
          g.bullets.push({ zone: zid, x1: st.x, y1: st.y, x2: t.x, y2: t.y, until: now + 120 });
          if (t.hp <= 0) g.zombies = g.zombies.filter(z => z.id !== t.id);
        }
      }
    }
  }
  g.bullets = g.bullets.filter(b => b.until > now);

  for (const z of g.zombies) {
    z.attackCd = Math.max(0, z.attackCd - dt);
    let target = null;
    let best = Infinity;
    for (const p of Object.values(g.players)) {
      if (p.zone === z.zone && p.deadUntil === 0 && dist(z, p) < best) {
        best = dist(z, p);
        target = p;
      }
    }
    if (!target && z.zone === "glade") {
      target = { ...g.tower, isTower: true };
      best = dist(z, g.tower);
    }
    if (!target) continue;

    const ang = Math.atan2(target.y - z.y, target.x - z.x);
    if (best > (target.r || 24) + z.r + 6) {
      z.x += Math.cos(ang) * z.speed * dt;
      z.y += Math.sin(ang) * z.speed * dt;
    } else if (z.attackCd <= 0) {
      z.attackCd = 1.0;
      if (target.isTower) {
        g.tower.hp = Math.max(0, g.tower.hp - z.damage);
        if (g.tower.hp <= 0) {
          g.status = "gameover";
          addLog(g, "Башня разрушена!");
        }
      } else {
        target.hp -= z.damage;
        if (target.hp <= 0) {
          target.hp = 0;
          target.deadUntil = now + 4000;
          g.graves.push({
            id: randomUUID(),
            ownerId: target.id,
            ownerName: target.name,
            zone: target.zone,
            x: target.x,
            y: target.y,
            selectedSlot: target.selectedSlot,
            slots: target.slots.map(s => (s ? { ...s } : null)),
            resources: { ...target.resources }
          });
          target.slots = [{ id: "hand", name: "Рука", icon: "✊" }, null, null, null, null, null];
          target.selectedSlot = 0;
          target.resources = { wood: 0, stone: 0, iron: 0 };
          addLog(g, `${target.name} погиб! Могилка ждёт владельца.`);
        }
      }
    }
  }
}

export function publicGameFor(g, viewerId) {
  if (!g) return null;
  const zid = g.players[viewerId]?.zone || "glade";
  const players = {};
  for (const [id, p] of Object.entries(g.players)) {
    if (p.zone === zid || id === viewerId) {
      players[id] = {
        id: p.id,
        name: p.name,
        zone: p.zone,
        x: p.x,
        y: p.y,
        angle: p.angle,
        hp: p.hp,
        maxHp: p.maxHp,
        deadUntil: p.deadUntil,
        attackAnim: p.attackAnim,
        selectedSlot: p.selectedSlot,
        slots: id === viewerId ? p.slots : [],
        heldItem: p.slots[p.selectedSlot] || null,
        resources: id === viewerId ? p.resources : null
      };
    }
  }
  const zoneNodes = g.nodes[zid] || [];
  const zoneStructures = g.structures[zid] || [];
  return {
    status: g.status,
    world: { w: WORLD_W, h: WORLD_H },
    zone: ZONES[zid],
    wave: g.wave,
    nextWaveIn: Math.max(0, Math.ceil((g.nextWaveAt - Date.now()) / 1000)),
    tower: zid === "glade" ? g.tower : { hp: g.tower.hp, maxHp: g.tower.maxHp },
    nodes: zoneNodes.filter(n => n.hp > 0),
    structures: zoneStructures,
    zombies: g.zombies.filter(z => z.zone === zid),
    graves: g.graves.filter(gr => gr.zone === zid).map(gr => ({ id: gr.id, ownerId: gr.ownerId, ownerName: gr.ownerName, x: gr.x, y: gr.y })),
    bullets: g.bullets.filter(b => b.zone === zid),
    recipes: RECIPES,
    log: g.log,
    players
  };
}
