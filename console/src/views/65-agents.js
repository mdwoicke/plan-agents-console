/* Agents: the end-to-end record of each agent's set-up. */
(function () {
  'use strict';
  var LABELS = {
    schedule: 'When it runs', sourceFolder: 'Plan export folder', channelEmail: 'Send by email', channelTeams: 'Also post to Teams',
    copyTo: 'Copy to', pilotOnly: 'Pilot workstreams only', overdueFirst: 'Overdue tasks first', staleExportWarning: 'Warn when the export is old',
    replyRoute: 'How replies arrive', matchBy: 'Match replies by', requireQuote: "Require the sender's own words",
    flagUnknownSender: 'Flag senders not on the workstream', sendSummaryTo: 'Send the summary to', notesSource: 'Meeting notes source',
    planSource: 'Plan source', iradSource: 'IRAD source', requireSourceLine: 'Require a source line'
  };
  var refocus = null; /* id of the control to focus again after a redraw */

  function label(key) { return LABELS[key] || key; }
  function find(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function saveAndDraw(msg, focusId) { refocus = focusId || null; Con.save(); Con.rerender(); Con.toast(msg, 'green'); }

  /* the capability or decision that still blocks a setting, or null */
  function blocker(agentId, key) {
    var id = key === 'channelTeams' ? 'DEC-03' : key === 'replyRoute' ? 'DEC-02' : (key === 'schedule' && agentId === 'AGT-04') ? 'CAP-02' : null;
    if (!id) return null;
    var dec = find(Con.state.decisions, id), cap = find(Con.state.capabilities, id);
    if (dec && dec.state === 'open') return { id: id, text: 'is still open: ' + dec.question };
    if (cap && cap.state !== 'ready') return { id: id, text: 'is not ready yet. ' + cap.note };
    return null;
  }
  function readyLink(id) { return '<button class="linkish mono" type="button" data-ready="' + Con.esc(id) + '">' + Con.esc(id) + '</button>'; }

  function setupText(a) {
    var L = [a.id + ' ' + a.name, 'Set-up sheet, ' + Con.fmtDate(Con.state.meta.runDate), '', 'PURPOSE', a.purpose, '', 'WHO USES IT', a.users, '', 'HOW IT STARTS', a.starts, '', 'WHAT IT READS', a.reads, '', 'WHAT IT DOES, END TO END'];
    a.steps.forEach(function (s, i) { L.push((i + 1) + '. ' + s); });
    L.push('', 'RULES');
    if (!a.rules.length) L.push('No rules are recorded.');
    a.rules.forEach(function (r) { L.push(r.bucket + '. When: ' + r.when + '. Asks for: ' + r.asks + '.'); });
    L.push('', 'SETTINGS');
    Object.keys(a.settings).forEach(function (k) {
      var v = a.settings[k];
      L.push(label(k) + ': ' + (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : (v || 'Not set')));
    });
    L.push('', 'DOES NOT DO', a.doesNot);
    return L.join('\n');
  }

  function card(title, body, extra) {
    return '<section class="card"><div class="card-head"><h3>' + title + '</h3>' + (extra || '') + '</div><div class="card-body stack">' + body + '</div></section>';
  }

  function settingsHtml(a) {
    var keys = Object.keys(a.settings), text = '', bools = '';
    keys.forEach(function (k) {
      var v = a.settings[k], id = 'agents-set-' + k, b = blocker(a.id, k);
      var hint = b ? '<span class="hint">' + readyLink(b.id) + ' ' + Con.esc(b.text) + '</span>' : '';
      if (k === 'pilotOnly') hint += '<span class="hint">The Alerts screen in this console follows this choice too.</span>';
      if (typeof v === 'boolean') {
        bools += '<div class="field"><label class="switch" for="' + Con.esc(id) + '"><input type="checkbox" id="' + Con.esc(id) + '" data-set="' + Con.esc(k) + '"' + (v ? ' checked' : '') + ' />' + Con.esc(label(k)) + '</label>' + hint + '</div>';
      } else {
        text += '<div class="field"><label for="' + Con.esc(id) + '">' + Con.esc(label(k)) + '</label><input class="input" id="' + Con.esc(id) + '" data-set="' + Con.esc(k) + '" value="' + Con.esc(v) + '" />' + hint + '</div>';
      }
    });
    return (text ? '<div class="grid2">' + text + '</div>' : '') + (bools ? '<div class="grid2 agents-bools">' + bools + '</div>' : '');
  }

  function needsHtml(a) {
    var caps = Con.state.capabilities.filter(function (c) { return c.agent === a.id; });
    var decs = Con.state.decisions.filter(function (d) { return d.agents.indexOf(a.id) >= 0 && d.state === 'open'; });
    var ms = Con.state.milestones.filter(function (m) { return m.agent === a.id; });
    var done = ms.filter(function (m) { return m.done; }).length;
    var h = '<div class="row"><span class="small">Milestones reached</span><span class="meter' + (ms.length && done === ms.length ? ' good' : '') + ' agents-meter"><span class="track"><span class="fill" style="width:' + (ms.length ? Math.round(100 * done / ms.length) : 0) + '%"></span></span><span class="val">' + done + ' of ' + ms.length + '</span></span></div>';
    h += '<h4>Capabilities</h4>';
    h += caps.length ? '<div class="plain-rows">' + caps.map(function (c) {
      return '<div class="prow">' + readyLink(c.id) + '<span class="grow small">' + Con.esc(c.need) + '</span>' + Con.pill('capability', c.state) + '</div>';
    }).join('') + '</div>' : '<p class="small muted">No capabilities are recorded for this agent.</p>';
    h += '<h4>Open decisions</h4>';
    h += decs.length ? '<div class="plain-rows">' + decs.map(function (d) {
      return '<div class="prow">' + readyLink(d.id) + '<span class="grow small">' + Con.esc(d.question) + '</span>' + Con.pill('decision', d.state) + '</div>';
    }).join('') + '</div>' : '<p class="small muted">No decision is open for this agent.</p>';
    return h;
  }

  function runsHtml(a) {
    var runs = Con.state.runs.filter(function (r) { return r.agent === a.id; }).sort(function (x, y) {
      return x.date === y.date ? (x.id < y.id ? 1 : -1) : (x.date < y.date ? 1 : -1);
    }).slice(0, 5);
    if (!runs.length) return '<p class="small muted">No runs are recorded for this agent yet.</p>';
    return '<div class="table-wrap"><table class="table"><thead><tr><th>Run</th><th>Date</th><th>Result</th><th>Summary</th></tr></thead><tbody>' + runs.map(function (r) {
      return '<tr' + (r.result === 'warn' ? ' class="amber-row"' : '') + '><td class="id">' + Con.esc(r.id) + '</td><td class="mono agents-nowrap">' + Con.esc(Con.fmtDate(r.date)) + '</td><td>' + Con.pill('run', r.result) + '</td><td>' + Con.esc(r.summary) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }

  function editPurpose(a) {
    Con.dialog({
      title: 'Edit the purpose of ' + a.id, confirmLabel: 'Save purpose',
      bodyHtml: '<div class="field"><label for="agents-purpose">Purpose</label><textarea class="textarea" id="agents-purpose" rows="4">' + Con.esc(a.purpose) + '</textarea><span class="err" role="alert"></span></div>',
      onConfirm: function (dlg) {
        var v = dlg.querySelector('#agents-purpose').value.trim();
        if (!v) { dlg.querySelector('.err').textContent = 'Please write a purpose.'; return false; }
        a.purpose = v; saveAndDraw('Purpose saved in this record.', 'agents-edit-purpose');
      }
    });
  }

  function editRule(a, i) {
    var isNew = i < 0, r = isNew ? { bucket: '', when: '', asks: '' } : a.rules[i];
    Con.dialog({
      title: isNew ? 'Add a rule to ' + a.id : 'Edit the rule "' + r.bucket + '"', confirmLabel: isNew ? 'Add rule' : 'Save rule',
      bodyHtml: '<div class="field"><label for="agents-r-bucket">Bucket</label><input class="input" id="agents-r-bucket" value="' + Con.esc(r.bucket) + '" /></div>' +
        '<div class="field"><label for="agents-r-when">An item is included when</label><textarea class="textarea" id="agents-r-when">' + Con.esc(r.when) + '</textarea></div>' +
        '<div class="field"><label for="agents-r-asks">What it asks for</label><textarea class="textarea" id="agents-r-asks">' + Con.esc(r.asks) + '</textarea><span class="err" role="alert"></span></div>',
      onConfirm: function (dlg) {
        var n = {
          bucket: dlg.querySelector('#agents-r-bucket').value.trim(),
          when: dlg.querySelector('#agents-r-when').value.trim(),
          asks: dlg.querySelector('#agents-r-asks').value.trim()
        };
        if (!n.bucket || !n.when || !n.asks) { dlg.querySelector('.err').textContent = 'Please fill in all three fields.'; return false; }
        if (isNew) a.rules.push(n); else a.rules[i] = n;
        saveAndDraw(isNew ? 'Rule added to this record.' : 'Rule saved in this record.', 'agents-add-rule');
      }
    });
  }

  function removeRule(a, i) {
    Con.dialog({
      title: 'Remove this rule?', confirmLabel: 'Remove rule', confirmClass: 'danger',
      bodyHtml: '<p>The rule <b>' + Con.esc(a.rules[i].bucket) + '</b> will be taken out of this record. The agent itself is not changed.</p>',
      onConfirm: function () { a.rules.splice(i, 1); saveAndDraw('Rule removed from this record.', 'agents-add-rule'); }
    });
  }

  Con.view('agents', {
    title: 'Agents',
    render: function (root, params) {
      var a = Con.agent(params.id) || Con.agent('AGT-04') || Con.state.agents[0];
      var box = document.createElement('div');
      root.appendChild(box);

      var list = Con.state.agents.map(function (x) {
        return '<button type="button" class="agents-pick" id="agents-pick-' + Con.esc(x.id) + '" data-pick="' + Con.esc(x.id) + '"' + (x.id === a.id ? ' aria-current="true"' : '') + '><span class="id">' + Con.esc(x.id) + '</span><b>' + Con.esc(x.name) + '</b><span class="row">' + Con.pill('agent', x.status) + '<span class="xsmall muted">' + (x.enabled ? 'In use' : 'Not in use') + '</span></span></button>';
      }).join('');

      var statusOptions = Object.keys(Con.state.states.agent).map(function (k) {
        return '<option value="' + Con.esc(k) + '"' + (k === a.status ? ' selected' : '') + '>' + Con.esc(Con.label('agent', k)) + '</option>';
      }).join('');

      var header = '<section class="card card-pad stack"><div class="agents-head"><div class="agents-name"><span class="id">' + Con.esc(a.id) + '</span><h2>' + Con.esc(a.name) + '</h2></div>' + Con.pill('agent', a.status) + '</div>' +
        '<p class="agents-purpose">' + Con.esc(a.purpose) + '</p>' +
        '<div class="agents-controls"><label class="small" for="agents-status">Status</label><select class="select agents-status" id="agents-status">' + statusOptions + '</select>' +
        '<label class="switch"><input type="checkbox" id="agents-enabled"' + (a.enabled ? ' checked' : '') + ' />In use</label><span class="spacer"></span><button class="btn sm" type="button" id="agents-edit-purpose">Edit purpose</button></div></section>';

      var who = card('Who, when and what it reads', '<dl class="kv agents-kv"><dt>Who uses it</dt><dd>' + Con.esc(a.users) + '</dd><dt>How it starts</dt><dd>' + Con.esc(a.starts) + '</dd><dt>What it reads</dt><dd>' + Con.esc(a.reads) + '</dd><dt>Package</dt><dd>' + Con.esc(a.kit) + '</dd></dl>');

      var docs = card('Guides and documents', Con.guideDocsHtml(a.id), Con.guideFor(a.id) ? '<a class="btn sm" href="#guides?id=' + Con.esc(encodeURIComponent(a.id)) + '">Open the user guide</a>' : '');

      var flow = card('What it does, end to end', '<ol class="agents-flow">' + a.steps.map(function (s, i) {
        return '<li><span class="agents-step mono" aria-hidden="true">' + (i + 1) + '</span><span>' + Con.esc(s) + '</span></li>';
      }).join('') + '</ol>');

      var rules = card('Rules', (a.rules.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Bucket</th><th>Included when</th><th>Asks for</th><th><span class="agents-sr">Actions</span></th></tr></thead><tbody>' + a.rules.map(function (r, i) {
        return '<tr><td><b>' + Con.esc(r.bucket) + '</b></td><td>' + Con.esc(r.when) + '</td><td>' + Con.esc(r.asks) + '</td><td><span class="row"><button class="btn sm" type="button" data-rule-edit="' + i + '" aria-label="Edit the rule ' + Con.esc(r.bucket) + '">Edit</button><button class="btn danger sm" type="button" data-rule-del="' + i + '" aria-label="Remove the rule ' + Con.esc(r.bucket) + '">Remove</button></span></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="small muted">No rules are recorded for this agent.</p>') +
        (a.id === 'AGT-04' ? '<p class="xsmall muted">The task counts in this console always use the two original alert rules. Changing the wording here does not change those counts.</p>' : ''),
        '<button class="btn sm" type="button" id="agents-add-rule">Add rule</button>');

      var settings = card('Settings', settingsHtml(a), '<span class="xsmall muted">Changes save as you make them</span>');

      var produces = card('Produces', '<ul class="agents-out">' + a.outputs.map(function (o) { return '<li>' + Con.esc(o) + '</li>'; }).join('') + '</ul>' +
        '<div class="callout"><b class="agents-nowrap">Does not do</b><span>' + Con.esc(a.doesNot) + '</span></div>' +
        '<div><h4>Later version</h4><p class="small muted">' + Con.esc(a.later) + '</p></div>');

      var needs = card('Needs before it can run for real', needsHtml(a), '<button class="btn sm" type="button" id="agents-to-ready">Open readiness</button>');
      var runs = card('Recent runs', runsHtml(a), '<button class="btn sm" type="button" id="agents-to-log">Open the run log</button>');

      box.innerHTML = Con.pageHead({
        eyebrow: 'Administer', title: 'Agents',
        lede: 'The set-up of each agent in one place: what it does, the rules it follows and what it still needs.',
        actionsHtml: '<button class="btn" type="button" id="agents-copy">Copy set-up as text</button>'
      }) +
        '<div class="callout agents-note"><b class="agents-nowrap">This is a record</b><span>The console cannot change the agents in Copilot. A status, switch, rule or setting changed here records the intended set-up, and a person then copies it into the agent.</span></div>' +
        '<div class="agents-layout"><nav class="agents-list" aria-label="Choose an agent">' + list + '</nav><div class="agents-detail">' + header + docs + who + flow + rules + settings + produces + needs + runs + '</div></div>';

      function each(sel, fn) { Array.prototype.forEach.call(box.querySelectorAll(sel), fn); }
      function on(id, ev, fn) { box.querySelector('#' + id).addEventListener(ev, fn); }

      each('[data-pick]', function (b) { b.addEventListener('click', function () { refocus = b.id; Con.go('agents', { id: b.getAttribute('data-pick') }); }); });
      each('[data-ready]', function (b) { b.addEventListener('click', function () { Con.go('readiness', { focus: b.getAttribute('data-ready') }); }); });
      each('[data-rule-edit]', function (b) { b.addEventListener('click', function () { editRule(a, +b.getAttribute('data-rule-edit')); }); });
      each('[data-rule-del]', function (b) { b.addEventListener('click', function () { removeRule(a, +b.getAttribute('data-rule-del')); }); });
      /* settings save without a redraw, so a click that ends typing in a field still lands */
      each('[data-set]', function (el) {
        el.addEventListener('change', function () {
          var k = el.getAttribute('data-set');
          a.settings[k] = el.type === 'checkbox' ? el.checked : el.value.trim();
          Con.save(); Con.toast(label(k) + ': saved in this record.', 'green');
        });
      });
      on('agents-status', 'change', function () { a.status = this.value; saveAndDraw('Status saved in this record.', 'agents-status'); });
      on('agents-enabled', 'change', function () { a.enabled = this.checked; saveAndDraw(a.id + ' is recorded as ' + (a.enabled ? 'in use.' : 'not in use.'), 'agents-enabled'); });
      on('agents-edit-purpose', 'click', function () { editPurpose(a); });
      on('agents-add-rule', 'click', function () { editRule(a, -1); });
      on('agents-copy', 'click', function () { Con.copy(setupText(a)); });
      on('agents-to-ready', 'click', function () { Con.go('readiness'); });
      on('agents-to-log', 'click', function () { Con.go('log', { agent: a.id }); });

      if (refocus) { var f = document.getElementById(refocus); refocus = null; if (f) f.focus({ preventScroll: true }); }
    }
  });
})();
