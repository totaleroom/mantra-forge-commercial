/**
 * IR-Driven Live Mockup Builder
 * Generates a self-contained, warm-light interactive HTML5 prototype
 * strictly from the synthesized ProjectMeta, ProjectIR entities/views/endpoints, and PRD.
 */

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value ?? null)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function sampleFieldValue(fieldName: string, prismaType: string, idx: number): string {
  const low = fieldName.toLowerCase();
  if (low.includes('email')) return `user${idx + 1}@domain.local`;
  if (low.includes('status')) return idx % 2 === 0 ? 'Active' : 'Pending';
  if (low.includes('title') || low.includes('name')) return `Item ${idx + 1}`;
  if (low.includes('amount') || low.includes('price') || low.includes('total'))
    return String((idx + 1) * 125000);
  if (low.includes('count') || low.includes('qty')) return String((idx + 1) * 4);
  if (prismaType === 'Boolean') return idx % 2 === 0 ? 'true' : 'false';
  if (prismaType === 'Int' || prismaType === 'Float') return String((idx + 1) * 10);
  if (prismaType === 'DateTime')
    return new Date(Date.now() - idx * 86400000).toISOString().slice(0, 10);
  return `${fieldName}-${idx + 1}`;
}

export function buildLiveMockupHtmlFromIR(
  meta: any = {},
  ir: any = {},
  prdExcerpt = '',
  sourcePrompt = ''
): string {
  const projectName = String(meta?.projectName || 'Mantra Project').trim() || 'Mantra Project';
  const oneLiner = String(
    meta?.oneLiner || 'Interactive domain prototype grounded in Project IR.'
  ).trim();
  const appType = String(meta?.appType || 'Fullstack Application').trim();
  const tenancy = String(ir?.tenancy || meta?.tenancy || 'user').trim();
  const roles: string[] =
    Array.isArray(meta?.roles) && meta.roles.length ? meta.roles : ['admin', 'member'];
  const features: string[] = Array.isArray(meta?.coreFeatures) ? meta.coreFeatures.slice(0, 6) : [];
  const stack = meta?.techStack || {};
  const combinedHint = `${projectName} ${appType} ${oneLiner} ${sourcePrompt}`.toLowerCase();
  const isMonochromeAstryx = /\b(monochrome|minimal white|calm monochrome|meta astryx)\b/.test(
    combinedHint
  );
  const isProjectTracking =
    /\b(gantt|predecessor|critical path|project management|project tracking|microsoft project)\b/.test(
      combinedHint
    );

  const entities = (Array.isArray(ir?.entities) ? ir.entities : []).map((e: any) => {
    const rawFields = Array.isArray(e?.fields) ? e.fields : [];
    const editableFields = rawFields.filter(
      (f: any) =>
        f?.name &&
        !['id', 'createdAt', 'updatedAt', 'userId', 'workspaceId'].includes(f.name) &&
        !f.isRelation
    );
    const displayFields = (editableFields.length ? editableFields : rawFields.slice(0, 4)).slice(
      0,
      5
    );
    const seedRows = [0, 1, 2].map((idx) => {
      const row: Record<string, string> = { id: `#${101 + idx}` };
      for (const f of displayFields) {
        row[f.name] = sampleFieldValue(f.name, String(f.prismaType || 'String'), idx);
      }
      return row;
    });
    return {
      modelName: String(e?.modelName || 'Record'),
      description: String(e?.description || ''),
      fields: displayFields.map((f: any) => ({
        name: String(f.name),
        type: String(f.prismaType || 'String'),
        required: !f.optional,
      })),
      seedRows,
    };
  });

  const endpoints = (Array.isArray(ir?.endpoints) ? ir.endpoints : []).map((ep: any) => ({
    method: String(ep?.method || 'GET'),
    path: String(ep?.path || '/api/health'),
    entity: String(ep?.entity || 'Core'),
    auth: Boolean(ep?.auth ?? true),
  }));

  const views = (Array.isArray(ir?.views) ? ir.views : []).map((v: any) => ({
    name: String(v?.name || 'View'),
    route: String(v?.route || '/'),
  }));

  const clientState = {
    projectName,
    isProjectTracking,
    entities,
    endpoints,
    views,
  };

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(projectName)} — Interactive Preview</title>
  <style>
    :root {
      --bg: ${isMonochromeAstryx ? '#ffffff' : '#fcf9f8'};
      --surface: #ffffff;
      --surf-low: ${isMonochromeAstryx ? '#f7f7f8' : '#f6f3f2'};
      --surf-high: ${isMonochromeAstryx ? '#ededf0' : '#eae7e7'};
      --border: ${isMonochromeAstryx ? '#e5e5e8' : '#dfdbda'};
      --ink: ${isMonochromeAstryx ? '#111113' : '#1c1b1b'};
      --muted: #5c5f61;
      --primary: ${isMonochromeAstryx ? '#111113' : '#FF4400'};
      --primary-soft: ${isMonochromeAstryx ? 'rgba(17, 17, 19, 0.06)' : 'rgba(255, 68, 0, 0.08)'};
      --green: #15803d;
      --green-soft: #ecfdf5;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--bg);
      color: var(--ink);
      font-size: 13px;
      line-height: 1.5;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    .shell { display: flex; flex: 1; min-height: 100vh; }
    .sidebar {
      width: 230px;
      background: var(--surf-low);
      border-right: 1px solid var(--border);
      padding: 16px 12px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      flex-shrink: 0;
    }
    .brand {
      padding: 8px 10px;
      border-radius: 10px;
      background: var(--surface);
      border: 1px solid var(--border);
    }
    .brand-title { font-weight: 700; font-size: 13px; color: var(--ink); }
    .brand-sub { font-size: 10px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; margin-top: 2px; }
    .nav-label { font-size: 10px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; padding: 0 8px; }
    .nav-btn {
      width: 100%;
      text-align: left;
      border: 1px solid transparent;
      background: transparent;
      color: var(--muted);
      padding: 8px 10px;
      border-radius: 9px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .nav-btn:hover { background: var(--surface); color: var(--ink); }
    .nav-btn.active {
      background: var(--surface);
      color: var(--primary);
      border-color: var(--border);
      font-weight: 600;
    }
    .main { flex: 1; padding: 20px 24px; overflow-y: auto; }
    .topbar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      flex-wrap: wrap;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 18px;
    }
    h1 { font-size: 18px; font-weight: 700; color: var(--ink); }
    .subtitle { font-size: 12px; color: var(--muted); margin-top: 2px; max-width: 620px; }
    .pill-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .pill {
      font-size: 10px;
      font-weight: 600;
      padding: 3px 8px;
      border-radius: 999px;
      background: var(--surf-low);
      border: 1px solid var(--border);
      color: var(--muted);
    }
    .pill.primary { background: var(--primary-soft); color: var(--primary); border-color: rgba(255,68,0,0.22); }
    .btn {
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--ink);
      padding: 7px 12px;
      border-radius: 9px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn:hover { background: var(--surf-low); }
    .btn-primary {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
    }
    .btn-primary:hover { opacity: 0.92; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px;
    }
    .kpi-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); font-weight: 600; }
    .kpi-val { font-size: 20px; font-weight: 700; color: var(--ink); margin-top: 4px; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th {
      text-align: left;
      padding: 9px 10px;
      border-bottom: 1px solid var(--border);
      color: var(--muted);
      font-size: 11px;
      font-weight: 600;
      background: var(--surf-low);
    }
    td { padding: 9px 10px; border-bottom: 1px solid var(--surf-high); }
    .badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 6px;
      font-size: 10px;
      font-weight: 600;
      background: var(--surf-low);
      border: 1px solid var(--border);
      color: var(--ink);
    }
    .badge-ok { background: var(--green-soft); border-color: #bbf7d0; color: var(--green); }
    .toolbar { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
    .input {
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--ink);
      padding: 6px 10px;
      border-radius: 8px;
      font-size: 12px;
      outline: none;
    }
    .input:focus { border-color: var(--primary); }
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(28, 27, 27, 0.35);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 40;
    }
    .modal-backdrop.open { display: flex; }
    .modal {
      width: 100%;
      max-width: 420px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 18px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.14);
    }
    .field-group { margin-top: 10px; display: flex; flex-direction: column; gap: 4px; }
    .field-group label { font-size: 11px; font-weight: 600; color: var(--muted); }
    @media (max-width: 720px) {
      .shell { flex-direction: column; }
      .sidebar { width: 100%; border-right: none; border-bottom: 1px solid var(--border); }
    }
  </style>
</head>
<body>
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-title">${escapeHtml(projectName)}</div>
        <div class="brand-sub">${escapeHtml(appType)} • ${escapeHtml(tenancy)}</div>
      </div>
      <div class="nav-label">Navigasi Modul</div>
      <button class="nav-btn active" onclick="switchView('overview', this)">
        <span>Ringkasan Sistem</span>
        <span class="badge">${entities.length}</span>
      </button>
      ${
        isProjectTracking
          ? `
      <button class="nav-btn" onclick="switchView('gantt', this)">
        <span>Gantt &amp; Dependensi</span>
        <span class="badge">FS/SS</span>
      </button>
      <button class="nav-btn" onclick="switchView('board', this)">
        <span>Kanban Board</span>
        <span class="badge">3 Col</span>
      </button>
      <button class="nav-btn" onclick="switchView('calendar', this)">
        <span>Kalender &amp; Timer</span>
        <span class="badge" id="nav-timer">00:00</span>
      </button>`
          : ''
      }
      ${entities
        .map(
          (ent: any, idx: number) => `
      <button class="nav-btn" onclick="switchView('entity:${idx}', this)">
        <span>${escapeHtml(ent.modelName)}</span>
        <span class="badge" id="nav-count-${idx}">${ent.seedRows.length}</span>
      </button>`
        )
        .join('')}
      <button class="nav-btn" onclick="switchView('endpoints', this)">
        <span>API Contract</span>
        <span class="badge">${endpoints.length}</span>
      </button>
    </aside>

    <main class="main">
      <div class="topbar">
        <div>
          <h1>${escapeHtml(projectName)}</h1>
          <p class="subtitle">${escapeHtml(oneLiner)}</p>
          <div class="pill-row">
            <span class="pill primary">Isolasi: ${escapeHtml(tenancy)}</span>
            ${roles.map((r) => `<span class="pill">Role: ${escapeHtml(r)}</span>`).join('')}
            ${stack.framework || stack.frontend ? `<span class="pill">${escapeHtml(stack.framework || stack.frontend)}</span>` : ''}
            ${stack.backend ? `<span class="pill">${escapeHtml(stack.backend)}</span>` : ''}
            ${stack.database ? `<span class="pill">${escapeHtml(stack.database)}</span>` : ''}
          </div>
        </div>
        ${
          entities.length > 0
            ? `<button class="btn btn-primary" onclick="openAddModal(activeEntityIndex)">+ Tambah ${escapeHtml(entities[0].modelName)}</button>`
            : ''
        }
      </div>

      <section id="view-overview">
        <div class="kpi-grid">
          <div class="card"><div class="kpi-label">Entitas Data IR</div><div class="kpi-val">${entities.length}</div></div>
          <div class="card"><div class="kpi-label">Endpoint REST</div><div class="kpi-val">${endpoints.length}</div></div>
          <div class="card"><div class="kpi-label">Halaman UI</div><div class="kpi-val">${views.length || entities.length}</div></div>
          <div class="card"><div class="kpi-label">Tenancy Model</div><div class="kpi-val" style="font-size:15px;margin-top:8px;">${escapeHtml(tenancy)}</div></div>
        </div>

        <div class="card" style="margin-bottom:14px;">
          <div style="font-weight:700;margin-bottom:8px;">Fitur Inti Tersintesis</div>
          ${
            features.length
              ? `<ul style="padding-left:18px;color:var(--muted);display:grid;gap:4px;">${features
                  .map((f) => `<li>${escapeHtml(f)}</li>`)
                  .join('')}</ul>`
              : `<p style="color:var(--muted);">Prototipe interaktif disusun langsung dari entitas Project IR dan kontrak OpenAPI.</p>`
          }
        </div>

        ${
          prdExcerpt
            ? `<div class="card"><div style="font-weight:700;margin-bottom:6px;">Ringkasan PRD</div><pre style="white-space:pre-wrap;font-family:inherit;font-size:11.5px;color:var(--muted);max-height:180px;overflow:auto;">${escapeHtml(prdExcerpt.slice(0, 900))}</pre></div>`
            : ''
        }
      </section>

      ${
        isProjectTracking
          ? `
      <section id="view-gantt" style="display:none;">
        <div class="card">
          <div class="toolbar">
            <div>
              <strong style="font-size:14px;">Gantt Schedule &amp; Predecessor Engine</strong>
              <div style="font-size:11px;color:var(--muted);">Simulasi dependensi FS / SS / FF / SF · Import .mpp / .xml / .xlsx</div>
            </div>
            <button class="btn btn-primary" onclick="shiftCriticalPath()">Simulasikan Delay +2 Hari</button>
          </div>
          <div id="gantt-rows" style="display:grid;gap:10px;margin-top:8px;"></div>
        </div>
      </section>

      <section id="view-board" style="display:none;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;" id="kanban-grid"></div>
      </section>

      <section id="view-calendar" style="display:none;">
        <div class="kpi-grid">
          <div class="card">
            <div class="kpi-label">Active Focus Timer (Live Activity)</div>
            <div id="timer-display" class="kpi-val" style="font-variant-numeric:tabular-nums;">00:00:00</div>
            <div style="display:flex;gap:8px;margin-top:10px;">
              <button class="btn btn-primary" id="timer-toggle" onclick="toggleTimer()">Mulai Timer</button>
              <button class="btn" onclick="resetTimer()">Reset</button>
            </div>
          </div>
          <div class="card">
            <div class="kpi-label">Jadwal Minggu Ini</div>
            <div style="margin-top:8px;display:grid;gap:6px;font-size:12px;">
              <div><strong>Sen</strong> · Review Milestone &amp; Predecessor (.xml)</div>
              <div><strong>Rab</strong> · Sinkronisasi Live Updates Android/iOS</div>
              <div><strong>Jum</strong> · Portable Backup Snapshot &amp; Demo</div>
            </div>
          </div>
        </div>
      </section>`
          : ''
      }

      <section id="view-entity" style="display:none;">
        <div class="card">
          <div class="toolbar">
            <div>
              <strong id="entity-title" style="font-size:14px;"></strong>
              <div id="entity-desc" style="font-size:11px;color:var(--muted);"></div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <input id="entity-search" class="input" type="text" placeholder="Cari data..." oninput="renderEntityTable()" />
              <button class="btn btn-primary" onclick="openAddModal(activeEntityIndex)">+ Tambah Data</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead id="entity-thead"></thead>
              <tbody id="entity-tbody"></tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="view-endpoints" style="display:none;">
        <div class="card">
          <div style="font-weight:700;margin-bottom:10px;">Kontrak API REST (${endpoints.length} Endpoint)</div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Method</th><th>Path</th><th>Entitas</th><th>Auth Guard</th></tr>
              </thead>
              <tbody>
                ${endpoints
                  .map(
                    (ep: any) => `
                  <tr>
                    <td><span class="badge">${escapeHtml(ep.method)}</span></td>
                    <td><code>${escapeHtml(ep.path)}</code></td>
                    <td>${escapeHtml(ep.entity)}</td>
                    <td><span class="badge ${ep.auth ? 'badge-ok' : ''}">${ep.auth ? 'Required' : 'Public'}</span></td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  </div>

  <div id="add-modal" class="modal-backdrop" onclick="if(event.target===this) closeAddModal()">
    <div class="modal">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong id="modal-title">Tambah Data</strong>
        <button class="btn" onclick="closeAddModal()">✕</button>
      </div>
      <form id="modal-form" onsubmit="submitAddModal(event)" style="margin-top:8px;">
        <div id="modal-fields"></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="btn" onclick="closeAddModal()">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan</button>
        </div>
      </form>
    </div>
  </div>

  <script>
    const STATE = ${safeJsonForScript(clientState)};
    let activeEntityIndex = 0;
    let delayOffset = 0;
    let timerSec = 0;
    let timerHandle = null;

    const GANTT_TASKS = [
      { id: 'T1', name: 'Import MS Project (.xml/.xlsx)', start: 1, span: 3, dep: '-', progress: 100 },
      { id: 'T2', name: 'Dependency Engine (FS/SS/FF/SF)', start: 4, span: 4, dep: 'T1 (FS)', progress: 75 },
      { id: 'T3', name: 'Monochrome Astryx UI & Calendar', start: 6, span: 4, dep: 'T2 (SS+2d)', progress: 45 },
      { id: 'T4', name: 'Android Live Updates & iOS Live Activity', start: 10, span: 3, dep: 'T3 (FS)', progress: 20 }
    ];

    const KANBAN_ITEMS = [
      { id: 'K1', title: 'Mapping kolom import .xml/.csv', col: 'Todo' },
      { id: 'K2', title: 'Perhitungan critical path otomatis', col: 'In Progress' },
      { id: 'K3', title: 'Portable encrypted backup snapshot', col: 'Done' }
    ];

    function renderGantt() {
      const box = document.getElementById('gantt-rows');
      if (!box) return;
      box.innerHTML = GANTT_TASKS.map((t, idx) => {
        const start = t.start + (idx > 0 ? delayOffset : 0);
        const leftPct = Math.min(72, start * 5);
        const widthPct = Math.min(95 - leftPct, t.span * 6);
        return '<div style="display:grid;grid-template-columns:220px 1fr;gap:12px;align-items:center;">' +
          '<div><div style="font-weight:600;font-size:12px;">' + escapeText(t.name) + '</div>' +
          '<div style="font-size:10px;color:var(--muted);">Dep: ' + escapeText(t.dep) + ' · ' + t.progress + '%</div></div>' +
          '<div style="background:var(--surf-low);border:1px solid var(--border);border-radius:8px;height:26px;position:relative;overflow:hidden;">' +
          '<div style="position:absolute;top:3px;bottom:3px;left:' + leftPct + '%;width:' + widthPct + '%;background:var(--primary);border-radius:6px;opacity:0.9;"></div>' +
          '</div></div>';
      }).join('');
    }

    function shiftCriticalPath() {
      delayOffset = (delayOffset + 2) % 6;
      renderGantt();
    }

    function renderKanban() {
      const grid = document.getElementById('kanban-grid');
      if (!grid) return;
      const cols = ['Todo', 'In Progress', 'Done'];
      grid.innerHTML = cols.map((col) => {
        const items = KANBAN_ITEMS.filter((i) => i.col === col);
        return '<div class="card"><div style="font-weight:700;margin-bottom:8px;">' + col + ' (' + items.length + ')</div>' +
          items.map((item) => '<div style="padding:8px;border:1px solid var(--border);border-radius:8px;margin-bottom:6px;background:var(--bg);font-size:12px;">' + escapeText(item.title) + '</div>').join('') +
          '</div>';
      }).join('');
    }

    function formatTime(s) {
      const h = String(Math.floor(s / 3600)).padStart(2, '0');
      const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
      const sec = String(s % 60).padStart(2, '0');
      return h + ':' + m + ':' + sec;
    }

    function toggleTimer() {
      const btn = document.getElementById('timer-toggle');
      if (timerHandle) {
        clearInterval(timerHandle);
        timerHandle = null;
        if (btn) btn.textContent = 'Lanjutkan Timer';
      } else {
        timerHandle = setInterval(() => {
          timerSec += 1;
          const el = document.getElementById('timer-display');
          const nav = document.getElementById('nav-timer');
          if (el) el.textContent = formatTime(timerSec);
          if (nav) nav.textContent = formatTime(timerSec).slice(3);
        }, 1000);
        if (btn) btn.textContent = 'Jeda Timer';
      }
    }

    function resetTimer() {
      if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
      timerSec = 0;
      const el = document.getElementById('timer-display');
      const nav = document.getElementById('nav-timer');
      const btn = document.getElementById('timer-toggle');
      if (el) el.textContent = '00:00:00';
      if (nav) nav.textContent = '00:00';
      if (btn) btn.textContent = 'Mulai Timer';
    }

    function switchView(target, btn) {
      document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
      if (btn) btn.classList.add('active');
      ['view-overview', 'view-endpoints', 'view-entity', 'view-gantt', 'view-board', 'view-calendar'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
      if (target === 'overview') document.getElementById('view-overview').style.display = 'block';
      else if (target === 'endpoints') document.getElementById('view-endpoints').style.display = 'block';
      else if (target === 'gantt') { document.getElementById('view-gantt').style.display = 'block'; renderGantt(); }
      else if (target === 'board') { document.getElementById('view-board').style.display = 'block'; renderKanban(); }
      else if (target === 'calendar') { document.getElementById('view-calendar').style.display = 'block'; }
      else if (target.startsWith('entity:')) {
        activeEntityIndex = parseInt(target.split(':')[1], 10) || 0;
        document.getElementById('view-entity').style.display = 'block';
        renderEntityTable();
      }
    }

    function renderEntityTable() {
      const ent = STATE.entities[activeEntityIndex];
      if (!ent) return;
      document.getElementById('entity-title').textContent = ent.modelName;
      document.getElementById('entity-desc').textContent = ent.description || ('Kelola data ' + ent.modelName);
      const q = (document.getElementById('entity-search').value || '').toLowerCase();
      const thead = document.getElementById('entity-thead');
      const tbody = document.getElementById('entity-tbody');

      thead.innerHTML = '<tr><th>ID</th>' + ent.fields.map((f) => '<th>' + escapeText(f.name) + '</th>').join('') + '</tr>';
      const rows = ent.seedRows.filter((r) =>
        !q || Object.values(r).some((v) => String(v).toLowerCase().includes(q))
      );
      tbody.innerHTML = rows.map((r) =>
        '<tr><td><span class="badge">' + escapeText(r.id) + '</span></td>' +
        ent.fields.map((f) => '<td>' + escapeText(r[f.name] || '-') + '</td>').join('') +
        '</tr>'
      ).join('');
      const badge = document.getElementById('nav-count-' + activeEntityIndex);
      if (badge) badge.textContent = String(ent.seedRows.length);
    }

    function escapeText(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    function openAddModal(idx) {
      const ent = STATE.entities[idx] || STATE.entities[0];
      if (!ent) return;
      activeEntityIndex = idx || 0;
      document.getElementById('modal-title').textContent = 'Tambah ' + ent.modelName;
      const container = document.getElementById('modal-fields');
      container.innerHTML = ent.fields.map((f) =>
        '<div class="field-group"><label>' + escapeText(f.name) + ' (' + escapeText(f.type) + ')</label>' +
        '<input class="input" name="' + escapeText(f.name) + '" placeholder="Masukkan ' + escapeText(f.name) + '" /></div>'
      ).join('');
      document.getElementById('add-modal').classList.add('open');
    }

    function closeAddModal() {
      document.getElementById('add-modal').classList.remove('open');
    }

    function submitAddModal(ev) {
      ev.preventDefault();
      const ent = STATE.entities[activeEntityIndex];
      if (!ent) return;
      const fd = new FormData(ev.target);
      const next = { id: '#' + (101 + ent.seedRows.length) };
      ent.fields.forEach((f) => {
        next[f.name] = String(fd.get(f.name) || '').trim() || '-';
      });
      ent.seedRows.unshift(next);
      closeAddModal();
      switchView('entity:' + activeEntityIndex, document.querySelectorAll('.nav-btn')[activeEntityIndex + 1]);
    }
  </script>
</body>
</html>`;
}
