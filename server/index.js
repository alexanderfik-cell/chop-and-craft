import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { randomInt } from "node:crypto";
import { createChopCraftGame, tickChopCraftGame, handlePlayerAttack, handlePlayerCraft, handleWaveVote, handleWallUpgrade, publicGameFor } from "./game.js";

const app = express();
app.use(cors());
app.get("/health", (_req, res) => res.json({ ok: true, name: "Economic Dimension" }));

const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: "*" } });
const rooms = new Map();

function makeCode() {
  let code;
  do code = String(randomInt(100000, 1000000));
  while (rooms.has(code));
  return code;
}

function getTeamDrawAssignment(game, playerId) {
  const group = game?.rounds?.[game.roundIndex]?.find(ids => ids.includes(playerId));
  if (!group) return null;
  const boardId = group.length === 1 ? `solo-${group[0]}` : `pair-${[...group].sort().join("-")}`;
  return { boardId, members: group };
}

function publicTeamDrawFor(game, playerId) {
  if (!game || game.type !== "teamdraw") return null;
  const assignment = getTeamDrawAssignment(game, playerId);
  const boardId = assignment?.boardId;
  const board = boardId ? game.boards[boardId] : { strokes: [], redo: [] };
  const now = Date.now();
  return {
    type: "teamdraw", status: game.status, mode: game.mode || "classic",
    round: game.roundIndex + 1, totalRounds: game.rounds.length,
    roundDuration: game.roundDuration, roundEndsAt: game.roundEndsAt,
    assignments: game.assignments, currentRound: game.rounds[game.roundIndex],
    assignment, board: { strokes: board.strokes, redo: board.redo }, boardId,
    ready: board.ready || [], readyCount: (board.ready || []).length,
    completedPairs: Object.values(game.boards).filter(b => b.completed).length,
    totalPairs: Object.keys(game.boards).length,
    prompt: game.prompts?.[boardId] || "", results: game.results || [],
    frames: game.frames || [], now, settings: game.settings || {}
  };
}

function emitRoom(room) {
  for (const player of room.players.values()) {
    const game = room.game?.type === "teamdraw"
      ? publicTeamDrawFor(room.game, player.id)
      : publicGameFor(room.game, player.id);
    io.to(player.id).emit("room:update", { code: room.code, hostId: room.hostId, players: [...room.players.values()], game });
  }
}

setInterval(() => {
  for (const room of rooms.values()) {
    if (room.game?.type === "teamdraw" && room.game.status === "playing") {
      if (Date.now() >= room.game.roundEndsAt) advanceTeamDraw(room);
      else {
        const second = Math.ceil((room.game.roundEndsAt - Date.now()) / 1000);
        if (room.game.lastBroadcastSecond !== second) { room.game.lastBroadcastSecond = second; emitRoom(room); }
      }
    } else if (room.game && room.game.type !== "teamdraw" && room.game.status === "playing") {
      tickChopCraftGame(room.game, 0.05); emitRoom(room);
    }
  }
}, 50);

function advanceTeamDraw(room) {
  const game = room.game;
  if (!game || game.type !== "teamdraw" || game.status !== "playing") return;
  const current = game.rounds[game.roundIndex] || [];
  for (const group of current) {
    const id = group.length === 1 ? `solo-${group[0]}` : `pair-${[...group].sort().join("-")}`;
    const board = game.boards[id];
    if (board && !game.results.some(r => r.boardId === id)) game.results.push({ boardId: id, members: group, strokes: [...board.strokes] });
  }
  if (game.roundIndex + 1 >= game.rounds.length) game.status = "finished";
  else {
    game.roundIndex++;
    const rule = game.settings?.timeRule || "fixed";
    const step = Math.max(5, Math.min(30, Number(game.settings?.step) || 5));
    if (rule === "decrease") game.roundDuration = Math.max(15, game.roundDuration - step);
    else if (rule === "increase") game.roundDuration = Math.min(180, game.roundDuration + step);
    else if (rule === "random") game.roundDuration = randomInt(15, 181);
    game.roundEndsAt = Date.now() + game.roundDuration * 1000;
  }
  emitRoom(room);
}

io.on("connection", socket => {
  socket.on("room:create", ({ name }, reply) => {
    const cleanName = String(name || "").trim().slice(0, 20);
    if (!cleanName) return reply?.({ ok: false, error: "Введи игровой ник." });
    const code = makeCode();
    const player = { id: socket.id, name: cleanName };
    const room = { code, hostId: socket.id, players: new Map([[socket.id, player]]), game: null };
    rooms.set(code, room);
    socket.join(code);
    reply?.({ ok: true, room: { code: room.code, hostId: room.hostId, players: [player], game: null } });
    emitRoom(room);
  });

  socket.on("room:join", ({ code, name }, reply) => {
    const cleanCode = String(code || "").trim();
    const cleanName = String(name || "").trim().slice(0, 20);
    const room = rooms.get(cleanCode);
    if (!cleanName) return reply?.({ ok: false, error: "Введи игровой ник." });
    if (!room) return reply?.({ ok: false, error: "Комната не найдена." });
    if (room.players.size >= 10) return reply?.({ ok: false, error: "Максимум 10 игроков." });
    const player = { id: socket.id, name: cleanName };
    room.players.set(socket.id, player);
    socket.join(cleanCode);
    reply?.({ ok: true, room: { code: room.code, hostId: room.hostId, players: [...room.players.values()], game: publicGameFor(room.game, socket.id) } });
    emitRoom(room);
  });

  socket.on("game:start", ({ code }, reply) => {
    const room = rooms.get(String(code || ""));
    if (!room || room.hostId !== socket.id) return reply?.({ ok: false, error: "Только создатель может начать." });
    room.game = createChopCraftGame([...room.players.values()]);
    emitRoom(room);
    reply?.({ ok: true });
  });

  socket.on("teamdraw:start", ({ code, settings = {} }, reply) => {
    const room = rooms.get(String(code || ""));
    if (!room || room.hostId !== socket.id) return reply?.({ ok: false, error: "Только создатель может запустить режим." });
    const players = [...room.players.values()];
    if (players.length < 2) return reply?.({ ok: false, error: "Для TEAMDRAW нужно минимум 2 игрока." });
    const mode = ["classic", "prompt", "animation", "corpse"].includes(settings.mode) ? settings.mode : "classic";
    if (mode === "corpse" && players.length !== 6) return reply?.({ ok: false, error: "Искажённый труп доступен ровно для 6 игроков." });
    const rotation = players.map(p => p.id);
    if (rotation.length % 2) rotation.push(null);
    const rounds = [];
    for (let r = 0; r < rotation.length - 1; r++) {
      const pairs = [];
      for (let i = 0; i < rotation.length / 2; i++) {
        const a = rotation[i], b = rotation[rotation.length - 1 - i];
        if (a && b) pairs.push([a, b]); else if (a || b) pairs.push([a || b]);
      }
      rounds.push(pairs); rotation.splice(1, 0, rotation.pop());
    }
    if (mode === "corpse") {
      const shuffled = [...players.map(p => p.id)];
      const pairs = [[shuffled[0], shuffled[1]], [shuffled[2], shuffled[3]], [shuffled[4], shuffled[5]]];
      rounds.splice(0, rounds.length, ...pairs.map(pair => [pair]));
    }
    const roundDuration = Math.max(15, Math.min(180, Number(settings.time) || 60));
    const boards = {};
    for (const round of rounds) for (const group of round) {
      const boardId = group.length === 1 ? `solo-${group[0]}` : `pair-${[...group].sort().join("-")}`;
      if (!boards[boardId]) boards[boardId] = { strokes: [], redo: [], ready: [], completed: false, members: group };
    }
    const game = { type: "teamdraw", status: "playing", mode, settings: { ...settings, mode }, roundDuration,
      roundEndsAt: Date.now() + roundDuration * 1000, players: players.map(p => p.id), rounds,
      boards, assignments: {}, prompts: {}, results: [], frames: [] };
    room.game = game; emitRoom(room); reply?.({ ok: true, rounds: rounds.length });
  });

  socket.on("teamdraw:stroke", ({ code, stroke }) => {
    const room = rooms.get(String(code || ""));
    const game = room?.game;
    const assignment = game?.type === "teamdraw" && getTeamDrawAssignment(game, socket.id);
    if (!assignment || game.status !== "playing" || !stroke || !Array.isArray(stroke.points)) return;
    const board = game.boards[assignment.boardId];
    if (!board || board.members.some(id => !game.players.includes(id))) return;
    const clean = { tool: ["pen", "line", "rect", "circle", "arrow"].includes(stroke.tool) ? stroke.tool : "pen",
      color: /^#[0-9a-fA-F]{6}$/.test(stroke.color) ? stroke.color : "#ffffff",
      width: Math.max(1, Math.min(40, Number(stroke.width) || 4)), opacity: Math.max(0.05, Math.min(1, Number(stroke.opacity) || 1)),
      points: stroke.points.slice(0, 2500).map(pt => ({ x: Math.max(0, Math.min(1, Number(pt.x) || 0)), y: Math.max(0, Math.min(1, Number(pt.y) || 0)) })) };
    if (!clean.points.length) return;
    clean.ownerId = socket.id; board.strokes.push(clean); board.redo = board.redo.filter(st => st.ownerId !== socket.id);
    for (const id of board.members) io.to(id).emit("teamdraw:board", { boardId: assignment.boardId, board: { strokes: board.strokes, redo: board.redo } });
  });

  socket.on("teamdraw:history", ({ code, action }) => {
    const room = rooms.get(String(code || "")); const game = room?.game;
    const assignment = game?.type === "teamdraw" && getTeamDrawAssignment(game, socket.id);
    if (!assignment || !["undo", "redo", "clear"].includes(action)) return;
    const board = game.boards[assignment.boardId];
    if (action === "undo") { const i = board.strokes.map(s => s.ownerId).lastIndexOf(socket.id); if (i >= 0) board.redo.push(board.strokes.splice(i, 1)[0]); }
    if (action === "redo") { const i = board.redo.map(s => s.ownerId).lastIndexOf(socket.id); if (i >= 0) board.strokes.push(board.redo.splice(i, 1)[0]); }
    if (action === "clear") { const mine = board.strokes.filter(s => s.ownerId === socket.id); board.redo.push(...mine); board.strokes = board.strokes.filter(s => s.ownerId !== socket.id); }
    for (const id of board.members) io.to(id).emit("teamdraw:board", { boardId: assignment.boardId, board: { strokes: board.strokes, redo: board.redo } });
  });

  socket.on("teamdraw:ready", ({ code, ready }) => {
    const room = rooms.get(String(code || "")); const game = room?.game;
    const assignment = game?.type === "teamdraw" && getTeamDrawAssignment(game, socket.id);
    if (!assignment || game.status !== "playing") return;
    const board = game.boards[assignment.boardId];
    board.ready = (board.ready || []).filter(id => id !== socket.id);
    if (ready) board.ready.push(socket.id);
    board.completed = assignment.members.every(id => board.ready.includes(id));
    if (board.completed && game.mode === "animation") game.frames.push({ boardId: assignment.boardId, strokes: [...board.strokes] });
    emitRoom(room);
  });

  socket.on("teamdraw:prompt", ({ code, text }) => {
    const room = rooms.get(String(code || "")); const game = room?.game;
    const assignment = game?.type === "teamdraw" && getTeamDrawAssignment(game, socket.id);
    if (!assignment || game.mode !== "prompt") return;
    game.prompts[assignment.boardId] = String(text || "").slice(0, 180);
    emitRoom(room);
  });

  socket.on("teamdraw:next", ({ code }, reply) => {
    const room = rooms.get(String(code || ""));
    if (!room || room.hostId !== socket.id || room.game?.type !== "teamdraw") return reply?.({ ok: false, error: "Недостаточно прав." });
    advanceTeamDraw(room); reply?.({ ok: true });
  });

  socket.on("teamdraw:exit", ({ code }, reply) => {
    const room = rooms.get(String(code || ""));
    if (!room || room.hostId !== socket.id || room.game?.type !== "teamdraw") return reply?.({ ok: false, error: "Недостаточно прав." });
    room.game = null; emitRoom(room); reply?.({ ok: true });
  });

  socket.on("game:keys", ({ code, keys, angle }) => {
    const p = rooms.get(String(code || ""))?.game?.players?.[socket.id];
    if (!p) return;
    if (keys) p.keys = { w: !!keys.w, a: !!keys.a, s: !!keys.s, d: !!keys.d };
    if (typeof angle === "number") p.angle = angle;
  });

  socket.on("game:slot", ({ code, slot }) => {
    const p = rooms.get(String(code || ""))?.game?.players?.[socket.id];
    if (p && slot >= 0 && slot < p.slots.length) p.selectedSlot = slot;
  });

  socket.on("game:attack", ({ code, angle }) => {
    const game = rooms.get(String(code || ""))?.game;
    if (game) handlePlayerAttack(game, socket.id, Number(angle) || 0);
  });

  socket.on("game:waveVote", ({ code }, reply) => {
    const room = rooms.get(String(code || ""));
    if (!room?.game) return reply?.({ ok: false, error: "Игра не найдена." });
    const result = handleWaveVote(room.game, socket.id);
    emitRoom(room);
    reply?.(result);
  });

  socket.on("game:upgradeWall", ({ code, wallId }, reply) => {
    const room = rooms.get(String(code || ""));
    if (!room?.game) return reply?.({ ok: false, error: "Игра не найдена." });
    const result = handleWallUpgrade(room.game, socket.id, wallId);
    emitRoom(room);
    reply?.(result);
  });

  socket.on("game:craft", ({ code, recipeId }, reply) => {
    const room = rooms.get(String(code || ""));
    if (!room?.game) return;
    const res = handlePlayerCraft(room.game, socket.id, recipeId);
    emitRoom(room);
    reply?.(res);
  });

  socket.on("room:leave", ({ code }) => leaveRoom(socket, code));
  socket.on("chat:send", ({ code, message }) => {
    const room = rooms.get(String(code || ""));
    const player = room?.players.get(socket.id);
    const text = String(message || "").trim().slice(0, 300);
    if (room && player && text) io.to(room.code).emit("chat:message", { name: player.name, text, at: Date.now() });
  });

  socket.on("disconnect", () => {
    for (const room of rooms.values()) if (room.players.has(socket.id)) leaveRoom(socket, room.code);
  });
});

function leaveRoom(socket, code) {
  const room = rooms.get(String(code || ""));
  if (!room || !room.players.has(socket.id)) return;
  room.players.delete(socket.id);
  if (room.game?.type === "teamdraw") {
    room.game.players = room.game.players.filter(id => id !== socket.id);
    room.game.status = "finished";
  } else if (room.game?.players) {
    delete room.game.players[socket.id];
    // A roster change resets readiness so a departed player's vote cannot count.
    room.game.waveVotes = [];
  }
  socket.leave(room.code);
  if (room.players.size === 0) rooms.delete(room.code);
  else {
    if (room.hostId === socket.id) room.hostId = room.players.keys().next().value;
    emitRoom(room);
  }
}

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => console.log("Server running on port", PORT));

