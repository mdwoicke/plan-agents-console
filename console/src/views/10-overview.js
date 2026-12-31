/* Dashboard: can the daily loop run on its own, what waits on a person, today's numbers, the three agents, recent runs. */
(function () {
  'use strict';
  var esc = Con.esc;
  var pinned = null; /* key of the evidence kept open; survives a re-render */
  var BUILT = ['built', 'trial'];
  var ICON_OK = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5"/></svg>';
  var ICON_NO = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';

  function ids(list) { return list.map(function (x) { return x.id; }); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function joinAnd(list) { return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]; }
  function cap(id) { return Con.state.capabilities.filter(function (c) { return c.id === id; })[0]; }
  function agentName(id) { var a = Con.agent(id); return a ? a.name : id; }

  /* ---------- the conditions, each worked out from state ---------- */
  function conditions() {
    var S = Con.state, out = [];
    function add(key, label, ok, phrase, text, refs) { out.push({ key: key, label: label, ok: ok, phrase: phrase, text: text, refs: refs || [] }); }
    function capsReady(list) { return list.every(function (id) { var c = cap(id); return !!c && c.state === 'ready'; }); }
    function capsText(list) {
      return list.map(function (id) { var c = cap(id); return c ? c.need + ': ' + Con.label('capability', c.state).toLowerCase() + '.' : id + ' is not in the list of capabilities.'; }).join(' ');
    }
    function built(key, label, id) {
      var a = Con.agent(id), ok = !!a && BUILT.indexOf(a.status) >= 0;
      add(key, label, ok, agentName(id) + ' is not finished', agentName(id) + ' has the status "' + (a ? Con.label('agent', a.status) : 'Not found') + '".', [id]);
    }
    var fresh = S.plan.exportSaved === S.meta.runDate;
    add('export', "Plan export is today's", fresh, "the plan export is not today's",
      'The export held here was saved on ' + (Con.fmtDate(S.plan.exportSaved) || 'an unknown date') + '. The run date is ' + Con.fmtDate(S.meta.runDate) + '.', ['AGT-04']);
    built('alerts', 'Alerts built', 'AGT-04');
    var send = ['CAP-02', 'CAP-03', 'CAP-05'];
    add('send', 'Alerts can send without a person', capsReady(send), 'alerts still need a person to send them', capsText(send), send);
    add('route', 'Reply route chosen', capsReady(['CAP-06']), 'the reply route is not chosen', capsText(['CAP-06']), ['CAP-06']);
    built('intake', 'Intake built', 'AGT-05');
    built('notes', 'Notes agent built', 'AGT-06');
    var off = S.agents.filter(function (a) { return !a.enabled; });
    add('on', 'All agents switched on', !off.length, plural(off.length, 'agent is', 'agents are') + ' switched off',
      off.length ? joinAnd(off.map(function (a) { return a.name; })) + (off.length === 1 ? ' is' : ' are') + ' marked off in this console.' : 'All agents are marked on in this console.', ids(off.length ? off : S.agents));
    var wait = S.capabilities.filter(function (c) { return c.state === 'decision'; });
    add('caps', 'No capability waits on a decision', !wait.length, plural(wait.length, 'capability needs a decision', 'capabilities need a decision'),
      wait.length ? plural(wait.length, 'capability', 'capabilities') + ' of ' + S.capabilities.length + ' cannot move until someone decides.' : 'No capability is waiting for a decision.', ids(wait));
    var open = S.decisions.filter(function (d) { return d.state === 'open'; });
    add('decisions', 'No open decisions', !open.length, plural(open.length, 'decision is open', 'decisions are open'),
      open.length ? plural(open.length, 'decision has', 'decisions have') + ' no final answer recorded yet.' : 'Every decision has an answer or is set aside for a later version.', ids(open));
    return out;
  }
  function unfinished() {
    var list = Con.state.agents.filter(function (a) { return BUILT.indexOf(a.status) < 0; });
    return {
      key: 'agents', label: 'Agents not finished', ok: !list.length, count: list.length,
      phrase: plural(list.length, 'agent is not finished', 'agents are not finished'),
      text: list.map(function (a) { return a.name + ' has the status "' + Con.label('agent', a.status) + '".'; }).join(' '), refs: ids(list)
    };
  }
  function verdictModel() {
    var conds = conditions(), agents = unfinished(), by = {};
    conds.concat([agents]).forEach(function (c) { by[c.key] = c; });
    var bad = conds.filter(function (c) { return !c.ok; });
    var phrases = [by.caps, by.decisions, agents].filter(function (c) { return !c.ok; });
    if (!phrases.length) phrases = bad.slice(0, 3);
    return { conds: conds, by: by, phrases: phrases, ready: !bad.length && !phrases.length, met: conds.length - bad.length };
  }

  function verdictHtml(m) {
    var sentence;
    if (m.ready) sentence = 'Yes. Every condition recorded in this console is met.';
    else {
      sentence = 'Not yet: ' + m.phrases.map(function (p, i) {
        var sep = i === 0 ? '' : i === m.phrases.length - 1 ? ' and ' : ', ';
        /* a span, not a button element, so that a long phrase wraps with the sentence */
        return sep + '<span role="button" tabindex="0" class="vphrase" data-ev="' + esc(p.key) + '" aria-controls="overview-evidence">' + esc(p.phrase) + '</span>';
      }).join('') + '.';
    }
    return '<section class="verdict ' + (m.ready ? 'ready' : 'notready') + '" id="overview-verdict" aria-labelledby="overview-sentence">' +
      '<p class="eyebrow">Can the daily loop run on its own?</p><h2 class="verdict-sentence" id="overview-sentence">' + sentence + '</h2><div class="verdict-rule" aria-hidden="true"></div>' +
      '<div class="criteria-head"><span class="small muted"><span class="num">' + m.met + '</span> of <span class="num">' + m.conds.length + '</span> conditions met</span></div>' +
      '<ul class="criteria" aria-label="Conditions">' + m.conds.map(function (c) {
        return '<li class="overview-cond"><button type="button" class="crit ' + (c.ok ? 'ok' : 'bad') + '" data-ev="' + esc(c.key) + '" aria-controls="overview-evidence">' + (c.ok ? ICON_OK : ICON_NO) +
          '<span>' + esc(c.label) + '</span><span class="overview-sr">' + (c.ok ? ', met' : ', not met') + '</span></button></li>';
      }).join('') + '</ul><div class="evidence" id="overview-evidence" aria-live="polite"></div></section>';
  }
  function evidenceHtml(c, isPinned) {
    if (!c) return '<p class="evidence-hint">Point at a condition to see the evidence behind it. Select it to keep the evidence open.</p>';
    return '<div class="evidence-body"><div class="row"><span class="ev-state ' + (c.ok ? 'ok' : 'bad') + '">' + (c.ok ? 'Met' : 'Not met') + '</span><b>' + esc(c.label) + '</b><span class="spacer"></span>' +
      (isPinned ? '<button type="button" class="ev-unpin" data-unpin="1">Pinned. Unpin <span class="kbd-hint">Esc</span></button>' : '<span class="xsmall muted">Select to keep this open</span>') + '</div>' +
      '<p class="ev-text">' + esc(c.text) + '</p>' +
      (c.refs.length ? '<div class="ev-ids" aria-label="Items behind this condition">' + c.refs.map(function (id) { return '<button type="button" class="ev-id" data-ref="' + esc(id) + '">' + esc(id) + '</button>'; }).join('') + '</div>' : '') + '</div>';
  }
  function bindVerdict(root, m) {
    var box = root.querySelector('#overview-verdict'), panel = root.querySelector('#overview-evidence'), hover = null;
    var marks = Array.prototype.slice.call(box.querySelectorAll('[data-ev]'));
    if (pinned && (!m.by[pinned] || (pinned === 'agents' && m.by.agents.ok))) pinned = null;
    function paint() {
      var key = pinned || hover, c = key ? m.by[key] : null;
      panel.className = 'evidence' + (c ? ' open' : '') + (pinned ? ' pinned' : '');
      panel.innerHTML = evidenceHtml(c, !!pinned);
      marks.forEach(function (el) {
        var k = el.getAttribute('data-ev');
        el.classList.toggle('on', k === key);
        if (el.classList.contains('crit')) el.classList.toggle('pinned', k === pinned);
        el.setAttribute('aria-expanded', k === key ? 'true' : 'false');
      });
    }
    function toggle(k) { pinned = pinned === k ? null : k; if (!pinned) hover = null; paint(); }
    function unpin() {
      var back = marks.filter(function (el) { return el.getAttribute('data-ev') === pinned; })[0];
      pinned = null; hover = null; paint();
      if (back) { back.focus(); }
    }
    marks.forEach(function (el) {
      var k = el.getAttribute('data-ev');
      function on() { hover = k; if (!pinned) paint(); }
      function off() { if (hover === k) { hover = null; if (!pinned) paint(); } }
      el.addEventListener('mouseenter', on); el.addEventListener('mouseleave', off);
      el.addEventListener('focus', on); el.addEventListener('blur', off);
      el.addEventListener('click', function () { toggle(k); });
      if (el.tagName !== 'BUTTON') el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(k); } });
    });
    panel.addEventListener('click', function (e) {
      var ref = e.target.closest('[data-ref]');
      if (ref) { var id = ref.getAttribute('data-ref'); if (Con.agent(id)) Con.go('agents', { id: id }); else Con.go('readiness', { focus: id }); return; }
      if (e.target.closest('[data-unpin]')) unpin();
    });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pinned) { e.stopPropagation(); unpin(); } });
    paint();
  }

  /* ---------- what waits on you ---------- */
  function waits() {
    var S = Con.state, out = [], n = Con.openCount();
    if (n) {
      var look = Con.proposals({ state: ['check', 'unmatched'] }).length;
      out.push({ urgent: true, kind: 'Review', text: plural(n, 'proposed change waits', 'proposed changes wait') + ' for a yes or no.',
        why: Con.openCount('AGT-05') + ' from replies and ' + Con.openCount('AGT-06') + ' from meeting notes. ' + (look ? plural(look, 'needs', 'need') + ' a closer look first.' : 'None is flagged for a closer look.'), href: '#review', act: 'Open the review queue' });
    }
    if (S.alerts.lastPrepared !== S.meta.runDate) {
      var t = Con.engine.totals(null, true);
      out.push({ urgent: true, kind: 'Alerts', text: 'The alerts for ' + Con.fmtDate(S.meta.runDate) + ' are not prepared yet.',
        why: t.overdue + ' overdue and ' + t.inprogress + ' in progress across ' + plural(t.workstreams, 'pilot workstream', 'pilot workstreams') + '.', href: '#alerts', act: 'Prepare the alerts' });
    }
    var ex = []; Con.engine.byWorkstream(null, false).forEach(function (w) { w.exceptions.forEach(function (x) { ex.push({ row: x.row, why: x.why, ws: w.name, pilot: w.pilot }); }); });
    if (ex.length) {
      out.push({ urgent: ex.some(function (x) { return x.pilot; }), kind: 'Plan export', text: plural(ex.length, 'plan row has nobody to send its alert to.', 'plan rows have nobody to send their alerts to.'),
        why: ex.slice(0, 3).map(function (x) { return 'Row ' + x.row + ', ' + x.ws + (x.pilot ? '' : ' (outside the pilot)') + ': ' + x.why; }).join(' ') + (ex.length > 3 ? ' And ' + (ex.length - 3) + ' more.' : ''), href: '#plan', act: 'Open the plan export' });
    }
    var open = S.decisions.filter(function (d) { return d.state === 'open'; });
    if (open.length) {
      out.push({ urgent: false, kind: 'Decisions', text: plural(open.length, 'decision needs', 'decisions need') + ' an answer.', why: 'The first one: ' + open[0].question, href: '#readiness?tab=decisions', act: 'Open the decisions' });
    }
    return out;
  }
  function waitsHtml() {
    var list = waits();
    var body = list.length ? '<ul class="rh-wait">' + list.map(function (w, i) {
      return '<li class="rh-item' + (w.urgent ? ' urgent' : '') + '"><div class="rh-item-head">' + (w.urgent ? '<span class="rh-urgent">Needs you now</span>' : '') + '<span class="rh-kind">' + esc(w.kind) + '</span></div>' +
        '<p class="rh-text">' + esc(w.text) + '</p><p class="rh-why small">' + esc(w.why) + '</p><a class="btn sm' + (i === 0 ? ' primary' : '') + '" href="' + esc(w.href) + '">' + esc(w.act) + '</a></li>';
    }).join('') + '</ul>' : '<p class="rh-headline calm">Nothing waits on you.</p>';
    return '<section class="section"><div class="section-head"><h2>What waits on you</h2></div>' + body + '</section>';
  }

  /* ---------- today's loop ---------- */
  function counts(rows) {
    var c = { total: rows.length, overdue: 0, inprogress: 0, notdue: 0, complete: 0 };
    rows.forEach(function (r) { var b = Con.engine.bucket(r, Con.state.meta.runDate); if (b) c[b]++; else if (r.pct >= 100) c.complete++; else c.notdue++; });
    return c;
  }
  var SEGS = [['overdue', 'overdue'], ['inprogress', 'in progress'], ['notdue', 'not yet due'], ['complete', 'complete']];
  function loopHtml() {
    var S = Con.state, c = counts(S.plan.rows), p = Con.engine.totals(null, true);
    function num(cls, v, l) { return '<div class="' + cls + '"><span class="v num">' + v + '</span><span class="l">' + l + '</span></div>'; }
    return '<section class="section"><div class="section-head"><h2>Today\'s loop</h2><span class="small muted">All workstreams on the run date, ' + esc(Con.fmtDate(S.meta.runDate)) + '. Sample tasks.</span></div><div class="exec">' +
      '<div class="exec-nums">' + num('', c.total, 'plan rows held') + SEGS.map(function (s) { return num('overview-n-' + s[0], c[s[0]], s[1]); }).join('') +
      '<span class="minor small">Pilot workstreams only: <span class="num">' + p.overdue + '</span> overdue, <span class="num">' + p.inprogress + '</span> in progress</span></div>' +
      '<div class="segbar" role="img" aria-label="' + esc(SEGS.map(function (s) { return c[s[0]] + ' ' + s[1]; }).join(', ') + ' of ' + c.total + ' plan rows') + '">' +
      SEGS.filter(function (s) { return c[s[0]] > 0; }).map(function (s) { return '<span class="overview-seg-' + s[0] + '" style="flex-grow:' + c[s[0]] + '" title="' + c[s[0]] + ' ' + s[1] + '"></span>'; }).join('') + '</div>' +
      '<ul class="seg-legend" aria-hidden="true"><li><i class="overview-seg-overdue"></i>Overdue</li><li><i class="overview-seg-inprogress"></i>In progress</li><li><i class="overview-seg-notdue"></i>Not yet due, the start date is still ahead</li><li><i class="overview-seg-complete"></i>Complete</li></ul></div></section>';
  }

  /* ---------- the agents ---------- */
  function agentsHtml() {
    var S = Con.state;
    return '<section class="section"><div class="section-head"><h2>The agents</h2><span class="small muted">On or off is a mark kept in this console. It does not start or stop an agent.</span></div><div class="rh-cards">' + S.agents.map(function (a) {
      var ms = S.milestones.filter(function (x) { return x.agent === a.id; }), done = ms.filter(function (x) { return x.done; }).length;
      var caps = S.capabilities.filter(function (c) { return c.agent === a.id; });
      var states = Object.keys(S.states.capability).map(function (k) { return { k: k, n: caps.filter(function (c) { return c.state === k; }).length }; }).filter(function (x) { return x.n; });
      return '<article class="card rh-card"><div class="row"><span class="id">' + esc(a.id) + '</span><span class="spacer"></span><span class="overview-onoff"><i class="smark ' + (a.enabled ? 'done' : 'locked') + '"></i>' + (a.enabled ? 'On' : 'Off') + '</span>' + Con.pill('agent', a.status) + '</div>' +
        '<h3>' + esc(a.name) + '</h3><p class="small muted">' + esc(a.purpose) + '</p>' +
        '<div class="overview-foot"><span class="eyebrow">Milestones</span><div class="meter good overview-meter"><span class="track"><span class="fill" style="width:' + (ms.length ? Math.round(done / ms.length * 100) : 0) + '%"></span></span><span class="val">' + done + ' of ' + ms.length + '</span></div>' +
        '<span class="eyebrow">Capabilities</span><div class="overview-caps">' + (states.length ? states.map(function (x) { return '<span class="pill ' + esc(Con.tone('capability', x.k)) + '"><span class="dot"></span>' + esc(Con.label('capability', x.k)) + ' <span class="num">' + x.n + '</span></span>'; }).join('') : '<span class="small muted">None listed.</span>') + '</div>' +
        '<a class="small" href="#agents?id=' + esc(encodeURIComponent(a.id)) + '">Open its set-up</a>' + (Con.guideFor(a.id) ? ' <a class="small" href="#guides?id=' + esc(encodeURIComponent(a.id)) + '">User guide</a>' : '') + '</div></article>';
    }).join('') + '</div></section>';
  }

  /* ---------- charts: horizontal grouped bars drawn as inline SVG ---------- */
  /* o = {title, unit, label, groups:[{name, vals:[n]}], series:[{cls, label}]} */
  function barChart(o) {
    var W = 480, left = 156, right = W - 26, top = 8, barH = 10, gap = 3, pad = 16;
    var groupH = o.series.length * (barH + gap) - gap + pad, bottom = top + Math.max(1, o.groups.length) * groupH, H = bottom + 24;
    var max = 0; o.groups.forEach(function (g) { g.vals.forEach(function (v) { if (v > max) max = v; }); });
    max = Math.max(1, max);
    var step = Math.ceil(max / 5), end = step * Math.ceil(max / step), ticks = [], t;
    for (t = 0; t <= end; t += step) ticks.push(t);
    function x(v) { return left + (right - left) * v / end; }
    var svg = ticks.map(function (v) { return '<line class="ch-grid" x1="' + x(v).toFixed(1) + '" x2="' + x(v).toFixed(1) + '" y1="' + top + '" y2="' + bottom + '"/><text class="ch-tick" text-anchor="middle" x="' + x(v).toFixed(1) + '" y="' + (bottom + 16) + '">' + v + '</text>'; }).join('');
    svg += o.groups.map(function (g, i) {
      var y0 = top + i * groupH + pad / 2, mid = y0 + (groupH - pad) / 2 + 4, name = g.name.length > 21 ? g.name.slice(0, 20) + '\u2026' : g.name;
      return '<g><text class="overview-ch-name" x="0" y="' + mid + '">' + esc(name) + '<title>' + esc(g.name) + '</title></text>' + g.vals.map(function (v, k) {
        var y = y0 + k * (barH + gap);
        return (v > 0 ? '<rect class="ch-bar ' + o.series[k].cls + '" x="' + left + '" y="' + y + '" width="' + (x(v) - left).toFixed(1) + '" height="' + barH + '" rx="1.5"><title>' + esc(g.name + ', ' + o.series[k].label + ': ' + v) + '</title></rect>' : '') +
          '<text class="ch-tick" x="' + (x(v) + 5).toFixed(1) + '" y="' + (y + 9) + '">' + v + '</text>';
      }).join('') + '</g>';
    }).join('');
    return '<div class="card card-pad"><h3 class="chart-title">' + esc(o.title) + '</h3><figure class="chart overview-chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label) + '">' + svg + '</svg>' +
      '<ul class="ch-legend" aria-hidden="true">' + o.series.map(function (s) { return '<li><span class="overview-swatch ' + s.cls + '"></span>' + esc(s.label) + '</li>'; }).join('') + '</ul>' +
      '<table class="overview-sr"><caption>' + esc(o.title) + '</caption><thead><tr><th>' + esc(o.unit) + '</th>' + o.series.map(function (s) { return '<th>' + esc(s.label) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      o.groups.map(function (g) { return '<tr><td>' + esc(g.name) + '</td>' + g.vals.map(function (v) { return '<td>' + v + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></figure></div>';
  }
  function chartsHtml() {
    var S = Con.state, known = ['pending', 'check', 'unmatched', 'approved', 'rejected'];
    var a = barChart({
      title: 'Overdue and in progress by workstream', unit: 'Workstream', label: 'Bars of overdue and in progress tasks for each workstream.',
      groups: Con.engine.byWorkstream(null, false).map(function (w) { return { name: w.name, vals: [w.overdue.length, w.inprogress.length] }; }),
      series: [{ cls: 'overview-bar-overdue', label: 'Overdue' }, { cls: 'overview-bar-inprogress', label: 'In progress' }]
    });
    var states = Object.keys(S.states.proposal);
    var b = barChart({
      title: 'Proposed changes by state', unit: 'Agent', label: 'Bars of proposed changes in each review state, for each agent that proposes changes.',
      groups: ['AGT-05', 'AGT-06'].map(function (id) { var g = Con.agent(id); return { name: (g ? g.short + ' ' : '') + id, vals: states.map(function (k) { return Con.proposals({ source: id, state: k }).length; }) }; }),
      series: states.map(function (k) { return { cls: 'overview-bar-' + (known.indexOf(k) >= 0 ? k : 'rejected'), label: Con.label('proposal', k) }; })
    });
    return '<section class="section"><div class="section-head"><h2>Where the work sits</h2><span class="small muted">Sample tasks and sample changes.</span></div><div class="grid2">' + a + b + '</div></section>';
  }

  /* ---------- recent runs ---------- */
  function recentHtml() {
    var runs = Con.state.runs.slice(-5).reverse(), seeded = {};
    Con.seed.runs.forEach(function (r) { seeded[r.id] = r.summary; });
    return '<section class="section"><div class="section-head"><h2>Recently done</h2><span class="spacer"></span><a class="small" href="#log">Open the run log</a></div>' + (runs.length ? '<div class="plain-rows">' + runs.map(function (r) {
      return '<div class="prow"><span class="id overview-date">' + esc(Con.fmtDate(r.date)) + '</span><span class="id">' + esc(r.agent) + '</span><span class="grow"><span class="block small">' + esc(r.summary) + '</span><span class="xsmall muted">' + esc(r.by) + '</span></span>' +
        (seeded[r.id] === r.summary ? '<span class="tag">Sample</span>' : '') + Con.pill('run', r.result) + '</div>';
    }).join('') + '</div>' : '<div class="state"><div class="glyph">0</div><h3>No runs are recorded yet.</h3><p>A run appears here after you prepare alerts or work through replies or notes in this console.</p></div>') + '</section>';
  }

  Con.view('overview', {
    title: 'Dashboard',
    render: function (root) {
      var m = verdictModel();
      root.innerHTML = Con.pageHead({ eyebrow: 'Project plan agents', title: 'Dashboard',
        lede: 'This console holds the set-up, rules, review queue and readiness of the three project plan agents, and it does not run them. The tasks, replies, meetings and runs shown are made-up samples.' }) +
        verdictHtml(m) + waitsHtml() + loopHtml() + agentsHtml() + chartsHtml() + recentHtml();
      bindVerdict(root, m);
    }
  });
})();
