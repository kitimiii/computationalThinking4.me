<script setup lang="ts">
import type { Peer, Point } from '~/types/presence'
import { MousePointer2 as PointerIcon } from '@lucide/vue'

// Someone else's mouse pointer with their name. It sits in canvas coordinates,
// but is scaled back so it keeps its size however far this user zooms.
defineProps<{ peer: Peer; cursor: Point; scale: number }>()
</script>

<template>
  <div
    class="pointer-events-none absolute origin-top-left"
    :style="{ left: `${cursor.x}px`, top: `${cursor.y}px`, transform: `scale(${1 / scale})`, color: peerColor(peer.user.id) }"
  >
    <PointerIcon class="size-5 fill-current stroke-white" />
    <span class="ml-4 block whitespace-nowrap rounded-full px-2 py-0.5 text-xs text-white" :style="{ backgroundColor: peerColor(peer.user.id) }">
      {{ peer.user.name }}
    </span>
  </div>
</template>
