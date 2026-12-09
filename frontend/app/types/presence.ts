import type { Member } from '~/types/board'

export interface Point {
  x: number
  y: number
}

// Someone else who has the board open right now. One person with two tabs open is two peers.
// cursor is in canvas coordinates, so it points at the same spot for everyone, however they zoom.
export interface Peer {
  id: string
  user: Member
  cursor?: Point
  selectedId?: string | null
}

// What the server tells about the others on the board.
export type PresenceMessage =
  | { type: 'peers'; peers: Peer[] }
  | { type: 'join'; peer: Peer }
  | { type: 'leave'; peerId: string }
  | { type: 'cursor'; peerId: string; x: number; y: number }
  | { type: 'select'; peerId: string; objectId: string | null }

// What this browser tells the others. Never saved, only passed on.
export type PresenceUpdate =
  | { type: 'cursor'; x: number; y: number }
  | { type: 'select'; objectId: string | null }
