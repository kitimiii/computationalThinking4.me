import type { Command } from '~/types/command'
import type { PresenceMessage, PresenceUpdate } from '~/types/presence'

// The only place that knows the WebSocket. There is one, for the board that is open right now.
let socket: WebSocket | undefined
// Messages sent before the connection is open wait here.
let waiting: string[] = []

const COMMAND_TYPES = ['create', 'update', 'delete']

// Two kinds of messages arrive: commands change the board, presence tells who is here and what they do.
interface Handlers {
  command: (command: Command) => void
  presence: (message: PresenceMessage) => void
}

export function useLive() {
  const { apiBase } = useRuntimeConfig().public

  // Opens the live connection to a board.
  // The browser sends the login cookies along with the handshake, so the backend knows who connects.
  function connect(boardId: string, handlers: Handlers) {
    disconnect()
    const opened = new WebSocket(`${apiBase.replace(/^http/, 'ws')}/boards/${boardId}/live`)
    opened.onopen = () => {
      waiting.forEach(message => opened.send(message))
      waiting = []
    }
    opened.onmessage = (event) => {
      const message = JSON.parse(event.data)
      if (COMMAND_TYPES.includes(message.type)) handlers.command(message)
      else handlers.presence(message)
    }
    socket = opened
  }

  function send(message: Command | PresenceUpdate) {
    const text = JSON.stringify(message)
    if (socket?.readyState === WebSocket.OPEN) socket.send(text)
    else waiting.push(text)
  }

  function disconnect() {
    socket?.close()
    socket = undefined
    waiting = []
  }

  return { connect, send, disconnect }
}
