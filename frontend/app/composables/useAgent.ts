export type ChatMessage = { role: 'user' | 'assistant'; content: string }

// What the agent needs to know about me: what "this" means, and where new objects should go.
export type AgentContext = { selectedId: string | null; center: { x: number; y: number } }

// The chat with the AI agent of one board. It only lives in this window and is gone after a reload.
// The backend keeps nothing either, so every question sends the whole conversation along.
// The agent changes the board itself; those changes arrive over the live connection like anyone else's.
export function useAgent(boardId: string) {
  const api = $fetch.create({ baseURL: useRuntimeConfig().public.apiBase, credentials: 'include' })
  const messages = ref<ChatMessage[]>([])
  const thinking = ref(false)

  // If it fails, the question is taken back out, so the conversation stays question, answer, question...
  async function ask(text: string, context: AgentContext) {
    const question: ChatMessage = { role: 'user', content: text }
    messages.value = [...messages.value, question]
    thinking.value = true
    try {
      const { reply } = await api<{ reply: string }>(`/boards/${boardId}/agent`, { method: 'POST', body: { messages: messages.value, ...context } })
      messages.value = [...messages.value, { role: 'assistant', content: reply }]
    }
    catch (error) {
      messages.value = messages.value.filter(message => message !== question)
      throw error
    }
    finally {
      thinking.value = false
    }
  }

  return { messages: readonly(messages), thinking: readonly(thinking), ask }
}
