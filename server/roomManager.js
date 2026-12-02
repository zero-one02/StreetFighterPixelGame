import { Room } from './room.js';

// Generates short, unambiguous room codes.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}

export class RoomManager {
  constructor() {
    this.rooms = new Map(); // code -> Room
  }

  create() {
    let code = makeCode();
    while (this.rooms.has(code)) code = makeCode();
    const room = new Room(code);
    this.rooms.set(code, room);
    return room;
  }

  get(code) {
    return this.rooms.get(String(code || '').toUpperCase());
  }

  // Remove empty rooms.
  gc() {
    for (const [code, room] of this.rooms) {
      if (room.clients[0] === null && room.clients[1] === null && room.spectators.size === 0) {
        room.running = false;
        this.rooms.delete(code);
      }
    }
  }
}