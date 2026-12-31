/* Agent Admin Console core. Views register with Con.view(). See src/CONTRACT.md. */
(function () {
  'use strict';
  var KEY = 'agentconsole.state.v1';
  var seed = window.__DATA__;
  var views = {};
  var current = { id: null, params: {} };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var s = JSON.parse(raw); if (s && s.meta && s.meta.version === seed.meta.version) return s; }
    } catch (e) {}
    return clone(seed);
  }
  var Con = window.Con = {};
  Con.state = load();
  Con.seed = seed;

  /* ---------- storage ---------- */
  Con.save = function () { try { localStorage.setItem(KEY, JSON.stringify(Con.state)); } catch (e) {} Con.refreshChrome(); };
  Con.reset = function () { try { localStorage.removeItem(KEY); } catch (e) {} Con.state = clone(seed); Con.refreshChrome(); Con.rerender(); };
  Con.exportJson = function () { return JSON.stringify(Con.state, null, 1); };
  Con.importJson = function (text) {
    var s = JSON.parse(text);
    if (!s || !s.meta || !Array.isArray(s.agents) || !s.plan || !Array.isArray(s.plan.rows)) throw new Error('This file is not a console data file.');
    s.meta.version = seed.meta.version; Con.state = s; Con.save(); Con.rerender();
  };
  Con.download = function (filename, text, mime) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime || 'text/plain' }));
    a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  /* ---------- formatting ---------- */
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  Con.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  Con.fmtDate = function (iso) { if (!iso) return ''; var p = String(iso).split('-'); return (+p[2]) + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0]; };
  Con.daysBetween = function (a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); };
  /* pill for a state key. group is a key of state.states: agent, capability, decision, proposal, run */
  Con.pill = function (group, key) {
    var g = Con.state.states[group] || {}, s = g[key] || { label: key, tone: '' };
    return '<span class="pill ' + Con.esc(s.tone) + '"><span class="dot"></span>' + Con.esc(s.label) + '</span>';
  };
  Con.label = function (group, key) { var g = Con.state.states[group] || {}; return (g[key] || { label: key }).label; };
  Con.tone = function (group, key) { var g = Con.state.states[group] || {}; return (g[key] || { tone: '' }).tone; };

  /* ---------- lookups ---------- */
  Con.agent = function (id) { return Con.state.agents.filter(function (a) { return a.id === id; })[0]; };
  Con.ws = function (id) { return Con.state.workstreams.filter(function (w) { return w.id === id; })[0]; };
  Con.wsName = function (id) { var w = Con.ws(id); return w ? w.name : 'No workstream'; };
  Con.row = function (n) { return Con.state.plan.rows.filter(function (r) { return r.row === n; })[0]; };
  Con.email = function (name) { var r = Con.state.roster.filter(function (p) { return p.name === name; })[0]; return r ? r.email : ''; };

  /* ---------- the alert rules (Agent 4) ---------- */
  Con.engine = {
    /* 'overdue' | 'inprogress' | '' for one plan row on a run date */
    bucket: function (r, runDate) {
      if (r.pct >= 100) return '';
      if (r.end && r.end < runDate) return 'overdue';
      if (r.start && r.start <= runDate) return 'inprogress';
      return '';
    },
    /* [{ws, name, pilot, members, overdue:[rows], inprogress:[rows], exceptions:[{row, why}]}] */
    byWorkstream: function (runDate, pilotOnly) {
      runDate = runDate || Con.state.meta.runDate;
      return Con.state.workstreams.filter(function (w) { return !pilotOnly || w.pilot; }).map(function (w) {
        var rows = Con.state.plan.rows.filter(function (r) { return r.ws === w.id; });
        var out = { ws: w.id, name: w.name, pilot: w.pilot, members: w.members.slice(), overdue: [], inprogress: [], exceptions: [] };
        rows.forEach(function (r) {
          var b = Con.engine.bucket(r, runDate);
          if (b === 'overdue') out.overdue.push(r); else if (b === 'inprogress') out.inprogress.push(r);
          if (b && !r.owner) out.exceptions.push({ row: r.row, why: 'No owner on this task.' });
          if (b && r.owner && !Con.email(r.owner)) out.exceptions.push({ row: r.row, why: 'No email address for ' + r.owner + '.' });
        });
        out.overdue.sort(function (a, b) { return a.end < b.end ? -1 : 1; });
        return out;
      });
    },
    totals: function (runDate, pilotOnly) {
      var t = { overdue: 0, inprogress: 0, workstreams: 0, exceptions: 0 };
      Con.engine.byWorkstream(runDate, pilotOnly).forEach(function (w) {
        t.overdue += w.overdue.length; t.inprogress += w.inprogress.length; t.exceptions += w.exceptions.length;
        if (w.overdue.length || w.inprogress.length) t.workstreams++;
      });
      return t;
    },
    /* plain-text alert message for one workstream */
    message: function (w, runDate) {
      runDate = runDate || Con.state.meta.runDate;
      var L = ['Subject: Project plan update needed: ' + w.name + ', ' + Con.fmtDate(runDate), '', 'Hello ' + w.name + ' team,', ''];
      if (w.overdue.length) {
        L.push('OVERDUE (' + w.overdue.length + '). Please reply today with an update and any blocker.');
        w.overdue.forEach(function (r) { L.push('  Row ' + r.row + ': ' + r.task + ' (' + (r.owner || 'no owner') + '). Was due ' + Con.fmtDate(r.end) + ', ' + r.pct + '% complete.'); });
        L.push('');
      }
      if (w.inprogress.length) {
        L.push('IN PROGRESS (' + w.inprogress.length + '). Please reply with the new percentage and any risk to the end date.');
        w.inprogress.forEach(function (r) { L.push('  Row ' + r.row + ': ' + r.task + ' (' + (r.owner || 'no owner') + '). ' + (r.end ? 'Due ' + Con.fmtDate(r.end) : 'No end date') + ', ' + r.pct + '% complete.'); });
        L.push('');
      }
      L.push('Please quote the row number in your reply so the update lands on the right task.', '', 'Copied: ' + Con.state.pmTeam.join(', ') + ' (project management team)');
      return L.join('\n');
    }
  };

  /* ---------- proposals (Agents 5 and 6) ---------- */
  Con.proposals = function (filter) {
    return Con.state.proposals.filter(function (p) {
      if (!filter) return true;
      if (filter.source && p.source !== filter.source) return false;
      if (filter.state && [].concat(filter.state).indexOf(p.state) < 0) return false;
      if (filter.ws && p.ws !== filter.ws) return false;
      return true;
    });
  };
  Con.OPEN_STATES = ['pending', 'check', 'unmatched'];
  Con.openCount = function (source) { return Con.proposals({ source: source, state: Con.OPEN_STATES }).length; };
  /* decision is 'approved' or 'rejected' (or an open state to undo). Never edits plan rows. */
  Con.decide = function (id, decision, note) {
    var p = Con.state.proposals.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    if (!p.was) p.was = p.state;
    p.state = decision; p.decidedOn = Con.state.meta.runDate; p.decisionNote = note || '';
    if (Con.OPEN_STATES.indexOf(decision) >= 0) { delete p.was; delete p.decidedOn; delete p.entered; }
    Con.save();
  };
  /* accepted changes, as the list a project manager enters into the plan by hand */
  Con.acceptedCsv = function () {
    var rows = [['ID', 'Source agent', 'Goes in', 'Workstream', 'Plan row', 'Change', 'In their words', 'From', 'Accepted on', 'Entered']];
    Con.proposals({ state: 'approved' }).forEach(function (p) { rows.push([p.id, p.source, p.target === 'IRAD' ? 'IRAD log' : 'Plan', Con.wsName(p.ws), p.row == null ? '' : p.row, p.change, p.quote, p.from, p.decidedOn || '', p.entered ? 'Yes' : 'No']); });
    return rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
  };

  /* ---------- run log ---------- */
  Con.logRun = function (agentId, result, summary, by, date) {
    var n = Con.state.runs.length ? Math.max.apply(null, Con.state.runs.map(function (r) { return +r.id.split('-')[1]; })) + 1 : 1;
    var run = { id: 'RUN-' + ('0000' + n).slice(-4), agent: agentId, date: date || Con.state.meta.runDate, result: result, summary: summary, by: by || 'Started from the console' };
    Con.state.runs.push(run); Con.save(); return run;
  };

  /* ---------- navigation ---------- */
  var NAV = [
    { id: 'overview', n: '\u2302', label: 'Dashboard' },
    { id: 'pipeline', n: 'P', label: 'Agent pipeline', count: function () { var p = Con.state.pipeline; return p ? p.items.filter(function (i) { return i.stage === 'completed' && !i.shipped; }).length : 0; } },
    { group: 'Daily loop' },
    { id: 'plan', n: '1', label: 'Plan export', count: function () { return Con.state.plan.rows.length; }, mark: function () { return 'done'; } },
    { id: 'alerts', n: '2', label: 'Alerts', count: function () { var a4 = Con.agent('AGT-04'); var t = Con.engine.totals(null, !a4 || !a4.settings || a4.settings.pilotOnly !== false); return t.overdue + t.inprogress; }, mark: function () { return Con.state.alerts.lastPrepared === Con.state.meta.runDate ? 'done' : 'waiting'; } },
    { id: 'intake', n: '3', label: 'Replies', count: function () { return Con.openCount('AGT-05'); }, mark: function () { return Con.openCount('AGT-05') ? 'waiting' : 'done'; } },
    { id: 'notes', n: '4', label: 'Meeting notes', count: function () { return Con.openCount('AGT-06'); }, mark: function () { return Con.openCount('AGT-06') ? 'waiting' : 'done'; } },
    { id: 'review', n: '5', label: 'Review queue', count: function () { return Con.openCount(); }, mark: function () { return Con.openCount() ? 'waiting' : 'done'; } },
    { sep: true },
    { group: 'Administer' },
    { id: 'agents', n: 'A', label: 'Agents' },
    { id: 'guides', n: 'G', label: 'User guides', count: function () { return ((Con.seed.guides || {}).items || []).length; } },
    { id: 'teams', n: 'W', label: 'Workstreams' },
    { id: 'readiness', n: 'R', label: 'Readiness', count: function () { return Con.state.decisions.filter(function (d) { return d.state === 'open'; }).length; } },
    { id: 'log', n: 'L', label: 'Run log', count: function () { return Con.state.runs.length; } },
    { id: 'settings', n: '\u2699', label: 'Data and settings' }
  ];
  Con.NAV = NAV;
  Con.refreshChrome = function () {
    var rail = document.getElementById('rail'); if (!rail) return;
    rail.innerHTML = NAV.map(function (it) {
      if (it.sep) return '<div class="rail-sep"></div>';
      if (it.group) return '<div class="rail-label eyebrow">' + Con.esc(it.group) + '</div>';
      var cnt = it.count ? it.count() : null, mark = it.mark ? it.mark() : null;
      var st = (cnt != null || mark) ? '<span class="st">' + (cnt != null ? '<span class="cnt">' + cnt + '</span>' : '') + (mark ? '<i class="smark ' + mark + '"></i>' : '') + '</span>' : '<span></span>';
      return '<a class="rail-item" href="#' + it.id + '"' + (current.id === it.id ? ' aria-current="page"' : '') + '><span class="n">' + it.n + '</span><span class="lbl">' + Con.esc(it.label) + '</span>' + st + '</a>';
    }).join('') + '<div class="rail-foot"><button class="btn ghost sm" type="button" id="collapse">&lsaquo; Collapse</button></div>';
    document.getElementById('collapse').onclick = function () { document.getElementById('app').classList.toggle('rail-collapsed'); };
    var open = Con.openCount(), attn = document.getElementById('attn');
    attn.hidden = !open; attn.textContent = open + (open === 1 ? ' change to review' : ' changes to review');
    var sf = document.querySelector('.sample-flag'); if (sf) sf.textContent = Con.state.plan.pasted === 'all' ? 'Sample replies and notes' : 'Sample data';
    document.getElementById('crumb-programme').textContent = Con.state.meta.programme;
    document.getElementById('crumb-scope').textContent = Con.state.meta.scope;
  };
  Con.view = function (id, def) { views[id] = def; };
  Con.go = function (id, params) {
    var q = params ? Object.keys(params).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&') : '';
    location.hash = '#' + id + (q ? '?' + q : '');
  };
  function parseHash() {
    var h = location.hash.replace(/^#/, '') || 'overview', parts = h.split('?'), params = {};
    (parts[1] || '').split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); params[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
    return { id: views[parts[0]] ? parts[0] : 'overview', params: params };
  }
  Con.params = function () { return current.params; };
  Con.rerender = function () {
    var def = views[current.id], root = document.getElementById('view');
    Con.setGate(null);
    var nav = NAV.filter(function (n) { return n.id === current.id; })[0] || {};
    document.getElementById('crumb-n').textContent = nav.n || '';
    document.getElementById('crumb-title').textContent = (def && def.title) || nav.label || '';
    document.title = ((def && def.title) || 'Console') + ' \u00b7 Agent Admin Console';
    root.innerHTML = '';
    if (!def) { root.innerHTML = '<div class="state"><div class="glyph">?</div><h2>This screen is not built yet.</h2></div>'; }
    else { try { def.render(root, current.params); } catch (e) { root.innerHTML = '<div class="callout red"><b>This screen could not be shown.</b><span>' + Con.esc(e.message) + '</span></div>'; if (window.console) console.error(e); } }
    Con.refreshChrome();
  };
  function route() {
    var next = parseHash(), changed = next.id !== current.id;
    current = next;
    if (changed) { Con.closeSide(); }
    Con.rerender();
    if (changed) document.getElementById('work-scroll').scrollTop = 0;
  }

  /* ---------- page furniture ---------- */
  /* standard page head. actionsHtml is optional. */
  Con.pageHead = function (o) {
    return '<div class="page-head"><div class="titles"><span class="eyebrow">' + Con.esc(o.eyebrow || '') + '</span><h1>' + Con.esc(o.title) + '</h1>' +
      (o.lede ? '<p class="lede">' + Con.esc(o.lede) + '</p>' : '') + '</div>' + (o.actionsHtml ? '<div class="actions row">' + o.actionsHtml + '</div>' : '') + '</div>';
  };
  /* bottom bar. o = {tone:'awaiting'|'approved'|'', title, sub, actionsHtml} or null to hide. Bind handlers after calling. */
  Con.setGate = function (o) {
    var g = document.getElementById('gate');
    if (!o) { g.hidden = true; g.innerHTML = ''; g.className = 'gate'; return g; }
    g.className = 'gate ' + (o.tone || ''); g.hidden = false;
    g.innerHTML = '<div class="what"><b>' + Con.esc(o.title) + '</b><span>' + Con.esc(o.sub || '') + '</span></div>' + (o.actionsHtml || '');
    return g;
  };
  /* right-hand detail panel. html is trusted markup built with Con.esc. */
  Con.openSide = function (o) {
    document.getElementById('side-title').textContent = o.title || '';
    document.getElementById('side-sub').textContent = o.sub || '';
    var b = document.getElementById('side-body'); b.innerHTML = o.html || ''; b.scrollTop = 0;
    document.getElementById('side').hidden = false; document.getElementById('app').classList.remove('no-side');
    return b;
  };
  Con.closeSide = function () { document.getElementById('side').hidden = true; document.getElementById('app').classList.add('no-side'); };
  Con.toast = function (msg, tone) {
    var t = document.createElement('div'); t.className = 'toast ' + (tone || ''); t.textContent = msg;
    document.getElementById('toasts').appendChild(t); setTimeout(function () { t.remove(); }, 4200);
  };
  /* modal. o = {title, bodyHtml, confirmLabel, confirmClass:'primary'|'danger'|'approve', cancelLabel, onConfirm(dialogEl) -> return false to keep open} */
  Con.dialog = function (o) {
    var ov = document.getElementById('overlay');
    ov.innerHTML = '<div class="scrim"><div class="dialog" role="dialog" aria-modal="true"><div class="dialog-head"><h2>' + Con.esc(o.title) + '</h2></div><div class="dialog-body">' + (o.bodyHtml || '') +
      '</div><div class="dialog-foot"><button class="btn" type="button" data-x="cancel">' + Con.esc(o.cancelLabel || 'Cancel') + '</button>' +
      (o.onConfirm ? '<button class="btn ' + (o.confirmClass || 'primary') + '" type="button" data-x="ok">' + Con.esc(o.confirmLabel || 'Save') + '</button>' : '') + '</div></div></div>';
    var dlg = ov.querySelector('.dialog');
    function close() { ov.innerHTML = ''; document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    ov.querySelector('[data-x=cancel]').onclick = close;
    ov.querySelector('.scrim').addEventListener('mousedown', function (e) { if (e.target === this) close(); });
    var ok = ov.querySelector('[data-x=ok]'); if (ok) ok.onclick = function () { if (o.onConfirm(dlg) !== false) close(); };
    var first = dlg.querySelector('input,select,textarea,button'); if (first) first.focus();
    return dlg;
  };
  Con.copy = function (text) {
    function ok() { Con.toast('Copied.', 'green'); }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(ok, fallback); } else fallback();
    function fallback() { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { Con.toast('Could not copy.', 'red'); } ta.remove(); }
  };

  Con.start = function () {
    document.getElementById('theme-toggle').onclick = function () {
      var t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = t; try { localStorage.setItem('agentconsole.theme', t); } catch (e) {}
    };
    document.getElementById('side-close').onclick = Con.closeSide;
    document.getElementById('attn').onclick = function () { Con.go('review'); };
    window.addEventListener('hashchange', route);
    route();
  };
})();
