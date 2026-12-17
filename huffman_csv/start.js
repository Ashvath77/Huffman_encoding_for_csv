const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const root = __dirname;
const executable = path.join(root, process.platform === 'win32' ? 'hcsv.exe' : 'hcsv');
const sources = ['main.c', 'huff.c', 'archive.c', 'util.c'];

function findGcc() {
  const candidates = [
    process.env.CC,
    process.platform === 'win32' ? 'C:\\msys64\\ucrt64\\bin\\gcc.exe' : null,
    process.platform === 'win32' ? 'C:\\msys64\\mingw64\\bin\\gcc.exe' : null,
    'gcc',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (candidate !== 'gcc' && !fs.existsSync(candidate)) continue;
    const result = spawnSync(candidate, ['--version'], { cwd: root, stdio: 'ignore', windowsHide: true });
    if (!result.error && result.status === 0) return candidate;
  }
  return null;
}

function needsBuild() {
  try {
    const binaryTime = fs.statSync(executable).mtimeMs;
    return sources.some(file => fs.statSync(path.join(root, file)).mtimeMs > binaryTime);
  } catch {
    return true;
  }
}

function buildEngine() {
  const compiler = findGcc();
  if (!compiler) {
    console.error('Could not find GCC. Install MinGW-w64/MSYS2, then run npm start again.');
    process.exit(1);
  }
  console.log('Building the C engine...');
  const compilerPath = `${path.dirname(compiler)}${path.delimiter}${process.env.PATH || ''}`;
  const gcc = spawnSync(compiler, [
    '-std=c11', '-O2', '-D_POSIX_C_SOURCE=200809L',
    ...sources, '-o', executable,
  ], { cwd: root, env: { ...process.env, PATH: compilerPath }, stdio: 'inherit', windowsHide: true });
  if (gcc.error || gcc.status !== 0) {
    console.error('\nCould not build the C engine. Install GCC (MinGW-w64 on Windows), add gcc to PATH, then run npm start again.');
    if (gcc.error) console.error(gcc.error.message);
    process.exit(1);
  }
  console.log('C engine ready.');
}

const compiler = findGcc();
if (needsBuild()) buildEngine();
else console.log('C engine is up to date.');

const port = process.env.PORT || '4173';
const url = `http://127.0.0.1:${port}`;
const compilerDirectory = compiler && path.dirname(compiler);
const environmentPath = compilerDirectory ? `${compilerDirectory}${path.delimiter}${process.env.PATH || ''}` : process.env.PATH;
const server = spawn(process.execPath, [path.join(root, 'server.js')], {
  cwd: root,
  env: { ...process.env, HCSV_ENGINE: executable, PATH: environmentPath },
  stdio: 'inherit',
  windowsHide: true,
});

server.once('error', error => {
  console.error(`Could not start the web server: ${error.message}`);
  process.exitCode = 1;
});
server.once('exit', code => {
  process.exitCode = code || 0;
});

const openBrowser = () => {
  const commands = process.platform === 'win32'
    ? ['cmd.exe', ['/d', '/s', '/c', 'start', '', url]]
    : process.platform === 'darwin'
      ? ['open', [url]]
      : ['xdg-open', [url]];
  const browser = spawn(commands[0], commands[1], { stdio: 'ignore', detached: true, windowsHide: true });
  browser.on('error', () => console.log(`Open ${url} in your browser.`));
  browser.unref();
};
const browserTimer = setTimeout(openBrowser, 900);

function stop() {
  clearTimeout(browserTimer);
  if (server.exitCode === null) server.kill();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
