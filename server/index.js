/* =====================================================================================
   [SERVER ENTRY] Express + Socket.IO 線上多人對戰伺服器（v2.0 全套升級版）
   - 支援：2～6 人即時對戰、AI 電腦補位、角色天賦同步、可開關金幣經濟與倒數計時、快捷表情、原班再來一局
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
  res.json({ ok: true, version: '5.2.0', rooms: roomManager.rooms.size, uptime: Math.round(process.uptime()) });
});

io.on('connection', (socket) => {
  socket.on('room:create', (cfg, cb) => {
    const room = roomManager.createRoom(socket.id, cfg);
    socket.join(room.code);
    if (typeof cb === 'function') {
      cb({ ok: true, code: room.code, mySeatId: 0, roster: roomManager.getRosterPayload(room) });
    }
  });

  socket.on('room:join', ({ code, name, talent, model }, cb) => {
    const res = roomManager.joinRoom(code, socket.id, { name, talent, model });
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

    if (room.started && room.lastSnapshot) {
      socket.emit('room:started', {
        roster,
        maxRounds: room.maxRounds,
        diceCount: room.diceCount || 2,
        economyEnabled: room.economyEnabled,
        turnTimerSec: room.turnTimerSec,
        isReconnect: true
      });
      socket.emit('game:state', { snapshot: room.lastSnapshot });
      if (room.gameOverPayload) socket.emit('game:fx', { fxType: 'gameOver', payload: room.gameOverPayload });
    }
  });

  socket.on('room:updateSettings', ({ code, maxRounds, diceCount, economyEnabled, turnTimerSec }) => {
    const room = roomManager.getRoom(code);
    if (!room || room.hostSocketId !== socket.id || room.started) return;
    if (typeof maxRounds !== 'undefined') room.maxRounds = Math.max(4, Math.min(20, Number(maxRounds) || 8));
    if (typeof diceCount !== 'undefined') room.diceCount = Number(diceCount) === 1 ? 1 : 2;
    if (typeof economyEnabled !== 'undefined') room.economyEnabled = Boolean(economyEnabled);
    if (typeof turnTimerSec !== 'undefined') room.turnTimerSec = [0, 20, 25, 30].includes(Number(turnTimerSec)) ? Number(turnTimerSec) : 25;
    io.to(room.code).emit('room:roster', roomManager.getRosterPayload(room));
  });

  socket.on('room:setTalent', ({ code, talent }) => {
    const room = roomManager.getRoom(code);
    if (!room) return;
    if (roomManager.updateTalent(room, socket.id, talent)) {
      io.to(room.code).emit('room:roster', roomManager.getRosterPayload(room));
    }
  });

  socket.on('room:setModel', ({ code, model }) => {
    const room = roomManager.getRoom(code);
    if (!room) return;
    if (roomManager.updateModel(room, socket.id, model)) {
      io.to(room.code).emit('room:roster', roomManager.getRosterPayload(room));
    }
  });

  socket.on('room:addAI', ({ code, aiStyle }, cb) => {
    const room = roomManager.getRoom(code);
    if (!room || room.hostSocketId !== socket.id) return;
    const res = roomManager.addAI(room, aiStyle);
    if (typeof cb === 'function') cb(res);
    if (res.ok) io.to(room.code).emit('room:roster', roomManager.getRosterPayload(room));
  });

  socket.on('room:removeAI', ({ code, seatId }) => {
    const room = roomManager.getRoom(code);
    if (!room || room.hostSocketId !== socket.id) return;
    if (roomManager.removeAI(room, seatId)) {
      const roster = roomManager.getRosterPayload(room);
      io.to(room.code).emit('room:roster', roster);
      room.players.forEach(p => {
        if (!p.isAI && p.socketId) io.to(p.socketId).emit('room:seatAssigned', { mySeatId: p.seatId });
      });
    }
  });

  socket.on('room:start', ({ code }, cb) => {
    const room = roomManager.getRoom(code);
    if (!room || room.hostSocketId !== socket.id) {
      if (typeof cb === 'function') cb({ ok: false, error: '只有房主可以開始對戰' });
      return;
    }
    if (room.players.length < 2) {
      if (typeof cb === 'function') cb({ ok: false, error: '至少需要 2 位玩家（或加入 1 位 AI 補位）才能開始！' });
      return;
    }
    room.started = true;
    const roster = roomManager.getRosterPayload(room);
    io.to(room.code).emit('room:started', {
      roster,
      maxRounds: room.maxRounds,
      diceCount: room.diceCount || 2,
      economyEnabled: room.economyEnabled,
      turnTimerSec: room.turnTimerSec,
      isReconnect: false
    });
    if (typeof cb === 'function') cb({ ok: true });
  });

  socket.on('room:rematch', ({ code }) => {
    const room = roomManager.getRoom(code);
    if (!room || room.hostSocketId !== socket.id) return;
    roomManager.resetForRematch(room);
    const roster = roomManager.getRosterPayload(room);
    room.players.forEach(p => {
      if (!p.isAI && p.socketId) io.to(p.socketId).emit('room:seatAssigned', { mySeatId: p.seatId });
    });
    io.to(room.code).emit('room:rematch', { roster });
  });

  socket.on('room:leave', () => {
    handleLeave(socket.id);
  });

  socket.on('host:syncState', ({ code, snapshot }) => {
    const room = roomManager.getRoom(code);
    if (!room || room.hostSocketId !== socket.id) return;
    room.lastSnapshot = snapshot;
    socket.to(room.code).emit('game:state', { snapshot });
  });

  socket.on('host:fx', ({ code, fxType, payload }) => {
    const room = roomManager.getRoom(code);
    if (!room || room.hostSocketId !== socket.id) return;
    if (fxType === 'gameOver') room.gameOverPayload = payload;
    socket.to(room.code).emit('game:fx', { fxType, payload });
  });

  // Emotes can be sent by ANY player at ANY time!
  socket.on('player:emote', ({ code, emoteId }) => {
    const room = roomManager.getRoom(code);
    if (!room || !room.started) return;
    const seat = roomManager.findSeatBySocket(room, socket.id);
    if (!seat) return;
    io.to(room.code).emit('game:emote', { playerId: seat.seatId, emoteId });
  });

  socket.on('player:action', ({ code, actionType, data }) => {
    const room = roomManager.getRoom(code);
    if (!room || !room.started) return;
    const seat = roomManager.findSeatBySocket(room, socket.id);
    if (!seat) return;
    io.to(room.hostSocketId).emit('player:action', {
      playerId: seat.seatId,
      actionType,
      data: data || {}
    });
  });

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
            if (!p.isAI && p.socketId) io.to(p.socketId).emit('room:seatAssigned', { mySeatId: p.seatId });
          });
        }
      }
    });
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 瘦身大作戰 v5.2（全平衡調校 × 結算波動曲線圖 × 繽紛 3D 沙盤）已啟動：http://localhost:${PORT}`);
});
