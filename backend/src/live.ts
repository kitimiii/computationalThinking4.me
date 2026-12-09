import type { WSContext, WSEvents } from 'hono/ws'
import { parseCommand, store } from './commands.js'
import type { Member } from './storage.js'

// Someone who has a board open right now. One person with two tabs open is two peers.
// Where they point and what they selected is only passed on and kept for newcomers, never saved.
type Peer = { id: string; user: Member; cursor?: { x: number; y: number }; selectedId?: string | null }

// One room per board: everyone who has the board open right now, per connection.
const rooms = new Map<string, Map<WSContext, Peer>>()

// For the overview: who is on this board right now.
export function usersOnBoard(boardId: string) {
  return new Set([...(rooms.get(boardId)?.values() ?? [])].map(peer => peer.user.id))
}

// Everyone else, not the sender: they already know what they did themselves.
function sendToOthers(boardId: string, sender: WSContext, message: unknown) {
  const text = JSON.stringify(message)
  for (const ws of rooms.get(boardId)?.keys() ?? []) {
    if (ws !== sender) ws.send(text)
  }
}

// Messages come from the browser, so anything that is not valid JSON is ignored.
function readMessage(data: unknown): Record<string, any> | undefined {
  try {
    const message = JSON.parse(String(data))
    return message && typeof message === 'object' ? message : undefined
  }
  catch {
    return undefined
  }
}

function onPresence(boardId: string, ws: WSContext, peer: Peer, message: Record<string, any>) {
  if (message.type === 'cursor' && typeof message.x === 'number' && typeof message.y === 'number') {
    peer.cursor = { x: message.x, y: message.y }
    sendToOthers(boardId, ws, { type: 'cursor', peerId: peer.id, ...peer.cursor })
    return true
  }
  if (message.type === 'select' && (typeof message.objectId === 'string' || message.objectId === null)) {
    peer.selectedId = message.objectId
    sendToOthers(boardId, ws, { type: 'select', peerId: peer.id, objectId: peer.selectedId })
    return true
  }
  return false
}

// What happens on the live connection of one user to one board.
// Login and membership were already checked during the handshake (see index.ts).
export function joinBoard(boardId: string, user: Member): WSEvents {
  return {
    // The newcomer learns who is already here; everyone else learns who comes.
    onOpen(_event, ws) {
      if (!rooms.has(boardId)) rooms.set(boardId, new Map())
      const room = rooms.get(boardId)!
      const peer: Peer = { id: crypto.randomUUID(), user }
      ws.send(JSON.stringify({ type: 'peers', peers: [...room.values()] }))
      room.set(ws, peer)
      sendToOthers(boardId, ws, { type: 'join', peer })
    },
    // Changes are passed on right away and saved; presence is only passed on.
    onMessage(event, ws) {
      const peer = rooms.get(boardId)?.get(ws)
      const message = readMessage(event.data)
      if (!peer || !message || onPresence(boardId, ws, peer, message)) return
      const command = parseCommand(message)
      if (!command) return
      sendToOthers(boardId, ws, command)
      store(boardId, command)
    },
    onClose(_event, ws) {
      const room = rooms.get(boardId)
      const peer = room?.get(ws)
      room?.delete(ws)
      if (peer) sendToOthers(boardId, ws, { type: 'leave', peerId: peer.id })
      if (room?.size === 0) rooms.delete(boardId)
    },
  }
}
