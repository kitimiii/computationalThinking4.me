import { Hono } from 'hono'
import { askAgent, type ChatMessage } from './agent.js'
import { summarize } from './ai.js'
import { liveMembers } from './live.js'
import { type Env, requireBoardMember } from './middleware.js'
import { addMember, deleteBoard, findProfileByEmail, getBoard, insertBoard, listBoards, listObjects, renameBoard } from './storage.js'

// REST routes for the boards and for loading the objects on one board.
// Changing objects goes through the live connection (see live.ts).
// Who is logged in is already checked in index.ts (requireLogin).
export const boards = new Hono<Env>()

// Every route with a board id is only for members of that board.
boards.use('/:id/*', requireBoardMember)

// With everyone who has the board open right now; that is only known here, not in the database.
boards.get('/', async (c) => {
  const list = await listBoards(c.get('user').id)
  return c.json(list.map(board => ({ ...board, live: liveMembers(board.id) })))
})

boards.post('/', async (c) => {
  const { id, name } = await c.req.json()
  if (typeof id !== 'string' || typeof name !== 'string') return c.json({ error: 'Board needs an id and a name' }, 400)
  const board = await insertBoard({ id, name }, c.get('user').id)
  if (!board) return c.json({ error: 'A board with this id already exists' }, 409)
  return c.json(board, 201)
})

// Adds someone to a board by email. They must have logged in once, so we know them.
boards.post('/:id/members', async (c) => {
  const boardId = c.req.param('id')
  const { email } = await c.req.json()
  if (typeof email !== 'string') return c.json({ error: 'Member needs an email' }, 400)
  if (!(await getBoard(boardId))) return c.json({ error: 'Board not found' }, 404)
  const profile = await findProfileByEmail(email.trim().toLowerCase())
  if (!profile) return c.json({ error: 'Nobody with this email has logged in yet' }, 404)
  if (!(await addMember(boardId, profile.id))) return c.json({ error: 'Already a member' }, 409)
  return c.json({ id: profile.id, name: profile.name, avatarUrl: profile.avatarUrl }, 201)
})

boards.get('/:id', async (c) => {
  const board = await getBoard(c.req.param('id'))
  if (!board) return c.json({ error: 'Board not found' }, 404)
  return c.json(board)
})

boards.patch('/:id', async (c) => {
  const { name } = await c.req.json()
  if (typeof name !== 'string') return c.json({ error: 'Board needs a name' }, 400)
  const board = await renameBoard(c.req.param('id'), name)
  if (!board) return c.json({ error: 'Board not found' }, 404)
  return c.json(board)
})

boards.delete('/:id', async (c) => {
  const deleted = await deleteBoard(c.req.param('id'))
  if (!deleted) return c.json({ error: 'Board not found' }, 404)
  return c.body(null, 204)
})

// Sends the text to the AI agent and returns its summary. Under /:id/, so only members may use it
// (it costs credits). The frontend puts the answer on a new sticky note.
boards.post('/:id/summarize', async (c) => {
  const { text } = await c.req.json()
  if (typeof text !== 'string' || !text.trim()) return c.json({ error: 'Nothing to summarize' }, 400)
  return c.json({ summary: await summarize(text) })
})

// The chat with the AI agent. The frontend sends the whole conversation every time; nothing is stored.
// selectedId and center tell the agent what "this" means and where new objects go.
// Under /:id/, so only members of the board may let the agent change it.
boards.post('/:id/agent', async (c) => {
  const { messages, selectedId, center } = await c.req.json()
  const valid = Array.isArray(messages) && messages.length > 0 && messages.every((message: ChatMessage) =>
    (message?.role === 'user' || message?.role === 'assistant') && typeof message.content === 'string')
  if (!valid) return c.json({ error: 'Agent needs messages' }, 400)
  const reply = await askAgent({
    boardId: c.req.param('id'),
    user: c.get('user'),
    selectedId: typeof selectedId === 'string' ? selectedId : null,
    center: typeof center?.x === 'number' && typeof center?.y === 'number' ? center : { x: 0, y: 0 },
  }, messages)
  return c.json({ reply })
})

boards.get('/:id/objects', async (c) => {
  const boardId = c.req.param('id')
  if (!(await getBoard(boardId))) return c.json({ error: 'Board not found' }, 404)
  return c.json(await listObjects(boardId))
})
