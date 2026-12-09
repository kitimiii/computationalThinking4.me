import type { Point } from '~/types/presence'

// Following someone keeps their cursor in the middle of the screen.
// It ends when they leave; the page ends it as soon as this user pans or zooms.
export function useFollow(offset: Ref<Point>, scale: Ref<number>) {
  const { peers } = usePresence()
  const followingId = ref<string | null>(null)

  watchEffect(() => {
    if (!followingId.value) return
    const peer = peers.value.find(peer => peer.id === followingId.value)
    if (!peer) followingId.value = null
    else if (peer.cursor) {
      offset.value = {
        x: window.innerWidth / 2 - peer.cursor.x * scale.value,
        y: window.innerHeight / 2 - peer.cursor.y * scale.value,
      }
    }
  })

  return { followingId }
}
