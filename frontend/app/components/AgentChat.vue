<script setup lang="ts">
import type { AgentContext } from '~/composables/useAgent'
import { Bot as BotIcon, Send as SendIcon, X as XIcon } from '@lucide/vue'

// The chat with the AI agent, in a side panel on the right. Closed by default, so it does not
// get in the way; it sits below the presence bar, which stays visible.
// context is asked for at the moment of sending, so the agent gets my selection and view of right then.
const props = defineProps<{ boardId: string; context: () => AgentContext }>()
const { messages, thinking, ask } = useAgent(props.boardId)

const open = ref(false)
const draft = ref('')
const failed = ref(false)
const list = ref<HTMLElement>()

async function send() {
  const text = draft.value.trim()
  if (!text || thinking.value) return
  draft.value = ''
  failed.value = false
  try {
    await ask(text, props.context())
  }
  catch {
    // The question goes back into the input, so it can be sent again as it is.
    draft.value = text
    failed.value = true
  }
}

// Enter sends, Shift+Enter makes a new line.
function onKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey) return
  event.preventDefault()
  send()
}

// New messages appear at the bottom; keep them in view.
watch([messages, thinking], async () => {
  await nextTick()
  list.value?.scrollTo({ top: list.value.scrollHeight })
})
</script>

<template>
  <Button v-if="!open" class="fixed bottom-6 right-6 size-12 rounded-full shadow-lg" aria-label="Open assistant" @click="open = true">
    <BotIcon class="size-6" />
  </Button>
  <aside v-else class="fixed bottom-6 right-6 top-24 flex w-[360px] flex-col rounded-xl border bg-white shadow-lg">
    <header class="flex items-center gap-2 border-b px-4 py-3">
      <BotIcon class="size-5" />
      <h2 class="font-medium">
        Assistent
      </h2>
      <Button variant="ghost" size="icon-sm" class="ml-auto" aria-label="Close assistant" @click="open = false">
        <XIcon />
      </Button>
    </header>

    <div ref="list" class="flex flex-1 flex-col gap-3 overflow-y-auto p-4 text-sm">
      <p v-if="!messages.length" class="text-muted-foreground">
        Frag mich etwas zum Board, zum Beispiel: „Sortiere die Post-its nach Themen“ oder „Mach aus dem ausgewählten Post-it drei kleinere“.
      </p>
      <p
        v-for="(message, index) in messages"
        :key="index"
        class="max-w-[85%] whitespace-pre-line rounded-xl px-3 py-2"
        :class="message.role === 'user' ? 'self-end bg-primary text-primary-foreground' : 'self-start bg-muted'"
      >
        {{ message.content }}
      </p>
      <p v-if="thinking" class="self-start text-muted-foreground">
        Denkt nach …
      </p>
      <p v-if="failed" class="text-destructive">
        Das hat nicht geklappt. Versuch es gleich noch einmal.
      </p>
    </div>

    <form class="flex items-end gap-2 border-t p-3" @submit.prevent="send">
      <textarea
        v-model="draft"
        rows="2"
        placeholder="Nachricht an den Assistenten"
        class="flex-1 resize-none rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        :disabled="thinking"
        @keydown="onKeyDown"
      />
      <Button type="submit" size="icon" aria-label="Send" :disabled="thinking || !draft.trim()">
        <SendIcon />
      </Button>
    </form>
  </aside>
</template>
