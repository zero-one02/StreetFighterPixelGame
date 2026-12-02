import { WebSocketServer } from 'ws';
import { RoomManager } from './roomManager.js';
import { Msg } from '../shared/protocol.js';

export function createNetServer({ port }) {
  const wss = new WebSocketServer({ port });
  const manager = new RoomManager();

  const gcTimer = setInterval(() => manager.gc(), 10000);

  wss.on('connection', (socket) => {
    socket.isAlive = true;
    socket.on('pong', () => { socket.isAlive = true; });

    socket.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      handleMessage(socket, msg, manager);
    });

    socket.on('close', () => {
      const room = socket.room;
      if (room) {
        const empty = room.removeClient(socket);
        if (empty) {
          room.running = false;
          manager.rooms.delete(room.code);
        }
      }
    });

    socket.on('error', () => {});
  });

  // Heartbeat to drop dead connections.
  const hb = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, 15000);

  return {
    wss,
    manager,
    close() {
      clearInterval(gcTimer);
      clearInterval(hb);
      wss.close();
    },
  };
}

function handleMessage(socket, msg, manager) {
  switch (msg.type) {
    case Msg.CREATE: {
      const room = manager.create();
      const { slot } = room.addClient(socket, msg.name || 'P1');
      socket.send(JSON.stringify({ type: Msg.CREATED, code: room.code, youAre: slot + 1, slot }));
      break;
    }
    case Msg.JOIN: {
      const room = manager.get(msg.code);
      if (!room) {
        socket.send(JSON.stringify({ type: Msg.ERROR, message: '房间不存在' }));
        return;
      }
      if (room.clients[0] && room.clients[1]) {
        room.spectators.add(socket);
        socket.send(JSON.stringify({ type: Msg.JOINED, code: room.code, youAre: 0, slot: -1, spectator: true }));
        return;
      }
      const { slot } = room.addClient(socket, msg.name || 'P2');
      socket.send(JSON.stringify({ type: Msg.JOINED, code: room.code, youAre: slot + 1, slot }));
      // notify the other player
      for (const c of room.clients) {
        if (c && c.socket !== socket) c.socket.send(JSON.stringify({ type: Msg.PEER, name: msg.name || 'P2' }));
      }
      // if both present, tell both they can ready up
      if (room.clients[0] && room.clients[1]) {
        for (const c of room.clients) c.socket.send(JSON.stringify({ type: Msg.PEER, name: 'ready' }));
      }
      break;
    }
    case Msg.SELECT: {
      const room = socket.room;
      if (!room) return;
      room.charSelect[socket.roomSlot] = msg.charId;
      break;
    }
    case Msg.READY: {
      const room = socket.room;
      if (!room) return;
      room.ready[socket.roomSlot] = true;
      if (room.bothReady() && !room.started) {
        room.start((Math.random() * 0xffffffff) >>> 0);
      }
      break;
    }
    case Msg.INPUT: {
      const room = socket.room;
      if (!room) return;
      room.applyInput(socket.roomSlot, msg.seq | 0, msg.mask | 0);
      break;
    }
    case Msg.PING: {
      socket.send(JSON.stringify({ type: Msg.PONG, t: msg.t }));
      break;
    }
    default:
      break;
  }
}