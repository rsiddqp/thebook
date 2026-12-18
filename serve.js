import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }
createServer(async (req, res) => {
  const path = req.url.split('?')[0].replace(/^\/thebook\//, '/')
  const file = path === '/' ? '/index.html' : path
  try {
    if (!/^\/(index\.html|web\/[\w-]+\.(js|css))$/.test(file)) throw Error()
    const body = await readFile('dist' + file)
    res.writeHead(200, { 'Content-Type': types[extname(file)] + '; charset=utf-8' })
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
}).listen(5173, '127.0.0.1', () => console.log('http://127.0.0.1:5173'))
