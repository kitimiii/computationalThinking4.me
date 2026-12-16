<script setup lang="ts">
import type { CanvasObjectEmits, StickyNoteObject } from '~/types/canvas-object'
import { Sparkles as SparklesIcon } from '@lucide/vue'
// Imported directly, not auto-imported: then the menu also works in a dev server that was
// started before these components were added.
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '~/components/ui/context-menu'

// Only a sticky note can be summarized, so this event is not part of CanvasObjectEmits.
interface StickyNoteEmits extends CanvasObjectEmits {
  summarize: []
}

const props = defineProps<{ object: StickyNoteObject; selected: boolean; editing: boolean }>()
const emit = defineEmits<StickyNoteEmits>()

// A sticky note only grows downwards when its text needs more room.
function onOverflow(height: number) {
  const { x, y, width } = props.object
  emit('resize', { x, y, width, height })
}
</script>

<template>
  <!-- Right click opens the menu. -->
  <ContextMenu>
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
    <ContextMenuContent>
      <ContextMenuItem :disabled="!object.text.trim()" @select="emit('summarize')">
        <SparklesIcon />
        Zusammenfassen
      </ContextMenuItem>
    </ContextMenuContent>
  </ContextMenu>
</template>
