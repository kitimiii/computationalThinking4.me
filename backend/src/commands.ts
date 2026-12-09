import { type BoardObject, deleteObject, insertObject, updateObject } from './storage.js'

// A command describes one change on a board. A client sends it, the backend passes it on
// to everyone else on the board (see live.ts) and saves it here.
export type Command =
  | { type: 'create'; object: BoardObject }
  | { type: 'update'; id: string; changes: Record<string, unknown> }
  | { type: 'delete'; id: string }

// Only these fields may be changed. Everything else is dropped,
// otherwise an update with "board_id" would move the object onto another board.
const EDITABLE = ['x', 'y', 'width', 'height', 'text', 'fontSize', 'bold', 'color']

// Updates are saved once nothing changed for this long, so dragging or typing
// does not write to the database once per pixel or letter.
const SAVE_DELAY = 300

// Changes per object that are not saved yet.
const pendingUpdates = new Map<string, { changes: Record<string, unknown>; timer: ReturnType<typeof setTimeout> }>()
// The saves of one board run one after another, so an update never overtakes the create of its object.
const saving = new Map<string, Promise<void>>()

// Messages come from the browser, so anything that is not a valid command is ignored.
export function parseCommand({ type, id, object, changes }: Record<string, any>): Command | undefined {
  if (type === 'create' && typeof object?.id === 'string') return { type, object }
  if (type === 'delete' && typeof id === 'string') return { type, id }
  if (type === 'update' && typeof id === 'string' && changes && typeof changes === 'object') {
    return { type, id, changes: Object.fromEntries(Object.entries(changes).filter(([key]) => EDITABLE.includes(key))) }
  }
  return undefined
}

function save(boardId: string, task: () => Promise<unknown>) {
  const previous = saving.get(boardId) ?? Promise.resolve()
  saving.set(boardId, previous.then(task).then(() => {}, error => console.error('Saving failed:', error)))
}

// Collects the changes per object and saves them together once nothing changed for SAVE_DELAY.
function scheduleUpdate(boardId: string, id: string, changes: Record<string, unknown>) {
  const pending = pendingUpdates.get(id)
  clearTimeout(pending?.timer)
  const merged = { ...pending?.changes, ...changes }
  const timer = setTimeout(() => {
    pendingUpdates.delete(id)
    save(boardId, () => updateObject(boardId, id, merged))
  }, SAVE_DELAY)
  pendingUpdates.set(id, { changes: merged, timer })
}

export function store(boardId: string, command: Command) {
  if (command.type === 'create') {
    save(boardId, () => insertObject(boardId, command.object))
  }
  else if (command.type === 'update') {
    scheduleUpdate(boardId, command.id, command.changes)
  }
  else {
    clearTimeout(pendingUpdates.get(command.id)?.timer)
    pendingUpdates.delete(command.id)
    save(boardId, () => deleteObject(boardId, command.id))
  }
}
