<script setup lang="ts">
import type { CanvasObjectEmits, StickyNoteObject } from '~/types/canvas-object'
import { Sparkles as SparklesIcon } from '@lucide/vue'

const props = defineProps<{ object: StickyNoteObject; selected: boolean; editing: boolean }>()
const emit = defineEmits<CanvasObjectEmits>()
const { summarize } = useBoard()

// A sticky note only grows downwards when its text needs more room.
function onOverflow(height: number) {
  const { x, y, width } = props.object
  emit('resize', { x, y, width, height })
}

// The summary is only shown in the menu, to whoever asked. It is not stored and not sent to the others.
const summary = ref('')
const status = ref<'idle' | 'loading' | 'error'>('idle')

// Every time the menu opens it starts fresh, because the text may have changed.
function onOpen(open: boolean) {
  if (!open) return
  summary.value = ''
  status.value = 'idle'
}

// preventDefault keeps the menu open, so the answer can appear in it.
async function onSummarize(event: Event) {
  event.preventDefault()
  status.value = 'loading'
  try {
    summary.value = await summarize(props.object.text)
    status.value = 'idle'
  }
  catch {
    status.value = 'error'
  }
}
</script>

<template>
  <!-- Right click opens the menu. -->
  <ContextMenu @update:open="onOpen">
    <ContextMenuTrigger as-child>
      <CanvasObjectFrame
        :object="object"
        :selected="selected"
        :editing="editing"
        :class="STICKY_NOTE_COLORS[object.color]"
        class="shadow-md"
        @grab="(event, mode) => emit('grab', event, mode)"
        @edit="emit('edit')"
      >
        <EditableText
          :text="object.text"
          :editing="editing"
          :font-size="object.fontSize"
          :bold="object.bold"
          class="p-4"
          @text="text => emit('text', text)"
          @edit-end="emit('editEnd')"
          @overflow="onOverflow"
        />
      </CanvasObjectFrame>
    </ContextMenuTrigger>
    <ContextMenuContent class="max-w-72">
      <ContextMenuItem :disabled="!object.text.trim() || status === 'loading'" @select="onSummarize">
        <SparklesIcon />
        Zusammenfassen
      </ContextMenuItem>
      <p v-if="status === 'loading'" class="px-2 py-1.5 text-sm text-muted-foreground">
        Fasse zusammen …
      </p>
      <p v-else-if="status === 'error'" class="px-2 py-1.5 text-sm text-destructive">
        Hat nicht geklappt. Versuch es gleich noch einmal.
      </p>
      <p v-else-if="summary" class="whitespace-pre-line px-2 py-1.5 text-sm">
        {{ summary }}
      </p>
    </ContextMenuContent>
  </ContextMenu>
</template>
