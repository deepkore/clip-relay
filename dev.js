import http from 'node:http';
import { createServer as createViteServer } from 'vite';
import handler from './api/relay.js';

const port = Number(process.env.PORT || 3000);
let vite;

const server = http.createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path.startsWith('/api/v1/')) {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 65536) {
          res.writeHead(413).end();
          return;
        }
      }
      req.body = body;
      res.status = n => {
        res.statusCode = n;
        return res;
      };
      res.json = v => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(v));
      };
      return await handler(req, res);
    }
    vite.middlewares(req, res, () => {
      if (!res.writableEnded) res.writeHead(404).end();
    });
  } catch {
    if (!res.writableEnded) res.writeHead(500).end();
  }
});

vite = await createViteServer({
  server: { middlewareMode: true, ws: { server } },
  appType: 'spa'
});

server.listen(port, '127.0.0.1', () => {
  console.log('ClipRelay is ready at http://127.0.0.1:' + port);
});
