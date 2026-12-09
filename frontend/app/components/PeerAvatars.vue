<script setup lang="ts">
import type { Peer } from '~/types/presence'

// Everyone else who has the board open. A click follows that person.
defineProps<{ peers: readonly Peer[]; followingId: string | null }>()
const emit = defineEmits<{ follow: [peerId: string] }>()
</script>

<template>
  <div class="fixed right-6 top-6 flex -space-x-2">
    <button
      v-for="peer in peers"
      :key="peer.id"
      type="button"
      :title="followingId === peer.id ? `Du folgst ${peer.user.name}` : `${peer.user.name} folgen`"
      class="rounded-full ring-2 transition-transform hover:z-10 hover:scale-110"
      :class="followingId === peer.id ? 'z-10 scale-110 ring-4' : ''"
      :style="{ '--tw-ring-color': peerColor(peer.user.id) }"
      @click="emit('follow', peer.id)"
    >
      <img v-if="peer.user.avatarUrl" referrerpolicy="no-referrer" :src="peer.user.avatarUrl" :alt="peer.user.name" class="size-9 rounded-full">
      <span v-else class="flex size-9 items-center justify-center rounded-full bg-muted text-sm">{{ peer.user.name[0] }}</span>
    </button>
  </div>
</template>
