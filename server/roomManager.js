/* =====================================================================================
   [SERVER MODULE] RoomManager (v2.0) — 純多人對戰房間管理（2～6 人、支援 AI 補位/天賦/再來一局）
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

  reindexSeats(room) {
    room.players.forEach((p, idx) => {
      const preset = SharedGameConfig.TEAM_PRESETS[idx];
      p.seatId = idx;
      p.color = preset.color;
      p.colorHex = preset.colorHex;
    });
  }

  cleanupStaleRooms() {
    const now = Date.now();
    const MAX_AGE_MS = 6 * 60 * 60 * 1000;
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.players.some(p => !p.isAI && p.connected);
      if (now - room.createdAt > MAX_AGE_MS || !anyConnected) {
        this.rooms.delete(code);
      }
    }
  }

  createRoom(hostSocketId, { name = '', talent = 'coach', model = 'human', maxRounds = 8, diceCount = 2, economyEnabled = false, turnTimerSec = 25 } = {}) {
    this.cleanupStaleRooms();
    const code = this.generateCode();
    const preset = SharedGameConfig.TEAM_PRESETS[0];
    const cleanName = (String(name || '').trim() || '玩家 1').slice(0, 12);
    const validTalent = SharedGameConfig.TALENTS.some(t => t.id === talent) ? talent : 'coach';
    const validModel = SharedGameConfig.CHARACTER_MODELS.some(m => m.id === model) ? model : 'human';

    const room = {
      code,
      hostSocketId,
      started: false,
      maxRounds: Math.max(4, Math.min(20, Number(maxRounds) || 8)),
      diceCount: Number(diceCount) === 1 ? 1 : 2,
      economyEnabled: Boolean(economyEnabled),
      turnTimerSec: [0, 20, 25, 30].includes(Number(turnTimerSec)) ? Number(turnTimerSec) : 25,
      players: [
        {
          seatId: 0,
          socketId: hostSocketId,
          name: cleanName,
          short: cleanName.slice(0, 4),
          color: preset.color,
          colorHex: preset.colorHex,
          talent: validTalent,
          model: validModel,
          isAI: false,
          aiStyle: null,
          connected: true
        }
      ],
      lastSnapshot: null,
      gameOverPayload: null,
      createdAt: Date.now()
    };
    this.rooms.set(code, room);
    return room;
  }

  getRoom(code) {
    return this.rooms.get(String(code || '').trim().toUpperCase());
  }

  findSeatBySocket(room, socketId) {
    return room.players.find(p => !p.isAI && p.socketId === socketId) || null;
  }

  joinRoom(code, socketId, { name = '', talent = 'zen', model = 'bear' } = {}) {
    const room = this.getRoom(code);
    if (!room) return { ok: false, error: '找不到此房號，請確認 4 碼數字是否正確' };

    const existing = this.findSeatBySocket(room, socketId);
    if (existing) {
      existing.connected = true;
      return { ok: true, room, mySeatId: existing.seatId, reconnected: true };
    }

    const cleanName = (String(name || '').trim()).slice(0, 12);
    const validTalent = SharedGameConfig.TALENTS.some(t => t.id === talent) ? talent : 'zen';
    const validModel = SharedGameConfig.CHARACTER_MODELS.some(m => m.id === model) ? model : 'bear';

    if (room.started) {
      const disconnectedSeat = room.players.find(p => !p.isAI && !p.connected && (!cleanName || p.name === cleanName));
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
      talent: validTalent,
      model: validModel,
      isAI: false,
      aiStyle: null,
      connected: true
    });

    return { ok: true, room, mySeatId: seatId, reconnected: false };
  }

  addAI(room, aiStyle = 'hybrid') {
    if (room.started) return { ok: false, error: '對戰已開始無法加入 AI' };
    if (room.players.length >= 6) return { ok: false, error: '房間已滿（上限 6 位）' };
    const profile = SharedGameConfig.AI_PROFILES.find(a => a.id === aiStyle) || SharedGameConfig.AI_PROFILES[2];
    const seatId = room.players.length;
    const preset = SharedGameConfig.TEAM_PRESETS[seatId];
    const aiCount = room.players.filter(p => p.isAI).length + 1;
    const name = `${profile.label}#${aiCount}`;

    room.players.push({
      seatId,
      socketId: null,
      name,
      short: `AI${aiCount}`,
      color: preset.color,
      colorHex: preset.colorHex,
      talent: profile.defaultTalent,
      model: profile.defaultModel || 'robot',
      isAI: true,
      aiStyle: profile.id,
      connected: true
    });
    return { ok: true };
  }

  removeAI(room, seatId) {
    if (room.started) return false;
    const idx = room.players.findIndex(p => p.seatId === Number(seatId) && p.isAI);
    if (idx === -1) return false;
    room.players.splice(idx, 1);
    this.reindexSeats(room);
    return true;
  }

  updateTalent(room, socketId, talent) {
    if (room.started) return false;
    if (!SharedGameConfig.TALENTS.some(t => t.id === talent)) return false;
    const seat = this.findSeatBySocket(room, socketId);
    if (!seat) return false;
    seat.talent = talent;
    return true;
  }

  updateModel(room, socketId, model) {
    if (room.started) return false;
    if (!SharedGameConfig.CHARACTER_MODELS.some(m => m.id === model)) return false;
    const seat = this.findSeatBySocket(room, socketId);
    if (!seat) return false;
    seat.model = model;
    return true;
  }

  resetForRematch(room) {
    room.started = false;
    room.lastSnapshot = null;
    room.gameOverPayload = null;
    // Remove permanently disconnected non-host humans before rematch
    room.players = room.players.filter(p => p.seatId === 0 || p.isAI || p.connected);
    this.reindexSeats(room);
  }

  getRosterPayload(room) {
    return {
      code: room.code,
      started: room.started,
      maxRounds: room.maxRounds,
      diceCount: room.diceCount || 2,
      economyEnabled: room.economyEnabled,
      turnTimerSec: room.turnTimerSec,
      players: room.players.map(p => ({
        seatId: p.seatId,
        name: p.name,
        short: p.short,
        color: p.color,
        colorHex: p.colorHex,
        talent: p.talent,
        model: p.model || 'human',
        isAI: p.isAI,
        aiStyle: p.aiStyle,
        connected: p.connected,
        isHost: p.seatId === 0
      }))
    };
  }

  leaveOrDisconnect(socketId) {
    const events = [];
    for (const [code, room] of this.rooms.entries()) {
      const idx = room.players.findIndex(p => !p.isAI && p.socketId === socketId);
      if (idx === -1) continue;

      if (room.hostSocketId === socketId) {
        this.rooms.delete(code);
        events.push({ type: 'roomClosed', code, reason: '房主已離開房間，對戰結束' });
        continue;
      }

      if (!room.started) {
        room.players.splice(idx, 1);
        this.reindexSeats(room);
        events.push({ type: 'rosterChanged', room, notifySeats: true });
      } else {
        room.players[idx].connected = false;
        events.push({ type: 'rosterChanged', room, notifySeats: false });
      }
    }
    return events;
  }
}

module.exports = new RoomManager();
