const BASE_URL = 'http://qr.cmpedu.com/CmpBookResource/show_resource.do';
const STORAGE_KEY = 'cmpResources';
const LAST_ID_KEY = 'lastId';

const AUTO_MAX_STEPS = 500;
const AUTO_DELAY_MS = 250;

const $ = (id) => document.getElementById(id);
const urlInput = $('urlInput');
const loadBtn = $('loadBtn');
const autoBtn = $('autoBtn');
const prevBtn = $('prevBtn');
const nextBtn = $('nextBtn');
const currentIdEl = $('currentId');
const statusEl = $('status');
const currentInfoEl = $('currentInfo');
const curName = $('curName');
const curResName = $('curResName');
const curResSize = $('curResSize');
const countEl = $('count');
const clearBtn = $('clearBtn');
const exportBtn = $('exportBtn');
const tableBody = $('tableBody');

let currentId = null;
let items = []; // { id, url, name, resName, resSize, fetchedAt }

init();

async function init() {
  const data = await chrome.storage.local.get([STORAGE_KEY, LAST_ID_KEY]);
  items = data[STORAGE_KEY] || [];
  if (typeof data[LAST_ID_KEY] === 'number') {
    currentId = data[LAST_ID_KEY];
    currentIdEl.textContent = String(currentId);
    urlInput.value = `${BASE_URL}?id=${currentId}`;
    const last = items.find(x => x.id === currentId);
    if (last) showCurrent(last);
  }
  renderTable();

  loadBtn.addEventListener('click', handleLoad);
  autoBtn.addEventListener('click', handleAutoExtract);
  urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleLoad();
  });
  prevBtn.addEventListener('click', () => navigate(-1));
  nextBtn.addEventListener('click', () => navigate(1));
  clearBtn.addEventListener('click', clearAll);
  exportBtn.addEventListener('click', exportHtml);
}

function parseIdFromInput(input) {
  const v = (input || '').trim();
  if (!v) return null;
  const urlMatch = v.match(/[?&]id=(\d+)/);
  if (urlMatch) return parseInt(urlMatch[1], 10);
  if (/^\d+$/.test(v)) return parseInt(v, 10);
  return null;
}

async function handleLoad() {
  const id = parseIdFromInput(urlInput.value);
  if (id == null) {
    setStatus('请输入有效的 URL 或纯数字 ID', 'error');
    return;
  }
  await loadId(id);
}

async function navigate(delta) {
  if (currentId == null) {
    setStatus('请先输入并提取一个 ID', 'error');
    return;
  }
  const next = currentId + delta;
  if (next < 1) {
    setStatus('已到达最小 ID', 'error');
    return;
  }
  await loadId(next);
}

function setBusy(busy) {
  [loadBtn, autoBtn, prevBtn, nextBtn].forEach(b => b.disabled = busy);
}

async function fetchAndParse(id) {
  const url = `${BASE_URL}?id=${id}`;
  const res = await fetch(url, { credentials: 'omit', cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const html = new TextDecoder('utf-8').decode(buf);
  const data = parseHtml(html);
  return { id, url, ...data, fetchedAt: Date.now() };
}

async function loadId(id) {
  setStatus(`正在加载 id=${id} ...`);
  setBusy(true);
  try {
    const item = await fetchAndParse(id);
    if (!item.name && !item.resName && !item.resSize) {
      throw new Error('未能提取到资源信息（可能是无效 ID 或页面结构变更）');
    }
    currentId = id;
    currentIdEl.textContent = String(id);
    urlInput.value = item.url;
    showCurrent(item);
    upsertItem(item);
    await persist();
    renderTable();
    setStatus(`已加载 id=${id}`, 'success');
  } catch (e) {
    setStatus(`加载失败：${e.message}`, 'error');
  } finally {
    setBusy(false);
  }
}

async function handleAutoExtract() {
  const startId = parseIdFromInput(urlInput.value);
  if (startId == null) {
    setStatus('请输入有效的 URL 或纯数字 ID', 'error');
    return;
  }
  setStatus(`自动提取：加载起点 id=${startId} ...`);
  setBusy(true);
  let collected = 0;
  try {
    const start = await fetchAndParse(startId);
    if (!start.name) {
      throw new Error('起点未取到名称，无法判断边界');
    }
    const baseName = start.name;
    currentId = startId;
    currentIdEl.textContent = String(startId);
    urlInput.value = start.url;
    showCurrent(start);
    upsertItem(start);
    collected += 1;
    await persist();
    renderTable();

    const walk = async (delta) => {
      const dir = delta < 0 ? '向上' : '向下';
      for (let step = 1; step <= AUTO_MAX_STEPS; step++) {
        const id = startId + delta * step;
        if (id < 1) return { reason: '到达最小 ID', id };
        setStatus(`自动提取（${dir}）：id=${id}，已收集 ${collected} 条`);
        await sleep(AUTO_DELAY_MS);
        let item;
        try {
          item = await fetchAndParse(id);
        } catch (e) {
          return { reason: `请求失败（${e.message}）`, id };
        }
        if (!item.name) return { reason: '无名称', id };
        if (item.name !== baseName) return { reason: `名称变化为「${item.name}」`, id };
        upsertItem(item);
        collected += 1;
        await persist();
        renderTable();
      }
      return { reason: `达到最大步数 ${AUTO_MAX_STEPS}`, id: startId + delta * AUTO_MAX_STEPS };
    };

    const upRes = await walk(-1);
    const downRes = await walk(1);
    setStatus(
      `自动提取完成：共收集 ${collected} 条（基准名称「${baseName}」）。`
      + ` 向上止于 id=${upRes.id}（${upRes.reason}）； 向下止于 id=${downRes.id}（${downRes.reason}）。`,
      'success'
    );
  } catch (e) {
    setStatus(`自动提取失败：${e.message}（已收集 ${collected} 条）`, 'error');
  } finally {
    setBusy(false);
  }
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function parseHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const name = (doc.querySelector('.video_title')?.textContent || '').trim();
  let resName = '';
  let resSize = '';
  const ps = doc.querySelectorAll('.video_info p, .main_box p, body p');
  for (const p of ps) {
    const t = (p.textContent || '').trim();
    const m1 = t.match(/^资源名称\s*[：:]\s*(.*)$/);
    if (m1) { resName = m1[1].trim(); continue; }
    const m2 = t.match(/^资源大小\s*[：:]\s*(.*)$/);
    if (m2) { resSize = m2[1].trim(); continue; }
  }
  return { name, resName, resSize };
}

function showCurrent(item) {
  currentInfoEl.classList.remove('hidden');
  curName.textContent = item.name || '(无)';
  curResName.textContent = item.resName || '(无)';
  curResSize.textContent = item.resSize || '(无)';
}

function upsertItem(item) {
  const idx = items.findIndex(x => x.id === item.id);
  if (idx >= 0) items[idx] = item;
  else items.push(item);
}

async function persist() {
  await chrome.storage.local.set({
    [STORAGE_KEY]: items,
    [LAST_ID_KEY]: currentId,
  });
}

function renderTable() {
  countEl.textContent = String(items.length);
  tableBody.innerHTML = '';
  if (items.length === 0) {
    const tr = document.createElement('tr');
    tr.className = 'empty-row';
    tr.innerHTML = '<td colspan="4">暂无数据，提取或翻页后会自动收集到这里</td>';
    tableBody.appendChild(tr);
    return;
  }
  const sorted = sortByResName(items);
  for (const it of sorted) {
    const tr = document.createElement('tr');
    tr.dataset.id = String(it.id);
    tr.title = '双击切换到此条目（用于翻页起点）';
    tr.innerHTML = `
      <td>${escapeHtml(it.name)}</td>
      <td>${escapeHtml(it.resName)}</td>
      <td>${escapeHtml(it.resSize)}</td>
      <td><button class="del-btn" data-id="${it.id}" title="移除">✕</button></td>
    `;
    tableBody.appendChild(tr);
  }
  tableBody.querySelectorAll('.del-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = parseInt(btn.dataset.id, 10);
      items = items.filter(x => x.id !== id);
      await persist();
      renderTable();
      setStatus(`已移除 id=${id}`);
    });
  });
  tableBody.querySelectorAll('tr[data-id]').forEach(tr => {
    tr.addEventListener('dblclick', async (e) => {
      if (e.target.closest('.del-btn')) return;
      const id = parseInt(tr.dataset.id, 10);
      const it = items.find(x => x.id === id);
      if (!it) return;
      currentId = id;
      currentIdEl.textContent = String(id);
      urlInput.value = it.url || `${BASE_URL}?id=${id}`;
      showCurrent(it);
      await persist();
      setStatus(`已切换到 id=${id}，可用上一个/下一个翻页`);
    });
  });
}

let clearArmedTimer = null;
function resetClearBtn() {
  clearBtn.textContent = '清空';
  clearBtn.classList.remove('danger');
  if (clearArmedTimer) {
    clearTimeout(clearArmedTimer);
    clearArmedTimer = null;
  }
}

async function clearAll() {
  if (items.length === 0) {
    setStatus('当前列表已为空');
    return;
  }
  if (!clearArmedTimer) {
    clearBtn.textContent = `再次点击确认清空 ${items.length} 条`;
    clearBtn.classList.add('danger');
    setStatus('点击「清空」按钮以确认（3 秒内有效）', 'error');
    clearArmedTimer = setTimeout(resetClearBtn, 3000);
    return;
  }
  resetClearBtn();
  items = [];
  await persist();
  renderTable();
  setStatus('已清空', 'success');
}

function exportHtml() {
  if (items.length === 0) {
    setStatus('暂无可导出的数据', 'error');
    return;
  }
  const sorted = sortByResName(items);
  const groupName = sorted.find(x => x.name)?.name || '机工社资源列表';
  const rows = sorted.map(it => `      <tr>
        <td>${escapeHtml(it.name)}</td>
        <td>${escapeHtml(it.resName)}</td>
        <td>${escapeHtml(it.resSize)}</td>
        <td><a href="${escapeAttr(it.url)}" target="_blank" rel="noopener">${escapeHtml(it.url)}</a></td>
      </tr>`).join('\n');
  const html = `<!DOCTYPE html>
<html lang="zh-cn">
<head>
<meta charset="utf-8">
<title>${escapeHtml(groupName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; padding: 20px; color: #222; }
  h1 { font-size: 18px; margin: 0 0 6px; }
  .meta { color: #666; font-size: 12px; margin-bottom: 14px; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #ddd; padding: 6px 10px; text-align: left; font-size: 13px; vertical-align: top; }
  th { background: #f5f5f5; }
  tr:nth-child(even) td { background: #fafafa; }
  a { color: #1a73e8; text-decoration: none; word-break: break-all; }
  a:hover { text-decoration: underline; }
</style>
</head>
<body>
  <h1>${escapeHtml(groupName)}</h1>
  <div class="meta">共 ${sorted.length} 条 · 导出时间 ${new Date().toLocaleString()}</div>
  <table>
    <thead>
      <tr>
        <th>名称</th>
        <th>资源名称</th>
        <th>资源大小</th>
        <th>页面 URL</th>
      </tr>
    </thead>
    <tbody>
${rows}
    </tbody>
  </table>
</body>
</html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const ts = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${ts.getFullYear()}${pad(ts.getMonth() + 1)}${pad(ts.getDate())}-${pad(ts.getHours())}${pad(ts.getMinutes())}${pad(ts.getSeconds())}`;
  const safeName = sanitizeFilename(groupName);
  const filename = `机工社资源提取+${safeName}+${sorted.length}-${stamp}.html`;
  chrome.downloads.download({ url: blobUrl, filename, saveAs: true }, (downloadId) => {
    if (chrome.runtime.lastError) {
      setStatus(`导出失败：${chrome.runtime.lastError.message}`, 'error');
    } else {
      setStatus(`已导出 ${sorted.length} 条`, 'success');
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  });
}

function setStatus(msg, kind) {
  statusEl.textContent = msg;
  statusEl.className = 'status' + (kind ? ' ' + kind : '');
}

function sortByResName(arr) {
  return [...arr].sort((a, b) => {
    const an = a.resName || '';
    const bn = b.resName || '';
    if (!an && !bn) return a.id - b.id;
    if (!an) return 1;
    if (!bn) return -1;
    return an.localeCompare(bn, 'zh-Hans-CN', { numeric: true, sensitivity: 'base' });
  });
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function escapeAttr(s) {
  return escapeHtml(s);
}

function sanitizeFilename(s) {
  return String(s ?? '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
