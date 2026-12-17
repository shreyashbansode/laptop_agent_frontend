import { BYID, CATALOG, arr, dn, idOf, verOf } from './catalog.js';

/* Read an API response without assuming too much about its exact shape */
export function interpret(json) {
  const d = (json && json.data) || json || {};
  const r = d.result || {};
  const rep = r.report || {};
  const status = String(d.status || '').toLowerCase();
  const approved = arr(r.approved_software).map(idOf);
  const rejected = arr(rep.rejected_software || r.rejected_software).map(idOf);
  const queue = arr(r.install).filter(x => !approved.includes(idOf(x)) && !rejected.includes(idOf(x)));
  const ar = d.approval_request || d.interrupt || {};
  const needs =
    /approv|interrupt|wait|pending|await|confirm|human|input/.test(status) ||
    !!(d.approval_required || d.requires_approval || d.interrupt || d.approval_request);
  const raw =
    d.software || d.software_name || d.pending_software || d.current_software ||
    r.pending_software || r.current_software || r.awaiting_approval || ar.software || ar.name;
  let sw = Array.isArray(raw) ? raw[0] : raw;
  if (!sw && needs && queue.length) sw = queue[0];
  const q = d.message || d.question || d.prompt || ar.message || ar.question || '';
  return {
    d, r, rep, status, needs, sw,
    question: typeof q === 'string' ? q : '',
    requested: arr(r.requested_software || rep.requested_software),
  };
}

export function scanItems(r, requested) {
  const ids = [...new Set(requested.map(idOf).filter(Boolean))];
  return (ids.length ? ids : CATALOG.map(c => c.id)).map(id => {
    const x = r[BYID[id].rk] || {};
    return { id, name: BYID[id].name, installed: !!x.installed, ver: verOf(x.version) };
  });
}

export function reportRows(it) {
  const rows = [];
  const rep = it.rep;
  arr(rep.already_installed).forEach(s => rows.push({ name: dn(s), id: idOf(s), outcome: 'Already installed', k: 'ok' }));
  Object.entries(rep.installation_results || it.r.installation_results || {}).forEach(([k, v]) => {
    let bad;
    if (v && typeof v === 'object') {
      if (typeof v.verification?.installed === 'boolean') bad = !v.verification.installed;
      else if (typeof v.installation?.success === 'boolean') bad = !v.installation.success;
      else if (typeof v.success === 'boolean') bad = !v.success;
      else bad = !!(v.error || v.installation?.error);
    } else {
      bad = v === false || (typeof v === 'string' && /fail|error|denied|unsuccess/i.test(v));
    }
    rows.push({
      name: dn(k), id: idOf(k),
      outcome: bad ? 'Failed' : 'Installed',
      k: bad ? 'bad' : 'ok',
      done: !bad,
      note: typeof v === 'string' && v.length < 90 ? v : '',
    });
  });
  arr(rep.rejected_software).forEach(s => rows.push({ name: dn(s), id: idOf(s), outcome: 'Skipped by you', k: 'n' }));
  return rows;
}

export function pickText(json, sent) {
  const d = (json && json.data) || json || {};
  if (d.role === 'user') return '';
  for (const k of ['reply', 'response', 'assistant_message', 'ai_response', 'answer', 'content', 'message']) {
    if (typeof d[k] === 'string' && d[k].trim() && d[k].trim() !== sent.trim()) return d[k].trim();
  }
  return '';
}

export function stageOf(ms) {
  if (ms.some(m => m.kind === 'report')) return 5;
  if (ms.some(m => m.kind === 'progress')) return 3;
  if (ms.some(m => m.kind === 'approval')) return 2;
  if (ms.some(m => m.kind === 'scan')) return 1;
  return ms.length ? 0 : -1;
}
