import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { io } from "socket.io-client";
import "./style.css";

const socket = io("https://chop-and-craft.onrender.com");

function detectTouchDevice() {
  if (typeof window === "undefined") return false;
  return "ontouchstart" in window || navigator.maxTouchPoints > 0;
}

// Pixel-art helpers: sprites are drawn with hard-edged rectangles so they stay crisp.
function pixelRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawPixelTree(ctx, n, dark = false) {
  const x = Math.round(n.x), y = Math.round(n.y), s = Math.max(1, Math.round(n.r / 20));
  const palettes = dark
    ? { shadow: "#102a1a", trunk: "#503522", trunkLight: "#79502f", leaves: ["#174a2b", "#216137", "#2d7540", "#3d8a49"], hi: "#57934c" }
    : { shadow: "#47743b", trunk: "#704326", trunkLight: "#9b6535", leaves: ["#3c8a32", "#55a83b", "#70bd45", "#8bcf50"], hi: "#b4df69" };
  // Ground shadow and trunk
  pixelRect(ctx, x - 20*s, y + 10*s, 40*s, 7*s, palettes.shadow);
  pixelRect(ctx, x - 4*s, y - 1*s, 8*s, 19*s, palettes.trunk);
  pixelRect(ctx, x - 1*s, y + 2*s, 3*s, 13*s, palettes.trunkLight);
  const variant = parseInt(String(n.id || "").replace(/\D/g, "").slice(-2) || "0", 10) % 6;
  const clusters = [
    [[-15,-13,15,12],[-23,-7,12,11],[7,-8,13,12],[-10,-23,17,12]],
    [[-17,-11,15,12],[-25,-20,13,11],[-3,-26,17,12],[13,-15,12,11]],
    [[-19,-12,17,12],[-9,-25,18,12],[9,-9,15,11]],
    [[-14,-18,16,15],[-24,-8,13,11],[7,-25,15,13],[12,-8,13,11]],
    [[-18,-15,15,13],[-4,-27,16,12],[10,-16,15,13],[-24,-3,12,10]],
    [[-13,-20,14,15],[2,-26,15,13],[14,-12,13,12],[-22,-7,13,12]]
  ][variant];
  clusters.forEach((r,i) => pixelRect(ctx, x+r[0]*s, y+r[1]*s, r[2]*s, r[3]*s, palettes.leaves[(i+variant)%palettes.leaves.length]));
  pixelRect(ctx, x - 9*s, y - 20*s, 5*s, 3*s, palettes.hi);
  pixelRect(ctx, x + 8*s, y - 12*s, 4*s, 3*s, palettes.hi);
}

function drawPixelRock(ctx, n) {
  const x=Math.round(n.x), y=Math.round(n.y), s=Math.max(2,Math.round(n.r/13));
  pixelRect(ctx,x-18*s,y+10*s,38*s,6*s,"#293c32");
  pixelRect(ctx,x-17*s,y-2*s,34*s,13*s,"#596b70");
  pixelRect(ctx,x-12*s,y-10*s,25*s,12*s,"#84969a");
  pixelRect(ctx,x-7*s,y-15*s,15*s,7*s,"#a8b5b2");
  pixelRect(ctx,x-12*s,y-6*s,7*s,4*s,"#c1cbc0");
  pixelRect(ctx,x+8*s,y+1*s,8*s,5*s,"#43575d");
  // Moss on top, matching the supplied grassy stone reference.
  pixelRect(ctx,x-12*s,y-13*s,8*s,3*s,"#6fae42");
  pixelRect(ctx,x-7*s,y-16*s,13*s,3*s,"#83c64c");
  pixelRect(ctx,x+8*s,y-12*s,6*s,3*s,"#5c9c39");
  if(n.kind==="iron") {
    pixelRect(ctx,x-5*s,y-4*s,5*s,4*s,"#d5d9d5");
    pixelRect(ctx,x+5*s,y+1*s,5*s,4*s,"#aeb9bd");
    pixelRect(ctx,x+1*s,y-10*s,4*s,4*s,"#eef0e9");
    pixelRect(ctx,x-11*s,y+4*s,4*s,3*s,"#87969a");
  } else if(n.kind==="crystal") {
    // Small angular crystal clusters growing out of the same stone base.
    pixelRect(ctx,x-7*s,y-25*s,5*s,12*s,"#56d9e8");
    pixelRect(ctx,x-10*s,y-21*s,5*s,8*s,"#8af4ed");
    pixelRect(ctx,x+2*s,y-29*s,6*s,16*s,"#a78bfa");
    pixelRect(ctx,x+7*s,y-22*s,5*s,9*s,"#7c5ce0");
    pixelRect(ctx,x-2*s,y-17*s,7*s,5*s,"#d7faff");
  }
}

function drawPixelCaveEntrance(ctx, pt) {
  const x=Math.round(pt.x), y=Math.round(pt.y);
  // Dirt rim, stone lip, then a deep black opening.
  pixelRect(ctx,x-48,y-25,96,48,"#70472d");
  pixelRect(ctx,x-40,y-30,80,48,"#a97845");
  pixelRect(ctx,x-34,y-25,68,38,"#53615a");
  pixelRect(ctx,x-29,y-20,58,32,"#171b20");
  pixelRect(ctx,x-22,y-15,44,23,"#080b10");
  pixelRect(ctx,x-37,y-29,17,5,"#82bd4c");
  pixelRect(ctx,x+17,y-29,18,5,"#6eaa3e");
  pixelRect(ctx,x-43,y+13,16,5,"#8b5b35");
  pixelRect(ctx,x+27,y+12,17,5,"#8b5b35");
  ctx.fillStyle="#f0e4bd"; ctx.font="bold 13px monospace"; ctx.textAlign="center";
  ctx.fillText("ПЕЩЕРА",x,y+43);
}

function drawPixelCharacter(ctx, p, isSelf) {
  const x=Math.round(p.x), y=Math.round(p.y);
  pixelRect(ctx,x-13,y+13,27,6,"#203027");
  pixelRect(ctx,x-10,y-13,20,27,isSelf?"#1677a8":"#5545a2");
  pixelRect(ctx,x-8,y-19,16,10,"#e8b98b");
  pixelRect(ctx,x-10,y-22,20,5,"#493126");
  pixelRect(ctx,x-5,y-15,3,3,"#25212a"); pixelRect(ctx,x+3,y-15,3,3,"#25212a");
  pixelRect(ctx,x-8,y+13,6,7,"#4b3429"); pixelRect(ctx,x+3,y+13,6,7,"#4b3429");
  if(p.heldItem){ pixelRect(ctx,x+12,y-4,5,17,"#c5a36a"); pixelRect(ctx,x+10,y-8,9,6,"#d9e0dc"); }
}

function drawPixelZombie(ctx,z) {
  const x=Math.round(z.x),y=Math.round(z.y);
  pixelRect(ctx,x-13,y+12,27,6,"#17251b");
  pixelRect(ctx,x-11,y-10,22,24,"#397b42");
  pixelRect(ctx,x-9,y-18,18,11,"#609b50");
  pixelRect(ctx,x-6,y-14,4,4,"#f1e7b5"); pixelRect(ctx,x+3,y-14,4,4,"#f1e7b5");
  pixelRect(ctx,x-5,y-4,10,3,"#263c2b");
  pixelRect(ctx,x-16,y-5,5,16,"#2d6337"); pixelRect(ctx,x+11,y-5,5,16,"#2d6337");
}

function GameView({ room, code, messages, draft, setDraft, sendMessage, leave, onRestart }) {
  const canvasRef = useRef(null);
  const gameRef = useRef(room.game);
  gameRef.current = room.game;

  const [isMobile, setIsMobile] = useState(detectTouchDevice);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0, active: false });
  const joyOriginRef = useRef(null);
  const angleRef = useRef(0);

  const [showCraft, setShowCraft] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [craftErr, setCraftErr] = useState("");
  const [loadingZone, setLoadingZone] = useState(null);
  const prevZone = useRef(room.game?.zone?.id);

  useEffect(() => {
    const onResize = () => setIsMobile(detectTouchDevice());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const z = room.game?.zone;
    if (z && prevZone.current && prevZone.current !== z.id) {
      setLoadingZone(z.name);
      const t = setTimeout(() => setLoadingZone(null), 850);
      prevZone.current = z.id;
      return () => clearTimeout(t);
    }
    if (z) prevZone.current = z.id;
  }, [room.game?.zone?.id]);

  useEffect(() => {
    const keys = { w: false, a: false, s: false, d: false };
    const sync = () => socket.emit("game:keys", { code, keys, angle: angleRef.current });

    const onDown = e => {
      if (document.activeElement?.tagName === "INPUT") return;
      const k = e.key.toLowerCase();
      if (k === "w" || k === "ц" || e.key === "ArrowUp") keys.w = true;
      if (k === "a" || k === "ф" || e.key === "ArrowLeft") keys.a = true;
      if (k === "s" || k === "ы" || e.key === "ArrowDown") keys.s = true;
      if (k === "d" || k === "в" || e.key === "ArrowRight") keys.d = true;
      if (k === "e" || k === "у") setShowCraft(v => !v);
      if (["1", "2", "3", "4", "5", "6"].includes(k)) {
        socket.emit("game:slot", { code, slot: Number(k) - 1 });
      }
      sync();
    };

    const onUp = e => {
      const k = e.key.toLowerCase();
      if (k === "w" || k === "ц" || e.key === "ArrowUp") keys.w = false;
      if (k === "a" || k === "ф" || e.key === "ArrowLeft") keys.a = false;
      if (k === "s" || k === "ы" || e.key === "ArrowDown") keys.s = false;
      if (k === "d" || k === "в" || e.key === "ArrowRight") keys.d = false;
      sync();
    };

    const onMove = e => {
      const c = canvasRef.current;
      if (!c) return;
      const r = c.getBoundingClientRect();
      angleRef.current = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2);
      sync();
    };

    const onClick = e => {
      if (e.button === 0 && e.target === canvasRef.current) {
        socket.emit("game:attack", { code, angle: angleRef.current });
      }
    };

    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onClick);
    };
  }, [code]);

  function handleJoyStart(e) {
    e.stopPropagation();
    const touch = e.changedTouches[0];
    joyOriginRef.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
    setJoyKnob({ x: 0, y: 0, active: true });
  }

  function handleJoyMove(e) {
    e.stopPropagation();
    if (!joyOriginRef.current) return;
    const touch = [...e.changedTouches].find(t => t.identifier === joyOriginRef.current.id);
    if (!touch) return;

    const dx = touch.clientX - joyOriginRef.current.x;
    const dy = touch.clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const maxR = 42;
    const clamped = Math.min(dist, maxR);
    const ang = Math.atan2(dy, dx);

    const kx = dist > 0 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 0 ? Math.sin(ang) * clamped : 0;
    setJoyKnob({ x: kx, y: ky, active: true });

    const keys = {
      w: dy < -14,
      s: dy > 14,
      a: dx < -14,
      d: dx > 14,
    };
    if (dist > 8) angleRef.current = ang;
    socket.emit("game:keys", { code, keys, angle: angleRef.current });
  }

  function handleJoyEnd(e) {
    e.stopPropagation();
    if (!joyOriginRef.current) return;
    const ended = [...e.changedTouches].some(t => t.identifier === joyOriginRef.current.id);
    if (!ended) return;
    joyOriginRef.current = null;
    setJoyKnob({ x: 0, y: 0, active: false });
    socket.emit("game:keys", { code, keys: { w: false, a: false, s: false, d: false }, angle: angleRef.current });
  }

  function handleTouchAttack(e) {
    e.stopPropagation();
    socket.emit("game:attack", { code, angle: angleRef.current });
  }

  useEffect(() => {
    let raf;
    const draw = () => {
      const c = canvasRef.current;
      const g = gameRef.current;
      if (c && g) {
        const ctx = c.getContext("2d");
        const w = (c.width = window.innerWidth);
        const h = (c.height = window.innerHeight);
        const me = g.players[socket.id];
        const cx = (me?.x || 1200) - w / 2;
        const cy = (me?.y || 900) - h / 2;

        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = g.zone.bg;
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.translate(-cx, -cy);

        // Subtle hand-placed pixel patches make each biome feel like a tile-based world.
        const tile = 48;
        const startX = Math.max(0, Math.floor(cx / tile) * tile);
        const startY = Math.max(0, Math.floor(cy / tile) * tile);
        for (let gx = startX; gx < cx + w + tile; gx += tile) {
          for (let gy = startY; gy < cy + h + tile; gy += tile) {
            const seed = Math.abs(Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453) % 1;
            if (seed > 0.57) {
              const colors = g.zone.id === "glade" ? ["#83bd55", "#6da64a", "#91c965"] : g.zone.id === "forest" ? ["#1b3926", "#23442b", "#294c2d"] : ["#282638", "#302c40", "#393348"];
              pixelRect(ctx, gx + 5, gy + 7, 8 + Math.floor(seed * 12), 5, colors[Math.floor(seed * colors.length)]);
              pixelRect(ctx, gx + 28, gy + 29, 5, 5, colors[(Math.floor(seed * 10)+1) % colors.length]);
            }
          }
        }
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 8;
        ctx.strokeRect(0, 0, g.world.w, g.world.h);

        for (const pt of g.zone.portals) {
          if (pt.id === "to_cave") {
            drawPixelCaveEntrance(ctx, pt);
          } else {
            ctx.fillStyle = g.zone.id === "glade" ? "#477c38" : "#24472e";
            pixelRect(ctx, pt.x-34, pt.y-22, 68, 44, ctx.fillStyle);
            pixelRect(ctx, pt.x-25, pt.y-30, 50, 8, "#8bc65a");
            pixelRect(ctx, pt.x-18, pt.y+16, 36, 8, "#345f31");
            ctx.fillStyle = "#f5f0d7"; ctx.font = "bold 13px monospace"; ctx.textAlign = "center";
            ctx.fillText(pt.label, pt.x, pt.y+5);
          }
        }

        if (g.tower?.x) {
          const t = g.tower;
          pixelRect(ctx,t.x-48,t.y-42,96,78,"#5a4635");
          pixelRect(ctx,t.x-40,t.y-52,80,18,"#8c704c");
          pixelRect(ctx,t.x-28,t.y-67,18,22,"#9c8056");
          pixelRect(ctx,t.x+10,t.y-67,18,22,"#9c8056");
          pixelRect(ctx,t.x-15,t.y-14,30,50,"#302a2a");
          ctx.fillStyle = "#f8fafc"; ctx.font = "bold 13px monospace"; ctx.textAlign = "center";
          ctx.fillText("БАШНЯ",t.x,t.y+54);
          ctx.fillStyle = "#8bd5f5"; ctx.fillText(`${t.hp}/${t.maxHp}`,t.x,t.y+70);
        }

        for (const st of g.structures) {
          if (st.kind === "wall") {
            const wood = st.tier === "wood";
            const stone = st.tier === "stone";
            pixelRect(ctx,st.x-25,st.y-22,50,44,wood?"#80502f":stone?"#65777a":"#6543a5");
            for(let k=-18;k<=18;k+=12) pixelRect(ctx,st.x-23,st.y+k,46,4,wood?"#bd8950":stone?"#aab7b5":"#b9a2ff");
            pixelRect(ctx,st.x-27,st.y-25,54,5,wood?"#d09b5a":stone?"#c1cdca":"#d6c8ff");
          } else {
            pixelRect(ctx,st.x-19,st.y-15,38,30,"#46535a");
            pixelRect(ctx,st.x-13,st.y-24,26,12,"#7d9295");
            pixelRect(ctx,st.x-5,st.y-31,10,10,"#c2d5d1");
            pixelRect(ctx,st.x-4,st.y+2,8,10,"#e9c56a");
          }
        }

        for (const n of g.nodes) {
          if (n.kind === "tree") drawPixelTree(ctx, n, g.zone.id === "forest");
          else drawPixelRock(ctx, n);
          if (n.damageStage > 0) {
            ctx.save();
            ctx.strokeStyle = "rgba(15, 23, 42, 0.9)";
            ctx.lineWidth = 3;
            const cracks = [
              [0, -n.r * 0.7, -5, -2, 4, n.r * 0.65],
              [-n.r * 0.45, -n.r * 0.2, 0, 4, n.r * 0.5, -n.r * 0.45],
              [n.r * 0.4, -n.r * 0.35, 3, 0, -n.r * 0.25, n.r * 0.5],
              [-n.r * 0.2, n.r * 0.5, 2, 0, n.r * 0.5, n.r * 0.25]
            ];
            for (let ci = 0; ci < n.damageStage; ci++) {
              const c = cracks[ci]; ctx.beginPath(); ctx.moveTo(n.x + c[0], n.y + c[1]); ctx.lineTo(n.x + c[2], n.y + c[3]); ctx.lineTo(n.x + c[4], n.y + c[5]); ctx.stroke();
            }
            ctx.restore();
          }
        }

        for (const gr of g.graves) {
          const mine = gr.ownerId === socket.id;
          ctx.beginPath();
          ctx.arc(gr.x, gr.y, 26, 0, Math.PI * 2);
          ctx.fillStyle = mine ? "rgba(234,179,8,0.28)" : "rgba(148,163,184,0.15)";
          ctx.fill();
          ctx.font = "22px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("🪦", gr.x, gr.y + 7);
          ctx.font = "bold 12px sans-serif";
          ctx.fillStyle = mine ? "#fde047" : "#94a3b8";
          ctx.fillText(mine ? "Твоя могилка" : gr.ownerName, gr.x, gr.y - 32);
        }

        for (const b of g.bullets) {
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        for (const z of g.zombies) drawPixelZombie(ctx,z);

        for (const p of Object.values(g.players)) {
          if (p.zone !== g.zone.id || p.deadUntil > 0) continue;
          if (p.attackAnim > Date.now()) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 65, p.angle - 0.8, p.angle + 0.8);
            ctx.strokeStyle = "rgba(255,255,255,0.5)";
            ctx.lineWidth = 8;
            ctx.stroke();
          }
          drawPixelCharacter(ctx,p,p.id===socket.id);
          ctx.font = "bold 13px monospace";
          ctx.textAlign = "center";
          ctx.fillStyle = "#f8fafc";
          ctx.fillText(p.name, p.x, p.y - 32);
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const game = room.game;
  const me = game.players[socket.id];
  const dead = me && me.deadUntil > Date.now();

  const craft = id => {
    setCraftErr("");
    socket.emit("game:craft", { code, recipeId: id }, r => {
      if (!r?.ok) setCraftErr(r?.error || "Ошибка");
    });
  };

  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", background: "#070a12", color: "#f8fafc", touchAction: "none", userSelect: "none" }}>
      <canvas ref={canvasRef} style={{ display: "block", cursor: "crosshair" }} />

      {loadingZone && (
        <div style={{ position: "fixed", inset: 0, zIndex: 90, background: "#070a12", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <h2>🧭 Переход: {loadingZone}</h2>
          <p>Загрузка локации...</p>
        </div>
      )}

      {dead && (
        <div style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(127,29,29,0.75)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "16px" }}>
          <h1>🪦 Вы погибли!</h1>
          <p>Возрождение у Башни... Ваша могилка ждёт вас на месте смерти.</p>
        </div>
      )}

      {game.status === "gameover" && (
        <div style={{ position: "fixed", inset: 0, zIndex: 85, background: "rgba(9,13,22,0.9)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px" }}>
          <h1 style={{ color: "#ef4444" }}>💀 Башня разрушена! (Волна #{game.wave})</h1>
          {room.hostId === socket.id && <button className="primary" onClick={onRestart}>Заново</button>}
          <button className="ghost" onClick={leave}>Выйти</button>
        </div>
      )}

      <div style={{ position: "fixed", top: "10px", left: "10px", right: "10px", display: "flex", justifyContent: "space-between", pointerEvents: "none", gap: "6px", flexWrap: "wrap" }}>
        <div style={{ pointerEvents: "auto", background: "rgba(15,23,42,0.9)", border: "1px solid #334155", padding: "6px 12px", borderRadius: "12px", display: "flex", gap: "10px", fontSize: isMobile ? "11px" : "13px" }}>
          <span>📍 <b>{game.zone.name}</b></span>
          <span>🏰 <b>{game.tower.hp}</b></span>
          <span>🌊 <b>#{game.wave}</b> {game.nextWaveIn === null ? "· Волна идёт" : `· ${game.nextWaveIn}с`}</span>
        </div>
        <div style={{ pointerEvents: "auto", display: "flex", gap: "6px" }}>
          <button className="primary" style={{ padding: isMobile ? "6px 10px" : "8px 14px", fontSize: isMobile ? "12px" : "14px" }} onClick={() => setShowCraft(!showCraft)}>🔨 Крафт</button>
          <button className="secondary" style={{ padding: isMobile ? "6px 10px" : "8px 14px", fontSize: isMobile ? "12px" : "14px" }} onClick={() => setShowChat(!showChat)}>💬 Чат</button>
          <button className="ghost" style={{ padding: isMobile ? "6px 10px" : "8px 14px", fontSize: isMobile ? "12px" : "14px" }} onClick={leave}>Выйти</button>
        </div>
      </div>

      {game.nextWaveIn !== null && (
        <div style={{ position: "fixed", top: isMobile ? "54px" : "72px", left: "50%", transform: "translateX(-50%)", zIndex: 55, display: "flex", flexDirection: "column", alignItems: "center", gap: "5px", background: "rgba(15,23,42,0.92)", padding: "8px 12px", borderRadius: "12px", border: "1px solid #475569", whiteSpace: "nowrap" }}>
          <span style={{ fontSize: "12px" }}>Следующая волна · готово {game.waveVoteCount}/{game.waveVoteTotal}</span>
          <button className="primary" disabled={game.hasVoted} onClick={() => socket.emit("game:waveVote", { code }, r => { if (!r?.ok) setCraftErr(r.error || "Не удалось проголосовать"); })} style={{ padding: "7px 12px", fontSize: "12px" }}>{game.hasVoted ? "✓ Вы проголосовали" : "⚡ Вызвать волну сейчас"}</button>
        </div>
      )}

      {!isMobile && (
        <div style={{ position: "fixed", top: "64px", left: "12px", pointerEvents: "none", display: "flex", flexDirection: "column", gap: "4px" }}>
          {game.log.map((t, i) => (
            <div key={i} style={{ background: "rgba(15,23,42,0.7)", padding: "4px 10px", borderRadius: "8px", fontSize: "12px" }}>{t}</div>
          ))}
        </div>
      )}

      {showCraft && (
        <div className="panel" style={{ position: "fixed", top: "58px", right: "10px", width: isMobile ? "290px" : "310px", zIndex: 60, background: "rgba(15,23,42,0.97)", maxHeight: "70vh", overflowY: "auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
            <b>ВЕРСТАК</b>
            <button className="ghost" style={{ padding: "2px 8px" }} onClick={() => setShowCraft(false)}>✕</button>
          </div>
          {craftErr && <p style={{ color: "#f87171", fontSize: "12px" }}>{craftErr}</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {game.recipes.map(r => (
              <div key={r.id} style={{ background: "#0f172a", padding: "8px", borderRadius: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: "bold", fontSize: "13px" }}>{r.name}</div>
                  <div style={{ fontSize: "11px", color: "#94a3b8" }}>{r.desc}</div>
                  <div style={{ fontSize: "11px", color: "#38bdf8" }}>
                    {r.cost.wood ? `🌲${r.cost.wood} ` : ""}
                    {r.cost.stone ? `🪨${r.cost.stone} ` : ""}
                    {r.cost.iron ? `⛏️${r.cost.iron} ` : ""}
                    {r.cost.crystal ? `💎${r.cost.crystal}` : ""}
                  </div>
                </div>
                <button className="secondary" style={{ padding: "6px 10px", fontSize: "12px" }} onClick={() => craft(r.id)}>Создать</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {showChat && (
        <div className="panel chat" style={{ position: "fixed", right: "10px", top: "58px", width: "280px", zIndex: 65, background: "rgba(15,23,42,0.97)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
            <b>ЧАТ</b>
            <button className="ghost" style={{ padding: "2px 8px" }} onClick={() => setShowChat(false)}>✕</button>
          </div>
          <div className="messages" style={{ maxHeight: "150px" }}>
            {messages.map((m, i) => <p key={i}><b>{m.name}</b> {m.text}</p>)}
          </div>
          <form onSubmit={sendMessage}>
            <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Чат..." />
            <button>➤</button>
          </form>
        </div>
      )}

      {isMobile && me && !dead && (
        <>
          <div
            onTouchStart={handleJoyStart}
            onTouchMove={handleJoyMove}
            onTouchEnd={handleJoyEnd}
            onTouchCancel={handleJoyEnd}
            style={{
              position: "fixed", left: "22px", bottom: "94px", width: "112px", height: "112px",
              borderRadius: "50%", background: "rgba(15, 23, 42, 0.55)", border: "2px solid rgba(56, 189, 248, 0.45)",
              display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50
            }}
          >
            <div style={{
              width: "46px", height: "46px", borderRadius: "50%",
              background: joyKnob.active ? "#38bdf8" : "rgba(248, 250, 252, 0.75)",
              transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              boxShadow: "0 4px 12px rgba(0,0,0,0.5)"
            }} />
          </div>

          <button
            onTouchStart={handleTouchAttack}
            style={{
              position: "fixed", right: "24px", bottom: "100px", width: "86px", height: "86px",
              borderRadius: "50%", background: "rgba(239, 68, 68, 0.78)", border: "3px solid #fca5a5",
              color: "#fff", fontSize: "28px", display: "flex", alignItems: "center", justifyContent: "center",
              zIndex: 50, boxShadow: "0 6px 18px rgba(0,0,0,0.6)"
            }}
          >
            ⚔️
          </button>
        </>
      )}

      {game.nearestWall && me && !dead && (
        <button className="primary" onClick={() => socket.emit("game:upgradeWall", { code, wallId: game.nearestWall.id }, r => { if (!r?.ok) setCraftErr(r.error || "Не удалось улучшить стену"); })} style={{ position: "fixed", left: "50%", bottom: isMobile ? "164px" : "112px", transform: "translateX(-50%)", zIndex: 58, whiteSpace: "nowrap", fontSize: "12px", padding: "8px 12px" }}>
          {game.nearestWall.tier === "wood" ? "🪨 Улучшить до каменной (5 дерева + 5 камня)" : "💎 Улучшить до кристаллической (5 камня + 10 кристаллов)"}
        </button>
      )}

      {me && (
        <div style={{ position: "fixed", bottom: "10px", left: "50%", transform: "translateX(-50%)", display: "flex", flexDirection: "column", alignItems: "center", gap: "5px", zIndex: 45 }}>
          <div style={{ background: "rgba(15,23,42,0.9)", border: "1px solid #334155", padding: "4px 12px", borderRadius: "999px", display: "flex", gap: "12px", fontSize: isMobile ? "11px" : "13px" }}>
            <span>❤️ {me.hp}/{me.maxHp}</span>
            <span>🌲 {me.resources?.wood || 0}</span>
            <span>🪨 {me.resources?.stone || 0}</span>
            <span>⛏️ {me.resources?.iron || 0}</span>
            <span>💎 {me.resources?.crystal || 0}</span>
          </div>
          <div style={{ display: "flex", gap: isMobile ? "5px" : "8px" }}>
            {me.slots.map((s, idx) => (
              <button
                key={idx}
                onClick={() => socket.emit("game:slot", { code, slot: idx })}
                style={{
                  width: isMobile ? "44px" : "54px", height: isMobile ? "44px" : "54px", borderRadius: "10px",
                  background: me.selectedSlot === idx ? "rgba(56,189,248,0.25)" : "rgba(15,23,42,0.9)",
                  border: me.selectedSlot === idx ? "2px solid #38bdf8" : "1px solid #334155", color: "#fff", cursor: "pointer", padding: 0
                }}
              >
                <div style={{ fontSize: isMobile ? "17px" : "20px" }}>{s ? s.icon : ""}</div>
                <div style={{ fontSize: "9px" }}>{s ? s.name : idx + 1}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TeamDrawPreview({ strokes = [] }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const w = 640, h = 360; c.width=w; c.height=h;
    const ctx=c.getContext("2d"); ctx.fillStyle="#fff"; ctx.fillRect(0,0,w,h);
    for (const s of strokes) { if (!s.points?.length) continue; const pts=s.points.map(pt=>({x:pt.x*w,y:pt.y*h})); const a=pts[0],b=pts[pts.length-1]; ctx.save();ctx.strokeStyle=s.color||"#111";ctx.globalAlpha=s.opacity??1;ctx.lineWidth=s.width||4;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();if(s.tool==="pen"){ctx.moveTo(a.x,a.y);pts.slice(1).forEach(q=>ctx.lineTo(q.x,q.y));ctx.stroke();}else if(s.tool==="rect")ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);else if(s.tool==="circle"){ctx.ellipse((a.x+b.x)/2,(a.y+b.y)/2,Math.abs(b.x-a.x)/2,Math.abs(b.y-a.y)/2,0,0,Math.PI*2);ctx.stroke();}else{ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}ctx.restore(); }
  },[strokes]);
  return <canvas ref={ref} style={{width:"100%",aspectRatio:"16/9",background:"white",borderRadius:10}}/>;
}

function TeamDrawView({ room, code, leave, onExit }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(null);
  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState("#ffffff");
  const [width, setWidth] = useState(5);
  const [opacity, setOpacity] = useState(1);
  const [board, setBoard] = useState(room.game.board || { strokes: [], redo: [] });
  const [customColor, setCustomColor] = useState("#a879e8");
  const [clockNow, setClockNow] = useState(Date.now());
  const [promptDraft, setPromptDraft] = useState("");
  const game = room.game;
  const assignment = game.assignment;
  const partnerNames = (assignment?.members || []).map(id => room.players.find(p => p.id === id)?.name || "Игрок");
  const isSolo = partnerNames.length === 1;
  const isHost = room.hostId === socket.id;
  const myReady = (game.ready || []).includes(socket.id);
  const remaining = Math.max(0, Math.ceil(((game.roundEndsAt || Date.now()) - clockNow) / 1000));
  const ratio = game.roundDuration ? remaining / game.roundDuration : 0;
  const timerColor = ratio <= .15 ? "#ef4444" : ratio <= .5 ? "#eab308" : "#22c55e";

  useEffect(() => { const t=setInterval(()=>setClockNow(Date.now()),250); return()=>clearInterval(t); }, []);
  useEffect(() => { setPromptDraft(game.prompt || ""); }, [game.prompt, game.round]);

  useEffect(() => {
    const onBoard = d => { if (d.boardId === game.boardId) setBoard(d.board); };
    socket.on("teamdraw:board", onBoard);
    return () => socket.off("teamdraw:board", onBoard);
  }, [game.boardId]);

  useEffect(() => { setBoard(game.board || { strokes: [], redo: [] }); }, [game.boardId, game.round]);

  const renderBoard = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext("2d"); ctx.clearRect(0, 0, w, h); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
    const drawStroke = s => {
      if (!s.points?.length) return;
      const memberIndex = Math.max(0, (assignment?.members || []).indexOf(s.ownerId));
      const split = !isSolo;
      const pts = s.points.map(pt => ({ x: split ? (memberIndex * w / 2) + pt.x * w / 2 : pt.x * w, y: pt.y * h }));
      ctx.save(); ctx.globalAlpha = s.opacity ?? 1; ctx.strokeStyle = s.color; ctx.fillStyle = s.color; ctx.lineWidth = s.width * dpr; ctx.lineCap = "round"; ctx.lineJoin = "round";
      const a = pts[0], b = pts[pts.length - 1];
      ctx.beginPath();
      if (s.tool === "pen") { ctx.moveTo(a.x,a.y); for (const pt of pts.slice(1)) ctx.lineTo(pt.x,pt.y); ctx.stroke(); }
      else if (s.tool === "line") { ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); }
      else if (s.tool === "rect") { ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y); }
      else if (s.tool === "circle") { const rx=(b.x-a.x)/2, ry=(b.y-a.y)/2; ctx.beginPath(); ctx.ellipse(a.x+rx,a.y+ry,Math.abs(rx),Math.abs(ry),0,0,Math.PI*2); ctx.stroke(); }
      else if (s.tool === "arrow") { const ang=Math.atan2(b.y-a.y,b.x-a.x), head= Math.max(10*dpr, s.width*3*dpr); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); ctx.beginPath(); ctx.moveTo(b.x,b.y); ctx.lineTo(b.x-head*Math.cos(ang-Math.PI/6),b.y-head*Math.sin(ang-Math.PI/6)); ctx.moveTo(b.x,b.y); ctx.lineTo(b.x-head*Math.cos(ang+Math.PI/6),b.y-head*Math.sin(ang+Math.PI/6)); ctx.stroke(); }
      ctx.restore();
    };
    (board.strokes || []).forEach(drawStroke);
    if (drawingRef.current) drawStroke(drawingRef.current);
    if (!isSolo) { ctx.save(); ctx.strokeStyle="#9ca3af"; ctx.setLineDash([8*dpr,7*dpr]); ctx.lineWidth=2*dpr; ctx.beginPath();ctx.moveTo(w/2,0);ctx.lineTo(w/2,h);ctx.stroke();ctx.restore(); }
  };
  useEffect(() => { renderBoard(); const onResize=()=>renderBoard(); window.addEventListener("resize",onResize); return()=>window.removeEventListener("resize",onResize); }, [board, tool, color, width, opacity]);

  const point = e => { const r=canvasRef.current.getBoundingClientRect(); const raw=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)); const side=isSolo?0:Math.max(0,(assignment?.members||[]).indexOf(socket.id)); return {x:isSolo?raw:Math.max(0,Math.min(1,raw*2-side)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}; };
  const startDraw = e => { if (game.status !== "playing" || myReady || remaining<=0) return; e.preventDefault(); const r=canvasRef.current.getBoundingClientRect(); const raw=(e.clientX-r.left)/r.width; const side=isSolo?0:(assignment?.members||[]).indexOf(socket.id); if(!isSolo && (side<0 || (side===0 && raw>=.5) || (side===1 && raw<.5))) return; canvasRef.current.setPointerCapture(e.pointerId); const pt=point(e); drawingRef.current={tool,color,width,opacity,ownerId:socket.id,points:[pt]}; renderBoard(); };
  const moveDraw = e => { if (!drawingRef.current) return; e.preventDefault(); const pt=point(e); if (tool === "pen") drawingRef.current.points.push(pt); else drawingRef.current.points=[drawingRef.current.points[0],pt]; renderBoard(); };
  const endDraw = () => { if (!drawingRef.current) return; const stroke=drawingRef.current; drawingRef.current=null; socket.emit("teamdraw:stroke",{code,stroke}); renderBoard(); };
  const history = action => socket.emit("teamdraw:history",{code,action});
  const next = () => socket.emit("teamdraw:next",{code},r=>{if(!r?.ok) alert(r?.error||"Не удалось перейти дальше");});
  const colors=["#111111","#ffffff","#ff3b30","#ff9500","#ffcc00","#34c759","#00c7be","#007aff","#5856d6","#af52de","#ff2d55","#8b5a2b"];

  if (game.status === "finished") return <main className="td-page"><header className="top"><a className="brand" href="/">ECONOMIC <b>DIMENSION</b></a><button className="ghost" onClick={onExit}>В комнату</button></header><section className="td-finish panel" style={{maxWidth:1000}}><span className="eyebrow">TEAMDRAW · ФИНАЛЬНЫЙ ПОКАЗ</span><h1>Все рисунки готовы!</h1><p>Посмотрите, что получилось у всех пар.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:14,textAlign:"left"}}>{game.mode === "corpse" ? <article className="panel" style={{padding:12,gridColumn:"1/-1"}}><b>Общий персонаж</b><TeamDrawPreview strokes={(game.results||[]).flatMap((r,idx)=>(r.strokes||[]).map(st=>({...st,points:(st.points||[]).map(pt=>({...pt,y:pt.y/3+idx/3}))})))}/></article> : (game.results||[]).map((r,i)=><article className="panel" key={r.boardId||i} style={{padding:12}}><b>{game.mode === "animation" ? `Кадр ${i+1}` : `Рисунок ${i+1}`}</b><TeamDrawPreview strokes={r.strokes}/></article>)}</div>{game.mode==="corpse"&&<p>Искажённый труп: показан только объединённый персонаж.</p>}{isHost&&<button className="primary" onClick={onExit}>Вернуться в комнату</button>}</section></main>;

  return <main className="td-page">
    <header className="top td-top"><a className="brand" href="/">ECONOMIC <b>DIMENSION</b></a><div className="td-top-right"><span className="status">РАУНД {game.round} / {game.totalRounds}</span><div style={{width:54,height:54,borderRadius:"50%",display:"grid",placeItems:"center",background:`conic-gradient(${timerColor} ${Math.max(0,ratio)*360}deg,#343044 0deg)`,padding:5}}><div style={{background:"#171321",borderRadius:"50%",width:"100%",height:"100%",display:"grid",placeItems:"center",fontWeight:800,fontSize:13}}>{remaining}</div></div><button className="ghost" onClick={leave}>Выйти</button></div></header>
    <section className="td-heading"><div><span className="eyebrow">ОНЛАЙН-РИСОВАНИЕ</span><h1>TEAM<span>DRAW</span></h1><p>{isSolo ? "Сегодня ты рисуешь самостоятельно" : "У каждого своя половина холста"}</p><small>Готовых пар: {game.completedPairs || 0} / {game.totalPairs || 0}</small></div><div className="td-partners"><span className="eyebrow">ТВОЯ ГРУППА</span><strong>{partnerNames.join(" + ")}</strong><small>{isSolo ? "Одиночный рисунок" : "Совместный рисунок"}</small></div></section>
    <section className="td-workspace">
      <aside className="td-tools panel"><span className="eyebrow">ЦВЕТ</span><div className="td-colors">{colors.map(c=><button key={c} title={c} className={color===c?"selected":""} style={{background:c}} onClick={()=>setColor(c)}/>)}</div><label className="td-label">RGB / HEX</label><div className="td-custom"><input type="color" value={customColor} onChange={e=>{setCustomColor(e.target.value);setColor(e.target.value);}}/><input value={customColor} onChange={e=>{setCustomColor(e.target.value);if(/^#[0-9a-fA-F]{6}$/.test(e.target.value))setColor(e.target.value);}} maxLength={7}/></div><div className="td-separator"/><span className="eyebrow">ИНСТРУМЕНТЫ</span><div className="td-tool-grid">{[["pen","Кисть","✎"],["line","Линия","／"],["rect","Квадрат","▱"],["circle","Круг","◯"],["arrow","Стрелка","↗"]].map(([id,label,ico])=><button key={id} className={tool===id?"active":""} onClick={()=>setTool(id)}><b>{ico}</b><span>{label}</span></button>)}</div><div className="td-separator"/><span className="eyebrow">ИСТОРИЯ</span><div className="td-history"><button onClick={()=>history("undo")} disabled={!board.strokes?.length}>↶ Назад</button><button onClick={()=>history("redo")} disabled={!board.redo?.length}>↷ Вперёд</button></div><button className="td-clear" onClick={()=>history("clear")}>Очистить холст</button></aside>
      <div className="td-canvas-wrap panel">{game.mode === "prompt" && game.round === 1 && <div style={{display:"flex",gap:8}}><input value={promptDraft} onChange={e=>setPromptDraft(e.target.value)} placeholder="Придумайте описание вместе..." maxLength={180}/><button className="primary" onClick={()=>socket.emit("teamdraw:prompt",{code,text:promptDraft})}>Сохранить</button></div>}{game.mode === "prompt" && game.round > 1 && <p><b>Описание пары:</b> {game.prompt || "Ожидаем описание"}</p>}<div className="td-canvas-head"><span>{game.mode === "corpse" ? ["ГОЛОВА","ТУЛОВИЩЕ","НОГИ"][game.round-1] : game.mode === "prompt" ? "ОПИСАНИЕ / РИСУНОК" : game.mode === "animation" ? "КАДР АНИМАЦИИ" : "ТВОЯ СТОРОНА · СТОРОНА ПАРЫ"}</span><small>{isSolo?"Личный режим":"Левая/правая половина закреплена за игроком"}</small></div><canvas ref={canvasRef} onPointerDown={startDraw} onPointerMove={moveDraw} onPointerUp={endDraw} onPointerCancel={endDraw}/><div className="td-canvas-foot"><label>ТОЛЩИНА <b>{width}px</b><input type="range" min="1" max="40" value={width} onChange={e=>setWidth(Number(e.target.value))}/></label><label>ПРОЗРАЧНОСТЬ <b>{Math.round(opacity*100)}%</b><input type="range" min="5" max="100" value={Math.round(opacity*100)} onChange={e=>setOpacity(Number(e.target.value)/100)}/></label></div></div>
    </section>
    <footer className="td-bottom"><span>TEAMDRAW · {room.players.length} УЧАСТНИКОВ · ГОТОВЫ: {game.readyCount || 0}/{assignment?.members?.length || 1}</span><div style={{display:"flex",gap:8,alignItems:"center"}}><button className={myReady?"ghost":"primary"} onClick={()=>socket.emit("teamdraw:ready",{code,ready:!myReady})}>{myReady?"Не готов":"Готовы"}</button>{isHost&&<button className="ghost" onClick={next}>Следующий раунд →</button>}</div></footer>
  </main>;
}

function App() {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [room, setRoom] = useState(null);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [selectedGame, setSelectedGame] = useState("");
  const [tdSettings, setTdSettings] = useState({ mode: "classic", time: 60, timeRule: "fixed", step: 5 });

  useEffect(() => {
    const onUpdate = d => setRoom(c => (c?.code === d.code ? d : c));
    const onMsg = m => setMessages(o => [...o, m]);
    socket.on("room:update", onUpdate);
    socket.on("chat:message", onMsg);
    const u = location.pathname.match(/^\/room\/([0-9]{6})$/);
    if (u) setCode(u[1]);
    return () => {
      socket.off("room:update", onUpdate);
      socket.off("chat:message", onMsg);
    };
  }, []);

  const enter = d => {
    setRoom(d);
    setMessages([]);
    history.replaceState({}, "", `/room/${d.code}`);
  };
  const createRoom = () => {
    setError("");
    socket.emit("room:create", { name }, r => (r.ok ? enter(r.room) : setError(r.error)));
  };
  const joinRoom = () => {
    setError("");
    socket.emit("room:join", { name, code }, r => (r.ok ? enter(r.room) : setError(r.error)));
  };
  const leave = () => {
    socket.emit("room:leave", { code: room.code });
    setRoom(null);
    setMessages([]);
    setSelectedGame("");
    history.replaceState({}, "", "/");
  };
  const sendMessage = e => {
    e.preventDefault();
    socket.emit("chat:send", { code: room.code, message: draft });
    setDraft("");
  };
  const startGame = () => {
    setError("");
    socket.emit("game:start", { code: room.code }, r => {
      if (!r?.ok) setError(r?.error || "Ошибка");
    });
  };

  if (room?.game?.type === "teamdraw") return <TeamDrawView room={room} code={room.code} leave={leave} onExit={() => socket.emit("teamdraw:exit", { code: room.code })} />;

  if (room?.game) {
    return (
      <GameView
        room={room}
        code={room.code}
        messages={messages}
        draft={draft}
        setDraft={setDraft}
        sendMessage={sendMessage}
        leave={leave}
        onRestart={startGame}
      />
    );
  }

  if (room) {
    return (
      <main className="room-layout">
        <header className="top">
          <a className="brand" href="/">ECONOMIC <b>DIMENSION</b></a>
          <button className="ghost" onClick={leave}>Выйти</button>
        </header>
        <section className="room-head panel">
          <div>
            <span className="eyebrow">ИГРОВАЯ КОМНАТА</span>
            <h1>Комната {room.code}</h1>
            <p>Отправь друзьям ссылку сайта и код {room.code}.</p>
          </div>
          <button className="secondary" onClick={() => navigator.clipboard?.writeText(`${location.origin}`)}>
            Копировать ссылку сайта
          </button>
        </section>
        <section className="columns">
          <div className="panel">
            <span className="eyebrow">УЧАСТНИКИ · {room.players.length}/10</span>
            {room.players.map(p => (
              <div className="player" key={p.id}>
                <span className="avatar">{p.name.slice(0, 1).toUpperCase()}</span>
                <span>{p.name}</span>
                {p.id === room.hostId && <small>Создатель</small>}
              </div>
            ))}
            <div className="game-placeholder">
              <span className="eyebrow">ИГРЫ</span>
              <h2>Выберите режим</h2>
              <button className="game-tile" onClick={() => setSelectedGame("chopcraft")}>
                <b>CHOP &amp; CRAFT</b>
                <span>Выживание · Песочница</span>
                <small>Начать игру</small>
              </button>
              <button className="game-tile" onClick={() => setSelectedGame("teamdraw")}>
                <b>TEAMDRAW</b>
                <span>Совместное онлайн-рисование</span>
                <small>2–10 игроков · Начать режим</small>
              </button>
              {selectedGame === "teamdraw" && (
                <div className="panel" style={{ marginTop: "12px" }}>
                  <h2>TEAMDRAW</h2>
                  <p>Рисуйте парами на общих холстах. Если игроков нечётное количество, один участник рисует самостоятельно. За серию раундов каждый встретится с каждым.</p>
                  {room.players.length < 2 && <p className="error">Нужно минимум 2 игрока. Пригласи друга в комнату.</p>}
                  <div style={{ display: "flex", gap: "8px" }}>
                    {room.hostId === socket.id ? <div style={{display:"grid",gap:10,minWidth:260}}>
                    <label>Режим <select value={tdSettings.mode} onChange={e=>setTdSettings(v=>({...v,mode:e.target.value}))}>
                      <option value="classic">Обычный TEAMDRAW</option><option value="prompt">Описание рисунка</option><option value="animation">Анимация</option><option value="corpse">Искажённый труп (ровно 6 игроков)</option>
                    </select></label>
                    <label>Время на раунд: {tdSettings.time} сек.<input type="range" min="15" max="180" step="5" value={tdSettings.time} onChange={e=>setTdSettings(v=>({...v,time:Number(e.target.value)}))}/></label>
                    <label>Изменение времени <select value={tdSettings.timeRule} onChange={e=>setTdSettings(v=>({...v,timeRule:e.target.value}))}><option value="fixed">Одинаковое</option><option value="decrease">Уменьшать каждый раунд</option><option value="increase">Увеличивать каждый раунд</option><option value="random">Случайное</option></select></label>
                    <label>Шаг изменения: {tdSettings.step} сек.<input type="range" min="5" max="30" step="5" value={tdSettings.step} onChange={e=>setTdSettings(v=>({...v,step:Number(e.target.value)}))}/></label>
                    <button className="primary" disabled={room.players.length < 2 || (tdSettings.mode === "corpse" && room.players.length !== 6)} onClick={() => socket.emit("teamdraw:start", { code: room.code, settings: tdSettings }, r => { if (!r?.ok) setError(r?.error || "Ошибка запуска"); })}>Начать TEAMDRAW</button>
                  </div> : <small>Ожидаем создателя комнаты...</small>}
                    <button className="ghost" onClick={() => setSelectedGame("")}>Назад</button>
                  </div>
                  {error && <p className="error">{error}</p>}
                </div>
              )}
              {selectedGame === "chopcraft" && (
                <div className="panel" style={{ marginTop: "12px" }}>
                  <h2>CHOP &amp; CRAFT</h2>
                  <p>Добывай дерево и руду в Лесу и Пещере, строй стены и турели, защищай Башню на поляне от волн зомби!</p>
                  <div style={{ display: "flex", gap: "8px" }}>
                    {room.hostId === socket.id ? (
                      <button className="primary" onClick={startGame}>Начать CHOP &amp; CRAFT</button>
                    ) : (
                      <small>Ожидаем создателя...</small>
                    )}
                    <button className="ghost" onClick={() => setSelectedGame("")}>Назад</button>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="panel chat">
            <span className="eyebrow">ЧАТ КОМНАТЫ</span>
            <div className="messages">
              {messages.map((m, i) => <p key={i}><b>{m.name}</b> {m.text}</p>)}
            </div>
            <form onSubmit={sendMessage}>
              <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Сообщение..." maxLength="300" />
              <button>➤</button>
            </form>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="landing">
      <div className="glow one"></div>
      <div className="glow two"></div>
      <header className="top">
        <a className="brand" href="/">ECONOMIC <b>DIMENSION</b></a>
        <span className="status">MULTIPLAYER PLATFORM</span>
      </header>
      <section className="hero">
        <div className="eyebrow">YOUR FRIENDS. YOUR GAMES. YOUR DIMENSION.</div>
        <h1>Твоя компания.<br /><em>Твои правила.</em></h1>
        <p>Создавай игровые комнаты, приглашай друзей и выбирай, во что играть.</p>
        <div className="panel entry">
          <label>ТВОЙ ИГРОВОЙ НИК</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Например, Сахарок" maxLength="20" />
          <button className="primary" onClick={createRoom} disabled={!name.trim()}>＋ Создать комнату</button>
          <div className="or"><span></span>ИЛИ ВОЙТИ ПО КОДУ<span></span></div>
          <div className="join-row">
            <input
              value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="ШЕСТИЗНАЧНЫЙ КОД"
              inputMode="numeric"
              maxLength="6"
            />
            <button className="secondary" onClick={joinRoom} disabled={!name.trim() || code.length !== 6}>Войти</button>
          </div>
          {error && <p className="error">{error}</p>}
        </div>
      </section>
      <section className="games">
        <div className="game-card">
          <span>01 / CREATIVE</span>
          <h2>TEAMDRAW</h2>
          <p>Рисуй, угадывай и соревнуйся с друзьями.</p>
        </div>
        <div className="game-card featured">
          <span>02 / SURVIVAL SANDBOX</span>
          <h2>CHOP &amp; CRAFT</h2>
          <p>Большая поляна с башней, лес, пещера, добыча ресурсов, крафт и защита от волн зомби.</p>
        </div>
      </section>
      <footer>ECONOMIC DIMENSION <span>EARLY DEVELOPMENT BUILD</span></footer>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
