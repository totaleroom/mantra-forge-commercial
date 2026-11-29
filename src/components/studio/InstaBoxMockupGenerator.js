/**
 * IR-Driven Client Mockup Fallback
 * Produces warm-light interactive HTML5 mockups strictly from synthesized blueprint/contract/prompt.
 * Zero hardcoded dummy domain templates.
 */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateInstaBoxMockupHtml({
  projectName = 'Mantra Project',
  archetype = 'Application Architecture',
  prompt = '',
  blueprint = null,
}) {
  const entities = Array.isArray(blueprint?.contract?.entities) ? blueprint.contract.entities : [];
  const endpoints = Array.isArray(blueprint?.contract?.endpoints) ? blueprint.contract.endpoints : [];
  const nodes = Array.isArray(blueprint?.floorplan?.nodes) ? blueprint.floorplan.nodes : [];

  const entityRows = entities
    .map((e) => {
      const fields = Array.isArray(e.fields) ? e.fields.map((f) => f.name).slice(0, 4).join(', ') : '';
      return `<tr>
        <td><strong>${escapeHtml(e.name)}</strong></td>
        <td>${escapeHtml(e.description || 'Domain entity')}</td>
        <td><code>${escapeHtml(fields || 'id')}</code></td>
      </tr>`;
    })
    .join('');

  const endpointRows = endpoints
    .slice(0, 12)
    .map(
      (ep) => `<tr>
        <td><span class="badge">${escapeHtml(ep.method || 'GET')}</span></td>
        <td><code>${escapeHtml(ep.path || '/api')}</code></td>
        <td>${escapeHtml(ep.entity || '-')}</td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(projectName || 'Mantra Project')} — Preview</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; background: #fcf9f8; color: #1c1b1b; padding: 20px; font-size: 13px; line-height: 1.5; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 1px solid #dfdbda; padding-bottom: 14px; margin-bottom: 16px; flex-wrap: wrap; }
    h1 { font-size: 18px; font-weight: 700; }
    .sub { font-size: 12px; color: #5c5f61; margin-top: 2px; }
    .pill { display: inline-block; font-size: 11px; font-weight: 600; padding: 3px 9px; border-radius: 999px; background: rgba(255,68,0,0.08); color: #FF4400; border: 1px solid rgba(255,68,0,0.2); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; margin-bottom: 16px; }
    .card { background: #ffffff; border: 1px solid #dfdbda; border-radius: 12px; padding: 14px; margin-bottom: 12px; }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: #5c5f61; font-weight: 600; }
    .val { font-size: 20px; font-weight: 700; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; padding: 8px 10px; background: #f6f3f2; border-bottom: 1px solid #dfdbda; color: #5c5f61; font-size: 11px; }
    td { padding: 8px 10px; border-bottom: 1px solid #eae7e7; }
    .badge { padding: 2px 6px; border-radius: 6px; background: #f6f3f2; border: 1px solid #dfdbda; font-size: 10px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${escapeHtml(projectName || 'Mantra Project')}</h1>
      <p class="sub">${escapeHtml(prompt ? prompt.slice(0, 180) : archetype)}</p>
    </div>
    <span class="pill">${escapeHtml(archetype || 'Blueprint')}</span>
  </div>
  <div class="grid">
    <div class="card"><div class="label">Node Arsitektur</div><div class="val">${nodes.length}</div></div>
    <div class="card"><div class="label">Entitas Data</div><div class="val">${entities.length}</div></div>
    <div class="card"><div class="label">Endpoint API</div><div class="val">${endpoints.length}</div></div>
  </div>
  ${
    entities.length
      ? `<div class="card"><div class="label" style="margin-bottom:8px;">Entitas Domain</div><table><thead><tr><th>Entitas</th><th>Deskripsi</th><th>Field</th></tr></thead><tbody>${entityRows}</tbody></table></div>`
      : ''
  }
  ${
    endpoints.length
      ? `<div class="card"><div class="label" style="margin-bottom:8px;">Kontrak Endpoint</div><table><thead><tr><th>Method</th><th>Path</th><th>Entitas</th></tr></thead><tbody>${endpointRows}</tbody></table></div>`
      : ''
  }
</body>
</html>`;
}
