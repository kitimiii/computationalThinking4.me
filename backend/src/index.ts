import { serve } from '@hono/node-server'
import { createNodeWebSocket } from '@hono/node-ws'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { auth, FRONTEND_URL } from './auth.js'
import { boards } from './boards.js'
import { joinBoard } from './live.js'
import { type Env, requireLogin } from './middleware.js'

const PORT = 3001

const app = new Hono<Env>()
// WebSockets need the Node server itself; injectWebSocket at the bottom hands it over.
const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app })

// The frontend runs on another port, so the browser needs permission to call this API.
// credentials: the browser may send the login cookies along.
app.use('*', cors({ origin: FRONTEND_URL, credentials: true }))

app.get('/', c => c.json({ status: 'ok' }))
app.route('/auth', auth)

// One place, before all board routes: without a login, nothing gets through.
app.use('/boards/*', requireLogin)
app.route('/boards', boards)

// Under /boards/:id/ on purpose: the handshake goes through the same middleware as every
// board route, so only logged-in members of the board get a live connection.
app.get('/boards/:id/live', upgradeWebSocket(c => joinBoard(c.req.param('id')!, c.get('user'))))

const server = serve({ fetch: app.fetch, port: PORT }, info => {
  console.log(`Backend running on http://localhost:${info.port}`)
})
injectWebSocket(server)
