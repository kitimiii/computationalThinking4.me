import { Agent } from '@mastra/core/agent'

// The HfG AI Hub speaks the OpenAI format, so Mastra can talk to it like to any provider.
// The key stays here in the backend (.env); the browser never sees it.
export const AI_HUB_URL = 'https://ai-hub.hfg-gmuend.de/api-proxy/api/v1'

// The system prompt: what the agent is for, and what its answer has to look like.
// The answer lands on a sticky note, so it must be short and plain text.
const summarizer = new Agent({
  id: 'summarizer',
  name: 'Summarizer',
  instructions: [
    'You summarize the text of a sticky note on a whiteboard.',
    'Answer in the language of the text.',
    'Keep it to at most three short sentences or bullet points.',
    'Plain text only, no Markdown, no introduction like "Here is the summary".',
  ].join(' '),
  model: { id: 'hfg/claude-haiku-5-5', url: AI_HUB_URL, apiKey: process.env.AIHUBAPI_KEY! },
})

export async function summarize(text: string) {
  const result = await summarizer.generate(text)
  return result.text.trim()
}
