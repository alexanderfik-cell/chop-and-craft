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

function emitRoom(room) {
  for (const player of room.players.values()) {
    io.to(player.id).emit("room:update", {
      code: room.code,
      hostId: room.hostId,
      players: [...room.players.values()],
      game: publicGameFor(room.game, player.id)
    });
  }
}

setInterval(() => {
  for (const room of rooms.values()) {
    if (room.game && room.game.status === "playing") {
      tickChopCraftGame(room.game, 0.05);
      emitRoom(room);
    }
  }
}, 50);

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
  if (room.game?.players) {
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

