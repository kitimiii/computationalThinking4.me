import type { BoardObject, ObjectChanges } from '~/types/canvas-object'

// A command describes one change on a board. It is applied here right away
// and sent to everyone else who has the board open.
export type Command =
  | { type: 'create'; object: BoardObject }
  | { type: 'update'; id: string; changes: ObjectChanges }
  | { type: 'delete'; id: string }
