const { readFile } = require('node:fs/promises');
const { createServer } = require('node:http');
const { join } = require('node:path');
const access = require('../api/access.js');

const port = Number(process.env.PORT || 8765);
createServer(async (req, res) => {
  const texture = req.url?.split('?')[0].match(/^\/fence\/([a-z0-9-]+\.webp)$/);
  if (!texture || !['GET', 'HEAD'].includes(req.method)) return access(req, res);

  try {
    const bytes = await readFile(join(__dirname, '../public/fence', texture[1]));
    res.writeHead(200, {
      'Content-Type': 'image/webp',
      'Content-Length': bytes.length,
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    res.writeHead(error.code === 'ENOENT' ? 404 : 500);
    res.end();
  }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
