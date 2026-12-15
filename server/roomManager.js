/* =====================================================================================
   [SERVER MODULE] RoomManager — 純多人對戰房間管理（2～6 位玩家，無大螢幕/觀眾端）
   - 房主本身即為玩家 #1，所有玩家皆使用同一個 3D 遊戲畫面參戰
   ===================================================================================== */
const SharedGameConfig = require('../public/shared/gameConfig');

class RoomManager {
  constructor() {
    this.rooms = new Map();
  }

  generateCode() {
    let code = '';
    do {
      code = String(Math.floor(1000 + Math.random() * 9000));
    } while (this.rooms.has(code));
    return code;
  }

  createRoom(hostSocketId, { name = '', maxRounds = 8 } = {}) {
    const code = this.generateCode();
    const preset = SharedGameConfig.TEAM_PRESETS[0];
    const cleanName = (String(name || '').trim() || '玩家 1').slice(0, 12);
    const room = {
      code,
      hostSocketId,
      started: false,
      maxRounds: Math.max(4, Math.min(20, Number(maxRounds) || 8)),
      players: [
        {
          seatId: 0,
          socketId: hostSocketId,
          name: cleanName,
          short: cleanName.slice(0, 4),
          color: preset.color,
          colorHex: preset.colorHex,
          connected: true
        }
      ],
      lastSnapshot: null,
      createdAt: Date.now()
    };
    this.rooms.set(code, room);
    return room;
  }

  getRoom(code) {
    return this.rooms.get(String(code || '').trim().toUpperCase());
  }

  findSeatBySocket(room, socketId) {
    return room.players.find(p => p.socketId === socketId) || null;
  }

  joinRoom(code, socketId, { name = '' } = {}) {
    const room = this.getRoom(code);
    if (!room) return { ok: false, error: '找不到此房號，請確認 4 碼數字是否正確' };

    // Prevent duplicate join from same socket
    const existing = this.findSeatBySocket(room, socketId);
    if (existing) {
      existing.connected = true;
      return { ok: true, room, mySeatId: existing.seatId, reconnected: true };
    }

    const cleanName = (String(name || '').trim()).slice(0, 12);

    // If game already started, allow reconnecting to a disconnected seat with same name
    if (room.started) {
      const disconnectedSeat = room.players.find(p => !p.connected && (!cleanName || p.name === cleanName));
      if (disconnectedSeat) {
        disconnectedSeat.socketId = socketId;
        disconnectedSeat.connected = true;
        return { ok: true, room, mySeatId: disconnectedSeat.seatId, reconnected: true };
      }
      return { ok: false, error: '該房間對戰已經開始，無法中途加入！' };
    }

    if (room.players.length >= 6) {
      return { ok: false, error: '房間已滿（上限 6 位玩家）！' };
    }

    const seatId = room.players.length;
    const preset = SharedGameConfig.TEAM_PRESETS[seatId];
    const finalName = cleanName || `玩家 ${seatId + 1}`;

    room.players.push({
      seatId,
      socketId,
      name: finalName,
      short: finalName.slice(0, 4),
      color: preset.color,
      colorHex: preset.colorHex,
      connected: true
    });

    return { ok: true, room, mySeatId: seatId, reconnected: false };
  }

  getRosterPayload(room) {
    return {
      code: room.code,
      started: room.started,
      maxRounds: room.maxRounds,
      players: room.players.map(p => ({
        seatId: p.seatId,
        name: p.name,
        short: p.short,
        color: p.color,
        colorHex: p.colorHex,
        connected: p.connected,
        isHost: p.seatId === 0
      }))
    };
  }

  leaveOrDisconnect(socketId) {
    const events = [];
    for (const [code, room] of this.rooms.entries()) {
      const idx = room.players.findIndex(p => p.socketId === socketId);
      if (idx === -1) continue;

      // If host leaves, close room
      if (room.hostSocketId === socketId) {
        this.rooms.delete(code);
        events.push({ type: 'roomClosed', code, reason: '房主已離開房間，對戰結束' });
        continue;
      }

      if (!room.started) {
        // In waiting lobby: remove player and re-index seats cleanly
        room.players.splice(idx, 1);
        room.players.forEach((p, newSeat) => {
          const preset = SharedGameConfig.TEAM_PRESETS[newSeat];
          p.seatId = newSeat;
          p.color = preset.color;
          p.colorHex = preset.colorHex;
        });
        events.push({ type: 'rosterChanged', room, notifySeats: true });
      } else {
        // In active match: keep seat so they can reconnect
        room.players[idx].connected = false;
        events.push({ type: 'rosterChanged', room, notifySeats: false });
      }
    }
    return events;
  }
}

module.exports = new RoomManager();
