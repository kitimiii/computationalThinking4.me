import type { BoardObject, ObjectChanges, ObjectTemplate, Rect, StyleChanges, TextObject } from '~/types/canvas-object'
import type { Command } from '~/types/command'

const TEXT_DEFAULTS = { text: '', fontSize: FONT_SIZES.M, bold: false }

// Starting attributes of a new object, per variant. Only variants with text get text attributes.
const DEFAULTS: Record<BoardObject['type'], Rect & Partial<TextObject>> = {
  'sticky-note': { x: 0, y: 0, width: GRID_SIZE * 8, height: GRID_SIZE * 8, ...TEXT_DEFAULTS },
  'text': { x: 0, y: 0, width: GRID_SIZE * 10, height: GRID_SIZE * 3, ...TEXT_DEFAULTS },
  'circle': { x: 0, y: 0, width: GRID_SIZE * 6, height: GRID_SIZE * 6 },
}

// The board state is the single source of truth for which objects exist and what they look like.
// Components only read it; every change goes through one of the functions below,
// which turn it into a command: applied here right away, then sent to everyone else on the board.
// credentials: the backend only lets members of the board in, so it needs the login cookies.
export function useBoard() {
  const api = $fetch.create({ baseURL: useRuntimeConfig().public.apiBase, credentials: 'include' })
  const live = useLive()
  const presence = usePresence()
  const objects = useState<BoardObject[]>('objects', () => [])

  // Opens a board and listens to what the others change and do on it. Only in the browser:
  // the server renders the page once, it does not stay connected.
  async function load(id: string) {
    objects.value = await api<BoardObject[]>(`/boards/${id}/objects`)
    if (import.meta.client) live.connect(id, { command: apply, presence: presence.receive })
  }

  function leave() {
    live.disconnect()
    presence.clear()
  }

  // Changes the local state. Used for own commands and for those that arrive from others.
  function apply(command: Command) {
    if (command.type === 'create') {
      objects.value = [...objects.value, command.object]
    }
    else if (command.type === 'update') {
      objects.value = objects.value.map(object => (object.id === command.id ? ({ ...object, ...command.changes } as BoardObject) : object))
    }
    else {
      objects.value = objects.value.filter(object => object.id !== command.id)
    }
  }

  function run(command: Command) {
    apply(command)
    live.send(command)
  }

  function addObject(template: ObjectTemplate, centerX: number, centerY: number) {
    const defaults = DEFAULTS[template.type]
    const id = crypto.randomUUID()
    const x = snapToGrid(centerX - defaults.width / 2)
    const y = snapToGrid(centerY - defaults.height / 2)
    run({ type: 'create', object: { ...defaults, ...template, id, x, y } as BoardObject })
    return id
  }

  // Works for every variant: the copy keeps all attributes except the id.
  function addCopy(source: BoardObject) {
    const id = crypto.randomUUID()
    run({ type: 'create', object: { ...source, id } })
    return id
  }

  function removeObject(id: string) {
    run({ type: 'delete', id })
  }

  function updateObject(id: string, changes: ObjectChanges) {
    run({ type: 'update', id, changes })
  }

  function moveObject(id: string, x: number, y: number) {
    updateObject(id, { x, y })
  }

  function resizeObject(id: string, rect: Rect) {
    updateObject(id, rect)
  }

  function updateText(id: string, text: string) {
    updateObject(id, { text })
  }

  function updateStyle(id: string, changes: StyleChanges) {
    updateObject(id, changes)
  }

  return { objects: readonly(objects), load, leave, addObject, addCopy, removeObject, moveObject, resizeObject, updateText, updateStyle }
}
