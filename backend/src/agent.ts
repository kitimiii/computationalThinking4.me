import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { AI_HUB_URL } from './ai.js'
import { lockedObjects, runObjectCommand, withPendingChanges } from './live.js'
import { type BoardObject, listObjects, type Member } from './storage.js'

// Our own harness: the agent runs here in the backend and gets a few tools.
// The tools change the board the same way a browser does (runObjectCommand),
// so everyone on the board sees the change right away and it is stored like any other.

// What the frontend tells about the person asking.
export type AgentContext = { boardId: string; user: Member; selectedId: string | null; center: { x: number; y: number } }
export type ChatMessage = { role: 'user'; content: string } | { role: 'assistant'; content: string }

const GRID_SIZE = 24
const snap = (value: number) => Math.round(value / GRID_SIZE) * GRID_SIZE

// The same starting sizes as in the frontend (useBoard).
const SIZES = { 'sticky-note': [8, 8], 'text': [10, 3], 'circle': [6, 6] } as const
const COLORS = { 'sticky-note': ['yellow', 'pink', 'green'], 'circle': ['blue', 'purple', 'orange'] } as const

const STICKY_COLOR = z.enum(COLORS['sticky-note'])
const CIRCLE_COLOR = z.enum(COLORS.circle)
const FIELDS = {
  text: z.string().optional().describe('Text of a sticky note or text object'),
  color: z.union([STICKY_COLOR, CIRCLE_COLOR]).optional().describe('sticky-note: yellow, pink, green. circle: blue, purple, orange'),
  fontSize: z.union([z.literal(14), z.literal(18), z.literal(24), z.literal(32)]).optional(),
  bold: z.boolean().optional(),
  x: z.number().optional().describe('Left edge in canvas coordinates'),
  y: z.number().optional().describe('Top edge in canvas coordinates'),
  width: z.number().optional(),
  height: z.number().optional(),
}

function boardTools({ boardId, user, center }: AgentContext) {
  // The answer for a tool call on an object someone else is working on.
  function lockedBy(id: string) {
    const name = lockedObjects(boardId, user.id).get(id)
    return name ? { error: `${name} has this object selected right now, so it is locked.` } : undefined
  }

  const getBoard = createTool({
    id: 'get_board',
    description: 'Lists every object on the board with its position, size, text and color. Locked objects are being edited by someone else.',
    inputSchema: z.object({}),
    execute: async () => {
      const locked = lockedObjects(boardId, user.id)
      return withPendingChanges(await listObjects(boardId)).map(object => ({ ...object, lockedBy: locked.get(object.id) }))
    },
  })

  const createObject = createTool({
    id: 'create_object',
    description: 'Creates a sticky note, text or circle. Without x and y it lands in the middle of the user\'s screen.',
    inputSchema: z.object({ type: z.enum(['sticky-note', 'text', 'circle']), ...FIELDS }),
    execute: async ({ type, ...fields }) => {
      const [columns, rows] = SIZES[type]
      const width = fields.width ?? columns * GRID_SIZE
      const height = fields.height ?? rows * GRID_SIZE
      const object: BoardObject = {
        id: crypto.randomUUID(),
        type,
        x: snap(fields.x ?? center.x - width / 2),
        y: snap(fields.y ?? center.y - height / 2),
        width,
        height,
        ...(type === 'circle' ? {} : { text: fields.text ?? '', fontSize: fields.fontSize ?? 18, bold: fields.bold ?? false }),
        ...(type === 'text' ? {} : { color: COLORS[type].includes(fields.color as never) ? fields.color : COLORS[type][0] }),
      }
      await runObjectCommand(boardId, null, { type: 'create', object })
      return { id: object.id }
    },
  })

  const updateObject = createTool({
    id: 'update_object',
    description: 'Changes text, color, font size, bold, position or size of an existing object. Only give the fields that change.',
    inputSchema: z.object({ id: z.string(), ...FIELDS }),
    execute: async ({ id, ...changes }) => {
      const locked = lockedBy(id)
      if (locked) return locked
      const defined = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined))
      await runObjectCommand(boardId, null, { type: 'update', id, changes: defined })
      return { updated: id }
    },
  })

  const deleteObject = createTool({
    id: 'delete_object',
    description: 'Deletes one object from the board. This cannot be undone.',
    inputSchema: z.object({ id: z.string() }),
    execute: async ({ id }) => {
      const locked = lockedBy(id)
      if (locked) return locked
      await runObjectCommand(boardId, null, { type: 'delete', id })
      return { deleted: id }
    },
  })

  return { getBoard, createObject, updateObject, deleteObject }
}

// The system prompt: what the agent is for and the rules it keeps.
function instructions({ user, selectedId, center }: AgentContext) {
  return [
    'You are the assistant of a collaborative whiteboard (like Miro). You talk to ' + user.name + '.',
    'Answer in the language of the user, short and friendly, in plain text without Markdown.',
    'Use get_board to see the board before you change it. Coordinates are canvas pixels; the grid is 24 px.',
    'A sticky note is 192 x 192. Leave at least 24 px between objects so they do not overlap.',
    `The middle of the user's screen is at x ${Math.round(center.x)}, y ${Math.round(center.y)}; put new objects around there.`,
    selectedId ? `The user has selected the object with id ${selectedId}; "this" or "das hier" means that object.` : 'The user has nothing selected.',
    'Never touch an object that has lockedBy set: someone else is working on it. Say so instead.',
    'Before deleting more than one object, list what you would delete and ask the user to confirm first.',
    'After changing the board, say in one or two sentences what you did.',
  ].join('\n')
}

// One agent per request: its tools and prompt belong to this board and this user.
export async function askAgent(context: AgentContext, messages: ChatMessage[]) {
  const agent = new Agent({
    id: 'board-agent',
    name: 'Board agent',
    instructions: instructions(context),
    model: { id: 'hfg/claude-sonnet-5-5', url: AI_HUB_URL, apiKey: process.env.AIHUBAPI_KEY! },
    tools: boardTools(context),
  })
  const result = await agent.generate(messages, { maxSteps: 25 })
  return result.text.trim()
}
