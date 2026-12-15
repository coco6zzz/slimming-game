/* =====================================================================================
   [SERVER ENTRY] Express + Socket.IO 線上多人對戰伺服器（純對戰統一畫面版）
   - 所有玩家（包含房主）都開啟同一個網址 `/` 直接參戰
   - 支援 Render.com 免費方案 / 本機 + Cloudflare Tunnel
   ===================================================================================== */
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const roomManager = require('./roomManager');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (req, res) => {
  res.json({ ok: true, rooms: roomManager.rooms.size, uptime: Math.round(process.uptime()) });
});

io.on('connection', (socket) => {
  // 1. Create room (creator automatically becomes Seat #0 player)
  socket.on('room:create', (cfg, cb) => {
    const room = roomManager.createRoom(socket.id, cfg);
    socket.join(room.code);
    if (typeof cb === 'function') {
      cb({ ok: true, code: room.code, mySeatId: 0, roster: roomManager.getRosterPayload(room) });
    }
  });

  // 2. Join room as Player #1..#5
  socket.on('room:join', ({ code, name }, cb) => {
    const res = roomManager.joinRoom(code, socket.id, { name });
    if (!res.ok) {
      if (typeof cb === 'function') cb(res);
      return;
    }
    const { room, mySeatId, reconnected } = res;
    socket.join(room.code);
    const roster = roomManager.getRosterPayload(room);
    if (typeof cb === 'function') {
      cb({ ok: true, code: room.code, mySeatId, roster, started: room.started, reconnected });
    }
    io.to(room.code).emit('room:roster', roster);

    // If reconnecting into an ongoing match, push latest snapshot immediately
    if (room.started && room.lastSnapshot) {
      socket.emit('room:started', { roster, maxRounds: room.maxRounds, isReconnect: true });
      socket.emit('game:state', { snapshot: room.lastSnapshot });
    }
  });

  // 3. Host updates round count in lobby
  socket.on('room:updateSettings', ({ code, maxRounds }) => {
    const room = roomManager.getRoom(code);
    if (!room || room.hostSocketId !== socket.id || room.started) return;
    room.maxRounds = Math.max(4, Math.min(20, Number(maxRounds) || 8));
    io.to(room.code).emit('room:roster', roomManager.getRosterPayload(room));
  });

  // 4. Host starts the match
  socket.on('room:start', ({ code }, cb) => {
    const room = roomManager.getRoom(code);
    if (!room || room.hostSocketId !== socket.id) {
      if (typeof cb === 'function') cb({ ok: false, error: '只有房主可以開始對戰' });
      return;
    }
    if (room.players.length < 2) {
      if (typeof cb === 'function') cb({ ok: false, error: '至少需要 2 位玩家才能開始對戰！' });
      return;
    }
    room.started = true;
    const roster = roomManager.getRosterPayload(room);
    io.to(room.code).emit('room:started', { roster, maxRounds: room.maxRounds, isReconnect: false });
    if (typeof cb === 'function') cb({ ok: true });
  });

  // 5. Leave room manually
  socket.on('room:leave', () => {
    handleLeave(socket.id);
  });

  // 6. Host syncs authoritative state snapshot to all other players
  socket.on('host:syncState', ({ code, snapshot }) => {
    const room = roomManager.getRoom(code);
    if (!room || room.hostSocketId !== socket.id) return;
    room.lastSnapshot = snapshot;
    socket.to(room.code).emit('game:state', { snapshot });
  });

  // 7. Host broadcasts 3D FX / animations / modals / prompts to all other players
  socket.on('host:fx', ({ code, fxType, payload }) => {
    const room = roomManager.getRoom(code);
    if (!room || room.hostSocketId !== socket.id) return;
    socket.to(room.code).emit('game:fx', { fxType, payload });
  });

  // 8. Any remote player sends verified action to Host
  socket.on('player:action', ({ code, actionType, data }) => {
    const room = roomManager.getRoom(code);
    if (!room || !room.started) return;
    const seat = roomManager.findSeatBySocket(room, socket.id);
    if (!seat) return; // Server-verified seat identity!
    io.to(room.hostSocketId).emit('player:action', {
      playerId: seat.seatId,
      actionType,
      data: data || {}
    });
  });

  // 9. Disconnect cleanup
  socket.on('disconnect', () => {
    handleLeave(socket.id);
  });

  function handleLeave(socketId) {
    const changes = roomManager.leaveOrDisconnect(socketId);
    changes.forEach((ev) => {
      if (ev.type === 'roomClosed') {
        io.to(ev.code).emit('room:closed', { reason: ev.reason });
      } else if (ev.type === 'rosterChanged') {
        const roster = roomManager.getRosterPayload(ev.room);
        io.to(ev.room.code).emit('room:roster', roster);
        if (ev.notifySeats) {
          ev.room.players.forEach(p => {
            io.to(p.socketId).emit('room:seatAssigned', { mySeatId: p.seatId });
          });
        }
      }
    });
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 瘦身大作戰（線上多人對戰版）已啟動：http://localhost:${PORT}`);
});
