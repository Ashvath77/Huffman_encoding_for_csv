const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const PORT = Number(process.env.PORT || 4173);
const ENGINE = process.env.HCSV_ENGINE || path.join(ROOT, process.platform === 'win32' ? 'hcsv.exe' : 'hcsv');
fs.mkdirSync(DATA, { recursive: true });
const files = new Map();

function send(res, status, value, headers = {}) {
  const body = Buffer.from(JSON.stringify(value));
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': body.length, ...headers });
  res.end(body);
}
function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', chunk => { size += chunk.length; if (size > 145 * 1024 * 1024) { reject(new Error('Request is too large (maximum 100 MB file).')); req.destroy(); return; } chunks.push(chunk); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new Error('Request body must be valid JSON.')); } });
    req.on('error', reject);
  });
}
function runEngine(args, timeout = 120000) {
  return new Promise((resolve, reject) => {
    const child = spawn(ENGINE, args, { cwd: DATA, windowsHide: true, shell: false });
    let stdout = Buffer.alloc(0), stderr = '';
    child.stdout.on('data', b => { stdout = Buffer.concat([stdout, b]); if (stdout.length > 110 * 1024 * 1024) child.kill(); });
    child.stderr.setEncoding('utf8'); child.stderr.on('data', b => { stderr += b; });
    const timer = setTimeout(() => child.kill(), timeout);
    child.on('error', error => { clearTimeout(timer); reject(new Error(`Could not start C engine at ${ENGINE}: ${error.message}`)); });
    child.on('close', code => { clearTimeout(timer); if (code !== 0) reject(new Error((stderr || `C engine exited with code ${code}.`).trim())); else resolve({ stdout, stderr }); });
  });
}
function resolveFile(id) {
  const item = files.get(id);
  if (!item || !fs.existsSync(item.path)) throw new Error('File not found. Upload it again after restarting the server.');
  return item;
}
function outputPath(ext) { return path.join(DATA, `${crypto.randomUUID()}${ext}`); }
function fileMeta(file) {
  return { id: file.id, name: file.name, bytes: fs.statSync(file.path).size, kind: file.kind };
}
async function api(req, res, url) {
  if (req.method === 'GET' && url.pathname === '/api/health') {
    let ready = false, reason = 'C engine executable not found.';
    try { await fs.promises.access(ENGINE, fs.constants.X_OK); ready = true; reason = 'C engine is ready.'; }
    catch { try { await fs.promises.access(ENGINE); ready = true; reason = 'C engine is ready.'; } catch {} }
    return send(res, 200, { ready, engine: path.basename(ENGINE), message: reason });
  }
  if (req.method === 'POST' && url.pathname === '/api/files') {
    const body = await readJson(req);
    if (typeof body.name !== 'string' || !/\.(csv|hcsv)$/i.test(body.name)) throw new Error('Choose a .csv or .hcsv file.');
    if (typeof body.contentBase64 !== 'string' || body.contentBase64.length > 140 * 1024 * 1024) throw new Error('File must be 100 MB or smaller.');
    const bytes = Buffer.from(body.contentBase64, 'base64');
    if (bytes.length > 100 * 1024 * 1024) throw new Error('File must be 100 MB or smaller.');
    const kind = /\.hcsv$/i.test(body.name) ? 'hcsv' : 'csv';
    const id = crypto.randomUUID(), destination = path.join(DATA, `${id}.${kind}`);
    await fs.promises.writeFile(destination, bytes, { flag: 'wx' });
    const item = { id, name: path.basename(body.name).replace(/[\x00-\x1f]/g, '_'), path: destination, kind };
    files.set(id, item);
    return send(res, 201, { file: fileMeta(item) });
  }
  if (req.method === 'POST' && url.pathname === '/api/compress') {
    const body = await readJson(req), input = resolveFile(body.fileId);
    if (input.kind !== 'csv') throw new Error('Select a CSV file to compress.');
    const rows = Number(body.rowsPerBlock ?? 1000);
    if (!Number.isInteger(rows) || rows < 1 || rows > 1000000) throw new Error('Rows per block must be from 1 to 1,000,000.');
    const target = outputPath('.hcsv');
    try {
      const result = await runEngine(['compress', input.path, target, String(rows)]);
      const info = await runEngine(['info', target]);
      const stat = fs.statSync(target), originalBytes = fs.statSync(input.path).size;
      const rowsMatch = info.stdout.toString().match(/Rows:\s*(\d+)/), blocksMatch = info.stdout.toString().match(/Blocks:\s*(\d+)/);
      const id = crypto.randomUUID(), item = { id, name: input.name.replace(/\.csv$/i, '.hcsv'), path: target, kind: 'hcsv' };
      files.set(id, item);
      return send(res, 200, { file: fileMeta(item), originalBytes, archiveBytes: stat.size, rows: rowsMatch ? Number(rowsMatch[1]) : null, blocks: blocksMatch ? Number(blocksMatch[1]) : null, output: result.stdout.toString().trim(), info: info.stdout.toString() });
    } catch (error) { await fs.promises.rm(target, { force: true }); throw error; }
  }
  if (req.method === 'POST' && url.pathname === '/api/info') {
    const body = await readJson(req), input = resolveFile(body.fileId);
    if (input.kind !== 'hcsv') throw new Error('Select an HCSV archive.');
    const result = await runEngine(['info', input.path]);
    return send(res, 200, { file: fileMeta(input), info: result.stdout.toString('utf8') });
  }
  if (req.method === 'POST' && url.pathname === '/api/trace') {
    const body = await readJson(req), input = resolveFile(body.fileId);
    if (input.kind !== 'hcsv') throw new Error('Select an HCSV archive to trace.');
    const blockNumber = Number(body.blockNumber);
    if (!Number.isInteger(blockNumber) || blockNumber < 1) throw new Error('Block number must be a positive integer.');
    const result = await runEngine(['trace', input.path, String(blockNumber)]);
    try { return send(res, 200, { trace: JSON.parse(result.stdout.toString('utf8')) }); }
    catch { throw new Error('The C engine returned an invalid trace. Rebuild hcsv.exe from the current C sources.'); }
  }
  if (req.method === 'POST' && url.pathname === '/api/decompress') {
    const body = await readJson(req), input = resolveFile(body.fileId);
    if (input.kind !== 'hcsv') throw new Error('Select an HCSV archive to decompress.');
    const target = outputPath('.csv');
    try {
      const result = await runEngine(['decompress', input.path, target]);
      const id = crypto.randomUUID(), item = { id, name: input.name.replace(/\.hcsv$/i, '.csv'), path: target, kind: 'csv' };
      files.set(id, item);
      return send(res, 200, { file: fileMeta(item), output: result.stdout.toString('utf8').trim() });
    } catch (error) { await fs.promises.rm(target, { force: true }); throw error; }
  }
  if (req.method === 'POST' && url.pathname === '/api/query') {
    const body = await readJson(req), input = resolveFile(body.fileId);
    if (input.kind !== 'hcsv') throw new Error('Select an HCSV archive to query.');
    const from = String(body.from ?? ''), to = String(body.to ?? '');
    if (!/^-?\d+$/.test(from) || !/^-?\d+$/.test(to)) throw new Error('Enter integer start and end timestamps.');
    const result = await runEngine(['query', input.path, from, to]);
    return send(res, 200, { csv: result.stdout.toString('utf8'), statistics: result.stderr.trim() });
  }
  if (req.method === 'GET' && url.pathname === '/api/download') {
    const item = resolveFile(url.searchParams.get('id'));
    res.writeHead(200, { 'content-type': item.kind === 'hcsv' ? 'application/octet-stream' : 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${item.name.replace(/["\\\r\n]/g, '_')}"` });
    return fs.createReadStream(item.path).pipe(res);
  }
  send(res, 404, { error: 'Not found.' });
}
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    const pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const target = path.resolve(ROOT, `.${pathname}`);
    if (!target.startsWith(ROOT + path.sep)) return send(res, 403, { error: 'Forbidden.' });
    const stat = await fs.promises.stat(target);
    if (!stat.isFile()) return send(res, 404, { error: 'Not found.' });
    res.writeHead(200, { 'content-type': mime[path.extname(target)] || 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  } catch (error) {
    if (!res.headersSent) send(res, 400, { error: error.message || 'Request failed.' });
    else res.destroy();
  }
});
server.listen(PORT, '127.0.0.1', () => console.log(`Huffman CSV is running at http://127.0.0.1:${PORT}\nC engine: ${ENGINE}`));
