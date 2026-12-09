import type { Peer, PresenceMessage } from '~/types/presence'

// Who else has the board open, where they point and what they selected.
// Unlike the objects this is never saved; it only lives as long as the live connection.
export function usePresence() {
  const live = useLive()
  const peers = useState<Peer[]>('peers', () => [])

  function updatePeer(id: string, changes: Partial<Peer>) {
    peers.value = peers.value.map(peer => (peer.id === id ? { ...peer, ...changes } : peer))
  }

  function receive(message: PresenceMessage) {
    if (message.type === 'peers') peers.value = message.peers
    else if (message.type === 'join') peers.value = [...peers.value, message.peer]
    else if (message.type === 'leave') peers.value = peers.value.filter(peer => peer.id !== message.peerId)
    else if (message.type === 'cursor') updatePeer(message.peerId, { cursor: { x: message.x, y: message.y } })
    else updatePeer(message.peerId, { selectedId: message.objectId })
  }

  function clear() {
    peers.value = []
  }

  function moveCursor(x: number, y: number) {
    live.send({ type: 'cursor', x, y })
  }

  function select(objectId: string | null) {
    live.send({ type: 'select', objectId })
  }

  // Whoever has an object selected is the only one who may change it.
  const lockedBy = computed(() => new Map(peers.value.filter(peer => peer.selectedId).map(peer => [peer.selectedId!, peer])))

  return { peers: readonly(peers), lockedBy, receive, clear, moveCursor, select }
}
