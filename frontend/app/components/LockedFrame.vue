<script setup lang="ts">
import type { Rect } from '~/types/canvas-object'
import type { Peer } from '~/types/presence'

// Lies over an object someone else has selected: their color and name show who has it,
// and it catches every click, so nobody else can move, resize or edit it in the meantime.
defineProps<{ rect: Rect; peer: Peer }>()
</script>

<template>
  <div
    class="absolute cursor-not-allowed ring-2"
    :style="{ left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px`, '--tw-ring-color': peerColor(peer.user.id) }"
    @pointerdown.stop
    @dblclick.stop
  >
    <span class="absolute bottom-full left-0 mb-1 whitespace-nowrap rounded px-1.5 text-xs text-white" :style="{ backgroundColor: peerColor(peer.user.id) }">
      {{ peer.user.name }}
    </span>
  </div>
</template>
