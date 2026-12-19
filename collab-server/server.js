// JavaLab Studio - Yjs real-time sync server (rooms are named "file-<id>")
import http from 'http'
import { WebSocketServer } from 'ws'
import utils from 'y-websocket/bin/utils'
const { setupWSConnection, docs } = utils

const host = process.env.HOST || '0.0.0.0'
const port = parseInt(process.env.PORT || '1234', 10)

const wss = new WebSocketServer({ noServer: true })

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, rooms: docs.size }))
    return
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' })
  res.end('JavaLab collab server is running')
})

wss.on('connection', (conn, req) => {
  const room = (req.url || '').slice(1).split('?')[0]
  setupWSConnection(conn, req)
  // Free the in-memory room a minute after the last collaborator leaves.
  // (Files are auto-saved to disk by the clients, and an empty room is re-hydrated from disk.)
  conn.on('close', () => {
    setTimeout(() => {
      const d = docs.get(room)
      if (d && d.conns.size === 0) {
        d.destroy()
        docs.delete(room)
      }
    }, 60_000)
  })
})

server.on('upgrade', (request, socket, head) => {
  wss.handleUpgrade(request, socket, head, (ws) => wss.emit('connection', ws, request))
})

server.listen(port, host, () => {
  console.log(`[collab] Yjs sync server listening on ws://${host}:${port}`)
})
