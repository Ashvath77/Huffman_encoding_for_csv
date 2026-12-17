(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const content = $('#content');
  const picker = $('#filePicker');
  const state = {
    page: 'overview', engineReady: false, engineMessage: 'Checking local engine…',
    csv: null, csvFile: null, archive: null, archiveFile: null, archiveId: null,
    latestCompression: null, query: null, sessionStart: Date.now(),
    history: [], activity: [], selectedTab: 'summary', trace: null,
    traceSteps: [], traceStep: 0, traceTimer: null, traceSpeed: 900,
    pickerIntent: 'csv', theme: localStorage.getItem('hufflab-theme') || 'dark',
    blockRows: Number(localStorage.getItem('hufflab-block-rows')) || 1000,
    hexOffset: 0, lastDecompressed: null, visualTab: 'hash', visualPosition: 0,
    hashPosition: 0, hashBucket: 0, hashFilter: 'all', hashSearch: '', hashPlayback: null,
    replay: null, decodeReplay: null, treeZoom: 1, treePresentation: false, treeOverview: false, treeCenterX: .5, treeCenterY: .5,
    labStage: 'ingest', labSpeedMode: 'normal', ingestPosition: 0, encodingBitPosition: 0, labTimelinePosition: 0, fullCsvMatch: null, selectedCodeSymbol: null,
    experiment: [], experimentRunning: false,
    blockPlanPage: 0, selectedPlanBlock: 0, planBusy: false,
    blockTablePage: 0, timelinePage: 0,
    decLab: { mode: 'all', selected: new Set(), stage: 0, block: 0, bit: 0, treeStep: 0, speed: 'normal', timer: null, prepared: new Map(), output: null, error: '' },
  };

  const icons = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    compress: '<path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>',
    decompress: '<path d="M12 21V9m0 0 4 4m-4-4-4 4"/><path d="M5 9V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4"/>',
    query: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5M8 10.8h5.5M10.8 8v5.5"/>',
    archive: '<path d="M4 7.5V20h16V7.5M3 4h18v3.5H3zM10 11h4"/>',
    tree: '<circle cx="12" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/><path d="M12 7v5m0 0H6v5m6-5h6v5"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" transform="translate(-1 -1) scale(1.08)"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    upload: '<path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M4 16v4h16v-4"/>',
    file: '<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z"/><path d="M13 3v7h7"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    download: '<path d="M12 3v12m0 0 5-5m-5 5-5-5"/><path d="M4 17v4h16v-4"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
  };
  function icon(name, cls = '') { return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`; }
  $$('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
  const titles = { overview: 'Overview', compress: 'Compress', decompress: 'Decompress', query: 'Query archive', explorer: 'Archive explorer', visualizer: 'Huffman visualizer', experiments: 'Experiments', activity: 'Activity', settings: 'Settings' };
  const labStages = [
    ['ingest', 'Input & blocks', 'CSV ingestion and block formation'],
    ['hash', 'Frequency table', '257-bucket chained hash table'],
    ['heap', 'Min-heap', 'Build and operate the priority queue'],
    ['tree', 'Huffman tree', 'Merge the two minimum subtrees'],
    ['codes', 'Code generation', 'Iterative stack traversal'],
    ['bits', 'Bitstream', 'Encode bytes and pack MSB first'],
    ['archive', 'HCSV archive', 'Write the indexed archive layout'],
    ['decode', 'Decompression', 'Decode bits and verify reconstruction'],
  ];

  function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]); }
  function formatBytes(bytes = 0) {
    if (!Number.isFinite(Number(bytes))) return '—';
    const n = Number(bytes);
    if (n < 1000) return `${n.toLocaleString()} B`;
    if (n < 1000 ** 2) return `${(n / 1000).toFixed(1)} kB`;
    if (n < 1000 ** 3) return `${(n / 1000 ** 2).toFixed(2)} MB`;
    return `${(n / 1000 ** 3).toFixed(2)} GB`;
  }
  function formatNumber(value) { return Number(value || 0).toLocaleString(); }
  function summarizeInfo(info) { return String(info || '').split(/\r?\n/).filter(line => /^(Format:|Original:|Archive:|Payload:|Space saved:|Info reads metadata)/.test(line.trim())).join('\n'); }
  function timestamp() { return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date()); }
  function notify(message, kind = 'info') {
    const toast = $('#toast'); toast.textContent = message; toast.className = `toast visible ${kind}`;
    clearTimeout(notify.timer); notify.timer = setTimeout(() => toast.classList.remove('visible'), 3200);
  }
  async function api(url, payload) {
    const response = await fetch(url, payload ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) } : {});
    let result; try { result = await response.json(); } catch { throw new Error(`Local server returned ${response.status}.`); }
    if (!response.ok) throw new Error(result.error || 'The request failed.');
    return result;
  }
  function toBase64(file) {
    return file.arrayBuffer().then(buffer => {
      const bytes = new Uint8Array(buffer); let binary = '';
      for (let start = 0; start < bytes.length; start += 0x8000) binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
      return btoa(binary);
    });
  }
  async function upload(file) {
    if (file.size > 100 * 1024 * 1024) throw new Error('Choose a file smaller than 100 MB.');
    const response = await api('/api/files', { name: file.name, contentBase64: await toBase64(file) });
    return response.file;
  }
  function addActivity(type, name, result, metrics = {}) {
    const entry = { type, name, result, metrics, at: new Date().toISOString() };
    state.activity.unshift(entry); state.activity = state.activity.slice(0, 30);
    state.history = state.activity.slice(0, 5);
    return entry;
  }
  function setPage(page, shouldRender = true) {
    if (!titles[page]) return;
    pauseTrace(); state.page = page;
    $$('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.page === page));
    $('#crumb').textContent = titles[page];
    if (shouldRender) render();
    $('#sidebar').classList.remove('mobile-open');
    window.scrollTo({ top: 0, behavior: state.theme === 'reduce-motion' ? 'instant' : 'smooth' });
  }
  function button(label, action, cls = 'button button-primary', attrs = '') { return `<button class="${cls}" data-action="${action}" ${attrs}>${label}</button>`; }
  function pageHeader(eyebrow, title, description, actions = '') {
    return `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p class="lede">${description}</p></div><div class="heading-actions">${actions}</div></div>`;
  }
  function sectionTitle(title, note = '', action = '') { return `<div class="section-title"><div><h2>${title}</h2>${note ? `<span>${note}</span>` : ''}</div>${action}</div>`; }
  function emptyState(title, note, action = '') { return `<div class="empty-state"><div class="empty-symbol">${icon('file')}</div><b>${title}</b><p>${note}</p>${action}</div>`; }
  function render() {
    document.body.dataset.theme = state.theme === 'light' ? 'light' : 'dark';
    const renderers = { overview: renderOverview, compress: renderCompress, decompress: renderDecompress, query: renderQuery, explorer: renderExplorer, visualizer: renderVisualizer, experiments: renderExperiments, activity: renderActivity, settings: renderSettings };
    content.innerHTML = renderers[state.page]();
    bindPage();
  }
  function openPicker(intent) { state.pickerIntent = intent; state.returnPage = state.page; picker.accept = intent === 'csv' ? '.csv,text/csv' : '.hcsv,application/octet-stream'; picker.value = ''; picker.click(); }
  function bindPage() {
    $$('[data-action]').forEach(el => el.addEventListener('click', () => handleAction(el.dataset.action, el)));
    $$('[data-page-link]').forEach(el => el.addEventListener('click', () => setPage(el.dataset.pageLink)));
    const drop = $('#dropzone');
    if (drop) {
      drop.addEventListener('click', () => openPicker('csv'));
      drop.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('dragover'); });
      drop.addEventListener('dragleave', () => drop.classList.remove('dragover'));
      drop.addEventListener('drop', event => { event.preventDefault(); drop.classList.remove('dragover'); const file = event.dataTransfer.files[0]; if (file) acceptCsv(file); });
    }
    $('#compressForm')?.addEventListener('submit', runCompression);
    $('#blockRows')?.addEventListener('change', updateBlockPlan);
    $('#queryForm')?.addEventListener('submit', runQuery);
    $('#traceSpeed')?.addEventListener('input', e => { state.traceSpeed = Number(e.target.value); $('#speedValue').textContent = `${(state.traceSpeed / 1000).toFixed(1)}s`; if (state.traceTimer) { pauseTrace(); playVisual(); } });
    $('#verifyForm')?.addEventListener('submit', verifyArchive);
    $('#settingsForm')?.addEventListener('submit', saveSettings);
    $('#experimentForm')?.addEventListener('submit', runExperiment);
    $('#hashSearch')?.addEventListener('input', event => { state.hashSearch = event.target.value; const cursor = state.hashPosition; render(); const input = $('#hashSearch'); input?.focus(); input?.setSelectionRange(input.value.length, input.value.length); state.hashPosition = cursor; });
    $('#hashFilter')?.addEventListener('change', event => { state.hashFilter = event.target.value; render(); });
    $('#hashCursor')?.addEventListener('change', event => { state.hashPosition = Number(event.target.value); render(); });
    $('#decodeCursor')?.addEventListener('change', event => { if (state.decodeReplay) state.decodeReplay.position = Number(event.target.value); render(); });
    $('#decTimeline')?.addEventListener('change', event => decNavigate(Number(event.target.value)));
    $('#decBit')?.addEventListener('change', event => { state.decLab.bit = Number(event.target.value); render(); });
    $('#decTreeRange')?.addEventListener('change', event => { state.decLab.treeStep = Number(event.target.value); render(); });
    $('#decBlock')?.addEventListener('change', async event => { state.decLab.block = Math.max(0, Number(event.target.value) - 1); state.decLab.bit = 0; state.decLab.treeStep = 1; state.decLab.symbol = undefined; state.decLab.prepared.clear(); render(); if(state.decLab.stage>=3)await decNavigate(state.decLab.stage); });
    $('[data-action="dec-speed"]')?.addEventListener('change', event => { state.decLab.speed = event.target.value; });
    $('#decPage')?.addEventListener('change', event => { state.decLab.page = Number(event.target.value); render(); });
    $('#heapCursor')?.addEventListener('change', event => { state.visualPosition = Number(event.target.value); render(); });
    $('#encodingByte')?.addEventListener('change', event => { state.encodingByte = Math.max(0, Number(event.target.value) || 0); state.encodingBitPosition = state.encodingByte * 8; render(); });
    $('#labTimeline')?.addEventListener('change', event => seekLab(Number(event.target.value)));
    const treeViewport = $('#treeViewport');
    if (treeViewport) {
      treeViewport.scrollLeft = Math.max(0, state.treeCenterX * treeViewport.scrollWidth - treeViewport.clientWidth / 2);
      treeViewport.scrollTop = Math.max(0, state.treeCenterY * treeViewport.scrollHeight - treeViewport.clientHeight / 2);
      treeViewport.addEventListener('scroll', () => {
        state.treeCenterX = treeViewport.scrollWidth > treeViewport.clientWidth ? (treeViewport.scrollLeft + treeViewport.clientWidth / 2) / treeViewport.scrollWidth : .5;
        state.treeCenterY = treeViewport.scrollHeight > treeViewport.clientHeight ? (treeViewport.scrollTop + treeViewport.clientHeight / 2) / treeViewport.scrollHeight : .5;
      }, { passive: true });
      let pan = null;
      treeViewport.addEventListener('pointerdown', event => { if (event.button !== 0 || event.target.closest('.tree-node-card')) return; pan = { x: event.clientX, y: event.clientY, left: treeViewport.scrollLeft, top: treeViewport.scrollTop }; treeViewport.classList.add('panning'); treeViewport.setPointerCapture(event.pointerId); });
      treeViewport.addEventListener('pointermove', event => { if (!pan) return; treeViewport.scrollLeft = pan.left - (event.clientX - pan.x); treeViewport.scrollTop = pan.top - (event.clientY - pan.y); });
      const endPan = () => { pan = null; treeViewport.classList.remove('panning'); };
      treeViewport.addEventListener('pointerup', endPan); treeViewport.addEventListener('pointercancel', endPan);
    }
    $('#hexPrev')?.addEventListener('click', () => changeHex(-1));
    $('#hexNext')?.addEventListener('click', () => changeHex(1));
    const decodeCanvas = $('#decTreeCanvas'); if (decodeCanvas) drawDecTreeCanvas(decodeCanvas);
  }
  function handleAction(action, el) {
    const actions = {
      'go-compress': () => setPage('compress'), 'go-decompress': () => setPage('decompress'), 'go-query': () => setPage('query'),
      'go-explorer': () => setPage('explorer'), 'go-visualizer': () => setPage('visualizer'), 'go-activity': () => setPage('activity'), 'go-experiments': () => setPage('experiments'),
      'choose-csv': () => openPicker('csv'), 'choose-archive': () => openPicker('hcsv'), 'clear-csv': clearCsv,
      'download-archive': () => downloadFile(state.archiveId), 'download-output': () => downloadFile(state.lastDecompressed?.id),
      'decompress-now': decompressArchive, 'load-trace': loadTrace, 'load-decode': loadDecodeReplay, 'trace-prev': () => moveTrace(-1), 'trace-next': () => moveTrace(1),
      'dec-stage': () => decNavigate(Number(el.dataset.stage)), 'dec-prev': () => decNavigate(state.decLab.stage - 1), 'dec-next': () => decNavigate(state.decLab.stage + 1), 'dec-step': () => stepDec(1), 'dec-play': playDec,
      'dec-mode': () => { state.decLab.mode = el.value; state.decLab.output = null; render(); }, 'dec-toggle': () => { const i=Number(el.dataset.block); if(state.decLab.selected.has(i))state.decLab.selected.delete(i);else state.decLab.selected.add(i);state.decLab.output=null;state.decLab.error=''; render(); },
      'dec-select-page': () => { state.decLab.mode='selected'; state.decLab.output=null;for(const b of state.archive.blocks.slice(state.decLab.page*50,Math.min(state.archive.blockCount,(state.decLab.page+1)*50)))state.decLab.selected.add(b.number-1); render(); }, 'dec-clear': () => { state.decLab.mode='selected';state.decLab.selected.clear();state.decLab.output=null;render(); }, 'dec-page': () => { state.decLab.page+=Number(el.dataset.delta);render(); },
      'dec-tree-step': () => {const r=state.decLab.prepared.get(state.decLab.block)?.replay;if(r)state.decLab.treeStep=Math.min(r.nodes.length,state.decLab.treeStep+1);render();}, 'dec-tree-finish': () => {const r=state.decLab.prepared.get(state.decLab.block)?.replay;if(r)state.decLab.treeStep=r.nodes.length;render();}, 'dec-tree-range': () => {state.decLab.treeStep=Number(el.value);render();},
      'dec-bit-prev': () => stepDec(-1), 'dec-bit-next': () => stepDec(1), 'dec-bit-fast': () => {state.decLab.bit=Math.min(state.decLab.prepared.get(state.decLab.block)?.replay.bitCount||0,state.decLab.bit+100);render();}, 'dec-symbol': () => {state.decLab.symbol=Number(el.dataset.symbol);render();}, 'dec-export': exportDec, 'dec-download': downloadDec,
      'compress-for-visualizer': compressForVisualizer,
      'lab-stage': () => selectLabStage(el.dataset.stage),
      'lab-prev': () => stepLab(-1), 'lab-next': () => stepLab(1),
      'lab-play': toggleLabPlay, 'lab-start': () => seekLab(0), 'lab-end': () => seekLab(labStageLength() - 1),
      'lab-speed': () => { if (state.traceTimer) pauseTrace(); state.labSpeedMode = el.dataset.speed; render(); },
      'lab-reload-block': () => { if (state.traceTimer) pauseTrace(); state.replay = null; state.decodeReplay = null; state.labStage = 'ingest'; render(); },
      'trace-play': () => state.traceTimer ? pauseTrace() : playTrace(), 'trace-reset': resetTrace,
      'visual-tab': () => { state.visualTab = el.dataset.tab; state.visualPosition = 0; render(); },
      'bucket-select': () => { state.hashBucket = Number(el.dataset.bucket); render(); },
      'plan-block': () => { state.selectedPlanBlock = Number(el.dataset.block); render(); },
      'plan-prev': () => { state.blockPlanPage = Math.max(0, state.blockPlanPage - 1); render(); },
      'plan-next': () => { state.blockPlanPage++; render(); },
      'blocks-prev': () => { state.blockTablePage = Math.max(0, state.blockTablePage - 1); render(); },
      'blocks-next': () => { state.blockTablePage++; render(); },
      'trace-block': () => { state.selectedPlanBlock = Number(el.dataset.block); setPage('visualizer'); },
      'timeline-prev': () => { state.timelinePage = Math.max(0, state.timelinePage - 1); render(); },
      'timeline-next': () => { state.timelinePage++; render(); },
      'hash-prev': () => setHashPosition(state.hashPosition - 1), 'hash-next': () => setHashPosition(state.hashPosition + 1),
      'hash-play': () => { if (state.hashPlayback) { stopHashPlay(); render(); } else startHashPlay(); },
      'hash-insert': () => jumpHash('insert'), 'hash-increment': () => jumpHash('increment'),
      'heap-prev': () => setVisualPosition(state.visualPosition - 1), 'heap-next': () => setVisualPosition(state.visualPosition + 1),
      'heap-play': () => { if (state.traceTimer) { pauseTrace(); render(); } else playVisual(); },
      'decode-prev': () => { if (state.decodeReplay) state.decodeReplay.position = Math.max(0, state.decodeReplay.position - 1); render(); },
      'decode-next': () => { if (state.decodeReplay) state.decodeReplay.position = Math.min(Math.min(state.decodeReplay.bitCount, 4096), state.decodeReplay.position + 1); render(); },
      'tree-step': () => { state.visualPosition = Number(el.dataset.step); render(); },
      'tree-final': () => setVisualPosition(state.replay?.merges.length || 0),
      'tree-select': () => { state.selectedTreeNode = Number(el.dataset.node); const node=findTreeNode(state.replay?.root,state.selectedTreeNode); if(node?.symbol>=0){state.selectedCodeSymbol=node.symbol;state.visualPosition=state.replay.merges.length;}else state.selectedCodeSymbol=null; render(); },
      'lab-select-code': () => { state.selectedCodeSymbol=Number(el.dataset.symbol);const target=findSymbolNode(state.replay.root,state.selectedCodeSymbol);state.selectedTreeNode=target?.id??null;state.labStage='tree';state.visualTab='tree';state.visualPosition=state.replay.merges.length;render();requestAnimationFrame(fitTreeToView); },
      'tree-zoom-in': () => changeTreeZoom(1.2),
      'tree-zoom-out': () => changeTreeZoom(1 / 1.2),
      'tree-fit': fitTreeToView,
      'tree-presentation': () => { state.treePresentation = !state.treePresentation; if(state.treePresentation)state.treeOverview=false; render(); },
      'tree-overview': () => { state.treeOverview = !state.treeOverview; if(state.treeOverview){state.treePresentation=false;state.visualPosition=state.replay?.merges.length||0;} render(); if(state.treeOverview)requestAnimationFrame(fitTreeToView); },
      'select-output-byte': () => { state.encodingByte = Number(el.dataset.byte); state.encodingBitPosition = state.encodingByte * 8; render(); },
      'archive-segment': () => { state.selectedSegment = el.dataset.segment; render(); },
      'archive-tab': () => { state.selectedTab = el.dataset.tab; render(); }, 'clear-activity': () => { state.activity = []; render(); },
      'open-details': () => setPage('explorer'), 'refresh-engine': checkEngine,
    };
    actions[action]?.();
  }
  function renderOverview() {
    const latest = state.latestCompression;
    const compressCount = state.activity.filter(item => item.type === 'Compressed').length;
    const bytesIn = state.activity.filter(item => item.type === 'Compressed').reduce((sum, item) => sum + (item.metrics.originalBytes || 0), 0);
    const bytesOut = state.activity.filter(item => item.type === 'Compressed').reduce((sum, item) => sum + (item.metrics.archiveBytes || 0), 0);
    const saved = bytesIn > 0 ? (1 - bytesOut / bytesIn) * 100 : null;
    const recent = state.activity.slice(0, 4);
    return `${pageHeader('LOCAL CSV ARCHIVE WORKSPACE', 'A quieter way to move data.', 'Compress CSV files, inspect what is inside an archive, and query timestamp ranges — with the C engine running on this machine.', `${button(`${icon('upload')} Choose a CSV`, 'go-compress', 'button button-primary')} ${button('Open an archive', 'choose-archive', 'button button-secondary')}`)}
      <section class="engine-banner ${state.engineReady ? 'is-ready' : 'is-offline'}"><div class="banner-mark">${icon(state.engineReady ? 'check' : 'info')}</div><div><b>${state.engineReady ? 'The C engine is ready' : 'The C engine is unavailable'}</b><p>${escapeHtml(state.engineMessage)} ${state.engineReady ? 'Compression, archive queries, and block traces run through the original C program.' : 'Start the app with npm start and check that the engine executable is available.'}</p></div><span class="banner-label">${state.engineReady ? 'CONNECTED' : 'OFFLINE'}</span></section>
      <div class="metric-grid">
        ${metric('Operations', formatNumber(state.activity.length), `${compressCount} compression${compressCount === 1 ? '' : 's'} this session`, 'activity')}
        ${metric('Input processed', formatBytes(bytesIn), state.activity.length ? 'Measured from successful runs' : 'No compression runs yet', 'file')}
        ${metric('Archive output', formatBytes(bytesOut), state.activity.length ? 'Measured HCSV file sizes' : 'No archives created yet', 'archive')}
        ${metric('Space saved', saved === null ? '—' : `${saved.toFixed(1)}%`, saved === null ? 'Appears after a compression' : 'Across this session’s compressions', 'activity', true)}
      </div>
      <div class="overview-grid"><section class="panel latest-panel"><div class="panel-head">${sectionTitle('Latest compression', latest ? 'Measured output from the C engine' : 'Your next archive starts here')}</div>${latest ? `<div class="latest-files"><div><span class="file-kicker">SOURCE CSV</span><b>${escapeHtml(latest.name)}</b><small>${formatBytes(latest.originalBytes)}</small></div><div class="transfer-arrow">${icon('arrow')}</div><div><span class="file-kicker">HCSV ARCHIVE</span><b>${escapeHtml(latest.archiveName)}</b><small>${formatBytes(latest.archiveBytes)}</small></div></div><div class="compare-bars"><div class="compare-bar-label"><span>Original</span><b>${formatBytes(latest.originalBytes)}</b></div><div class="compare-track"><i class="original-fill" style="width:100%"></i></div><div class="compare-bar-label"><span>Compressed</span><b>${formatBytes(latest.archiveBytes)}</b></div><div class="compare-track"><i class="archive-fill" style="width:${Math.max(2, Math.min(100, latest.originalBytes ? latest.archiveBytes / latest.originalBytes * 100 : 2))}%"></i></div></div><div class="latest-meta"><span>${formatNumber(latest.rows)} rows</span><span>${formatNumber(latest.blocks)} blocks</span><span>${latest.elapsedMs} ms</span></div>` : `${emptyState('No archive yet', 'Select a CSV to see its structure and create your first HCSV archive.', button('Start a compression', 'go-compress', 'button button-secondary'))}`}</section>
        <section class="panel quick-panel"><div class="panel-head">${sectionTitle('Get something done', 'Shortcuts')}</div><div class="quick-actions"><button data-action="go-compress"><span class="quick-icon teal">${icon('compress')}</span><span><b>Compress a CSV</b><small>Choose block size and create an HCSV</small></span>${icon('arrow')}</button><button data-action="choose-archive"><span class="quick-icon amber">${icon('archive')}</span><span><b>Inspect an archive</b><small>Read its index, metadata, and blocks</small></span>${icon('arrow')}</button><button data-action="go-query"><span class="quick-icon blue">${icon('query')}</span><span><b>Query by timestamp</b><small>Return matching CSV records</small></span>${icon('arrow')}</button></div></section></div>
      ${sectionTitle('Recent activity', 'Only operations completed in this session', button('View activity', 'go-activity', 'text-button'))}
      <section class="panel activity-panel">${recent.length ? recent.map(activityRow).join('') : emptyState('Nothing has run yet', 'Completed compressions, queries, and decompressions will appear here.')}</section>
      <div class="page-foot">HuffLab <span>·</span> Local workspace <span class="foot-end">Huffman coding is applied independently to each archive block.</span></div>`;
  }
  function metric(label, value, note, ico, accent = false) { return `<article class="metric ${accent ? 'metric-accent' : ''}"><div class="metric-top"><span>${label}</span>${icon(ico, 'metric-icon')}</div><b class="metric-value">${value}</b><small>${note}</small></article>`; }
  function activityRow(item) {
    const symbol = item.type === 'Compressed' ? 'compress' : item.type === 'Queried' ? 'query' : item.type === 'Decompressed' ? 'decompress' : 'archive';
    const details = item.metrics.originalBytes !== undefined ? `${formatBytes(item.metrics.originalBytes)} → ${formatBytes(item.metrics.archiveBytes)} · ${formatNumber(item.metrics.rows)} rows` : item.metrics.rows !== undefined ? `${formatNumber(item.metrics.rows)} matching rows · ${item.metrics.blocksInspected ?? '—'} blocks read` : item.result;
    return `<div class="activity-row"><span class="activity-symbol">${icon(symbol)}</span><div class="activity-copy"><b>${escapeHtml(item.name)}</b><small>${escapeHtml(details)}</small></div><span class="activity-type">${escapeHtml(item.type)}</span><time>${new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date(item.at))}</time></div>`;
  }

  function renderCompress() {
    const data = state.csv;
    const preview = data ? `<div class="file-card"><div class="file-card-icon">${icon('file')}</div><div class="file-card-copy"><b>${escapeHtml(state.csvFile.name)}</b><small>${formatBytes(state.csvFile.size)} · ${formatNumber(data.rows)} records · ${data.headers.length} columns</small></div><button class="icon-button" data-action="clear-csv" title="Remove selected file">${icon('close')}</button></div><div class="table-wrap preview-table"><table><thead><tr>${data.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${data.preview.map(row => `<tr>${data.headers.map((_, i) => `<td>${escapeHtml(row[i] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="table-note">Showing ${Math.min(data.preview.length, 6)} sample rows of ${formatNumber(data.rows)} · ${data.hasHeader ? 'Header detected' : 'No header row detected'}</div>` : `<button class="dropzone" id="dropzone"><span class="drop-icon">${icon('upload')}</span><b>Drop a CSV here or browse files</b><small>Up to 100 MB · first column must contain sorted integer timestamps</small></button>`;
    return `${pageHeader('COMPRESSION WORKFLOW', 'Compress a dataset', 'Select and preview your CSV, choose rows per block, then let the C engine create the archive.', button('How blocks work', 'go-visualizer', 'button button-quiet'))}
      <div class="workflow-steps"><div class="workflow-step done"><i>01</i><span>Dataset</span></div><span class="workflow-rule"></span><div class="workflow-step ${data ? 'done' : 'current'}"><i>02</i><span>Configure</span></div><span class="workflow-rule"></span><div class="workflow-step"><i>03</i><span>Compress</span></div><span class="workflow-rule"></span><div class="workflow-step"><i>04</i><span>Review</span></div></div>
      <div class="compress-layout"><section class="panel dataset-panel"><div class="panel-head">${sectionTitle('01 · Choose a dataset', 'CSV input · validated against the engine format')}</div>${data ? preview : `<div class="file-requirements"><span>${icon('check')} .csv file</span><span>${icon('check')} Sorted integer timestamps</span><span>${icon('check')} One record per line</span></div>${preview}`}</section>
      <form class="panel config-panel" id="compressForm"><div class="panel-head">${sectionTitle('02 · Compression settings', 'Supported by the current engine')}</div><label class="field-label" for="blockRows">Rows per block</label><div class="number-wrap"><input id="blockRows" name="rowsPerBlock" type="number" min="1" max="1000000" step="1" value="${state.blockRows}" required><span>rows / block</span></div><p class="field-note">Every block gets its own Huffman tree and timestamp index. Smaller blocks make range queries more selective; larger blocks may reduce archive overhead.</p><div class="config-separator"></div><div class="output-preview"><span class="output-icon">${icon('archive')}</span><span><small>OUTPUT ARCHIVE</small><b>${data ? escapeHtml(data.name.replace(/\.csv$/i, '') + '.hcsv') : 'Choose a CSV first'}</b></span><span class="format-badge">HCSV v1</span></div><button class="button button-primary button-wide" type="submit" ${(!state.engineReady || !data || !state.csvId) ? 'disabled' : ''}>${icon('compress')} Compress with C engine ${icon('arrow')}</button><div class="form-hint">${!state.engineReady ? 'C engine is offline.' : !data ? 'Select a valid CSV to continue.' : !state.csvId ? 'Uploading CSV to the local engine…' : 'The output name is created safely and will not overwrite a file.'}</div></form></div>
      ${data ? renderBlockPlan(data) : ''}
      ${state.latestCompression && state.page === 'compress' ? resultPanel(state.latestCompression) : ''}
      <div class="pipeline-note"><span class="pipeline-line"></span><div><b>What happens when you compress</b><p>The C program reads and validates the CSV, groups records into blocks, and Huffman-encodes each block. The interface shows measured completion results; the engine does not currently expose live internal-stage progress.</p></div></div>`;
  }
  function resultPanel(result) {
    const ratio = result.originalBytes ? result.archiveBytes / result.originalBytes : 0;
    const saved = result.originalBytes ? (1 - ratio) * 100 : 0;
    return `<section class="result-panel"><div class="result-head"><div><div class="eyebrow">C ENGINE · COMPLETED IN ${result.elapsedMs} MS</div><h2>${escapeHtml(result.archiveName)}</h2><p>${formatNumber(result.rows)} records split over ${formatNumber(result.blocks)} indexed blocks.</p></div><span class="result-stamp">HCSV<br>V1</span></div><div class="result-main"><div class="result-bars"><div class="compare-bar-label"><span>Original CSV</span><b>${formatBytes(result.originalBytes)}</b></div><div class="compare-track"><i class="original-fill animate-bar" style="width:100%"></i></div><div class="compare-bar-label"><span>Compressed archive</span><b>${formatBytes(result.archiveBytes)}</b></div><div class="compare-track"><i class="archive-fill animate-bar" style="width:${Math.max(1, Math.min(100, ratio * 100))}%"></i></div></div><div class="result-ratio"><b>${saved.toFixed(1)}<small>%</small></b><span>${saved >= 0 ? 'space saved' : 'larger than source'}</span><small>${ratio.toFixed(3)}× archive / source</small></div></div><div class="result-footer"><span>${icon('check')} Archive written by the C engine</span><span>${formatBytes(result.archiveBytes)} stored</span><a class="button button-secondary button-small" href="/api/download?id=${encodeURIComponent(result.id)}" download="${escapeHtml(result.archiveName)}">${icon('download')} Download HCSV</a><button class="button button-quiet button-small" data-action="open-details">Explore archive ${icon('arrow')}</button></div></section>`;
  }
  function parseCsv(text) {
    const rows = []; let row = [], field = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (char === '"') quoted = false;
        else if (char === '\n') throw new Error('Multiline quoted CSV fields are not supported by the C engine.');
        else field += char;
      } else if (char === '"' && field.length === 0) quoted = true;
      else if (char === ',') { row.push(field); field = ''; }
      else if (char === '\n') { row.push(field.replace(/\r$/, '')); if (row.some(cell => cell.length)) rows.push(row); row = []; field = ''; }
      else field += char;
    }
    if (quoted) throw new Error('CSV has an unclosed quoted field.');
    if (field.length || row.length) { row.push(field.replace(/\r$/, '')); if (row.some(cell => cell.length)) rows.push(row); }
    return rows;
  }
  async function acceptCsv(file) {
    if (!/\.csv$/i.test(file.name)) { notify('Choose a .csv file.', 'error'); return; }
    if (file.size > 100 * 1024 * 1024) { notify('Choose a CSV smaller than 100 MB.', 'error'); return; }
    try {
      const text = await file.text();
      if (text.includes('\0')) throw new Error('CSV contains a NUL byte; the C engine does not accept NUL bytes in records.');
      const rows = parseCsv(text);
      if (!rows.length || !rows[0].length) throw new Error('The CSV has no records.');
      const hasHeader = /^(time|timestamp|time_in_seconds)$/.test(rows[0][0] || '');
      const headers = hasHeader ? rows[0] : rows[0].map((_, i) => `Column ${i + 1}`);
      const records = rows.slice(hasHeader ? 1 : 0);
      if (!records.length) throw new Error('The CSV has a header but no data rows.');
      const sourceLines = text.split(/\r?\n/);
      if (sourceLines.slice(0, -1).some(line => !line.length)) throw new Error('CSV contains a blank line. Each non-header line must be a data record.');
      let prev = null;
      for (let i = 0; i < records.length; i++) {
        const sourceLine = sourceLines[i + (hasHeader ? 1 : 0)] || '';
        if (/^\s*"/.test(sourceLine)) throw new Error(`Timestamp on row ${i + (hasHeader ? 2 : 1)} is quoted. The C engine requires an unquoted integer timestamp.`);
        if (records[i].length < 2 || !records[i].slice(1).some(value => value.length)) throw new Error(`Row ${i + (hasHeader ? 2 : 1)} needs a non-empty value after its timestamp.`);
        if (!/^\s*[+-]?\d+\s*$/.test(records[i][0] || '')) throw new Error(`Row ${i + (hasHeader ? 2 : 1)} needs an integer timestamp in its first column.`);
        const value = BigInt(records[i][0].trim());
        if (value < -(2n ** 63n) || value > 2n ** 63n - 1n) throw new Error(`Timestamp on row ${i + 1} is outside the supported 64-bit range.`);
        if (prev !== null && value < prev) throw new Error(`Timestamps are not sorted at row ${i + (hasHeader ? 2 : 1)}.`);
        prev = value;
      }
      if (hasHeader && !(sourceLines[0] || '').includes(',')) throw new Error('The optional header must include a timestamp column and at least one value column.');
      state.csv = { name: file.name, headers, rows: records.length, hasHeader, preview: records.slice(0, 6), blockPlan: [] };
      state.csvFile = file; state.csvId = null; state.latestCompression = null; state.archive = null; state.archiveFile = null; state.archiveId = null; state.archiveBackendId = null; state.trace = null; state.replay = null; state.decodeReplay = null; state.labStage = 'ingest'; state.ingestPosition = 0; state.hashPosition = 0; state.visualPosition = 0; state.encodingBitPosition = 0; state.selectedTreeNode = null; state.treePresentation = false; state.treeOverview = false;
      state.planBusy = true;
      render();
      notify('CSV preview is ready. Uploading it to the local engine…');
      state.csv.blockPlan = await buildBlockPlan(file, state.blockRows, hasHeader);
      state.planBusy = false; render();
      const uploaded = await upload(file);
      if (state.csvFile === file) { state.csvId = uploaded.id; render(); notify('CSV is ready to compress.', 'success'); }
    } catch (error) { state.planBusy = false; notify(error.message || 'Could not read the CSV.', 'error'); }
  }
  async function buildBlockPlan(file, rowsPerBlock, hasHeader) {
    const bytes = new Uint8Array(await file.arrayBuffer()), decoder = new TextDecoder();
    let lineStart = 0, rowNumber = 0, blockCount = 0, first = '', last = '', blockStart = 1, rawBytes = 0, inBlock = 0;
    const firstBlocks = [], pageLimit = 200; let lastBlock = null;
    const finishLine = end => {
      if (end <= lineStart) return;
      if (end - lineStart > 1024 * 1024) throw new Error('A CSV line exceeds the C engine’s 1 MB line limit.');
      const line = bytes.subarray(lineStart, end); lineStart = end;
      if (rowNumber === 0 && hasHeader) { rowNumber++; return; }
      const comma = line.indexOf(44); if (comma < 0 || comma >= 64) throw new Error('The timestamp field must be followed by a comma and contain fewer than 64 bytes.');
      const time = decoder.decode(line.subarray(0, comma)).trim();
      rowNumber++; if (!inBlock) { first = time; blockStart = rowNumber - (hasHeader ? 1 : 0); rawBytes = 0; }
      last = time; rawBytes += line.length; inBlock++;
      if (inBlock === rowsPerBlock) finishBlock();
    };
    function finishBlock() {
      const item = { number: ++blockCount, firstRow: blockStart, lastRow: blockStart + inBlock - 1, rows: inBlock, first, last, rawBytes };
      if (firstBlocks.length < pageLimit) firstBlocks.push(item); lastBlock = item; inBlock = 0; rawBytes = 0;
    }
    for (let i = 0; i < bytes.length; i++) if (bytes[i] === 10) finishLine(i + 1);
    if (lineStart < bytes.length) finishLine(bytes.length);
    if (inBlock) finishBlock();
    return { count: blockCount, first: firstBlocks, last: lastBlock, cached: firstBlocks.length };
  }
  function renderBlockPlan(data) {
    const plan = data.blockPlan; if (state.planBusy) return `<section class="panel block-plan"><div class="panel-head">${sectionTitle('02 · Block formation', 'Scanning row boundaries…')}</div><div class="plan-loading">Reading the selected CSV line offsets and timestamps.</div></section>`;
    if (!plan) return '';
    const pageSize = 20, pages = Math.max(1, Math.ceil(Math.min(plan.cached, 200) / pageSize)), page = Math.max(0, Math.min(pages - 1, state.blockPlanPage));
    const items = plan.first.slice(page * pageSize, (page + 1) * pageSize);
    if (pages > 1 && page === pages - 1 && plan.last && plan.last.number > 200 && !items.some(item => item.number === plan.last.number)) items.push(plan.last);
    return `<section class="panel block-plan"><div class="panel-head">${sectionTitle('02 · Block formation', `${formatNumber(data.rows)} rows → ${formatNumber(plan.count)} independent block(s)`, `<span class="lab-tag">${state.blockRows.toLocaleString()} ROWS / BLOCK</span>`)}</div><div class="plan-explain">The compressor groups consecutive data records. Each block stores its first and last timestamp and its raw byte length; the final block can be shorter.</div><div class="table-wrap plan-table"><table><thead><tr><th>BLOCK</th><th>ROW RANGE</th><th>ROWS</th><th>FIRST TIME</th><th>LAST TIME</th><th>RAW BYTES</th><th></th></tr></thead><tbody>${items.map(item => `<tr class="${state.selectedPlanBlock === item.number - 1 ? 'selected-plan' : ''}"><td>${String(item.number).padStart(3, '0')}</td><td>${formatNumber(item.firstRow)}–${formatNumber(item.lastRow)}</td><td>${item.rows}</td><td>${escapeHtml(item.first)}</td><td>${escapeHtml(item.last)}</td><td>${formatBytes(item.rawBytes)}</td><td><button class="text-button" data-action="plan-block" data-block="${item.number - 1}">Select</button></td></tr>`).join('')}</tbody></table></div><div class="plan-footer"><span>${plan.count > 200 ? `Showing a bounded preview; ${formatNumber(plan.count)} blocks total. The archive explorer lists the complete index.` : `All ${formatNumber(plan.count)} block boundaries shown.`}</span><div><button class="icon-button" data-action="plan-prev" ${page <= 0 ? 'disabled' : ''}>←</button><span>Page ${page + 1} / ${pages}</span><button class="icon-button" data-action="plan-next" ${page >= pages - 1 ? 'disabled' : ''}>→</button></div></div></section>`;
  }
  async function updateBlockPlan(event) {
    const value = Number(event.target.value);
    if (!Number.isInteger(value) || value < 1 || value > 1000000 || !state.csvFile) return;
    state.blockRows = value; state.planBusy = true; state.blockPlanPage = 0; render();
    try { state.csv.blockPlan = await buildBlockPlan(state.csvFile, value, state.csv.hasHeader); }
    catch (error) { notify(error.message, 'error'); }
    finally { state.planBusy = false; render(); }
  }
  function clearCsv() { state.csv = null; state.csvFile = null; state.csvId = null; state.latestCompression = null; render(); }
  async function runCompression(event) {
    event.preventDefault();
    if (!state.csvId || !state.engineReady) return;
    const form = new FormData(event.currentTarget); const rowsPerBlock = Number(form.get('rowsPerBlock'));
    if (!Number.isInteger(rowsPerBlock) || rowsPerBlock < 1 || rowsPerBlock > 1000000) { notify('Rows per block must be from 1 to 1,000,000.', 'error'); return; }
    state.blockRows = rowsPerBlock; localStorage.setItem('hufflab-block-rows', String(rowsPerBlock));
    const submit = $('button[type="submit"]', event.currentTarget); submit.disabled = true; submit.innerHTML = `${icon('refresh')} Compressing…`;
    const started = performance.now();
    try {
      const result = await api('/api/compress', { fileId: state.csvId, rowsPerBlock });
      const elapsedMs = Math.round(performance.now() - started);
      const outcome = { ...result, elapsedMs, name: state.csvFile.name, archiveName: result.file.name, id: result.file.id, rows: Number(result.rows), blocks: Number(result.blocks) };
      state.latestCompression = outcome; state.archiveId = result.file.id; state.query = null; state.decodeReplay = null;
      state.archive = await readArchive(state.csvFile.name.replace(/\.csv$/i, '.hcsv'), await (await fetch(`/api/download?id=${encodeURIComponent(result.file.id)}`)).arrayBuffer(), result.file.bytes);
      state.archive.infoText = summarizeInfo(result.info); state.archive.engineValidated = true;
      state.archiveFile = null; state.archiveId = result.file.id;
      state.archiveBackendId = result.file.id;
      state.trace = null; state.replay = null; state.decodeReplay = null; state.labStage = 'ingest'; state.hashPosition = 0; state.visualPosition = 0; state.encodingBitPosition = 0; state.selectedTreeNode = null; state.treePresentation = false; state.treeOverview = false; state.treeZoom = 1; state.treeCenterX = .5; state.treeCenterY = .5;
      addActivity('Compressed', state.csvFile.name, 'Archive created', { originalBytes: result.originalBytes, archiveBytes: result.archiveBytes, rows: result.rows, blocks: result.blocks, elapsedMs });
      render(); notify('Compression completed with the C engine.', 'success');
    } catch (error) { notify(error.message, 'error'); submit.disabled = false; submit.innerHTML = `${icon('compress')} Compress with C engine ${icon('arrow')}`; }
  }
  async function compressForVisualizer() {
    if (!state.csvId || !state.engineReady) return;
    const requestedBlock = Number($('#traceBlockNumber')?.value || 1);
    if (!Number.isInteger(requestedBlock) || requestedBlock < 1 || requestedBlock > (state.csv?.blockPlan?.count || 1)) { notify(`Choose a block from 1 to ${state.csv?.blockPlan?.count || 1}.`, 'error'); return; }
    state.selectedPlanBlock = requestedBlock - 1;
    const previous = state.latestCompression;
    const form = document.createElement('form');
    const rows = document.createElement('input'); rows.name = 'rowsPerBlock'; rows.value = String(state.blockRows); form.append(rows);
    const submit = document.createElement('button'); submit.type = 'submit'; form.append(submit);
    await runCompression({ preventDefault() {}, currentTarget: form });
    if (state.latestCompression !== previous) { setPage('visualizer'); await loadTrace(); }
  }
  function renderDecompress() {
    const archive = state.archive;
    if (!archive) return `${pageHeader('RESTORE AN ARCHIVE', 'Decompression lab', 'Inspect an HCSV archive, choose blocks, and follow the real encoded bits back into CSV.', button('Choose HCSV archive', 'choose-archive', 'button button-primary'))}<section class="panel">${emptyState('Choose an HCSV archive', 'The C engine will inspect the archive. You can then restore the full file or selected blocks.', button('Browse archives', 'choose-archive', 'button button-primary'))}</section>`;
    const d = state.decLab, stages = ['Inspect archive', 'Select blocks', 'Read block header', 'Rebuild Huffman tree', 'Read encoded bits', 'Decode symbols', 'Verify integrity', 'Rebuild and export'];
    const selected = d.mode === 'all' ? archive.blocks.length : d.selected.size;
    const estimate = archive.headerLength + (d.mode === 'all' ? archive.rawOffsets.at(-1) : [...d.selected].reduce((sum, i) => sum + (archive.blocks[i]?.raw || 0), 0));
    const current = d.prepared.get(d.block), replay = current?.replay;
    const stageContent = d.stage === 0 ? renderDecInspection(archive) : d.stage === 1 ? renderDecSelection(archive) : d.stage === 2 ? renderDecHeader(archive, d.block) : d.stage === 3 ? renderDecTree(replay, d) : d.stage === 4 || d.stage === 5 ? renderDecBits(archive, replay, d) : d.stage === 6 ? renderDecIntegrity(archive, current, d) : renderDecExport(archive, d);
    return `${pageHeader('RESTORE AN ARCHIVE', 'Decompression lab', 'Choose blocks and follow the actual HCSV bitstream through its Huffman tree, one decoded byte at a time.', button('Choose another archive', 'choose-archive', 'button button-secondary'))}
      <section class="dec-summary panel"><div><small>ARCHIVE</small><b>${escapeHtml(archive.name)}</b></div><div><small>ARCHIVE SIZE</small><b>${formatBytes(archive.size)}</b></div><div><small>ORIGINAL DATA</small><b>${formatBytes(archive.headerLength + archive.rawOffsets.at(-1))}</b></div><div><small>INDEXED BLOCKS</small><b>${formatNumber(archive.blockCount)}</b></div><div class="dec-engine ${archive.engineValidated ? 'ok' : 'bad'}"><i></i>${archive.engineValidated ? 'C engine inspected' : escapeHtml(archive.engineError || 'Engine inspection required')}</div></section>
      <nav class="dec-stages" aria-label="Decompression stages">${stages.map((name, i) => `<button data-action="dec-stage" data-stage="${i}" class="${i === d.stage ? 'active' : ''} ${i < d.stage ? 'done' : ''}"><i>${i < d.stage ? '✓' : String(i + 1).padStart(2, '0')}</i><span>${name}</span></button>`).join('')}</nav>
      <section class="dec-work panel"><header class="dec-work-head"><div><small>STAGE ${String(d.stage + 1).padStart(2, '0')} / 08</small><h2>${stages[d.stage]}</h2><p>${decStageCopy(d.stage)}</p></div>${archive.headerLength ? `<div class="dec-csv-header"><small>CSV HEADER</small><code>${escapeHtml(archive.header.trimEnd() || '(empty header)')}</code></div>` : ''}</header>
      ${d.error ? `<div class="dec-error">${escapeHtml(d.error)}</div>` : ''}${stageContent}
      <footer class="dec-controls"><button class="button button-secondary" data-action="dec-prev" ${d.stage === 0 ? 'disabled' : ''}>← Previous</button><div class="dec-player"><button class="button button-primary" data-action="dec-play">${d.timer ? 'Pause' : 'Play'}</button><button class="button button-secondary" data-action="dec-step">Step</button><button class="button button-secondary" data-action="dec-next">Next →</button><label>Speed<select data-action="dec-speed"><option value="step" ${d.speed === 'step' ? 'selected' : ''}>Step</option><option value="normal" ${d.speed === 'normal' ? 'selected' : ''}>Normal</option><option value="fast" ${d.speed === 'fast' ? 'selected' : ''}>Fast</option></select></label></div><input id="decTimeline" aria-label="Decompression timeline" type="range" min="0" max="7" value="${d.stage}"><span>${d.stage + 1} / 8</span></footer></section>`;
  }
  const decStageCopy = stage => ['The C engine checks the archive structure and reports its stored metadata.', 'Choose the full CSV or any combination of blocks. Selected blocks remain ordered by their original index.', 'Read the stored raw length, encoded bit count, tree size, checksum, and index offset.', 'The serialized preorder tree is consumed into internal nodes and byte leaves.', 'The payload is read most-significant bit first. Only the recorded bit count is used; padding is checked separately.', 'Each bit follows its actual 0/1 branch. A leaf emits a byte and returns the decoder to the root.', 'Compare decoded length and FNV-1a checksum; the C engine validates each requested block and padding.', 'Reassemble the chosen bytes with the CSV header and download the complete or clearly labelled partial result.'][stage];
  function decChosen(archive) { const d = state.decLab; return (d.mode === 'all' ? Array.from({ length: archive.blockCount }, (_, i) => i) : [...d.selected]).sort((a, b) => a - b); }
  function decBlockSelector(archive, d) { return `<label class="dec-block-select">Inspect block <select id="decBlock">${decChosen(archive).map(i => `<option value="${i + 1}" ${i === d.block ? 'selected' : ''}>${i + 1} · ${escapeHtml(archive.blocks[i].first)}–${escapeHtml(archive.blocks[i].last)}</option>`).join('') || '<option value="">No blocks selected</option>'}</select></label>`; }
  function renderDecInspection(a) {
    const guessed = a.name.replace(/\.hcsv$/i, '.csv');
    return `<div class="dec-inspection"><div class="dec-meta-grid"><div><small>CSV FILE NAME</small><b>${escapeHtml(guessed)}</b><span>Inferred from the archive filename; HCSV v1 does not store a source filename.</span></div><div><small>ORIGINAL CSV SIZE</small><b>${formatBytes(a.headerLength + a.rawOffsets.at(-1))}</b></div><div><small>ROW COUNT</small><b>${formatNumber(a.rows)}</b></div><div><small>BLOCK COUNT</small><b>${formatNumber(a.blockCount)}</b></div></div><h3>Indexed blocks</h3><div class="dec-table-wrap"><table class="dec-table"><thead><tr><th>Block</th><th>First timestamp</th><th>Last timestamp</th><th>Stored size</th><th>Raw size</th><th>File offset</th></tr></thead><tbody>${a.blocks.slice(0, 120).map(b => `<tr><td>${b.number}</td><td>${escapeHtml(b.first)}</td><td>${escapeHtml(b.last)}</td><td>${formatBytes(b.size)}</td><td>${formatBytes(b.raw)}</td><td>${formatNumber(b.offset)}</td></tr>`).join('')}</tbody></table></div>${a.blockCount > 120 ? `<p class="field-note">Showing first 120 of ${formatNumber(a.blockCount)} blocks. The complete index remains available in Archive explorer.</p>` : ''}<p class="field-note">${escapeHtml(a.header.trimEnd() || 'No CSV header stored.')}</p></div>`;
  }
  function renderDecSelection(a) {
    const d = state.decLab, pageSize = 50, pages = Math.max(1, Math.ceil(a.blockCount / pageSize)); d.page = Math.max(0, Math.min(d.page || 0, pages - 1));
    const items = a.blocks.slice(d.page * pageSize, Math.min(a.blockCount, (d.page + 1) * pageSize));
    const ids = decChosen(a), estimate = a.headerLength + ids.reduce((s, i) => s + a.blocks[i].raw, 0);
    return `<div class="dec-mode-row"><label><input type="radio" name="decMode" data-action="dec-mode" value="all" ${d.mode === 'all' ? 'checked' : ''}> Entire archive</label><label><input type="radio" name="decMode" data-action="dec-mode" value="selected" ${d.mode === 'selected' ? 'checked' : ''}> Selected blocks</label><button class="button button-secondary button-small" data-action="dec-select-page">Select visible</button><button class="button button-secondary button-small" data-action="dec-clear">Clear selection</button></div><div class="dec-selection-stats"><b>${formatNumber(ids.length)} blocks selected</b><span>Estimated CSV output: ${formatBytes(estimate)}${d.mode === 'selected' ? ' including header' : ''}</span></div><div class="dec-table-wrap"><table class="dec-table"><thead><tr><th>Use</th><th>Block</th><th>First timestamp</th><th>Last timestamp</th><th>Stored size</th><th>Raw size</th><th>File offset</th></tr></thead><tbody>${items.map(b => `<tr><td><input type="checkbox" data-action="dec-toggle" data-block="${b.number - 1}" ${d.mode === 'all' || d.selected.has(b.number - 1) ? 'checked' : ''} ${d.mode === 'all' ? 'disabled' : ''}></td><td>${b.number}</td><td>${escapeHtml(b.first)}</td><td>${escapeHtml(b.last)}</td><td>${formatBytes(b.size)}</td><td>${formatBytes(b.raw)}</td><td>${formatNumber(b.offset)}</td></tr>`).join('')}</tbody></table></div><div class="dec-page"><button class="button button-secondary button-small" data-action="dec-page" data-delta="-1" ${d.page === 0 ? 'disabled' : ''}>Previous 50</button><span>Page ${d.page + 1} of ${pages}</span><button class="button button-secondary button-small" data-action="dec-page" data-delta="1" ${d.page + 1 >= pages ? 'disabled' : ''}>Next 50</button></div>`;
  }
  function renderDecHeader(a, index) {
    const b = a.blocks[index]; if (!b) return '<p>Select one or more blocks first.</p>';
    const v = new DataView(a.bytes.buffer, a.bytes.byteOffset, a.bytes.byteLength), p = b.offset;
    return `${decBlockSelector(a, state.decLab)}<div class="dec-header-grid">${[['Block', b.number], ['Index file offset', b.offset], ['Stored bytes', b.size], ['Original raw bytes', b.raw], ['First timestamp', b.first], ['Last timestamp', b.last], ['Serialized tree bytes', b.treeBytes], ['Encoded bits', b.bits], ['Stored FNV-1a', `0x${v.getUint32(p + 18, true).toString(16).padStart(8, '0')}`]].map(([k, value]) => `<div><small>${k}</small><b>${escapeHtml(value)}</b></div>`).join('')}</div><p class="field-note">The block payload begins at byte ${b.offset + 22 + b.treeBytes}; its packed size is ${Math.ceil(b.bits / 8)} bytes.</p>`;
  }
  function renderDecTree(replay, d) {
    if (!replay) return `<div class="dec-prompt">Choose blocks above, then continue to load the serialized tree from the archive.</div>`;
    const nodes = replay.nodes, reveal = Math.max(1, Math.min(nodes.length, d.treeStep || nodes.length)), leaves = [];
    const visit = n => { if (!n.left) leaves.push(n); else { visit(n.left); visit(n.right); } }; visit(replay.root);
    const width = Math.max(640, leaves.length * 64), height = Math.max(250, replay.depth * 78 + 90), pos = new Map();
    leaves.forEach((n, i) => pos.set(n, { x: 35 + (width - 70) * (i + .5) / leaves.length, y: height - 38 }));
    const locate = n => { if (pos.has(n)) return pos.get(n); const l = locate(n.left), r = locate(n.right); const p = { x: (l.x + r.x) / 2, y: Math.min(l.y, r.y) - 70 }; pos.set(n, p); return p; }; locate(replay.root);
    const edges = [], circles = [];
    for (const n of nodes) if (n.id < reveal) { const p = pos.get(n); if (n.left && n.left.id < reveal) { const q = pos.get(n.left); edges.push(`<path d="M${p.x},${p.y + 15} L${q.x},${q.y - 15}"/><text x="${(p.x + q.x) / 2 - 8}" y="${(p.y + q.y) / 2}">0</text>`); } if (n.right && n.right.id < reveal) { const q = pos.get(n.right); edges.push(`<path d="M${p.x},${p.y + 15} L${q.x},${q.y - 15}"/><text x="${(p.x + q.x) / 2 + 3}" y="${(p.y + q.y) / 2}">1</text>`); } circles.push(`<g class="${n.symbol < 0 ? 'internal' : 'leaf'}" transform="translate(${p.x},${p.y})"><circle r="15"/><text y="4">${n.symbol < 0 ? 'Σ' : escapeHtml(symbolName(n.symbol).slice(0, 4))}</text></g>`); }
    const max = replay.nodes.length;
    return `${decBlockSelector(state.archive, d)}<div class="dec-tree-toolbar"><span>${reveal} of ${max} serialized nodes reconstructed</span><button class="button button-secondary button-small" data-action="dec-tree-step">Add next node</button><button class="button button-secondary button-small" data-action="dec-tree-finish">Show full tree</button></div><input id="decTreeRange" class="dec-tree-range" type="range" min="1" max="${max}" value="${reveal}" aria-label="Tree reconstruction progress"><div class="dec-tree-wrap"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Reconstructed Huffman tree">${edges.join('')}${circles.join('')}</svg></div><p class="field-note">The serialized preorder uses 0 for an internal node and 1 followed by a byte for a leaf. Branch labels are the actual decoder choices.</p>`;
  }
  function decCursor(replay, bit) {
    if (!replay) return null;
    const cp = replay.checkpoints[Math.min(replay.checkpoints.length - 1, Math.floor(bit / replay.checkpointEvery))];
    let node = findDecodeNode(replay.root, cp.nodeId), emitted = cp.emitted, recent = cp.recent.slice(), hash = cp.hash;
    if (replay.root.symbol >= 0) { const count = Math.min(bit, replay.bitCount); emitted = count; recent = Array(Math.min(48, count)).fill(replay.root.symbol); hash = replay.hashAt[0]; }
    else for (let i = cp.bit; i < bit; i++) { const v = replay.payload[i >> 3] >> (7 - (i & 7)) & 1; node = v ? node.right : node.left; if (!node) throw new Error('Invalid Huffman edge in encoded payload.'); if (node.symbol >= 0) { emitted++; recent.push(node.symbol); if (recent.length > 48) recent.shift(); hash = Math.imul((hash ^ node.symbol) >>> 0, 16777619) >>> 0; node = replay.root; } }
    return { node, emitted, recent, hash };
  }
  function findDecodeNode(root, id) { const stack = [root]; while (stack.length) { const n = stack.pop(); if (n.id === id) return n; if (n.right) stack.push(n.right); if (n.left) stack.push(n.left); } return root; }
  function renderDecBits(a, replay, d) {
    if (!replay) return '<div class="dec-prompt">The selected block’s C trace and integrity checks run when this stage is opened.</div>';
    const max = replay.bitCount, bitPos = Math.min(max, d.bit || 0), cursor = decCursor(replay, bitPos), bit = bitPos < max ? (replay.payload[bitPos >> 3] >> (7 - (bitPos & 7))) & 1 : null, next = bit === null || replay.root.symbol >= 0 ? cursor.node : (bit ? cursor.node.right : cursor.node.left), b = a.blocks[d.block];
    const lit = byte => byte >= 32 && byte <= 126 ? `'${escapeHtml(String.fromCharCode(byte))}'` : byte === 10 ? 'LF' : byte === 13 ? 'CR' : byte === 9 ? 'TAB' : `0x${byte.toString(16).padStart(2, '0')}`;
    const recent = cursor.recent.map((x, i) => `<button data-action="dec-symbol" data-symbol="${x}" title="Inspect byte ${x}">${lit(x)}</button>`).join('');
    return `${decBlockSelector(a, d)}<div class="dec-live-stats"><div><small>BIT POSITION</small><b>${formatNumber(bitPos)} / ${formatNumber(max)}</b></div><div><small>CURRENT BIT</small><b>${bit === null ? 'END' : bit}</b></div><div><small>CURRENT NODE</small><b>${next ? (next.symbol < 0 ? `internal node ${next.id}` : `leaf ${lit(next.symbol)}`) : '—'}</b></div><div><small>OUTPUT</small><b>${formatNumber(cursor.emitted)} / ${formatNumber(b.raw)} bytes</b></div><div><small>REMAINING BITS</small><b>${formatNumber(max - bitPos)}</b></div></div><div class="dec-bit-visual"><div class="dec-path-tree">${renderDecMiniTree(replay, cursor.node, next, d.symbol)}</div><div class="dec-bit-card"><small>READ MSB-FIRST</small><strong>${bit === null ? '✓' : bit}</strong><span>${bit === null ? 'Stream consumed' : `Follow the ${bit === 0 ? 'left (0)' : 'right (1)'} branch`}</span><small>${cursor.node.symbol < 0 && next?.symbol >= 0 ? `Leaf emits ${lit(next.symbol)}; next bit returns to the root.` : cursor.node.symbol >= 0 ? `Single-symbol leaf emits ${lit(cursor.node.symbol)}.` : 'The decoder remains at the reached internal node.'}</small></div></div><div class="dec-bit-controls"><button class="button button-secondary button-small" data-action="dec-bit-prev" ${bitPos === 0 ? 'disabled' : ''}>← Bit</button><button class="button button-secondary button-small" data-action="dec-bit-next" ${bitPos >= max ? 'disabled' : ''}>Bit →</button><button class="button button-secondary button-small" data-action="dec-bit-fast">Next 100 bits</button><input id="decBit" type="range" min="0" max="${max}" value="${bitPos}" aria-label="Encoded bit position"><span>${max - bitPos} bits left</span></div><div class="dec-output-preview"><small>OUTPUT BUFFER · MOST RECENT ${cursor.recent.length} BYTES</small><div>${recent || 'No decoded byte yet.'}</div></div>${d.symbol !== undefined ? `<div class="dec-symbol-card"><b>Byte ${d.symbol}</b><span>Representation: ${lit(d.symbol)}</span><span>Decimal: ${d.symbol}</span><span>Hex: 0x${d.symbol.toString(16).padStart(2, '0')}</span><span>Frequency: ${replay.frequencies[d.symbol]}</span></div>` : ''}<p class="field-note">Only ${formatNumber(max)} recorded bits are read. Unused low bits in the last byte are padding and are checked for zero.</p>`;
  }
  function renderDecMiniTree(r, current, next, selectedSymbol) {
    return `<canvas id="decTreeCanvas" data-current="${current.id}" data-next="${next?.id ?? ''}" data-symbol="${selectedSymbol ?? ''}" data-root="${r.root.id}" aria-label="Reconstructed Huffman tree. Current node highlighted; next branch follows the displayed bit."></canvas>`;
  }
  function drawDecTreeCanvas(canvas) {
    const replay = state.decLab.prepared.get(state.decLab.block)?.replay; if (!replay) return;
    const leaves=[]; let depth=0; const pos=new Map(); const scan=(n,d)=>{depth=Math.max(depth,d);if(!n.left){leaves.push(n);return;}scan(n.left,d+1);scan(n.right,d+1);};scan(replay.root,0);
    const width=Math.min(4096,Math.max(canvas.parentElement.clientWidth,leaves.length*32)), height=Math.min(4096,Math.max(300,(depth+1)*32+30)), sx=width/Math.max(1,leaves.length), sy=(height-40)/Math.max(1,depth+1);
    leaves.forEach((n,i)=>pos.set(n,{x:(i+.5)*sx,y:height-20}));
    const locate=n=>{if(pos.has(n))return pos.get(n);const l=locate(n.left),r=locate(n.right),p={x:(l.x+r.x)/2,y:Math.min(l.y,r.y)-sy};pos.set(n,p);return p;};locate(replay.root);
    canvas.width=width;canvas.height=height;canvas.style.width=`${width}px`;canvas.style.height=`${height}px`;const c=canvas.getContext('2d');c.clearRect(0,0,width,height);c.font='10px monospace';c.textAlign='center';
    const current=Number(canvas.dataset.current),next=canvas.dataset.next===''?-1:Number(canvas.dataset.next),draw=n=>{const p=pos.get(n);for(const [child,bit] of [[n.left,0],[n.right,1]])if(child){const q=pos.get(child),active=n.id===current&&child.id===next;c.strokeStyle=active?'#edc36d':'#58715e';c.lineWidth=active?2.5:1;c.beginPath();c.moveTo(p.x,p.y+11);c.lineTo(q.x,q.y-11);c.stroke();c.fillStyle=active?'#f1cf83':'#9fbea9';c.fillText(String(bit),(p.x+q.x)/2+(bit?5:-5),(p.y+q.y)/2);draw(child);}c.beginPath();c.arc(p.x,p.y,10,0,Math.PI*2);c.fillStyle=n.id===next?'#4d684f':n.id===current?'#745c2a':n.symbol>=0?'#24382d':'#26352b';c.fill();c.strokeStyle=n.symbol>=0?'#76aa88':n.id===current?'#edc36d':'#5a8168';c.stroke();c.fillStyle='#e2eae3';c.fillText(n.symbol>=0?symbolName(n.symbol).slice(0,3):'●',p.x,p.y+3);};draw(replay.root);
  }
  function renderDecIntegrity(a, item, d) {
    if (!item) return '<div class="dec-prompt">Select a block and complete its bitstream to show integrity results.</div>';
    const checks = item.checks;
    return `${decBlockSelector(a, d)}<div class="dec-check-list">${[['C engine block decode + checksum', checks.c], ['Decoded raw length', checks.length], ['FNV-1a checksum', checks.checksum], ['Zero padding bits', checks.padding], ['Serialized tree and encoded bits', checks.tree]].map(([name, pass]) => `<div class="${pass ? 'pass' : 'fail'}"><b>${pass ? '✓' : '×'}</b><span>${name}</span><strong>${pass ? 'Passed' : 'Failed'}</strong></div>`).join('')}</div><div class="dec-checksum-values"><span>Computed <code>0x${item.checksum.toString(16).padStart(8, '0')}</code></span><span>Stored <code>0x${item.storedChecksum.toString(16).padStart(8, '0')}</code></span><span>Decoded ${formatNumber(item.raw.length)} / ${formatNumber(a.blocks[d.block].raw)} bytes</span></div>`;
  }
  function renderDecExport(a, d) {
    const out = d.output, ids = decChosen(a);
    return `<div class="dec-export-summary"><div><small>MODE</small><b>${out?.partial ? 'Partial CSV · selected blocks' : 'Complete CSV archive'}</b></div><div><small>BLOCKS</small><b>${formatNumber(out?.blocks ?? ids.length)}</b></div><div><small>OUTPUT SIZE</small><b>${formatBytes(out?.bytesLength || a.headerLength + ids.reduce((s, i) => s + a.blocks[i].raw, 0))}</b></div><div><small>STATUS</small><b class="${out?.verified ? 'checksum-ok' : ''}">${out?.verified ? 'Integrity checks passed' : 'Not reconstructed yet'}</b></div></div>${out?.verified ? `<div class="dec-success"><b>${out.partial ? 'Partial CSV is ready' : 'CSV restored'}</b><span>${escapeHtml(out.name)} · ${formatBytes(out.bytesLength)}${out.match === null ? '' : out.match ? ' · matches indexed bytes' : ''}</span><button class="button button-primary" data-action="dec-download">Download ${out.partial ? 'partial CSV' : 'restored CSV'}</button></div>` : `<p class="field-note">${d.mode === 'selected' ? 'Only checked blocks are decoded. The CSV header is included once, followed by selected blocks in archive order.' : 'The C engine decompresses the complete archive and verifies every block. Decoded bytes are then compared against the indexed reconstruction.'}</p><button class="button button-primary" data-action="dec-export" ${!state.engineReady ? 'disabled' : ''}>${d.mode === 'selected' ? 'Decode selected blocks' : 'Restore complete archive'}</button>`}${out?.originalMatch !== null && out?.originalMatch !== undefined ? `<p class="dec-compare ${out.originalMatch ? 'pass' : 'fail'}">${out.originalMatch ? 'Byte-for-byte comparison with the supplied original passed.' : 'The restored output differs from the supplied original.'}</p>` : '<label class="dec-original">Optional original CSV for byte comparison<input type="file" id="decOriginal" accept=".csv,text/csv"></label>'}`;
  }
  async function decTreeFromArchive(a, i) {
    const b = a.blocks[i], view = new DataView(a.bytes.buffer, a.bytes.byteOffset, a.bytes.byteLength), at = b.offset, tree = a.bytes.slice(at + 22, at + 22 + b.treeBytes), payload = a.bytes.slice(at + 22 + b.treeBytes, at + b.size), root = parseHuffmanTree(tree), nodes = [];
    let depth = 0; const visit = (n, dep = 0) => { nodes[n.id] = n; depth = Math.max(depth, dep); if (n.left) { visit(n.left, dep + 1); visit(n.right, dep + 1); } }; visit(root);
    const bitCount = b.bits, raw = new Uint8Array(b.raw), storedChecksum = view.getUint32(at + 18, true), pad = bitCount % 8 ? 8 - bitCount % 8 : 0, padding = !pad || (payload.at(-1) & ((1 << pad) - 1)) === 0;
    if (!padding) throw new Error(`Block ${i + 1}: non-zero Huffman padding bits.`);
    const checkpoints = [], checkpointEvery = 65536, frequencies = new Uint32Array(256);
    let node = root, emitted = 0, recent = [], recentStart = 0, hash = 2166136261;
    const recentSnapshot = () => recent.length < 48 ? recent.slice() : recent.slice(recentStart).concat(recent.slice(0, recentStart));
    checkpoints.push({ bit: 0, nodeId: node.id, emitted, recent: [], hash });
    if (root.symbol >= 0) { if (bitCount !== b.raw) throw new Error(`Block ${i + 1}: single-symbol bit count is invalid.`); raw.fill(root.symbol); emitted = raw.length; frequencies[root.symbol] = emitted; }
    else for (let p = 0; p < bitCount; p++) {
      const v = (payload[p >> 3] >> (7 - (p & 7))) & 1; node = v ? node.right : node.left; if (!node) throw new Error(`Block ${i + 1}: invalid edge at bit ${p}.`);
      if (node.symbol >= 0) { if (emitted >= raw.length) throw new Error(`Block ${i + 1}: encoded stream produces too many bytes.`); raw[emitted++] = node.symbol; frequencies[node.symbol]++; if (recent.length < 48) recent.push(node.symbol); else { recent[recentStart] = node.symbol; recentStart = (recentStart + 1) % 48; } hash = Math.imul((hash ^ node.symbol) >>> 0, 16777619) >>> 0; node = root; }
      if ((p + 1) % checkpointEvery === 0) checkpoints.push({ bit: p + 1, nodeId: node.id, emitted, recent: recentSnapshot(), hash });
      if ((p + 1) % 1048576 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    }
    if (node !== root || emitted !== raw.length) throw new Error(`Block ${i + 1}: stream did not reconstruct the expected raw byte count.`);
    if (checkpoints.at(-1).bit !== bitCount) checkpoints.push({ bit: bitCount, nodeId: node.id, emitted, recent: recentSnapshot(), hash });
    const checksum = fnv1a(raw), treeOK = tree.length === b.treeBytes && (root.symbol >= 0 ? bitCount === b.raw : emitted === b.raw);
    return { root, nodes, depth, payload, bitCount, raw, checksum, storedChecksum, frequencies, checkpoints, checkpointEvery, hashAt: [], checks: { length: raw.length === b.raw, checksum: checksum === storedChecksum, padding, tree: treeOK } };
  }
  async function prepareDecBlock(index) {
    const d = state.decLab, a = state.archive; if (!a || !state.archiveId || index < 0 || index >= a.blockCount || d.prepared.has(index)) return;
    for (const key of d.prepared.keys()) if (key !== index) d.prepared.delete(key);
    const trace = await api('/api/trace', { fileId: state.archiveId, blockNumber: index + 1 });
    const replay = await decTreeFromArchive(a, index); const item = { replay, raw: replay.raw, checksum: replay.checksum, storedChecksum: replay.storedChecksum, checks: { ...replay.checks, c: true } };
    if (!item.checks.length || !item.checks.checksum || !item.checks.padding || !item.checks.tree) throw new Error(`Block ${index + 1} failed an integrity check.`);
    item.trace = trace.trace; d.prepared.set(index, item);
  }
  async function decNavigate(stage) {
    const d = state.decLab, a = state.archive; pauseDec(); d.error = ''; d.stage = Math.max(0, Math.min(7, stage));
    if (d.stage >= 2) { const ids = decChosen(a); if (!ids.length) { d.stage = 1; d.error = 'Select at least one block before continuing.'; render(); return; } if (!ids.includes(d.block)) d.block = ids[0]; }
    render();
    if (d.stage >= 3 && !d.prepared.has(d.block)) { d.error = ''; render(); try { await prepareDecBlock(d.block); d.treeStep = d.stage === 3 ? 1 : d.prepared.get(d.block).replay.nodes.length; } catch (e) { d.error = e.message; } render(); }
  }
  function pauseDec() { const d = state.decLab; clearInterval(d.timer); d.timer = null; }
  function stepDec(delta) { const d = state.decLab; if (d.stage === 3 && d.prepared.has(d.block)) { d.treeStep = Math.max(1, Math.min(d.prepared.get(d.block).replay.nodes.length, d.treeStep + delta)); render(); } else if (d.stage >= 4 && d.prepared.has(d.block)) { d.bit = Math.max(0, Math.min(d.prepared.get(d.block).replay.bitCount, d.bit + delta)); render(); } else decNavigate(d.stage + delta); }
  function playDec() { const d = state.decLab; if (d.speed === 'step') { stepDec(1); return; } if (d.timer) { pauseDec(); render(); return; } const delay = d.speed === 'fast' ? 60 : 350; d.timer = setInterval(() => { if (d.stage === 3) { const r = d.prepared.get(d.block)?.replay; if (!r || d.treeStep >= r.nodes.length) { pauseDec(); render(); return; } d.treeStep++; } else if (d.stage >= 4 && d.prepared.has(d.block)) { const r = d.prepared.get(d.block).replay, jump = d.speed === 'fast' ? 16 : 1; if (d.bit >= r.bitCount) { pauseDec(); render(); return; } d.bit = Math.min(r.bitCount, d.bit + jump); } else { if (d.stage >= 7) { pauseDec(); render(); return; } d.stage++; if(d.stage>=3&&!d.prepared.has(d.block)){pauseDec();decNavigate(d.stage);return;} } render(); }, delay); render(); }
  async function exportDec() {
    const original = $('#decOriginal')?.files?.[0], d = state.decLab, a = state.archive, ids = decChosen(a); d.error = ''; d.output = null; render();
    try {
      if (!ids.length) throw new Error('Select at least one block.');
      if (d.mode === 'all') {
        const result = await api('/api/decompress', { fileId: state.archiveId }), response = await fetch(`/api/download?id=${encodeURIComponent(result.file.id)}`);
        const parts = async function* () { yield a.bytes.subarray(21, 21 + a.headerLength); for (const i of ids) { await prepareDecBlock(i); const raw = d.prepared.get(i).raw; yield raw; d.prepared.clear(); } };
        const match = await compareReaderToParts(response.body.getReader(), parts()); if (!match) throw new Error('Complete output differs from the indexed block reconstruction.');
        d.output = { id: result.file.id, name: result.file.name, bytesLength: result.file.bytes, blocks: ids.length, partial: false, verified: true, match };
      } else {
        const size = a.headerLength + ids.reduce((sum, i) => sum + a.blocks[i].raw, 0), bytes = new Uint8Array(size); bytes.set(a.bytes.subarray(21, 21 + a.headerLength)); let offset = a.headerLength;
        for (const i of ids) { await prepareDecBlock(i); const raw = d.prepared.get(i).raw; bytes.set(raw, offset); offset += raw.length; d.prepared.clear(); }
        d.output = { name: a.name.replace(/\.hcsv$/i, '_partial.csv'), blob: new Blob([bytes], { type: 'text/csv;charset=utf-8' }), bytesLength: bytes.length, blocks: ids.length, partial: true, verified: true, match: null };
      }
      if (original && d.output && !d.output.partial) { const originalResponse = await fetch(`/api/download?id=${encodeURIComponent(d.output.id)}`); d.output.originalMatch = await compareReaders(original.stream().getReader(), originalResponse.body.getReader()); }
      d.stage = 7; render();
    } catch (error) { d.error = error.message; render(); }
  }
  async function compareReaders(left, right) { let a = await left.read(), b = await right.read(), ai = 0, bi = 0; while (!a.done && !b.done) { const count = Math.min(a.value.length - ai, b.value.length - bi); for (let i = 0; i < count; i++) if (a.value[ai + i] !== b.value[bi + i]) return false; ai += count; bi += count; if (ai === a.value.length) { a = await left.read(); ai = 0; } if (bi === b.value.length) { b = await right.read(); bi = 0; } } return a.done && b.done; }
  async function compareReaderToParts(reader, parts) { let source = await reader.read(), at = 0; for await (const part of parts) { let p = 0; while (p < part.length) { if (source.done) return false; const size = Math.min(part.length - p, source.value.length - at); for (let i = 0; i < size; i++) if (part[p + i] !== source.value[at + i]) return false; p += size; at += size; if (at === source.value.length) { source = await reader.read(); at = 0; } } } return source.done; }
  function downloadDec() { const o = state.decLab.output; if (!o) return; if (o.id) { downloadFile(o.id, o.name); return; } const url = URL.createObjectURL(o.blob), a = document.createElement('a'); a.href = url; a.download = o.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
  function archiveSummary(archive) {
    return `<div class="archive-file-summary"><span class="filetype-badge">HCSV · V1</span><h3>${escapeHtml(archive.name)}</h3><span>${formatBytes(archive.size)} on disk</span></div><div class="archive-mini-stats"><div><small>RECORDS</small><b>${formatNumber(archive.rows)}</b></div><div><small>BLOCKS</small><b>${formatNumber(archive.blockCount)}</b></div><div><small>TIME RANGE</small><b>${archive.blocks.length ? `${escapeHtml(archive.blocks[0].first)} → ${escapeHtml(archive.blocks.at(-1).last)}` : 'Empty'}</b></div></div>`;
  }
  async function decompressArchive() {
    if (!state.archiveId || !state.engineReady) return;
    const started = performance.now();
    try {
      const result = await api('/api/decompress', { fileId: state.archiveId });
      state.lastDecompressed = { id: result.file.id, name: result.file.name, bytes: result.file.bytes, elapsedMs: Math.round(performance.now() - started) };
      addActivity('Decompressed', result.file.name, 'Block checksums verified', { archiveBytes: state.archive?.size, bytes: result.file.bytes });
      render(); notify('Archive restored and block checksums passed.', 'success');
      downloadFile(result.file.id, result.file.name);
    } catch (error) { notify(error.message, 'error'); }
  }
  async function verifyArchive(event) {
    event.preventDefault();
    const file = $('#originalInput').files?.[0];
    if (!file || !state.archiveId || !state.engineReady) { notify('Choose the original CSV and an archive first.', 'error'); return; }
    const output = $('#verifyResult'); output.textContent = 'Decompressing and comparing…';
    try {
      const result = await api('/api/decompress', { fileId: state.archiveId });
      const restoredResponse = await fetch(`/api/download?id=${encodeURIComponent(result.file.id)}`);
      const [original, restored] = await Promise.all([file.arrayBuffer(), restoredResponse.arrayBuffer()]);
      const a = new Uint8Array(original), b = new Uint8Array(restored);
      const same = a.length === b.length && a.every((byte, index) => byte === b[index]);
      state.verifyText = same ? `Exact byte comparison passed: both files contain ${formatNumber(a.length)} bytes. The decompressor also validated each block checksum.` : `The restored file differs. Original: ${formatBytes(a.length)}; restored: ${formatBytes(b.length)}.`;
      output.textContent = state.verifyText; output.classList.toggle('verify-pass', same); output.classList.toggle('verify-fail', !same);
      addActivity('Verified', state.archive.name, same ? 'Byte comparison matched' : 'Byte comparison differed', { bytes: b.length });
    } catch (error) { output.textContent = error.message; output.classList.add('verify-fail'); }
  }
  async function loadDecodeReplay() {
    if (!state.archiveId || !state.engineReady) return;
    const blockNumber = Number($('#decodeBlockSelect').value); const blockIndex = blockNumber - 1, buttonEl = $('[data-action="load-decode"]');
    if (!Number.isInteger(blockNumber) || blockNumber < 1 || blockNumber > state.archive.blockCount) { notify(`Choose a block from 1 to ${state.archive.blockCount}.`, 'error'); return; }
    buttonEl.disabled = true; buttonEl.textContent = 'Decompressing and verifying…';
    try {
      const rawBlocks = await ensureRawBlocks(); const block = state.archive.blocks[blockIndex], bytes = state.archive.bytes, view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), start = block.offset;
      const treeLength = view.getUint16(start + 16, true), bitCount = Number(view.getBigUint64(start + 8, true)), treeBytes = bytes.slice(start + 22, start + 22 + treeLength), payload = bytes.slice(start + 22 + treeLength, start + block.size), root = parseHuffmanTree(treeBytes);
      const checksum = fnv1a(rawBlocks[blockIndex]), storedChecksum = view.getUint32(start + 18, true);
      if (!equalBytes(decodeBytesFromTree(block.raw, bitCount, payload, root), rawBlocks[blockIndex])) throw new Error('Browser decode differs from the block decoded by C.');
      if (checksum !== storedChecksum) throw new Error('FNV-1a checksum differs from the stored block checksum.');
      state.decodeReplay = { block: blockIndex, root, bitCount, payload, raw: rawBlocks[blockIndex], position: Math.min(bitCount, 128), checksum, verified: true };
      addActivity('Decoded', `${state.archive.name} · block ${blockIndex + 1}`, 'C checksum passed; replay bytes match', { bytes: block.raw }); render();
    } catch (error) { notify(error.message, 'error'); buttonEl.disabled = false; buttonEl.textContent = 'Load verified decode trace'; }
  }
  function parseHuffmanTree(bytes) {
    let pos = 0, nextId = 0;
    function node() {
      if (pos >= bytes.length) throw new Error('Serialized Huffman tree is truncated.');
      const marker = bytes[pos++];
      if (marker === 1) { if (pos >= bytes.length) throw new Error('Serialized Huffman leaf is incomplete.'); return { id: nextId++, symbol: bytes[pos++], left: null, right: null }; }
      if (marker !== 0) throw new Error('Serialized Huffman tree contains an invalid marker.');
      const parent = { id: nextId++, symbol: -1, left: node(), right: node() }; return parent;
    }
    const root = node(); if (pos !== bytes.length) throw new Error('Serialized Huffman tree has extra bytes.'); return root;
  }
  function renderDecodeReplay() {
    const replay = state.decodeReplay; const block = state.archive.blocks[replay.block]; const max = Math.min(replay.bitCount, 4096), position = Math.max(0, Math.min(max, replay.position));
    let node = replay.root; const decoded = [];
    for (let i = 0; i < position; i++) {
      const bit = replay.payload[i >> 3] >> (7 - (i & 7)) & 1;
      if (node.symbol >= 0) { if (bit !== 0) throw new Error('Single-symbol Huffman block contains a one bit.'); decoded.push(node.symbol); }
      else { node = bit ? node.right : node.left; if (node.symbol >= 0) { decoded.push(node.symbol); node = replay.root; } }
    }
    const currentBit = position < replay.bitCount ? replay.payload[position >> 3] >> (7 - (position & 7)) & 1 : null;
    let nextNode = node; if (currentBit !== null && node.symbol < 0) nextNode = currentBit ? node.right : node.left;
    const output = decoded.slice(-48).map(byte => `<span>${escapeHtml(symbolName(byte))}</span>`).join('');
    return `<div class="decode-stats"><div><small>ENCODED BITS</small><b>${formatNumber(replay.bitCount)}</b></div><div><small>EXPECTED RAW SIZE</small><b>${formatBytes(block.raw)}</b></div><div><small>DECODED PREFIX</small><b>${formatNumber(decoded.length)} bytes</b></div><div><small>CHECKSUM</small><b class="checksum-ok">FNV-1a verified</b></div></div><div class="decode-steps"><button class="icon-button" data-action="decode-prev" ${position <= 0 ? 'disabled' : ''}>←</button><button class="icon-button" data-action="decode-next" ${position >= max ? 'disabled' : ''}>→</button><input type="range" id="decodeCursor" min="0" max="${max}" value="${position}"><span>bit ${formatNumber(position)} of ${formatNumber(replay.bitCount)}${replay.bitCount > max ? ' · preview capped at 4,096 bits' : ''}</span></div><div class="decode-current"><small>CURRENT BIT · MOST-SIGNIFICANT FIRST</small><b>${currentBit === null ? 'END' : currentBit}</b><span>${currentBit === null ? 'Encoded stream complete' : `Take ${currentBit === 0 ? 'left' : 'right'} edge${nextNode.symbol >= 0 ? ` → decode ${symbolName(nextNode.symbol)} and return to root` : ''}`}</span><code>position ${position} · packed byte ${position >> 3} · bit position ${7 - (position & 7)}</code></div><div class="decode-output"><small>DECODED OUTPUT BUFFER · LAST 48 SYMBOLS</small><div>${output || '<span class="field-note">No leaf has been reached yet.</span>'}</div></div><p class="field-note">The C decompressor has already completed the checksum check. This stepped browser replay also reconstructs the full block bytes and matches them against the C output.</p>`;
  }

  async function readArchive(name, buffer, fileSize) {
    const bytes = new Uint8Array(buffer); const view = new DataView(buffer);
    if (bytes.length < 21 || String.fromCharCode(...bytes.subarray(0, 4)) !== 'HCSV' || view.getUint8(4) !== 1) throw new Error('This is not a supported HCSV v1 archive.');
    const blockCount = view.getUint32(5, true); const rows = Number(view.getBigUint64(9, true)); const headerLength = view.getUint32(17, true); const indexStart = 21 + headerLength;
    if (blockCount > 1000000 || indexStart + blockCount * 40 > bytes.length) throw new Error('The archive index is incomplete or invalid.');
    const rawOffsets = new Uint32Array(blockCount + 1); let expectedOffset = indexStart + blockCount * 40, totalRaw = 0, previousLast = null;
    for (let i = 0; i < blockCount; i++) {
      const p = indexStart + i * 40;
      const first = view.getBigInt64(p, true), last = view.getBigInt64(p + 8, true), offset = Number(view.getBigUint64(p + 16, true)), size = Number(view.getBigUint64(p + 24, true)), raw = Number(view.getBigUint64(p + 32, true));
      if (first > last || (previousLast !== null && previousLast > first) || offset !== expectedOffset || offset + size > bytes.length || size < 24) throw new Error(`Block ${i + 1} has an invalid index range or file offset.`);
      const rawLength = Number(view.getBigUint64(offset, true)), bits = Number(view.getBigUint64(offset + 8, true)), treeBytes = view.getUint16(offset + 16, true);
      if (rawLength !== raw || !treeBytes || size !== 22 + treeBytes + Math.ceil(bits / 8)) throw new Error(`Block ${i + 1} has inconsistent stored lengths.`);
      totalRaw += raw; if (totalRaw > 0xffffffff) throw new Error('Decoded CSV exceeds the browser’s 4 GB indexed replay limit.');
      rawOffsets[i + 1] = totalRaw; expectedOffset = offset + size; previousLast = last;
    }
    if (expectedOffset !== bytes.length) throw new Error('Archive contains trailing bytes beyond its indexed blocks.');
    const blocks = makeBlockView(view, indexStart, blockCount, rawOffsets);
    return { name, size: fileSize ?? bytes.length, rows, blockCount, header: new TextDecoder().decode(bytes.subarray(21, indexStart)), headerLength, rawOffsets, blocks, bytes };
  }
  function makeBlockView(view, indexStart, count, rawOffsets) {
    const make = index => {
      if (index < 0 || index >= count) return undefined;
      const p = indexStart + index * 40, first = String(view.getBigInt64(p, true)), last = String(view.getBigInt64(p + 8, true)), offset = Number(view.getBigUint64(p + 16, true)), size = Number(view.getBigUint64(p + 24, true)), raw = Number(view.getBigUint64(p + 32, true));
      return { number: index + 1, first, last, offset, size, raw, rawOffset: rawOffsets[index], rawLength: raw, bits: Number(view.getBigUint64(offset + 8, true)), treeBytes: view.getUint16(offset + 16, true) };
    };
    return new Proxy({ length: count }, { get(target, key) {
      if (key === 'length') return count;
      if (key === 'at') return index => make(index < 0 ? count + index : index);
      if (key === 'slice') return (start = 0, end = count) => { const from = start < 0 ? Math.max(0, count + start) : Math.min(count, start), to = end < 0 ? Math.max(0, count + end) : Math.min(count, end), items = []; for (let i = from; i < to; i++) items.push(make(i)); return items; };
      if (key === Symbol.iterator) return function* () { for (let i = 0; i < count; i++) yield make(i); };
      if (typeof key === 'string' && /^\d+$/.test(key)) return make(Number(key));
      return Reflect.get(target, key);
    } });
  }
  async function acceptArchive(file) {
    if (!/\.hcsv$/i.test(file.name)) { notify('Choose a .hcsv archive.', 'error'); return; }
    if (file.size > 100 * 1024 * 1024) { notify('Choose an archive smaller than 100 MB.', 'error'); return; }
    try {
      const buffer = await file.arrayBuffer();
      state.archive = await readArchive(file.name, buffer, file.size); state.archiveFile = file; state.archiveId = null; state.archiveBackendId = null; state.query = null; state.verifyText = ''; state.selectedTab = 'summary'; state.trace = null; state.replay = null; state.decodeReplay = null; state.labStage = 'ingest'; state.visualPosition = 0; state.hashPosition = 0; state.hexOffset = 0; pauseDec(); state.decLab = { mode: 'all', selected: new Set(), stage: 0, block: 0, bit: 0, treeStep: 0, speed: 'normal', timer: null, prepared: new Map(), output: null, error: '', page: 0 };
      if (!['decompress', 'query', 'visualizer', 'explorer'].includes(state.returnPage)) setPage('explorer', false);
      render(); notify('Archive metadata loaded. Sending it to the local C engine…');
      const uploaded = await upload(file);
      if (state.archiveFile === file) {
        state.archiveId = uploaded.id; state.archiveBackendId = uploaded.id;
        try { const result = await api('/api/info', { fileId: uploaded.id }); state.archive.infoText = summarizeInfo(result.info); state.archive.engineValidated = true; }
        catch (error) { state.archive.engineError = error.message; }
        addActivity('Opened', file.name, `${formatNumber(state.archive.rows)} records · ${state.archive.blockCount} blocks`, { rows: state.archive.rows, blocks: state.archive.blockCount });
        render(); notify(state.archive.engineError || 'Archive is ready.', state.archive.engineError ? 'error' : 'success');
      }
    } catch (error) { state.archive = null; state.archiveFile = null; render(); notify(error.message, 'error'); }
  }

  function renderQuery() {
    const archive = state.archive;
    const result = state.query;
    return `${pageHeader('INDEXED TIMESTAMP SEARCH', 'Query an archive', 'Enter an inclusive timestamp range. The C engine reads the archive index and returns only records that match.', button(archive ? 'Change archive' : 'Choose HCSV archive', 'choose-archive', 'button button-secondary'))}
      <section class="panel query-config"><div class="query-file-line"><span class="query-file-icon">${icon('archive')}</span><div><small>QUERY SOURCE</small><b>${archive ? escapeHtml(archive.name) : 'No archive selected'}</b></div>${archive ? `<span class="query-range-note">${archive.blocks.length ? `${escapeHtml(archive.blocks[0].first)} through ${escapeHtml(archive.blocks.at(-1).last)}` : 'No records'}</span>` : ''}</div>
      <form id="queryForm" class="query-form"><label>Start timestamp <span>inclusive</span><input name="from" inputmode="numeric" pattern="-?\\d+" placeholder="e.g. 1200" required ${archive?.blocks.length ? `value="${escapeHtml(archive.blocks[0].first)}"` : ''}></label><span class="range-connector">to</span><label>End timestamp <span>inclusive</span><input name="to" inputmode="numeric" pattern="-?\\d+" placeholder="e.g. 2800" required ${archive?.blocks.length ? `value="${escapeHtml(archive.blocks.at(-1).last)}"` : ''}></label><button class="button button-primary" type="submit" ${!archive || !state.archiveId || !state.engineReady ? 'disabled' : ''}>${icon('query')} Run query</button></form>
      ${!state.engineReady ? `<div class="inline-warning">C engine offline. Start the local app to run indexed queries.</div>` : ''}</section>
      ${archive ? renderTimeline(archive, result) : emptyState('Load an HCSV archive', 'Timestamp metadata is read from the real block index.', button('Choose archive', 'choose-archive', 'button button-secondary'))}
      ${result ? `<section class="panel binary-search-panel"><div class="panel-head">${sectionTitle('Index binary search', 'C engine find_block() · first block whose last timestamp is ≥ start')}</div><div class="search-steps">${result.searchSteps.length ? result.searchSteps.map((step, i) => `<div class="search-step"><i>${i + 1}</i><span>low <b>${step.low}</b></span><span>mid <b>${step.mid}</b></span><span>high <b>${step.high}</b></span><span class="search-comparison">block ${step.mid + 1} last ${escapeHtml(step.last)} ${step.lastValue < BigInt(result.from) ? '&lt; start → low = mid + 1' : '≥ start → high = mid'}</span></div>`).join('') : '<p class="field-note">The index is empty; binary search inspected no entries.</p>'}<div class="search-answer">First candidate block index: <b>${result.searchStart}</b> (${result.blocksInspected ?? 0} block(s) subsequently decoded by the C engine)</div></div></section><section class="query-results"><div class="result-head light-head"><div><div class="eyebrow">C ENGINE RESULT</div><h2>${formatNumber(result.rowCount)} matching rows</h2><p>${escapeHtml(result.from)} to ${escapeHtml(result.to)} inclusive</p></div><button class="button button-secondary button-small" data-action="download-query">Download CSV</button></div><div class="query-stats"><div><small>ROWS RETURNED</small><b>${formatNumber(result.rowCount)}</b></div><div><small>BLOCKS DECODED</small><b>${result.blocksInspected ?? '—'} / ${result.totalBlocks ?? state.archive.blockCount}</b></div><div><small>COMPRESSED READ</small><b>${result.compressedBytesRead === null ? '—' : formatBytes(result.compressedBytesRead)}</b></div><div><small>RAW BYTES DECODED</small><b>${result.decodedBytes === null ? '—' : formatBytes(result.decodedBytes)}</b></div></div><div class="table-wrap query-table"><table><thead><tr>${result.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${result.preview.map(row => `<tr>${result.headers.map((_, i) => `<td>${escapeHtml(row[i] ?? '')}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${result.headers.length || 1}">${result.rowCount ? '' : 'No matching data rows.'}</td></tr>`}</tbody></table></div><div class="table-note">${result.rowCount > result.preview.length ? `Showing ${formatNumber(result.preview.length)} of ${formatNumber(result.rowCount)} matching rows.` : `${formatNumber(result.rowCount)} rows returned.`} Query statistics are printed by the C engine.</div></section>` : ''}`;
  }
  function renderTimeline(archive, result) {
    if (!archive.blocks.length) return `<div class="timeline-panel">${emptyState('This archive contains no indexed data blocks.', 'There is no timestamp range to query.')}</div>`;
    const from = result ? BigInt(result.from) : null, to = result ? BigInt(result.to) : null;
    const pageSize = 60, pageCount = Math.ceil(archive.blockCount / pageSize); state.timelinePage = Math.max(0, Math.min(state.timelinePage, pageCount - 1));
    const startIndex = state.timelinePage * pageSize, visible = archive.blocks.slice(startIndex, startIndex + pageSize);
    const blocks = visible.map(block => {
      const first = BigInt(block.first), last = BigInt(block.last); const intersects = result && first <= to && last >= from; const outside = result && !intersects;
      return `<div class="timeline-block ${intersects ? 'block-match' : ''} ${outside ? 'block-skip' : ''}" title="Block ${block.number}: ${block.first} to ${block.last}"><i></i><b>${String(block.number).padStart(2, '0')}</b><small>${escapeHtml(block.first)}–${escapeHtml(block.last)}</small></div>`;
    }).join('');
    return `<section class="panel timeline-panel"><div class="panel-head">${sectionTitle('Block timeline', 'Ranges come from the archive index', '<span class="legend"><i class="legend-match"></i> In range <i class="legend-muted"></i> Outside</span>')}</div><div class="timeline-range"><span>${escapeHtml(archive.blocks[0].first)}</span><div class="timeline-track">${blocks}</div><span>${escapeHtml(archive.blocks.at(-1).last)}</span></div><div class="timeline-footer"><span>${result ? `${formatNumber(result.blocksInspected ?? 0)} block(s) decoded by C · ${formatNumber(startIndex + 1)}–${formatNumber(Math.min(archive.blockCount, startIndex + pageSize))} of ${formatNumber(archive.blockCount)} shown.` : `${formatNumber(archive.blockCount)} indexed block(s) · enter a range to highlight candidates.`}</span>${pageCount > 1 ? `<div><button class="icon-button" data-action="timeline-prev" ${state.timelinePage === 0 ? 'disabled' : ''}>←</button><span>Page ${state.timelinePage + 1} / ${pageCount}</span><button class="icon-button" data-action="timeline-next" ${state.timelinePage >= pageCount - 1 ? 'disabled' : ''}>→</button></div>` : ''}</div></section>`;
  }
  async function runQuery(event) {
    event.preventDefault();
    if (!state.archiveId || !state.engineReady) return;
    const form = new FormData(event.currentTarget), from = String(form.get('from')).trim(), to = String(form.get('to')).trim();
    if (!/^-?\d+$/.test(from) || !/^-?\d+$/.test(to)) { notify('Timestamps must be integers.', 'error'); return; }
    if (BigInt(from) > BigInt(to)) { notify('Start timestamp must be less than or equal to the end timestamp.', 'error'); return; }
    const buttonEl = $('button[type="submit"]', event.currentTarget); buttonEl.disabled = true; buttonEl.textContent = 'Searching…';
    const started = performance.now();
    try {
      const result = await api('/api/query', { fileId: state.archiveId, from, to });
      const rows = parseCsv(result.csv); const headers = archiveHeaders(state.archive, rows);
      const dataRows = state.archive.header && rows.length ? rows.slice(1) : rows;
      const stats = result.statistics || '';
      const decoded = stats.match(/Decoded\s+(\d+)\/(\d+)\s+blocks/i);
      const fetched = stats.match(/Block bytes read:\s*(\d+)/i);
      const rawDecoded = stats.match(/Original bytes decoded:\s*(\d+)/i);
      const searchSteps = []; let low = 0, high = state.archive.blockCount;
      while (low < high) { const mid = low + Math.floor((high - low) / 2), lastValue = BigInt(state.archive.blocks[mid].last); searchSteps.push({ low, mid, high, last: state.archive.blocks[mid].last, lastValue }); if (lastValue < BigInt(from)) low = mid + 1; else high = mid; }
      state.timelinePage = Math.floor(low / 60);
      state.query = { from, to, rowCount: dataRows.length, headers, preview: dataRows.slice(0, 30), csv: result.csv, blocksInspected: decoded ? Number(decoded[1]) : null, totalBlocks: decoded ? Number(decoded[2]) : state.archive.blockCount, compressedBytesRead: fetched ? Number(fetched[1]) : null, decodedBytes: rawDecoded ? Number(rawDecoded[1]) : null, elapsedMs: Math.round(performance.now() - started), stats, searchSteps, searchStart: low };
      addActivity('Queried', state.archive.name, `${state.query.rowCount} matching rows`, { rows: state.query.rowCount, blocksInspected: state.query.blocksInspected });
      render(); notify('Timestamp query completed.', 'success');
    } catch (error) { notify(error.message, 'error'); buttonEl.disabled = false; buttonEl.innerHTML = `${icon('query')} Run query`; }
  }
  function archiveHeaders(archive, resultRows) {
    if (archive?.header) return parseCsv(archive.header)[0];
    return (resultRows[0] || []).map((_, i) => `Column ${i + 1}`);
  }

  function renderExplorer() {
    const archive = state.archive;
    const tabs = [['summary', 'Summary'], ['blocks', 'Blocks'], ['structure', 'Structure'], ['hex', 'Binary / hex'], ['integrity', 'Integrity']];
    let panel = archive ? explorerTab(archive, state.selectedTab) : emptyState('No archive loaded', 'Open an HCSV archive or create one from a CSV to inspect its real structure.', button('Open HCSV archive', 'choose-archive', 'button button-secondary'));
    return `${pageHeader('HCSV ARCHIVE FORMAT', 'Archive explorer', 'A closer look at the stored header, timestamp index, compressed blocks, and integrity checks.', button('Open archive', 'choose-archive', 'button button-secondary'))}
      ${archive ? `<div class="explorer-fileline"><span class="filetype-badge">HCSV v1</span><b>${escapeHtml(archive.name)}</b><span>${formatBytes(archive.size)}</span><button class="text-button" data-action="download-archive">Download</button></div><div class="tab-list" role="tablist">${tabs.map(([id, label]) => `<button role="tab" aria-selected="${state.selectedTab === id}" class="tab-button ${state.selectedTab === id ? 'selected' : ''}" data-action="archive-tab" data-tab="${id}">${label}</button>`).join('')}</div>${panel}` : `<div class="panel explorer-empty">${panel}</div>`}`;
  }
  function explorerTab(archive, tab) {
    if (tab === 'summary') return `<section class="panel explorer-panel">${archiveSummary(archive)}<div class="archive-info-grid"><div><small>CSV HEADER</small><b>${archive.header ? 'Present' : 'Not present'}</b><code>${archive.header ? escapeHtml(archive.header.trim()) : 'No header bytes in archive'}</code></div><div><small>INDEX REGION</small><b>${formatBytes(21 + new TextEncoder().encode(archive.header).length + archive.blockCount * 40)}</b><code>21-byte file header + CSV header + ${archive.blockCount} × 40-byte index entry</code></div><div><small>ENGINE INSPECTION</small><b>${archive.engineValidated ? 'Validated' : 'Not validated'}</b><code>${escapeHtml(archive.engineError || 'Metadata-only inspection; block checksum validation runs during decompression.')}</code></div></div><div class="archive-info-text"><h3>Engine report</h3><pre>${escapeHtml(archive.infoText || 'The engine has not returned an archive report yet.')}</pre></div></section>`;
    if (tab === 'blocks') {
      const pageSize = 50, pages = Math.max(1, Math.ceil(archive.blockCount / pageSize)); state.blockTablePage = Math.max(0, Math.min(state.blockTablePage, pages - 1));
      const start = state.blockTablePage * pageSize, visibleBlocks = archive.blocks.slice(start, start + pageSize);
      return `<section class="panel explorer-panel"><div class="panel-head">${sectionTitle('Indexed blocks', `${formatNumber(archive.blockCount)} entries · showing ${formatNumber(start + 1)}–${formatNumber(Math.min(archive.blockCount, start + pageSize))}`)}</div><div class="table-wrap block-table"><table><thead><tr><th>BLOCK</th><th>FIRST TIME</th><th>LAST TIME</th><th>OFFSET</th><th>RAW SIZE</th><th>STORED SIZE</th><th>ENCODED BITS</th><th></th></tr></thead><tbody>${visibleBlocks.map(b => `<tr><td class="mono">${String(b.number).padStart(3, '0')}</td><td class="mono">${escapeHtml(b.first)}</td><td class="mono">${escapeHtml(b.last)}</td><td class="mono">${formatNumber(b.offset)}</td><td>${formatBytes(b.raw)}</td><td>${formatBytes(b.size)}</td><td class="mono">${formatNumber(b.bits)}</td><td><button class="text-button" data-action="trace-block" data-block="${b.number - 1}">Trace</button></td></tr>`).join('') || '<tr><td colspan="8">No blocks in this archive.</td></tr>'}</tbody></table></div>${pages > 1 ? `<div class="plan-footer"><span>Showing a virtualized 50-row page.</span><div><button class="icon-button" data-action="blocks-prev" ${state.blockTablePage === 0 ? 'disabled' : ''}>←</button><span>Page ${state.blockTablePage + 1} / ${pages}</span><button class="icon-button" data-action="blocks-next" ${state.blockTablePage >= pages - 1 ? 'disabled' : ''}>→</button></div></div>` : ''}</section>`;
    }
    if (tab === 'structure') {
      const shown = archive.blocks.slice(0, 8), selected = archive.blocks[state.selectedPlanBlock]; if (selected && !shown.includes(selected)) shown.push(selected);
      return `<section class="panel explorer-panel"><div class="panel-head">${sectionTitle('HCSV v1 layout', 'Lengths shown are derived from this archive and its index')}</div><div class="structure-stack"><div class="structure-segment head-segment"><span>01</span><div><b>File header</b><small>Magic · version · block count · row count · CSV header length</small></div><strong>21 B</strong></div><div class="structure-segment csv-segment"><span>02</span><div><b>Original CSV header</b><small>${archive.header ? escapeHtml(archive.header.trim()) : 'No header row was stored'}</small></div><strong>${formatBytes(new TextEncoder().encode(archive.header).length)}</strong></div><div class="structure-segment index-segment"><span>03</span><div><b>Block index</b><small>Timestamp start/end · file offset · stored bytes · raw bytes</small></div><strong>${formatBytes(archive.blockCount * 40)}</strong></div>${shown.map(b => `<div class="structure-segment data-segment"><span>${String(b.number).padStart(2, '0')}</span><div><b>Compressed block ${b.number}</b><small>${escapeHtml(b.first)} → ${escapeHtml(b.last)} · ${formatNumber(b.bits)} encoded bits · per-block Huffman tree</small></div><strong>${formatBytes(b.size)}</strong></div>`).join('')}</div>${archive.blockCount > shown.length ? `<p class="field-note">Showing ${shown.length} representative blocks of ${formatNumber(archive.blockCount)}. Use the Blocks tab to page through the full index.</p>` : ''}<p class="field-note">Tree and payload bytes are inside each compressed block. Their stored total is shown by the C engine’s archive report when available.</p></section>`;
    }
    if (tab === 'hex') return renderHex(archive);
    return `<section class="panel explorer-panel">${sectionTitle('Integrity checks', 'Checks performed by the existing C implementation')}<div class="integrity-list integrity-large"><div><span class="integrity-check">${icon(archive.engineValidated ? 'check' : 'clock')}</span><span><b>Archive metadata</b><small>${archive.engineValidated ? 'C engine info command successfully parsed the archive header and all indexed block metadata.' : 'Waiting for the C engine to inspect the archive.'}</small></span></div><div><span class="integrity-check">${icon('check')}</span><span><b>Block checksum</b><small>Decompression verifies the checksum of each restored block. The metadata-only info command does not decompress block payloads.</small></span></div><div><span class="integrity-muted">—</span><span><b>Whole-file equality</b><small>Compare a restored CSV with an original using Decompress → optional original CSV comparison.</small></span></div></div><button class="button button-primary" data-page-link="decompress" ${!state.engineReady || !state.archiveId ? 'disabled' : ''}>${icon('decompress')} Decompress and verify blocks ${icon('arrow')}</button></section>`;
  }
  function renderHex(archive) {
    const start = Math.max(0, Math.min(archive.bytes.length, state.hexOffset)); const end = Math.min(archive.bytes.length, start + 256);
    const lines = [];
    for (let offset = start; offset < end; offset += 16) {
      const row = archive.bytes.subarray(offset, Math.min(offset + 16, end));
      const hex = [...row].map(byte => byte.toString(16).padStart(2, '0')).join(' ').padEnd(47, ' ');
      const ascii = [...row].map(byte => byte >= 32 && byte < 127 ? String.fromCharCode(byte) : '·').join('');
      lines.push(`<div class="hex-line"><span>${offset.toString(16).padStart(8, '0')}</span><code>${hex}</code><i>${escapeHtml(ascii)}</i></div>`);
    }
    return `<section class="panel explorer-panel"><div class="panel-head">${sectionTitle('Binary / hex view', `Showing bytes ${formatNumber(start)}–${formatNumber(Math.max(start, end - 1))} of ${formatNumber(archive.bytes.length)}`, `<div class="hex-controls"><button id="hexPrev" class="icon-button" ${start === 0 ? 'disabled' : ''}>←</button><button id="hexNext" class="icon-button" ${end >= archive.bytes.length ? 'disabled' : ''}>→</button></div>`)}</div><div class="hex-view"><div class="hex-header"><span>OFFSET</span><span>HEX BYTES</span><span>ASCII</span></div>${lines.join('')}</div><p class="field-note">This is a real view of the selected archive bytes. Non-printable bytes are shown as dots.</p></section>`;
  }
  function changeHex(direction) { state.hexOffset = Math.max(0, Math.min(Math.max(0, state.archive.bytes.length - 256), state.hexOffset + direction * 256)); render(); }

  function renderVisualizer() {
    if (!state.replay) return renderLabEntry();
    const stage = labStages.find(item => item[0] === state.labStage) || labStages[0];
    const block = state.archive?.blocks[state.replay.block];
    const position = labPosition(), length = labStageLength();
    const pct = length > 1 ? Math.round(position / (length - 1) * 100) : length ? 100 : 0;
    return `<div class="unified-lab">
      <header class="lab-context"><div class="lab-brandline"><span class="brand-mark"><i></i><i></i><i></i><i></i></span><div><b>HUFFLAB <span>EXECUTION LAB</span></b><small>Actual archive · validated replay</small></div></div><div class="lab-context-file"><small>INPUT FILE</small><b>${escapeHtml(state.archive?.name || state.csvFile?.name || 'CSV')}</b></div><div class="lab-context-block"><small>ACTIVE BLOCK</small><b>${state.replay.block + 1} / ${formatNumber(state.archive.blockCount)}</b><span>${block ? `${escapeHtml(block.first)} – ${escapeHtml(block.last)}` : ''}</span></div><div class="lab-run-state"><i></i><b>${state.replay.match ? 'C TRACE VERIFIED' : 'REPLAY MISMATCH'}</b></div></header>
      <nav class="lab-stage-nav" aria-label="Compression and decompression stages">${labStages.map(([id, label], index) => `<button data-action="lab-stage" data-stage="${id}" class="${state.labStage === id ? 'active' : ''} ${index < labStages.findIndex(item => item[0] === state.labStage) ? 'completed' : ''}"><i>${String(index + 1).padStart(2, '0')}</i><span>${label}</span></button>`).join('')}</nav>
      <div class="lab-stage-title"><div><small>STAGE ${String(labStages.findIndex(item => item[0] === state.labStage) + 1).padStart(2, '0')} / 08</small><h1>${stage[1]}</h1><p>${stage[2]}</p></div><div class="lab-stage-proof"><span>${icon('check')} C trace / archive checks</span><b>${Object.values(state.replay.checks).filter(Boolean).length} / ${Object.keys(state.replay.checks).length} passed</b></div></div>
      <div class="lab-workarea"><section class="lab-canvas"><div class="lab-canvas-head"><span>${escapeHtml(stage[1])}</span><small>${escapeHtml(labStageEventLabel())}</small></div><div class="lab-stage-body">${renderLabStage()}</div></section><aside class="lab-inspector"><div class="lab-inspector-head"><small>OPERATION INSPECTOR</small><span>${escapeHtml(labEventKind())}</span></div><h2>${escapeHtml(labEventTitle())}</h2><p>${escapeHtml(labEventExplanation())}</p><div class="lab-inspector-values">${labEventValues().map(([label, value]) => `<div><small>${escapeHtml(label)}</small><b>${escapeHtml(String(value))}</b></div>`).join('')}</div><div class="lab-source-note"><i></i><span><b>${escapeHtml(labSourceLabel())}</b><small>${escapeHtml(labSourceNote())}</small></span></div></aside></div>
      <footer class="lab-playback"><div class="lab-playback-top"><div class="lab-play-controls"><button data-action="lab-start" aria-label="Jump to start">|◀</button><button data-action="lab-prev" aria-label="Previous event">←</button><button class="lab-play-primary" data-action="lab-play">${state.traceTimer ? 'Ⅱ' : '▶'} <span>${state.traceTimer ? 'Pause' : 'Play'}</span></button><button data-action="lab-next" aria-label="Next event">→</button><button data-action="lab-end" aria-label="Jump to end">▶|</button></div><div class="lab-speed-options"><span>PLAYBACK</span>${[['step','Step'],['normal','Normal'],['fast','Fast']].map(([id,label])=>`<button data-action="lab-speed" data-speed="${id}" class="${state.labSpeedMode===id?'active':''}">${label}</button>`).join('')}</div><b class="lab-counter">${length ? formatNumber(position + 1) : 0} <small>/ ${formatNumber(length)}</small></b></div><input id="labTimeline" type="range" min="0" max="${Math.max(0,length-1)}" value="${Math.min(position,Math.max(0,length-1))}" aria-label="Stage event timeline" ${length < 2 ? 'disabled' : ''}><div class="lab-playback-labels"><span>${escapeHtml(labStageFirstLabel())}</span><b>${pct}%</b><span>${escapeHtml(labStageLastLabel())}</span></div></footer>
      <div class="lab-validation"><span class="${state.replay.match?'ok':'bad'}">${state.replay.match?'✓':'!'}</span><b>${state.replay.match?'Validated replay agrees with the C engine and archive':'Replay cross-check found a mismatch'}</b><small>The C trace provides frequencies, merges, codes and packed output. Per-byte and heap-operation playback is a deterministic replay, not live C instrumentation.</small><button class="button button-quiet button-small" data-action="lab-reload-block">Change block</button></div>
    </div>`;
  }
  function labArchiveItems() {
    if (!state.archive) return [];
    const archive=state.archive, current=archive.blocks[state.replay?.block||0], blocks=archive.blocks.slice(0,8);
    if(current&&!blocks.includes(current))blocks.push(current);
    return [{id:'file-header',name:'Global header',size:21,offset:0},{id:'csv-header',name:'CSV header',size:archive.headerLength,offset:21},{id:'block-index',name:'Block index',size:40*archive.blockCount,offset:21+archive.headerLength},...blocks.map(block=>({id:`block-${block.number-1}`,name:`Block ${block.number}`,size:block.size,offset:block.offset}))];
  }
  function labStageMax() {
    if(!state.replay)return 0;
    switch(state.labStage){
      case 'ingest': return Math.max(0,Math.min(state.csv?.blockPlan?.cached||state.archive?.blockCount||0,200)-1);
      case 'hash': return state.replay.raw.length;
      case 'heap': return Math.max(0,state.replay.heapOps.length-1);
      case 'tree': return state.replay.merges.length;
      case 'codes': return Math.max(0,state.replay.codeEvents.length-1);
      case 'bits': return Math.max(0,state.replay.bitCount-1);
      case 'archive': return Math.max(0,labArchiveItems().length-1);
      case 'decode': return state.decodeReplay?Math.min(state.decodeReplay.bitCount,4096):0;
      default:return 0;
    }
  }
  function labStageLength(){return state.replay?labStageMax()+1:0;}
  function labPosition(){
    switch(state.labStage){
      case 'ingest':return state.ingestPosition;
      case 'hash':return state.hashPosition;
      case 'archive':return Math.max(0,labArchiveItems().findIndex(item=>item.id===(state.selectedSegment||'file-header')));
      case 'decode':return state.decodeReplay?.position||0;
      case 'bits':return state.encodingBitPosition||0;
      default:return state.visualPosition||0;
    }
  }
  function seekLab(position){
    const max=labStageMax(), next=Math.max(0,Math.min(max,Number(position)||0));
    const reachedFinalTree=state.labStage==='tree'&&next===max&&state.visualPosition<max;
    if(state.labStage==='ingest')state.ingestPosition=next;
    else if(state.labStage==='hash')state.hashPosition=next;
    else if(state.labStage==='archive')state.selectedSegment=labArchiveItems()[next]?.id||'file-header';
    else if(state.labStage==='decode'&&state.decodeReplay)state.decodeReplay.position=next;
    else if(state.labStage==='bits')state.encodingBitPosition=next;
    else state.visualPosition=next;
    render();if(reachedFinalTree)requestAnimationFrame(fitTreeToView);
  }
  function stepLab(delta){if(state.labStage==='decode'&&!state.decodeReplay){prepareLabDecode();return;}seekLab(labPosition()+delta);}
  function toggleLabPlay(){
    if(state.traceTimer){pauseTrace();render();return;}
    if(state.labSpeedMode==='step'){stepLab(1);return;}
    stopHashPlay();const speed=state.labSpeedMode==='fast'?220:750;
    state.traceTimer=setInterval(()=>{if(labPosition()>=labStageMax()){pauseTrace();render();return;}seekLab(labPosition()+1);},speed);render();
  }
  function selectLabStage(stage){
    if(!labStages.some(item=>item[0]===stage))return;
    if(state.traceTimer)pauseTrace();if(state.hashPlayback)stopHashPlay();
    state.labStage=stage;
    const tabs={hash:'hash',heap:'heap',tree:'tree',codes:'stack',bits:'encode',archive:'archive'};
    if(tabs[stage])state.visualTab=tabs[stage];
    if(['heap','tree','codes'].includes(stage))state.visualPosition=0;
    render();if(stage==='decode'&&!state.decodeReplay)prepareLabDecode();
  }
  function labStageEventLabel(){return `${labEventKind()} · ${formatNumber(Math.min(labPosition()+1,labStageLength()))} / ${formatNumber(labStageLength())}`;}
  function labEventKind(){
    const stage=state.labStage;
    if(stage==='ingest')return 'BLOCK_CREATED';if(stage==='hash'){const p=labPosition(),byte=state.replay.raw[p];if(byte===undefined)return 'FREQUENCY_COUNTED';const before=hashSnapshot(state.replay,p).frequencies[byte];return before?'FREQUENCY_INCREMENT':'HASH_INSERT';}
    if(stage==='heap')return String(state.replay.heapOps[labPosition()]?.kind||'HEAP_OPERATION').replaceAll('_',' ').toUpperCase();
    if(stage==='tree')return state.replay.merges.length?'TREE_MERGE':'TREE_READY';
    if(stage==='codes')return state.replay.codeEvents[labPosition()]?.leaf?'CODE_ASSIGNED':'TREE_TRAVERSAL';
    if(stage==='bits')return labPosition()%8===7?'BYTE_PACKED':'BIT_EMITTED';
    if(stage==='archive')return 'ARCHIVE_SECTION_WRITTEN';if(stage==='decode')return 'SYMBOL_DECODED';return 'EVENT';
  }
  function labEventTitle(){
    const p=labPosition(),stage=state.labStage;
    if(stage==='ingest'){const plan=state.csv?.blockPlan,item=plan?.first?.[p]||(plan?.last?.number===p+1?plan.last:null),block=state.archive?.blocks[p];return item?`Form block ${item.number}`:block?`Read archive block ${block.number}`:`Read archive block ${state.replay.block+1}`;}
    if(stage==='hash'){const byte=state.replay.raw[p];if(byte===undefined)return 'Frequency table complete';const before=hashSnapshot(state.replay,p).frequencies[byte];return before?`Increment ${symbolName(byte)}`:`Insert ${symbolName(byte)}`;}
    if(stage==='heap')return state.replay.heapOps[p]?.title||'Heap operation';
    if(stage==='tree'){const m=state.replay.merges[Math.max(0,p-1)];return m?(p?`Merge ${p}: ${nodeLabel(m.left)} + ${nodeLabel(m.right)}`:'Initialize symbol leaves'):'Single-symbol tree';}
    if(stage==='codes'){const event=state.replay.codeEvents[p];return event?.title||'Code table complete';}
    if(stage==='bits'){if(p>=state.replay.bitCount)return 'Bitstream complete';const byte=state.replay.packed[p>>3],bit=(byte>>(7-(p&7)))&1;return `Emit bit ${bit} into packed byte ${p>>3}`;}
    if(stage==='archive'){const item=labArchiveItems()[p];return item?`Write ${item.name}`:'Archive complete';}
    if(stage==='decode'){const d=state.decodeReplay;if(!d)return 'Prepare decompression';if(p>=d.bitCount)return 'Encoded stream consumed';const bit=(d.payload[p>>3]>>(7-(p&7)))&1;return `Read bit ${bit} at position ${p}`;}
    return 'Algorithm event';
  }
  function labEventExplanation(){
    const stage=state.labStage,p=labPosition();
    if(stage==='ingest'){const plan=state.csv?.blockPlan,item=plan?.first?.[p]||(plan?.last?.number===p+1?plan.last:null),block=state.archive?.blocks[p];return item?`Consecutive CSV rows ${item.firstRow}–${item.lastRow} form one independently encoded block. Its first and last timestamps are ${item.first} and ${item.last}.`:block?`The C-written archive index records timestamps ${block.first}–${block.last}, ${formatNumber(block.raw)} decoded bytes, and absolute offset ${block.offset}.`:'This block boundary and timestamp range are read from the actual HCSV index.';}
    if(stage==='hash'){const raw=state.replay.raw;if(p>=raw.length)return 'Every byte in this block has been counted. Frequencies and bucket chains are derived from the decoded block bytes.';const byte=raw[p],bucket=byte*31%257,before=hashSnapshot(state.replay,p).frequencies[byte];return `Byte ${byte} (${symbolName(byte)}) maps to bucket (${byte} × 31) mod 257 = ${bucket}. ${before?`The symbol already exists, so its frequency changes from ${before} to ${before+1}.`:'No entry for this symbol exists yet, so the chain receives a new leaf record.'}`;}
    if(stage==='heap'){const op=state.replay.heapOps[p];return op?`${op.title}. The comparator orders by frequency, then by the lowest symbol in each subtree. This operation is from the deterministic replay, cross-checked against the C merge trace.`:'Heap contents are empty after the root is selected.';}
    if(stage==='tree'){const m=state.replay.merges[p-1];return m?`C trace merge ${p}: extract ${m.left.frequency} (low ${m.left.low}) and ${m.right.frequency} (low ${m.right.low}). Left is assigned 0, right 1; the parent frequency is their sum.`:'The tree starts from the block’s actual byte frequencies. The ordered C trace fixes each merge and child assignment.';}
    if(stage==='codes'){const e=state.replay.codeEvents[p];return e?`${e.title}. The explicit stack pushes right before left, so the left (0) branch is processed first.`:'All leaf paths have been assigned codes from the validated tree.';}
    if(stage==='bits'){if(p>=state.replay.bitCount)return 'The last packed byte may contain zero padding after the final valid encoded bit.';return `MSB-first output bit ${p}: byte ${p>>3}, bit offset ${7-(p&7)}. The bit comes from the actual code table and packed payload checked against the C trace.`;}
    if(stage==='archive'){const item=labArchiveItems()[p];return item?`${item.name} occupies ${formatBytes(item.size)} beginning at absolute byte offset ${item.offset} in the actual HCSV file.`:'The complete archive has been written by the C compressor.';}
    if(stage==='decode'){const d=state.decodeReplay;if(!d)return 'The C decompressor is preparing decoded bytes and checking stored block checksums.';return p<d.bitCount?`Consume the MSB-first bit at offset ${p}. Follow its edge in the serialized Huffman tree; each reached leaf emits one byte and returns to the root.`:'All encoded bits have been consumed; the reconstructed bytes match the C decompressor output.';}
    return '';
  }
  function labEventValues(){
    const s=state.labStage,p=labPosition(),r=state.replay;
    if(s==='ingest'){const item=state.csv?.blockPlan?.first?.[p]||state.csv?.blockPlan?.last;return [['CSV bytes',formatBytes(state.csvFile?.size||0)],['Data rows',formatNumber(state.csv?.rows||state.archive?.rows||0)],['Block size',`${formatNumber(state.blockRows)} rows`],['Created blocks',formatNumber(state.archive?.blockCount||state.csv?.blockPlan?.count||0)]];}
    if(s==='hash'){const byte=r.raw[p];return byte===undefined?[['Symbols',r.codeRows.length],['Bytes counted',formatNumber(r.raw.length)],['Buckets',257],['Hash rule','(byte × 31) mod 257']]:[['Byte',`${byte} · ${symbolName(byte)}`],['Bucket',`${byte} × 31 mod 257 = ${byte*31%257}`],['Previous frequency',formatNumber(hashSnapshot(r,p).frequencies[byte])],['Position',`${formatNumber(p)} / ${formatNumber(r.raw.length)}`]];}
    if(s==='heap'){const op=r.heapOps[p];return [['Heap size',op?.heap?.length||0],['Operation index',`${p+1} / ${r.heapOps.length}`],['Comparator','frequency → low symbol'],['Trace status',r.checks.mergesMatch?'C merges match':'check required']];}
    if(s==='tree'){const m=r.merges[p-1];return m?[['Left (0)',`${m.left.frequency} · low ${m.left.low}`],['Right (1)',`${m.right.frequency} · low ${m.right.low}`],['Parent',`${m.frequency} · low ${m.parent.low}`],['Merge',`${p} / ${r.merges.length}`]]:[['Leaves',r.codeRows.length],['Merges',r.merges.length],['Selected block',r.block+1],['C merge check',r.checks.mergesMatch?'passed':'failed']];}
    if(s==='codes'){const e=r.codeEvents[p];return [['Stack events',`${p+1} / ${r.codeEvents.length}`],['Path',e?.bits||'(root)'],['Generated codes',r.codeEvents.slice(0,p+1).filter(x=>x.leaf).length],['Symbols',r.codeRows.length]];}
    if(s==='bits'){const byte=r.packed[p>>3]||0;return [['Valid bit',`${p} / ${r.bitCount}`],['Packed byte',`${p>>3} · 0x${byte.toString(16).padStart(2,'0')}`],['Bit offset',7-(p&7)],['Packed bytes',r.packed.length]];}
    if(s==='archive'){const item=labArchiveItems()[p];return item?[['Section size',formatBytes(item.size)],['Absolute offset',item.offset],['Archive size',formatBytes(state.archive.size)],['Format','HCSV v1']]:[];}
    if(s==='decode'){const d=state.decodeReplay;return [['Encoded bits',formatNumber(d?.bitCount||0)],['Consumed',formatNumber(p)],['Expected raw size',formatBytes(state.archive?.blocks[r.block]?.raw||0)],['Block checksum',d?.verified?'C verified':'pending'],['Whole CSV compare',state.fullCsvMatch===null?'Original unavailable':state.fullCsvMatch?'matches indexed bytes':'bytes differ']];}
    return [];
  }
  function labSourceLabel(){return state.labStage==='archive'?'C-WRITTEN ARCHIVE':state.labStage==='ingest'?'LOCAL CSV / HCSV INDEX':state.labStage==='decode'?'C DECOMPRESSION + REPLAY':'DETERMINISTIC REPLAY · C-TRACE CHECKED';}
  function labSourceNote(){return state.labStage==='archive'?'Offsets and sizes come from the selected HCSV bytes.':state.labStage==='decode'?'C validates block checksums; browser bit replay is byte-compared to C output.':state.labStage==='ingest'?'Input preview and block boundaries come from the selected file and archive index.':'This view reconstructs events from actual block bytes; C trace validates resulting frequencies, merges and codes.';}
  function labStageFirstLabel(){return state.labStage==='hash'?'Start · no bytes counted':state.labStage==='tree'?'Initial leaves':state.labStage==='decode'?'Start of encoded stream':'Start';}
  function labStageLastLabel(){return state.labStage==='hash'?'All bytes counted':state.labStage==='tree'?'Final tree':state.labStage==='decode'&&state.decodeReplay?.bitCount>4096?'Preview limit · 4,096 bits':state.labStage==='decode'?'End of encoded stream':'End';}
  function renderIngestionControls(){return '';}
  async function prepareLabDecode(){
    if(!state.replay||!state.archiveId||!state.engineReady)return;
    try{
      const blockIndex=state.replay.block, rawBlocks=await ensureRawBlocks(), block=state.archive.blocks[blockIndex], bytes=state.archive.bytes, view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), start=block.offset;
      state.fullCsvMatch=state.csvFile?await compareRestoredCsv(state.csvFile,state.archive.rawCsv):null;
      const treeLength=view.getUint16(start+16,true), bitCount=Number(view.getBigUint64(start+8,true)), treeBytes=bytes.slice(start+22,start+22+treeLength), payload=bytes.slice(start+22+treeLength,start+block.size), root=parseHuffmanTree(treeBytes), checksum=fnv1a(rawBlocks[blockIndex]), storedChecksum=view.getUint32(start+18,true);
      if(!equalBytes(decodeBytesFromTree(block.raw,bitCount,payload,root),rawBlocks[blockIndex]))throw new Error('Browser decode differs from the C decompressor output.');
      if(checksum!==storedChecksum)throw new Error('Decoded block checksum differs from the archive.');
      state.decodeReplay={block:blockIndex,root,bitCount,payload,raw:rawBlocks[blockIndex],position:0,checksum,verified:true};render();
    }catch(error){notify(error.message,'error');}
  }
  async function compareRestoredCsv(originalFile, restoredBytes){
    if(originalFile.size!==restoredBytes.length)return false;
    const chunkSize=1024*1024;
    for(let offset=0;offset<restoredBytes.length;offset+=chunkSize){const part=new Uint8Array(await originalFile.slice(offset,Math.min(offset+chunkSize,restoredBytes.length)).arrayBuffer());for(let i=0;i<part.length;i++)if(part[i]!==restoredBytes[offset+i])return false;}
    return true;
  }
  function startLabKeyboard(){
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&state.treePresentation){state.treePresentation=false;render();return;}
      if(state.page!=='visualizer'||!state.replay||event.altKey||event.ctrlKey||event.metaKey)return;
      if(event.target.matches('input,textarea,select,[contenteditable="true"]'))return;
      if(event.code==='Space'){event.preventDefault();toggleLabPlay();}
      else if(event.key==='ArrowLeft'){event.preventDefault();stepLab(-1);}
      else if(event.key==='ArrowRight'){event.preventDefault();stepLab(1);}
      else if(event.key==='Home'){event.preventDefault();seekLab(0);}
      else if(event.key==='End'){event.preventDefault();seekLab(labStageMax());}
    });
  }  function renderLabEntry() {
    const archive = state.archive, csvReady = state.csv && state.csvId, blockCount = archive?.blockCount || 0;
    const pickedName = archive?.name || state.csvFile?.name;
    const setup = archive ? `<label class="lab-block-picker">Block to inspect <input id="traceBlockNumber" type="number" min="1" max="${archive.blockCount}" value="${Math.min(archive.blockCount, state.selectedPlanBlock + 1)}"></label><button class="button button-primary" data-action="load-trace" ${!state.engineReady || !state.archiveId || !archive.blockCount?'disabled':''}>Run verified lab for this block ${icon('arrow')}</button>` : csvReady ? `<div class="lab-source-summary"><b>${escapeHtml(state.csvFile.name)}</b><span>${formatNumber(state.csv.rows)} data rows · ${formatBytes(state.csvFile.size)} · ${formatNumber(state.blockRows)} rows per block</span></div><label class="lab-block-picker">Block to inspect <input id="traceBlockNumber" type="number" min="1" max="${state.csv.blockPlan?.count||1}" value="${Math.max(1,state.selectedPlanBlock+1)}"></label><button class="button button-primary" data-action="compress-for-visualizer" ${!state.engineReady?'disabled':''}>Build archive and start the lab ${icon('arrow')}</button>` : `<button class="button button-primary" data-action="choose-csv">Choose a CSV to start ${icon('arrow')}</button>`;
    return `${pageHeader('HUFFLAB · INTERACTIVE EXECUTION', 'One file. One continuous run.', 'Follow CSV bytes through frequency counting, Huffman encoding, archive writing and verified decompression.', archive ? button('Choose archive', 'choose-archive', 'button button-secondary') : '')}<section class="lab-entry"><div class="lab-entry-index"><span>01 — 08</span><h2>Start the execution</h2><p>Choose one CSV. HuffLab compresses it with the native C engine, selects a block, then builds a C trace and cross-checked replay for the stage controls.</p></div><div class="lab-entry-controls">${pickedName?`<div class="lab-picked"><small>SELECTED INPUT</small><b>${escapeHtml(pickedName)}</b></div>`:''}${setup}</div><div class="lab-entry-flow">${labStages.map(([id,label],i)=>`<span><i>${i+1}</i>${label}</span>`).join('')}</div><p class="field-note">C compression and decompression results are real. Step-by-step events not emitted by C are generated by the deterministic browser replay and checked against the C trace and stored archive.</p></section>`;
  }
  function renderLabStage() {
    switch (state.labStage) {
      case 'ingest': return renderIngestionStage();
      case 'hash': return renderHashLab(state.replay);
      case 'heap': return renderHeapLab(state.replay);
      case 'tree': return renderTreeLab(state.replay);
      case 'codes': return renderStackLab(state.replay);
      case 'bits': return renderEncodeLab(state.replay);
      case 'archive': return renderArchiveLab(state.replay);
      case 'decode': return state.decodeReplay ? renderDecodeReplay() : `<div class="lab-stage-prompt"><b>Preparing verified decompression replay…</b><p>The C engine validates the archive checksums before browser playback begins.</p></div>`;
      default: return renderIngestionStage();
    }
  }
  function renderIngestionStage() {
    const csv = state.csv, archive = state.archive, plan = csv?.blockPlan, planIndex = labPosition();
    const inputName = state.csvFile?.name || archive?.name || 'Selected archive';
    const previewRows = csv?.preview || [];
    const columns = csv?.headers || (archive?.header ? parseCsv(archive.header)[0] : []);
    const activePlan = plan?.first?.[planIndex] || (plan?.last?.number === planIndex + 1 ? plan.last : null);
    const activeArchiveBlock = archive?.blocks[planIndex] || archive?.blocks[state.replay.block];
    return `<div class="ingest-stage"><div class="ingest-source-line"><div><small>SOURCE</small><b>${escapeHtml(inputName)}</b></div><div><small>INPUT SIZE</small><b>${formatBytes(state.csvFile?.size || state.replay.raw.length + (archive?.headerLength || 0))}</b></div><div><small>DATA RECORDS</small><b>${formatNumber(csv?.rows || archive?.rows || 0)}</b></div><div><small>BLOCK SIZE</small><b>${formatNumber(state.blockRows)} rows / block</b></div></div>${columns.length ? `<div class="table-wrap ingest-preview"><table><thead><tr><th>${state.csv?.hasHeader?'HEADER':'COLUMN'}</th>${columns.map(value=>`<th>${escapeHtml(value)}</th>`).join('')}</tr></thead><tbody>${previewRows.slice(0,6).map((row,i)=>`<tr><td>${i+1}</td>${columns.map((_,j)=>`<td>${escapeHtml(row[j]??'')}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${columns.length+1}">CSV header and data block details are read from the indexed archive.</td></tr>`}</tbody></table></div>`:''}<div class="block-formation"><div><small>BLOCK FORMATION</small><b>${plan?`${formatNumber(plan.count)} blocks formed from consecutive rows`:`${formatNumber(archive?.blockCount||0)} indexed blocks in the archive`}</b></div><p>${activePlan?`Block ${activePlan.number}: rows ${formatNumber(activePlan.firstRow)}–${formatNumber(activePlan.lastRow)}, timestamps ${activePlan.first}–${activePlan.last}, ${formatBytes(activePlan.rawBytes)} raw.`:activeArchiveBlock?`Block ${activeArchiveBlock.number}: timestamps ${activeArchiveBlock.first}–${activeArchiveBlock.last}, ${formatBytes(activeArchiveBlock.raw)} decoded bytes.`:'Block boundaries preserve the timestamp order and CSV header.'}</p></div><div class="ingest-byte-ruler"><span>CSV HEADER</span><i></i><span>DATA ROWS → BLOCKS</span><i></i><span>BLOCK ${planIndex+1} IN VIEW</span></div></div>`;
  }  function renderAlgorithmLab(replay) {
    const tabs = [['hash', 'Hash table'], ['heap', 'Min-heap'], ['tree', 'Huffman tree'], ['stack', 'Code stack'], ['encode', 'Bit encoding'], ['archive', 'Archive layout']];
    return `<div class="algo-tabs" role="tablist">${tabs.map(([id, label]) => `<button role="tab" aria-selected="${state.visualTab === id}" class="algo-tab ${state.visualTab === id ? 'selected' : ''}" data-action="visual-tab" data-tab="${id}">${label}</button>`).join('')}</div><div class="algo-content">${state.visualTab === 'hash' ? renderHashLab(replay) : state.visualTab === 'heap' ? renderHeapLab(replay) : state.visualTab === 'tree' ? renderTreeLab(replay) : state.visualTab === 'stack' ? renderStackLab(replay) : state.visualTab === 'encode' ? renderEncodeLab(replay) : renderArchiveLab(replay)}</div>`;
  }
  function hashSnapshot(replay, processed) {
    const checkpoint = replay.checkpoints[Math.floor(processed / replay.checkpointEvery)];
    const frequencies = new Uint32Array(checkpoint.frequencies), firstSeen = new Int32Array(checkpoint.firstSeen);
    for (let i = checkpoint.at; i < processed; i++) { const byte = replay.raw[i]; frequencies[byte]++; if (firstSeen[byte] < 0) firstSeen[byte] = i; }
    return { frequencies, firstSeen };
  }
  function renderHashLab(replay) {
    const length = replay.raw.length, processed = Math.max(0, Math.min(length, state.hashPosition));
    const snapshot = hashSnapshot(replay, processed), nextByte = processed < length ? replay.raw[processed] : null, target = nextByte === null ? state.hashBucket : nextByte * 31 % 257;
    const chain = replay.buckets[state.hashBucket].filter(byte => snapshot.frequencies[byte] > 0);
    const search = state.hashSearch.trim().toLowerCase(); const category = byte => byte < 32 || byte === 127 ? 'control' : byte >= 48 && byte <= 57 ? 'digits' : /[A-Za-z]/.test(String.fromCharCode(byte)) ? 'letters' : 'punctuation'; const bucketCells = [];
    for (let slot = 0; slot < 257; slot++) {
      const values = replay.buckets[slot].filter(byte => snapshot.frequencies[byte] > 0);
      const occupancy = values.length > 0, match = search && values.some(byte => String(byte) === search || byte.toString(16).padStart(2, '0') === search.replace(/^0x/, '') || symbolName(byte).toLowerCase() === search);
      const hiddenByFilter = (state.hashFilter === 'occupied' && !occupancy) || (state.hashFilter === 'empty' && occupancy) || (['control', 'digits', 'letters', 'punctuation'].includes(state.hashFilter) && !values.some(categoryByte => category(categoryByte) === state.hashFilter));
      bucketCells.push(`<button class="bucket-cell ${occupancy ? 'occupied' : ''} ${slot === target && nextByte !== null ? 'bucket-active' : ''} ${slot === state.hashBucket ? 'bucket-selected' : ''} ${match ? 'bucket-search-match' : ''} ${hiddenByFilter ? 'bucket-filtered' : ''}" data-action="bucket-select" data-bucket="${slot}" title="Bucket ${slot}${occupancy ? ` · ${values.length} byte value(s)` : ' · empty'}"><span>${slot}</span>${occupancy ? `<i>${values.length}</i>` : ''}</button>`);
    }
    const currentFreq = nextByte === null ? null : snapshot.frequencies[nextByte]; const formula = nextByte === null ? 'End of block' : `(${nextByte} × 31) % 257 = ${target}`;
    const top = [...snapshot.frequencies].map((frequency, symbol) => ({ symbol, frequency })).filter(item => item.frequency).sort((a, b) => b.frequency - a.frequency).slice(0, 20); const max = top[0]?.frequency || 1;
    return `<div class="lab-heading"><div><h2>Byte frequency map</h2><p>257 buckets · separate chaining · bucket index = (byte × 31) % 257</p></div><span class="lab-tag">ACTUAL BLOCK BYTES</span></div><div class="hash-stepbar"><button class="icon-button" data-action="hash-prev" ${processed === 0 ? 'disabled' : ''}>←</button><button class="button button-secondary button-small" data-action="hash-play">${state.hashPlayback ? 'Pause' : 'Play'}</button><button class="icon-button" data-action="hash-next" ${processed >= length ? 'disabled' : ''}>→</button><button class="button button-quiet button-small" data-action="hash-insert">Next insertion</button><button class="button button-quiet button-small" data-action="hash-increment">Next increment</button><b>${formatNumber(processed)} / ${formatNumber(length)} bytes processed</b></div><div class="hash-position"><input id="hashCursor" type="range" min="0" max="${Math.max(1, length)}" value="${processed}"><span>${length ? `${(processed / length * 100).toFixed(2)}%` : '0%'}</span></div><div class="hash-current"><span class="hash-byte">${nextByte === null ? 'DONE' : `0x${nextByte.toString(16).padStart(2, '0')}`}</span><div><small>${processed < length ? `Next byte at offset ${formatNumber(processed)}` : `All ${formatNumber(length)} bytes visited`}</small><b>${formula}</b><small>${nextByte === null ? 'Frequency map is complete.' : currentFreq ? `Bucket chain already contains this byte; frequency will rise from ${currentFreq} to ${currentFreq + 1}.` : 'No node for this byte exists yet; insert a new head node in the bucket chain.'}</small></div></div><div class="hash-tools"><label>Bucket filter<select id="hashFilter"><option value="all" ${state.hashFilter === 'all' ? 'selected' : ''}>All buckets</option><option value="occupied" ${state.hashFilter === 'occupied' ? 'selected' : ''}>Occupied</option><option value="empty" ${state.hashFilter === 'empty' ? 'selected' : ''}>Empty</option><option value="letters" ${state.hashFilter === 'letters' ? 'selected' : ''}>Letters</option><option value="digits" ${state.hashFilter === 'digits' ? 'selected' : ''}>Digits</option><option value="punctuation" ${state.hashFilter === 'punctuation' ? 'selected' : ''}>Punctuation</option><option value="control" ${state.hashFilter === 'control' ? 'selected' : ''}>Control bytes</option></select></label><label>Find byte<input id="hashSearch" value="${escapeHtml(state.hashSearch)}" placeholder="65, 41, A, LF"></label><span>${replay.buckets.filter(bucket => bucket.some(byte => snapshot.frequencies[byte] > 0)).length} occupied / 257 buckets</span></div><div class="hash-layout"><div class="bucket-grid">${bucketCells.join('')}</div><aside class="chain-inspector"><div class="chain-title"><small>BUCKET ${state.hashBucket}</small><b>${chain.length ? `${chain.length} linked node(s)` : 'Empty chain'}</b></div><div class="chain-list">${chain.map((symbol, index) => `<div class="chain-node"><span>${symbolName(symbol)}</span><small>byte ${symbol}</small><b>freq ${formatNumber(snapshot.frequencies[symbol])}</b>${index < chain.length - 1 ? '<i>↓ next</i>' : '<i>null</i>'}</div>`).join('') || '<p class="chain-empty">No byte value maps to this bucket in the processed prefix.</p>'}</div></aside></div><p class="collision-note">This hash function maps the 256 possible byte values to distinct buckets within its 257-bucket table, so distinct byte symbols do not collide for this domain. The linked-chain structure is still shown because it is how the C implementation stores map entries.</p><div class="distribution"><div class="lab-subhead"><b>Frequency distribution</b><span>Top 20 byte values in processed prefix</span></div><div class="distribution-bars">${top.map(item => `<div title="${symbolName(item.symbol)} · ${item.frequency}"><i style="height:${Math.max(3, item.frequency / max * 100)}%"></i><small>${escapeHtml(symbolName(item.symbol).slice(0, 3))}</small></div>`).join('') || '<span class="field-note">No bytes processed yet.</span>'}</div></div>`;
  }
  function renderHeapLab(replay) {
    const operations = replay.heapOps, position = Math.max(0, Math.min(operations.length - 1, state.visualPosition)); const op = operations[position];
    const heap = op?.heap || replay.initialHeap;
    const width = Math.max(620, heap.length * 54), levels = Math.ceil(Math.log2(heap.length + 1)), height = Math.max(160, (levels + 1) * 70);
    const nodes = heap.map((node, index) => { const level = Math.floor(Math.log2(index + 1)), start = 2 ** level - 1, span = 2 ** level; const x = width * ((index - start + .5) / span), y = 34 + level * 67; return { node, index, x, y }; });
    const edges = nodes.filter(item => item.index > 0).map(item => { const parent = nodes[Math.floor((item.index - 1) / 2)]; return `<path d="M${parent.x} ${parent.y + 15} L${item.x} ${item.y - 15}"/>`; }).join('');
    return `<div class="lab-heading"><div><h2>Min-heap operations</h2><p>Comparator: smaller frequency first, then smaller subtree low-symbol.</p></div><span class="lab-tag">${replay.heapOps.length} RECORDED STATES</span></div><div class="operation-bar"><button class="icon-button" data-action="heap-prev" ${position <= 0 ? 'disabled' : ''}>←</button><button class="button button-secondary button-small" data-action="heap-play">${state.traceTimer ? 'Pause' : 'Play'}</button><button class="icon-button" data-action="heap-next" ${position >= operations.length - 1 ? 'disabled' : ''}>→</button><input type="range" min="0" max="${Math.max(0, operations.length - 1)}" value="${position}" id="heapCursor"><b>${position + 1} / ${operations.length}</b></div><div class="operation-detail"><small>HEAP OPERATION</small><b>${escapeHtml(op?.title || 'Heap is empty')}</b><span>Compared indices: ${op?.current ?? '—'}${op?.other >= 0 ? ` and ${op.other}` : ''}</span></div><div class="heap-visual"><div class="heap-tree"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Binary min heap">${edges}${nodes.map(item => `<g class="heap-node ${item.index === op?.current || item.index === op?.other ? 'heap-highlight' : ''}" transform="translate(${item.x},${item.y})"><circle r="15"/><text y="-2">${escapeHtml(item.node.symbol < 0 ? `n${item.node.low}` : symbolName(item.node.symbol).slice(0, 3))}</text><text y="30" class="heap-freq">${item.node.frequency}</text></g>`).join('')}</svg></div><div class="heap-array"><b>HEAP ARRAY</b><div>${heap.map((node, i) => `<span class="${i === op?.current || i === op?.other ? 'array-hot' : ''}"><small>${i}</small>${node.symbol < 0 ? `N${node.low}` : symbolName(node.symbol)}<i>${node.frequency}</i></span>`).join('') || '<p class="field-note">No heap nodes.</p>'}</div></div></div>`;
  }
  function renderTreeLab(replay) {
    const max = replay.merges.length, step = Math.min(max, Math.max(0, state.visualPosition));
    const forest = new Set(replay.initialHeap);
    for (let i = 0; i < step; i++) { const merge = replay.merges[i]; forest.delete(merge.left); forest.delete(merge.right); forest.add(merge.parent); }
    if (!max && replay.root) forest.add(replay.root);
    const forestRoots = [...forest].sort((a, b) => a.low - b.low || a.frequency - b.frequency);
    const activeMerge = step ? replay.merges[step - 1] : null;
    const selected = state.selectedTreeNode; const selectedNode = forestRoots.map(root => findTreeNode(root, selected)).find(Boolean);
    const codePath = state.selectedCodeSymbol===null?[]:treePathNodes(replay.root,state.selectedCodeSymbol); const codePathIds=new Set(codePath.map(node=>node.id));
    const explanation = activeMerge ? `Merge ${step} combines ${nodeLabel(activeMerge.left)} and ${nodeLabel(activeMerge.right)}. The first extracted node becomes the left (0) child; the second becomes the right (1) child. Their parent has frequency ${formatNumber(activeMerge.frequency)} and low symbol ${activeMerge.parent.low}.` : max ? 'The leaves are arranged by the tree’s left-to-right traversal. Step forward to combine the two minimum nodes selected by the C comparator.' : 'This block has one distinct byte, so its Huffman tree contains a single leaf.';
    const controls = `<div class="operation-bar tree-playback"><button class="icon-button" data-action="heap-prev" aria-label="Previous merge" ${step <= 0 ? 'disabled' : ''}>←</button><button class="button button-secondary button-small" data-action="heap-play">${state.traceTimer ? 'Pause' : 'Play merges'}</button><button class="icon-button" data-action="heap-next" aria-label="Next merge" ${step >= max ? 'disabled' : ''}>→</button><input type="range" min="0" max="${max}" value="${step}" id="heapCursor" aria-label="Merge step"><b>${step} / ${max}</b><button class="button button-quiet button-small" data-action="tree-final">Final tree</button></div>`;
    const zoom = `<div class="tree-tools"><span>Tree view <b>${Math.round(state.treeZoom * 100)}%</b></span><button class="icon-button" data-action="tree-zoom-out" aria-label="Zoom out">−</button><button class="icon-button" data-action="tree-zoom-in" aria-label="Zoom in">+</button><button class="button button-secondary button-small" data-action="tree-fit">Fit to view</button><button class="button button-secondary button-small ${state.treeOverview?'active':''}" data-action="tree-overview">${state.treeOverview ? 'Exit full tree overview' : 'Full tree overview'}</button><button class="button button-secondary button-small" data-action="tree-presentation">${state.treePresentation ? 'Exit detail presentation' : 'Detail presentation'}</button><small>Drag or scroll to pan · zoom in for subtree labels</small></div>`;
    const notes = `<div class="tree-step-notes">${replay.merges.slice(0, step).map((merge, i) => `<button data-action="tree-step" data-step="${i + 1}" class="${i === step - 1 ? 'active' : ''}"><i>${String(i + 1).padStart(2, '0')}</i><span>${nodeLabel(merge.left)} + ${nodeLabel(merge.right)}</span><b>${formatNumber(merge.frequency)}</b></button>`).join('')}</div>`;
    const selectedCode=state.selectedCodeSymbol===null?null:replay.codeMap.get(state.selectedCodeSymbol);
    const detail = selectedNode ? `<div class="selected-node-detail"><b>${selectedNode.symbol < 0 ? 'Internal node' : `Leaf · ${escapeHtml(symbolName(selectedNode.symbol))}`}</b><span>frequency ${formatNumber(selectedNode.frequency)} · low symbol ${selectedNode.low}</span><small>${selectedNode.symbol < 0 ? `left: ${nodeLabel(selectedNode.left)} · right: ${nodeLabel(selectedNode.right)}` : `byte ${selectedNode.symbol} · 0x${selectedNode.symbol.toString(16).padStart(2, '0')}${selectedCode?` · Huffman code ${selectedCode}`:''}`}</small></div>` : '';
    return `<section class="tree-presentation ${state.treePresentation ? 'is-presenting' : ''} ${state.treeOverview ? 'is-overview' : ''}"><div class="lab-heading"><div><h2>${state.treeOverview?'Full Huffman tree overview':'Build the Huffman tree'}</h2><p>${state.treeOverview?'Complete tree fitted to the canvas. Use zoom and pan to inspect readable node and edge labels.':'Actual replay state from the deterministic C-compatible min-heap. The highlighted edges show the newest merge.'}</p></div><span class="lab-tag">${step} / ${max} MERGES</span></div>${controls}<div class="tree-merge-explanation"><small>${activeMerge ? `MERGE ${step} · FREQUENCY ${formatNumber(activeMerge.left.frequency)} + ${formatNumber(activeMerge.right.frequency)} = ${formatNumber(activeMerge.frequency)}` : 'TREE CONSTRUCTION'}</small><p>${explanation}${selectedCode?` Selected leaf code: ${selectedCode}.` : ''}</p></div>${zoom}${renderNodeTree(forestRoots, selected, activeMerge, state.treeZoom, codePathIds)}${notes}${detail}<p class="field-note">Internal nodes show frequency and minimum symbol low used by the heap tie-break. Leaves show the byte label, frequency, and hexadecimal value.</p></section>`;
  }
  function findTreeNode(node, id) { if (!node || id === undefined || id === null) return null; if (node.id === Number(id)) return node; return findTreeNode(node.left, id) || findTreeNode(node.right, id); }
  function findSymbolNode(node,symbol){if(!node)return null;if(node.symbol===symbol)return node;return findSymbolNode(node.left,symbol)||findSymbolNode(node.right,symbol);}
  function treePathNodes(root,symbol){const path=[];function visit(node){if(!node)return false;path.push(node);if(node.symbol===symbol)return true;if(visit(node.left)||visit(node.right))return true;path.pop();return false;}return visit(root)?path:[];}
  function renderNodeTree(roots, selectedId, activeMerge, zoom, codePathIds=new Set()) {
    if (!roots.length) return '<div class="tree-placeholder">No tree nodes are available.</div>';
    const leafEntries = [];
    function countLeaves(node) { if (!node.left && !node.right) return 1; return countLeaves(node.left) + countLeaves(node.right); }
    const leafCount = roots.reduce((sum, root) => sum + countLeaves(root), 0);
    const gap = 128, leftPad = 72, topPad = 58, nodeWidth = 104, nodeHeight = 66, levelGap = 106;
    const separators = Math.max(0, roots.length - 1) * .4;
    const width = Math.max(520, leftPad * 2 + Math.max(0, leafCount - 1 + separators) * gap + nodeWidth);
    const positions = new Map(); let leafCursor = 0, maxDepth = 0;
    function assign(node, depth) {
      maxDepth = Math.max(maxDepth, depth);
      if (!node.left && !node.right) { const x = leftPad + leafCursor++ * gap + nodeWidth / 2; positions.set(node, { x, y: topPad + depth * levelGap, x0: x - nodeWidth / 2, x1: x + nodeWidth / 2 }); return positions.get(node); }
      const left = assign(node.left, depth + 1), right = assign(node.right, depth + 1), x = (left.x + right.x) / 2;
      positions.set(node, { x, y: topPad + depth * levelGap, x0: x - nodeWidth / 2, x1: x + nodeWidth / 2 }); return positions.get(node);
    }
    roots.forEach((root, i) => { assign(root, 0); if (i < roots.length - 1) leafCursor += .4; });
    const height = topPad * 2 + maxDepth * levelGap + nodeHeight;
    const edges = [], nodes = [];
    function draw(node) {
      const p = positions.get(node);
      for (const [child, bit] of [[node.left, '0'], [node.right, '1']]) if (child) {
        const c = positions.get(child), y1 = p.y + nodeHeight / 2, y2 = c.y - nodeHeight / 2, mid = (y1 + y2) / 2;
        const highlight = activeMerge?.parent.id === node.id;
        const pathEdge=codePathIds.has(node.id)&&codePathIds.has(child.id);
        edges.push(`<g class="tree-edge ${highlight ? 'merge-edge' : ''} ${pathEdge?'code-path-edge':''}"><title>${bit === '0' ? 'Left branch, bit 0' : 'Right branch, bit 1'}</title><path pathLength="1" d="M${p.x} ${y1} C${p.x} ${mid},${c.x} ${mid},${c.x} ${y2}"/><rect x="${(p.x + c.x) / 2 - 12}" y="${mid - 10}" width="24" height="20" rx="6"/><text x="${(p.x + c.x) / 2}" y="${mid + 4}">${bit}</text></g>`);
        draw(child);
      }
      const isLeaf = node.symbol >= 0, isCurrent = activeMerge && (node.id === activeMerge.left.id || node.id === activeMerge.right.id || node.id === activeMerge.parent.id);
      const title = isLeaf ? escapeHtml(symbolName(node.symbol)) : `low ${node.low}`;
      const sub = isLeaf ? state.treeOverview ? `0x${node.symbol.toString(16).padStart(2, '0')} · ${node.symbol}` : `0x${node.symbol.toString(16).padStart(2, '0')} · byte ${node.symbol}` : `low symbol ${node.low}`;
      nodes.push(`<g class="tree-node-card ${isLeaf ? 'leaf-card' : 'internal-card'} ${isCurrent ? 'merge-current' : ''} ${codePathIds.has(node.id)?'code-path-node':''} ${Number(selectedId) === node.id ? 'selected' : ''}" data-action="tree-select" data-node="${node.id}" transform="translate(${p.x - nodeWidth / 2},${p.y - nodeHeight / 2})" tabindex="0" role="button" aria-label="${isLeaf ? `Byte ${node.symbol} ${title}, frequency ${node.frequency}` : `Internal node, frequency ${node.frequency}, low symbol ${node.low}`}" ><title>${isLeaf ? `${symbolName(node.symbol)} · byte ${node.symbol} · frequency ${node.frequency}` : `Internal node · frequency ${node.frequency} · low symbol ${node.low}`}</title><rect width="${nodeWidth}" height="${nodeHeight}" rx="9"/>${isLeaf ? `<text x="${nodeWidth / 2}" y="22" class="tree-symbol-label">${title}</text><text x="${nodeWidth / 2}" y="40" class="tree-frequency-label">freq ${formatNumber(node.frequency)}</text><text x="${nodeWidth / 2}" y="55" class="tree-low-label">${sub}</text>` : `<text x="${nodeWidth / 2}" y="25" class="tree-frequency-label">${formatNumber(node.frequency)}</text><text x="${nodeWidth / 2}" y="45" class="tree-internal-label">${state.treeOverview ? `LOW ${node.low}` : `INTERNAL · LOW ${node.low}`}</text>`}</g>`);
    }
    roots.forEach(draw);
    return `<div class="tree-viewport" id="treeViewport"><svg class="tree-svg" width="${Math.ceil(width * zoom)}" height="${Math.ceil(height * zoom)}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Huffman forest after ${activeMerge ? 'merge ' + activeMerge.parent.id : 'current step'}">${edges.join('')}${nodes.join('')}</svg></div>`;
  }
  function changeTreeZoom(factor){
    const viewport=$('#treeViewport'),svg=$('.tree-svg',viewport||document);if(!viewport||!svg)return;
    state.treeZoom=Math.max(.025,Math.min(6,Math.round(state.treeZoom*factor*1000)/1000));
    const box=svg.viewBox.baseVal;svg.setAttribute('width',String(Math.ceil(box.width*state.treeZoom)));svg.setAttribute('height',String(Math.ceil(box.height*state.treeZoom)));
    const label=$('.tree-tools>span b');if(label)label.textContent=`${Math.round(state.treeZoom*100)}%`;
    requestAnimationFrame(()=>viewport.scrollTo({left:Math.max(0,state.treeCenterX*viewport.scrollWidth-viewport.clientWidth/2),top:Math.max(0,state.treeCenterY*viewport.scrollHeight-viewport.clientHeight/2),behavior:'smooth'}));
  }
  function fitTreeToView(){
    const viewport=$('#treeViewport'),svg=$('.tree-svg',viewport||document);if(!viewport||!svg)return;
    let bounds;try{bounds=svg.getBBox();}catch{bounds=null;}
    const box=svg.viewBox.baseVal,boundsWidth=(bounds?.width||box.width)+36,boundsHeight=(bounds?.height||box.height)+36;
    const fit=Math.min((viewport.clientWidth-36)/boundsWidth,(viewport.clientHeight-36)/boundsHeight);
    if(!Number.isFinite(fit)||fit<=0)return;
    state.treeZoom=Math.max(.025,Math.min(6,fit));state.treeCenterX=Math.max(0,Math.min(1,((bounds?.x||0)+(bounds?.width||box.width)/2)/box.width));state.treeCenterY=Math.max(0,Math.min(1,((bounds?.y||0)+(bounds?.height||box.height)/2)/box.height));
    svg.setAttribute('width',String(Math.ceil(box.width*state.treeZoom)));svg.setAttribute('height',String(Math.ceil(box.height*state.treeZoom)));
    const label=$('.tree-tools>span b');if(label)label.textContent=`${Math.round(state.treeZoom*100)}%`;
    requestAnimationFrame(()=>viewport.scrollTo({left:Math.max(0,state.treeCenterX*viewport.scrollWidth-viewport.clientWidth/2),top:Math.max(0,state.treeCenterY*viewport.scrollHeight-viewport.clientHeight/2),behavior:'smooth'}));
  }
  function renderStackLab(replay) {
    const events = replay.codeEvents, position = Math.max(0, Math.min(events.length - 1, state.visualPosition)), event = events[position];
    const table = replay.codeRows.map(row => `<tr><td><button class="code-symbol-link" data-action="lab-select-code" data-symbol="${row.symbol}" title="Show ${escapeHtml(symbolName(row.symbol))} path in the Huffman tree">${escapeHtml(symbolName(row.symbol))} <small>${row.symbol}</small></button></td><td>${formatNumber(row.frequency)}</td><td class="mono">${replay.codeMap.has(row.symbol) && replay.codeEvents.slice(0, position + 1).some(item => item.leaf && item.current.symbol === row.symbol) ? replay.codeMap.get(row.symbol) : '·'}</td><td>${replay.codeMap.has(row.symbol) ? replay.codeMap.get(row.symbol).length : 0}</td></tr>`).join('');
    return `<div class="lab-heading"><div><h2>Iterative code generation</h2><p>make_codes() uses an explicit LIFO stack; right is pushed before left so left (0) is processed first.</p></div><span class="lab-tag">${events.length} STACK EVENTS</span></div><div class="operation-bar"><button class="icon-button" data-action="heap-prev" ${position <= 0 ? 'disabled' : ''}>←</button><button class="button button-secondary button-small" data-action="heap-play">${state.traceTimer ? 'Pause' : 'Play traversal'}</button><button class="icon-button" data-action="heap-next" ${position >= events.length - 1 ? 'disabled' : ''}>→</button><input type="range" min="0" max="${Math.max(0, events.length - 1)}" value="${position}" id="heapCursor"><b>${position + 1} / ${events.length}</b></div><div class="stack-state"><div><small>CURRENT OPERATION</small><b>${escapeHtml(event?.title || '')}</b><span>Path so far: <code>${event?.bits || '(root)'}</code></span></div><aside><small>STACK · TOP FIRST</small>${[...(event?.stack || [])].reverse().map(item => `<span>${nodeLabel(item.node)} <code>${item.bits || 'ε'}</code></span>`).join('') || '<span class="field-note">Empty</span>'}</aside></div><div class="table-wrap code-table-wrap"><table><thead><tr><th>SYMBOL</th><th>FREQUENCY</th><th>HUFFMAN CODE</th><th>LENGTH</th></tr></thead><tbody>${table}</tbody></table></div><div class="prefix-note"><b>Prefix-free by construction</b><span>No leaf is an ancestor of another leaf, so one code cannot be the prefix of a different symbol’s code.</span></div>`;
  }
  function renderEncodeLab(replay) {
    const byteIndex = Math.max(0, Math.min(replay.packed.length - 1, Math.floor((state.encodingBitPosition || 0) / 8))), outputByte = replay.packed[byteIndex] || 0, bits = Array.from({ length: 8 }, (_, i) => outputByte >> (7 - i) & 1).join('');
    const source = replay.raw.slice(0, Math.min(18, replay.raw.length));
    return `<div class="lab-heading"><div><h2>Bits to packed bytes</h2><p>Codes are concatenated in source order; bits are written most-significant first. The dock advances one actual output bit at a time.</p></div><span class="lab-tag">${formatNumber(replay.bitCount)} TOTAL BITS</span></div><div class="encode-stats"><div><small>PACKED BYTES</small><b>${formatNumber(replay.packed.length)}</b></div><div><small>TREE SERIALIZATION</small><b>${formatNumber(replay.treeBytes.length)} B</b></div><div><small>PAD BITS</small><b>${(replay.packed.length * 8 - replay.bitCount)} zero bits</b></div></div><div class="source-code-strip"><small>SOURCE BYTES → CODE WORDS</small><div>${[...source].map((byte, i) => `<span><b>${symbolName(byte)}</b><code>${replay.codeMap.get(byte)}</code><i>${i === source.length - 1 ? '' : '·'}</i></span>`).join('') || 'Empty block'}</div></div><div class="bitstream-panel"><small>PACKED BITSTREAM PREVIEW · FIRST 256 BITS</small><div class="bitstream">${[...replay.packed.slice(0, 32)].map((byte, i) => `<button data-action="select-output-byte" data-byte="${i}" class="${i === byteIndex ? 'selected' : ''}"><i>${i}</i><code>${byte.toString(2).padStart(8, '0')}</code></button>`).join('')}</div></div><div class="output-byte-detail"><label>Inspect output byte <input id="encodingByte" type="number" min="0" max="${Math.max(0, replay.packed.length - 1)}" value="${byteIndex}"></label><div>${bits.split('').map((bit, i) => `<span class="bit-cell bit-${bit} ${(state.encodingBitPosition||0)%8===i?'bit-current':''}"><small>pos ${7 - i}</small>${bit}</span>`).join('')}</div><p>Byte offset ${byteIndex} · archive offset ${replay.archiveBlock.offset + 22 + replay.treeBytes.length + byteIndex} · global bit offsets ${byteIndex * 8}–${Math.min(replay.bitCount - 1, byteIndex * 8 + 7)}.</p><p class="field-note">Current event: bit ${Math.min(state.encodingBitPosition||0,replay.bitCount-1)} of ${replay.bitCount}; MSB-first position ${7-((state.encodingBitPosition||0)&7)} in packed byte ${byteIndex}.</p></div><div class="crosscheck-list">${Object.entries(replay.checks).map(([label, ok]) => `<span class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '!'} ${label}</span>`).join('')}</div>`;
  }
  function renderArchiveLab(replay) {
    const archive = state.archive, headerSize = 21, indexSize = 40 * archive.blockCount, csvHeaderBytes = archive.headerLength, payloadOffset = replay.archiveBlock.offset;
    const selected = state.selectedSegment || 'file-header'; const visibleBlocks = archive.blocks.slice(0, 8), currentBlock = archive.blocks[replay.block]; if (currentBlock && !visibleBlocks.includes(currentBlock)) visibleBlocks.push(currentBlock);
    const segments = [{ id: 'file-header', name: 'File header', size: 21, offset: 0, detail: 'Magic HCSV, version, block count, total rows, and CSV header length.', source: 'compress_csv()' }, { id: 'csv-header', name: 'CSV header', size: csvHeaderBytes, offset: 21, detail: archive.header ? archive.header.trim() : 'No header row in this archive.', source: 'compress_csv()' }, { id: 'block-index', name: 'Block index', size: indexSize, offset: 21 + csvHeaderBytes, detail: `${archive.blockCount} × 40-byte entries with timestamps, absolute offsets, stored size, and raw size.`, source: 'compress_csv()' }, ...visibleBlocks.map(block => ({ id: `block-${block.number - 1}`, name: `Block ${block.number}`, size: block.size, offset: block.offset, detail: `Timestamp ${block.first}–${block.last} · raw ${formatBytes(block.raw)} · stored ${formatBytes(block.size)} · ${block.bits} bits.`, source: 'write_block()' }))];
    const block = archive.blocks[replay.block]; const blockHeader = replay.archiveBlock.offset;
    return `<div class="lab-heading"><div><h2>Archive assembly</h2><p>The HCSV structure and selected block are read from the real generated archive.</p></div><span class="lab-tag">${formatBytes(archive.size)} TOTAL</span></div><div class="archive-segments">${segments.map(segment => `<button class="archive-segment ${selected === segment.id ? 'active' : ''}" data-action="archive-segment" data-segment="${segment.id}" style="--segment:${Math.max(2, segment.size / archive.size * 100)}%"><span>${escapeHtml(segment.name)}</span><b>${formatBytes(segment.size)}</b></button>`).join('')}</div><div class="segment-detail"><small>${escapeHtml(segments.find(item => item.id === selected)?.source || 'write_block()')}</small><h3>${escapeHtml(segments.find(item => item.id === selected)?.name || 'File header')}</h3><p>${escapeHtml(segments.find(item => item.id === selected)?.detail || '')}</p><code>Offset ${formatNumber(segments.find(item => item.id === selected)?.offset || 0)} · ${formatBytes(segments.find(item => item.id === selected)?.size || 0)}</code></div><div class="block-header-fields"><b>BLOCK ${replay.block + 1} HEADER · 22 BYTES</b><span>raw length <i>${block.raw}</i></span><span>encoded bits <i>${block.bits}</i></span><span>tree length <i>${block.treeBytes} B</i></span><span>FNV-1a <i>0x${replay.storedChecksum.toString(16).padStart(8, '0')}</i></span><span>payload <i>${block.size - 22 - block.treeBytes} B</i></span><p>Tree bytes use preorder serialization: 0 marks an internal node; 1 is followed by one symbol byte for a leaf.</p></div>`;
  }
  function traceWorkspace() {
    const trace = state.trace; const steps = state.traceSteps; const active = steps[state.traceStep];
    return `<div class="trace-controls"><button class="icon-button" data-action="trace-prev" aria-label="Previous step" ${state.traceStep === 0 ? 'disabled' : ''}>←</button><button class="button button-secondary button-small" data-action="trace-play">${state.traceTimer ? 'Pause' : 'Play'}</button><button class="icon-button" data-action="trace-next" aria-label="Next step" ${state.traceStep >= steps.length - 1 ? 'disabled' : ''}>→</button><button class="text-button" data-action="trace-reset">Reset</button><div class="speed-control"><label for="traceSpeed">Speed</label><input id="traceSpeed" type="range" min="400" max="2000" step="100" value="${state.traceSpeed}"><span id="speedValue">${(state.traceSpeed / 1000).toFixed(1)}s</span></div><b>STEP ${String(state.traceStep + 1).padStart(2, '0')} / ${String(steps.length).padStart(2, '0')}</b></div><div class="trace-progress">${steps.map((_, i) => `<i class="${i < state.traceStep ? 'passed' : i === state.traceStep ? 'current' : ''}"></i>`).join('')}</div>${renderTraceStep(trace, active)}`;
  }
  function renderTraceStep(trace, step) {
    const stage = step.type;
    if (stage === 'frequency') {
      const sorted = [...trace.frequencies].sort((a, b) => b.frequency - a.frequency);
      const max = sorted[0]?.frequency || 1;
      return `<div class="trace-stage"><div class="trace-stage-head"><span>01</span><div><h2>Count the bytes</h2><p>The C engine counts the byte values in this block before it builds a tree.</p></div></div><div class="frequency-summary"><b>${formatNumber(sorted.length)}</b><span>distinct byte values</span><b>${formatNumber(sorted.reduce((n, item) => n + item.frequency, 0))}</b><span>bytes in block</span></div><div class="frequency-grid">${sorted.slice(0, 40).map(item => `<div class="frequency-item"><span>${escapeHtml(symbolName(item.symbol))} <small>${item.symbol.toString(16).padStart(2, '0')}</small></span><i><b style="width:${Math.max(2, item.frequency / max * 100)}%"></b></i><strong>${formatNumber(item.frequency)}</strong></div>`).join('')}</div>${sorted.length > 40 ? `<p class="field-note">Showing the 40 most frequent values of ${sorted.length}.</p>` : ''}</div>`;
    }
    if (stage === 'merge') {
      const merge = trace.merges[step.index];
      return `<div class="trace-stage"><div class="trace-stage-head"><span>02</span><div><h2>Join the two lightest nodes</h2><p>This merge was emitted from the C engine’s min-heap during tree construction.</p></div></div><div class="merge-equation"><div class="merge-node"><small>${escapeHtml(symbolName(merge.left.symbol))}</small><b>${formatNumber(merge.left.frequency)}</b></div><span>+</span><div class="merge-node"><small>${escapeHtml(symbolName(merge.right.symbol))}</small><b>${formatNumber(merge.right.frequency)}</b></div><span>=</span><div class="merge-node parent-node"><small>Parent frequency</small><b>${formatNumber(merge.frequency)}</b></div></div><div class="merge-counter">MERGE ${step.index + 1} OF ${trace.merges.length}</div>${renderTreeSvg(trace, step.index)}</div>`;
    }
    if (stage === 'tree') return `<div class="trace-stage"><div class="trace-stage-head"><span>03</span><div><h2>The completed Huffman tree</h2><p>Leaves represent bytes; each left edge is 0 and each right edge is 1. Internal frequencies are sums.</p></div></div>${renderTreeSvg(trace, trace.merges.length - 1, true)}</div>`;
    if (stage === 'codes') return `<div class="trace-stage"><div class="trace-stage-head"><span>04</span><div><h2>Read the paths as codes</h2><p>The code words below come from the finished tree for this selected block.</p></div></div><div class="code-list">${trace.codes.map(code => `<div><span>${escapeHtml(symbolName(code.symbol))}<small>byte ${code.symbol}</small></span><code>${code.bits}</code><b>${formatNumber(trace.frequencies.find(x => x.symbol === code.symbol)?.frequency || 0)}</b></div>`).join('')}</div></div>`;
    return `<div class="trace-stage"><div class="trace-stage-head"><span>05</span><div><h2>Encode and pack</h2><p>Each source byte is replaced with its code. The implementation reports the bit count and resulting packed byte length.</p></div></div><div class="encode-stats"><div><small>ENCODED BITS</small><b>${formatNumber(trace.bitCount)}</b></div><div><small>PACKED BYTES</small><b>${formatNumber(trace.packedBytes)}</b></div><div><small>FINAL BYTE PADDING</small><b>${(trace.packedBytes * 8 - trace.bitCount).toLocaleString()} bits</b></div></div><div class="encoded-preview"><small>ENCODED BIT PREVIEW · FIRST ${trace.encodedPreview.length} BITS</small><code>${(trace.encodedPreview.match(/.{1,8}/g) || []).map(group => `<span>${group}</span>`).join(' ') || 'No preview bytes'}</code></div><p class="field-note">The archive block also stores its Huffman tree and checksum. This is a trace of one block, not a single global archive tree.</p></div>`;
  }
  function symbolName(value) {
    const known = { 0: 'NUL', 9: 'TAB', 10: 'LF', 13: 'CR', 32: 'SPACE', 34: 'QUOTE', 44: 'COMMA' };
    if (known[value]) return known[value];
    if (value >= 33 && value <= 126) return String.fromCharCode(value);
    return `0x${value.toString(16).padStart(2, '0')}`;
  }
  function buildTraceTree(trace, throughMerge) {
    const nodes = new Map(trace.frequencies.map(item => [item.symbol, { symbol: item.symbol, frequency: item.frequency, left: null, right: null }]));
    for (let i = 0; i <= throughMerge; i++) {
      const merge = trace.merges[i]; if (!merge) continue;
      const take = (symbol, frequency) => {
        for (const [key, node] of nodes) if (node.frequency === frequency && node.symbol === symbol) { nodes.delete(key); return node; }
        return { symbol, frequency, left: null, right: null };
      };
      const left = take(merge.left.symbol, merge.left.frequency), right = take(merge.right.symbol, merge.right.frequency);
      const key = `p${i}`; nodes.set(key, { symbol: -1, frequency: merge.frequency, left, right });
    }
    return [...nodes.values()].sort((a, b) => b.frequency - a.frequency)[0] || null;
  }
  function renderTreeSvg(trace, throughMerge, final = false) {
    const root = buildTraceTree(trace, throughMerge); if (!root) return '';
    const leaves = [];
    (function visit(node, depth) { if (!node.left && !node.right) { leaves.push({ node, depth }); return; } visit(node.left, depth + 1); visit(node.right, depth + 1); })(root, 0);
    const width = Math.max(680, leaves.length * 52), levelGap = 66, height = Math.max(230, (Math.max(...leaves.map(x => x.depth)) + 1) * levelGap + 45);
    const positions = new Map(); leaves.forEach((item, i) => positions.set(item.node, { x: 28 + (width - 56) * (i + 0.5) / leaves.length, y: height - 24 }));
    function place(node) {
      if (positions.has(node)) return positions.get(node);
      const left = place(node.left), right = place(node.right); const point = { x: (left.x + right.x) / 2, y: Math.min(left.y, right.y) - levelGap };
      positions.set(node, point); return point;
    }
    place(root);
    const edges = [], nodes = [];
    function draw(node) {
      const point = positions.get(node);
      if (node.left) { const child = positions.get(node.left); edges.push(`<path d="M${point.x},${point.y + 14} L${child.x},${child.y - 14}"/><text x="${(point.x + child.x) / 2 - 8}" y="${(point.y + child.y) / 2}" class="edge-label">0</text>`); draw(node.left); }
      if (node.right) { const child = positions.get(node.right); edges.push(`<path d="M${point.x},${point.y + 14} L${child.x},${child.y - 14}"/><text x="${(point.x + child.x) / 2 + 3}" y="${(point.y + child.y) / 2}" class="edge-label">1</text>`); draw(node.right); }
      nodes.push(`<g class="tree-node ${node.symbol < 0 ? 'tree-parent' : 'tree-leaf'}" transform="translate(${point.x},${point.y})"><circle r="14"/><text y="4">${node.symbol < 0 ? '+' : escapeHtml(symbolName(node.symbol).slice(0, 3))}</text><text y="29" class="node-frequency">${formatNumber(node.frequency)}</text></g>`);
    }
    draw(root);
    return `<div class="tree-canvas ${final ? 'tree-final' : ''}"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Huffman tree at merge ${throughMerge + 1}"><g class="tree-edges">${edges.join('')}</g>${nodes.join('')}</svg></div>`;
  }
  async function loadTrace() {
    if (!state.archiveId || !state.engineReady) return;
    const blockNumber = Number($('#traceBlockNumber').value); const buttonEl = $('[data-action="load-trace"]');
    if (!Number.isInteger(blockNumber) || blockNumber < 1 || blockNumber > state.archive.blockCount) { notify(`Choose a block from 1 to ${state.archive.blockCount}.`, 'error'); return; }
    buttonEl.disabled = true; buttonEl.textContent = 'Tracing…';
    try {
      const response = await api('/api/trace', { fileId: state.archiveId, blockNumber }); state.trace = response.trace; state.selectedPlanBlock = blockNumber - 1;
      const rawBlocks = await ensureRawBlocks();
      state.replay = replayBlock(rawBlocks[blockNumber - 1], response.trace, state.archive, blockNumber - 1);
      state.visualTab = 'hash'; state.labStage = 'ingest'; state.hashPosition = 0; state.visualPosition = 0; state.ingestPosition = 0; state.encodingBitPosition = 0; state.selectedTreeNode = null; state.treePresentation = false; state.treeOverview = false; state.treeZoom = 1; state.treeCenterX = .5; state.treeCenterY = .5;
      addActivity('Traced', `${state.archive.name} · block ${blockNumber}`, state.replay.match ? 'C and browser replay match' : 'Replay comparison failed', { block: blockNumber });
      render();
    } catch (error) { notify(error.message, 'error'); buttonEl.disabled = false; buttonEl.innerHTML = `${icon('tree')} Load C trace`; }
  }
  async function ensureRawBlocks() {
    if (state.archive.rawBlocks) return state.archive.rawBlocks;
    const restored = await api('/api/decompress', { fileId: state.archiveId });
    const response = await fetch(`/api/download?id=${encodeURIComponent(restored.file.id)}`);
    if (!response.ok) throw new Error('The C engine could not provide decoded block bytes.');
    const csvBytes = new Uint8Array(await response.arrayBuffer());
    if (csvBytes.length !== state.archive.headerLength + state.archive.rawOffsets.at(-1)) throw new Error('Decoded CSV length does not match the archive block index.');
    state.archive.rawCsv = csvBytes;
    const count = state.archive.blockCount, offsets = state.archive.rawOffsets, headerLength = state.archive.headerLength;
    const rawBlocks = new Proxy({ length: count }, { get(target, key) {
      if (key === 'length') return count;
      if (typeof key === 'string' && /^\d+$/.test(key)) { const index = Number(key); if (index < 0 || index >= count) return undefined; return csvBytes.subarray(headerLength + offsets[index], headerLength + offsets[index + 1]); }
      return Reflect.get(target, key);
    } });
    state.archive.rawBlocks = rawBlocks;
    return rawBlocks;
  }
  function replayBlock(raw, cTrace, archive, blockIndex) {
    if (!(raw instanceof Uint8Array)) throw new Error('No decoded bytes are available for the selected archive block.');
    const frequencies = new Uint32Array(256), buckets = Array.from({ length: 257 }, () => []), firstSeen = new Int32Array(256).fill(-1);
    const checkpointEvery = 65536, checkpoints = [{ at: 0, frequencies: new Uint32Array(256), firstSeen: new Int32Array(256).fill(-1) }];
    for (let i = 0; i < raw.length; i++) {
      const byte = raw[i], slot = byte * 31 % 257;
      frequencies[byte]++;
      if (firstSeen[byte] < 0) { firstSeen[byte] = i; buckets[slot].unshift(byte); }
      if ((i + 1) % checkpointEvery === 0) checkpoints.push({ at: i + 1, frequencies: new Uint32Array(frequencies), firstSeen: new Int32Array(firstSeen) });
    }
    if (checkpoints.at(-1).at !== raw.length) checkpoints.push({ at: raw.length, frequencies: new Uint32Array(frequencies), firstSeen: new Int32Array(firstSeen) });
    const heapOps = [], compare = (a, b) => a.frequency === b.frequency ? a.low < b.low : a.frequency < b.frequency;
    const heap = [];
    const snapshotHeap = () => heap.slice();
    const pushHeap = node => {
      let pos = heap.length; heap.push(node);
      while (pos > 0) {
        const parent = Math.floor((pos - 1) / 2); heapOps.push({ title: `Compare ${nodeLabel(heap[pos])} with parent ${nodeLabel(heap[parent])}`, kind: 'compare', current: pos, other: parent, heap: snapshotHeap() });
        if (!compare(heap[pos], heap[parent])) break;
        [heap[pos], heap[parent]] = [heap[parent], heap[pos]]; heapOps.push({ title: 'Bubble the lighter node up', kind: 'swap', current: parent, other: pos, heap: snapshotHeap() }); pos = parent;
      }
      heapOps.push({ title: `Insert ${nodeLabel(node)} into the min-heap`, kind: 'insert', current: pos, other: -1, heap: snapshotHeap() });
    };
    const popHeap = () => {
      const first = heap[0], last = heap.pop();
      if (heap.length) { heap[0] = last; heapOps.push({ title: `Replace the root with the last array item`, kind: 'replace', current: 0, other: heap.length, heap: snapshotHeap() }); }
      let pos = 0;
      while (2 * pos + 1 < heap.length) {
        let child = 2 * pos + 1;
        if (child + 1 < heap.length && compare(heap[child + 1], heap[child])) child++;
        heapOps.push({ title: `Compare parent with smaller child at array index ${child}`, kind: 'compare', current: pos, other: child, heap: snapshotHeap() });
        if (!compare(heap[child], last)) break;
        [heap[pos], heap[child]] = [heap[child], heap[pos]]; heapOps.push({ title: 'Bubble the smaller child down', kind: 'swap', current: child, other: pos, heap: snapshotHeap() }); pos = child;
      }
      if (heap.length) heap[pos] = last;
      heapOps.push({ title: `Extract minimum ${nodeLabel(first)}`, kind: 'extract', current: 0, other: -1, heap: snapshotHeap() });
      return first;
    };
    let nodeId = 0;
    for (let slot = 0; slot < buckets.length; slot++) for (const symbol of buckets[slot]) pushHeap({ id: nodeId++, symbol, frequency: frequencies[symbol], low: symbol, left: null, right: null });
    const initialHeap = snapshotHeap(); const merges = [];
    while (heap.length > 1) {
      const left = popHeap(), right = popHeap(), parent = { id: nodeId++, symbol: -1, frequency: left.frequency + right.frequency, low: Math.min(left.low, right.low), left, right };
      merges.push({ left, right, parent, frequency: parent.frequency, heapBeforePush: snapshotHeap() }); pushHeap(parent);
    }
    const root = heap[0] || null;
    const stack = root ? [{ node: root, bits: '' }] : []; const codeEvents = [], codeMap = new Map();
    while (stack.length) {
      const current = stack.pop(); codeEvents.push({ title: `Pop ${nodeLabel(current.node)} from the explicit stack`, current: current.node, bits: current.bits, stack: stack.map(item => ({ ...item })) });
      if (current.node.symbol >= 0) {
        const bits = current.bits || '0'; codeMap.set(current.node.symbol, bits); codeEvents.push({ title: `Reach leaf ${symbolName(current.node.symbol)} and record code ${bits}`, current: current.node, bits, stack: stack.map(item => ({ ...item })), leaf: true });
      } else {
        stack.push({ node: current.node.right, bits: current.bits + '1' }); stack.push({ node: current.node.left, bits: current.bits + '0' });
        codeEvents.push({ title: 'Push right (1), then left (0); left is processed next', current: current.node, bits: current.bits, stack: stack.map(item => ({ ...item })) });
      }
    }
    const codeRows = [...codeMap].sort((a, b) => a[0] - b[0]).map(([symbol, bits]) => ({ symbol, bits, frequency: frequencies[symbol] }));
    const bitCount = raw.reduce((sum, byte) => sum + codeMap.get(byte).length, 0); const packed = new Uint8Array(Math.ceil(bitCount / 8)); let bitPos = 0;
    for (const byte of raw) for (const bit of codeMap.get(byte)) { if (bit === '1') packed[Math.floor(bitPos / 8)] |= 1 << (7 - bitPos % 8); bitPos++; }
    const serialized = []; const stackNodes = root ? [root] : [];
    while (stackNodes.length) { const node = stackNodes.pop(); if (node.symbol >= 0) { serialized.push(1, node.symbol); } else { serialized.push(0); stackNodes.push(node.right, node.left); } }
    const treeBytes = new Uint8Array(serialized); const decoded = decodeBytesFromTree(raw.length, bitCount, packed, root);
    const block = archive.blocks[blockIndex], bytes = archive.bytes, at = block.offset, treeSize = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint16(at + 16, true);
    const storedTree = bytes.subarray(at + 22, at + 22 + treeSize), storedPayload = bytes.subarray(at + 22 + treeSize, at + block.size);
    const cFreq = [...cTrace.frequencies].sort((a, b) => a.symbol - b.symbol), jsFreq = [...frequencies].map((frequency, symbol) => ({ symbol, frequency })).filter(item => item.frequency);
    const freqMatch = JSON.stringify(cFreq) === JSON.stringify(jsFreq);
    const codesMatch = cTrace.codes.length === codeRows.length && cTrace.codes.every(c => codeMap.get(c.symbol) === c.bits);
    const mergesMatch = cTrace.merges.length === merges.length && cTrace.merges.every((m, i) => m.left.symbol === merges[i].left.symbol && m.left.frequency === merges[i].left.frequency && m.right.symbol === merges[i].right.symbol && m.right.frequency === merges[i].right.frequency && m.frequency === merges[i].frequency);
    const treeMatch = equalBytes(treeBytes, storedTree), packedMatch = equalBytes(packed, storedPayload), bitMatch = bitCount === cTrace.bitCount && bitCount === block.bits, decodeMatch = equalBytes(decoded, raw), checksum = fnv1a(raw), storedChecksum = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(at + 18, true);
    return { raw, frequencies, buckets, firstSeen, checkpoints, checkpointEvery, heapOps, initialHeap, merges, root, codeEvents, codeRows, codeMap, bitCount, packed, treeBytes, block: blockIndex, archiveBlock: block, match: freqMatch && codesMatch && mergesMatch && treeMatch && packedMatch && bitMatch && decodeMatch && checksum === storedChecksum, checks: { freqMatch, codesMatch, mergesMatch, treeMatch, packedMatch, bitMatch, decodeMatch, checksumMatch: checksum === storedChecksum }, checksum, storedChecksum };
  }
  function nodeLabel(node) { return node.symbol >= 0 ? `${symbolName(node.symbol)} (${node.frequency})` : `subtree ${node.low} (${node.frequency})`; }
  function equalBytes(a, b) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function fnv1a(bytes) { let hash = 2166136261; for (const byte of bytes) { hash ^= byte; hash = Math.imul(hash, 16777619) >>> 0; } return hash >>> 0; }
  function decodeBytesFromTree(rawLength, bitCount, packed, root) {
    const output = new Uint8Array(rawLength); if (!root) return output; let pos = 0, node = root;
    if (root.symbol >= 0) { if (bitCount !== rawLength) throw new Error('Single-symbol block uses an unexpected bit count.'); output.fill(root.symbol); return output; }
    for (let i = 0; i < bitCount && pos < rawLength; i++) { const bit = packed[i >> 3] >> (7 - (i & 7)) & 1; node = bit ? node.right : node.left; if (!node) throw new Error('Replay encountered an invalid Huffman edge.'); if (node.symbol >= 0) { output[pos++] = node.symbol; node = root; } }
    if (pos !== rawLength) throw new Error('Replay did not reconstruct the expected raw block length.'); return output;
  }
  function moveTrace(delta) { state.traceStep = Math.max(0, Math.min(state.traceSteps.length - 1, state.traceStep + delta)); render(); }
  function pauseTrace() { clearInterval(state.traceTimer); state.traceTimer = null; }
  function playTrace() {
    if (!state.trace) return;
    if (state.traceStep >= state.traceSteps.length - 1) state.traceStep = -1;
    state.traceTimer = setInterval(() => { if (state.traceStep >= state.traceSteps.length - 1) { pauseTrace(); render(); return; } state.traceStep++; render(); }, state.traceSpeed);
    state.traceStep++; render();
  }
  function resetTrace() { pauseTrace(); state.traceStep = 0; render(); }
  function visualMax() {
    if (!state.replay) return 0;
    return state.visualTab === 'heap' ? Math.max(0, state.replay.heapOps.length - 1) : state.visualTab === 'tree' ? state.replay.merges.length : state.visualTab === 'stack' ? Math.max(0, state.replay.codeEvents.length - 1) : 0;
  }
  function setVisualPosition(position) { const previous=state.visualPosition; state.visualPosition = Math.max(0, Math.min(visualMax(), position)); render(); if(state.visualTab==='tree'&&state.labStage==='tree'&&state.visualPosition===visualMax()&&previous<visualMax())requestAnimationFrame(fitTreeToView); }
  function playVisual() {
    if (!state.replay) return;
    if (state.visualPosition >= visualMax()) state.visualPosition = -1;
    state.traceTimer = setInterval(() => { if (state.visualPosition >= visualMax()) { pauseTrace(); render(); return; } state.visualPosition++; render(); }, state.traceSpeed);
    state.visualPosition++; render();
  }
  function setHashPosition(position) { if (!state.replay) return; state.hashPosition = Math.max(0, Math.min(state.replay.raw.length, position)); render(); }
  function startHashPlay() {
    if (!state.replay) return;
    if (state.hashPosition >= state.replay.raw.length) state.hashPosition = -1;
    state.hashPlayback = setInterval(() => { if (state.hashPosition >= state.replay.raw.length) { stopHashPlay(); render(); return; } state.hashPosition++; render(); }, Math.min(800, state.traceSpeed)); render();
  }
  function stopHashPlay() { clearInterval(state.hashPlayback); state.hashPlayback = null; }
  function jumpHash(kind) {
    if (!state.replay) return;
    const replay = state.replay, position = state.hashPosition, snapshot = hashSnapshot(replay, position);
    for (let i = position; i < replay.raw.length; i++) {
      const byte = replay.raw[i], seen = snapshot.frequencies[byte] > 0;
      if ((kind === 'insert' && !seen) || (kind === 'increment' && seen)) { setHashPosition(i); return; }
      snapshot.frequencies[byte]++;
    }
    notify(`No further ${kind === 'insert' ? 'new byte insertions' : 'frequency increments'} in this block.`, 'info');
  }
  function renderExperiments() {
    const source = state.csvFile;
    return `${pageHeader('MEASURED BLOCK-SIZE STUDY', 'Experiments', 'Run the actual C compressor several times with different block sizes and compare measured HCSV outputs.', source ? button('Change CSV', 'choose-csv', 'button button-secondary') : button('Choose CSV', 'choose-csv', 'button button-primary'))}
      <section class="panel experiment-config"><div class="panel-head">${sectionTitle('Block-size comparison', source ? `Source: ${escapeHtml(source.name)} · ${formatBytes(source.size)}` : 'Load a CSV before starting a run')}</div><form id="experimentForm"><label>Rows per block values <span>comma separated · up to six actual C runs</span><input name="sizes" value="${state.experimentSizes || '100, 500, 1000, 5000'}" placeholder="100, 500, 1000" ${state.experimentRunning ? 'disabled' : ''}></label><button class="button button-primary" type="submit" ${!source || !state.csvId || !state.engineReady || state.experimentRunning ? 'disabled' : ''}>${icon('activity')} ${state.experimentRunning ? 'C engine runs in progress…' : 'Run measured comparison'}</button><small>Each run creates a new uniquely named archive through the current backend. No output is overwritten.</small></form></section>
      ${state.experiment.length ? `<section class="panel experiment-results"><div class="panel-head">${sectionTitle('Measured results', 'Sizes and metadata returned by the C engine')}</div><div class="table-wrap"><table><thead><tr><th>ROWS / BLOCK</th><th>BLOCKS</th><th>ARCHIVE SIZE</th><th>SPACE SAVED</th><th>TREE BYTES</th><th>INDEX + HEADERS</th><th>OUTPUT</th></tr></thead><tbody>${state.experiment.map(item => { const saved = item.originalBytes ? (1 - item.archiveBytes / item.originalBytes) * 100 : 0; return `<tr><td>${formatNumber(item.rowsPerBlock)}</td><td>${formatNumber(item.blocks)}</td><td>${formatBytes(item.archiveBytes)}</td><td>${saved.toFixed(2)}%</td><td>${formatBytes(item.trees)}</td><td>${formatBytes(item.overhead)}</td><td><a class="text-button" href="/api/download?id=${encodeURIComponent(item.id)}" download="${escapeHtml(item.name)}">Download</a></td></tr>`; }).join('')}</tbody></table></div><div class="experiment-bars">${state.experiment.map(item => `<div><span>${item.rowsPerBlock} rows</span><i><b style="width:${Math.max(1, Math.min(100, item.archiveBytes / Math.max(...state.experiment.map(x => x.archiveBytes)) * 100))}%"></b></i><strong>${formatBytes(item.archiveBytes)}</strong></div>`).join('')}</div><p class="field-note">All listed values are measured archive outputs. Tree and index/header overhead are reported by the C engine’s <code>info</code> command; the selected archive’s byte-level layout can be inspected in Archive explorer.</p></section>` : emptyState('No experiment runs yet', 'Load a dataset, set several rows-per-block values, and run real compression for each.')}
      <div class="pipeline-note"><span class="pipeline-line"></span><div><b>What block size changes</b><p>Smaller blocks add index and tree overhead but can narrow the set of blocks a timestamp query decodes. Larger blocks reduce per-block metadata and can improve compression while making queries less selective.</p></div></div>`;
  }
  async function runExperiment(event) {
    event.preventDefault(); if (!state.csvId || !state.engineReady) return;
    const values = String(new FormData(event.currentTarget).get('sizes')).split(',').map(value => Number(value.trim())).filter(Number.isFinite);
    const sizes = [...new Set(values)];
    if (!sizes.length || sizes.length > 6 || sizes.some(size => !Number.isInteger(size) || size < 1 || size > 1000000)) { notify('Enter one to six integer block sizes from 1 to 1,000,000.', 'error'); return; }
    state.experimentSizes = sizes.join(', '); state.experimentRunning = true; state.experiment = []; render();
    state.experiment = [];
    try {
      for (const rowsPerBlock of sizes) {
        const run = await api('/api/compress', { fileId: state.csvId, rowsPerBlock });
        const trees = Number((run.info.match(/Trees:\s*(\d+)\s+bytes/i) || [])[1] || 0);
        const overhead = Number((run.info.match(/Headers and index:\s*(\d+)\s+bytes/i) || [])[1] || 0);
        state.experiment.push({ rowsPerBlock, blocks: Number(run.blocks), archiveBytes: run.archiveBytes, originalBytes: run.originalBytes, trees, overhead, id: run.file.id, name: run.file.name });
        addActivity('Experiment', `${state.csvFile.name} · ${rowsPerBlock} rows/block`, `${run.blocks} blocks · ${formatBytes(run.archiveBytes)}`, { rowsPerBlock, blocks: run.blocks, archiveBytes: run.archiveBytes, originalBytes: run.originalBytes });
        render();
      }
      render(); notify('All compression comparisons completed.', 'success');
    } catch (error) { render(); notify(error.message, 'error'); }
    finally { state.experimentRunning = false; render(); }
  }

  function renderActivity() {
    return `${pageHeader('SESSION RECORD', 'Activity', 'A session-only log of work completed through this interface. It clears when you close the page.', button('Clear session log', 'clear-activity', 'button button-quiet', state.activity.length ? '' : 'disabled'))}
      <div class="activity-summary"><span>${formatNumber(state.activity.length)} operation${state.activity.length === 1 ? '' : 's'}</span><span>Session started ${new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date(state.sessionStart))}</span></div><section class="panel full-activity">${state.activity.length ? state.activity.map(activityRow).join('') : emptyState('No activity to show', 'Upload an archive, run a query, or compress a CSV to record a completed operation.')}</section>`;
  }
  function renderSettings() {
    return `${pageHeader('WORKSPACE PREFERENCES', 'Settings', 'A few local preferences for this browser session. The compression engine and HCSV format are unchanged.')}
      <form id="settingsForm" class="settings-layout"><section class="panel settings-section"><div class="panel-head">${sectionTitle('Appearance', 'Display options')}</div><label class="setting-choice"><span><b>Interface theme</b><small>Choose the dark graphite workspace or a light palette.</small></span><select name="theme"><option value="dark" ${state.theme === 'dark' ? 'selected' : ''}>Dark graphite</option><option value="light" ${state.theme === 'light' ? 'selected' : ''}>Light</option></select></label><label class="setting-choice"><span><b>Default rows per block</b><small>Used as the initial value for new compression runs.</small></span><input type="number" name="rowsPerBlock" min="1" max="1000000" value="${state.blockRows}"></label><label class="setting-choice"><span><b>Trace animation speed</b><small>Time between steps in the Huffman trace.</small></span><select name="traceSpeed"><option value="500" ${state.traceSpeed === 500 ? 'selected' : ''}>Fast · 0.5 seconds</option><option value="900" ${state.traceSpeed === 900 ? 'selected' : ''}>Normal · 0.9 seconds</option><option value="1500" ${state.traceSpeed === 1500 ? 'selected' : ''}>Slow · 1.5 seconds</option></select></label><button class="button button-primary" type="submit">Save preferences</button></section><section class="panel about-section"><div class="about-mark"><span class="brand-mark"><i></i><i></i><i></i><i></i></span></div><div class="eyebrow">ABOUT THIS WORKSPACE</div><h2>HuffLab</h2><p>A local interface for CSV compression and timestamp-indexed HCSV archives.</p><div class="about-facts"><div><small>COMPRESSION</small><b>Huffman coding</b></div><div><small>ENGINE</small><b>Native C program</b></div><div><small>ARCHIVE</small><b>HCSV version 1</b></div><div><small>SESSION</small><b>Local to this computer</b></div></div></section></form>`;
  }
  function saveSettings(event) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    const rows = Number(data.get('rowsPerBlock'));
    if (!Number.isInteger(rows) || rows < 1 || rows > 1000000) { notify('Rows per block must be between 1 and 1,000,000.', 'error'); return; }
    state.blockRows = rows; state.theme = String(data.get('theme')); state.traceSpeed = Number(data.get('traceSpeed'));
    localStorage.setItem('hufflab-block-rows', String(rows)); localStorage.setItem('hufflab-theme', state.theme); render(); notify('Preferences saved.', 'success');
  }
  function downloadFile(id, name) {
    if (!id) { notify('There is no generated file to download yet.', 'error'); return; }
    const link = document.createElement('a'); link.href = `/api/download?id=${encodeURIComponent(id)}`; if (name) link.download = name; document.body.appendChild(link); link.click(); link.remove();
  }

  async function checkEngine() {
    const wasReady = state.engineReady;
    try {
      const result = await api('/api/health'); state.engineReady = result.ready; state.engineMessage = result.message;
    } catch { state.engineReady = false; state.engineMessage = 'Could not reach the local server.'; }
    $('#engineText').textContent = state.engineMessage; $('#engineState').textContent = state.engineReady ? 'READY' : 'OFFLINE';
    $('.engine-dot').classList.toggle('pending', !state.engineReady); $('#statusText').textContent = state.engineReady ? 'Engine connected' : 'Engine offline'; $('#statusDot').classList.toggle('offline', !state.engineReady);
    if (state.engineReady !== wasReady) render();
  }
  picker.addEventListener('change', () => { const file = picker.files?.[0]; if (!file) return; if (state.pickerIntent === 'csv') { setPage('compress'); acceptCsv(file); } else { acceptArchive(file); } });
  $$('.nav-item').forEach(item => item.addEventListener('click', () => setPage(item.dataset.page)));
  $('#brandHome').addEventListener('click', event => { event.preventDefault(); setPage('overview'); });
  $('#mobileMenu').addEventListener('click', () => $('#sidebar').classList.toggle('mobile-open'));
  $('#aboutButton').addEventListener('click', () => setPage('settings'));
  $('#localClock').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
  $('#content').addEventListener('click', event => {
    if (event.target.closest('[data-action="download-query"]')) {
      if (!state.query?.csv) return;
      const blob = new Blob([state.query.csv], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'query-results.csv'; a.click(); URL.revokeObjectURL(a.href);
    }
  });
  startLabKeyboard(); render(); checkEngine(); setInterval(checkEngine, 15000);
})();
