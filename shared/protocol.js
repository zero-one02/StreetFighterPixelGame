// WebSocket message type constants. Messages are plain JSON objects with a
// `type` field; this module just centralizes the names so client and server agree.

export const Msg = {
  // client -> server
  CREATE: 'create',
  JOIN: 'join',
  SELECT: 'select',
  READY: 'ready',
  INPUT: 'input',
  PING: 'ping',

  // server -> client
  CREATED: 'created',
  JOINED: 'joined',
  PEER: 'peer',
  START: 'start',
  SNAPSHOT: 'snapshot',
  ROUND_END: 'roundEnd',
  MATCH_END: 'matchEnd',
  PONG: 'pong',
  ERROR: 'error',
  ROOM_CLOSED: 'roomClosed',
};