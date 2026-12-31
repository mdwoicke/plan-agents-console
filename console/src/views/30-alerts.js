/* Screen: alerts. AGT-04, one message per workstream from the rows held. See src/CONTRACT.md. */
(function () {
  'use strict';
  var esc = Con.esc, ID = 'AGT-04';

  function runDate() { return Con.state.meta.runDate; }
  function pilotOnly() { return !!Con.agent(ID).settings.pilotOnly; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function hasWork(w) { return w.overdue.length + w.inprogress.length > 0; }
  function sentMap() { return Con.state.alerts.sent[runDate()] || {}; }
  function andList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  /* the workstream's members, then any owner of a listed task who is not on the member list */
  function recipients(w) {
    var list = w.members.map(function (n) { return { name: n, email: Con.email(n), extra: false }; });
    w.overdue.concat(w.inprogress).forEach(function (r) {
      if (r.owner && !list.some(function (p) { return p.name === r.owner; })) list.push({ name: r.owner, email: Con.email(r.owner), extra: true });
    });
    return list;
  }
  /* the core message leaves a gap where a row has no end date */
  function messageText(w) { return Con.engine.message(w, runDate()).replace(/\)\. Due , (?=\d+(\.\d+)?% complete\.$)/gm, '). No end date, '); }
  function teamsText(w) {
    function rows(list) { return (list.length === 1 ? 'row ' : 'rows ') + andList(list.map(function (r) { return String(r.row); })); }
    var L = ['Project plan update for ' + w.name + ', ' + Con.fmtDate(runDate()) + '. Please quote the row number in your reply.'];
    if (w.overdue.length) L.push('Overdue: ' + rows(w.overdue) + '. Please reply today with an update and any blocker.');
    if (w.inprogress.length) L.push('In progress: ' + rows(w.inprogress) + '. Please reply with the new percentage and any risk to the end date.');
    return L.join('\n');
  }
  function allMessages(list) {
    var note = Con.state.plan.pasted === 'all' ? '' : Con.state.plan.pasted ? 'Some of the plan rows in these messages may be made-up samples.\n\n' : 'SAMPLE. The tasks and people in these messages are made-up samples.\n\n';
    return (note + list.map(function (w) {
      var people = recipients(w), ok = people.filter(function (p) { return p.email; }), none = people.filter(function (p) { return !p.email; });
      return 'To: ' + (ok.length ? ok.map(function (p) { return p.name + ' <' + p.email + '>'; }).join('; ') : 'nobody with an email address') +
        (none.length ? '\nNo email address held for: ' + none.map(function (p) { return p.name; }).join(', ') : '') + '\n' + messageText(w);
    }).join('\n\n' + new Array(61).join('=') + '\n\n')).replace(/\n/g, '\r\n');
  }

  function meter(r, tone) {
    var n = Math.max(0, Math.min(100, Number(r.pct) || 0));
    return '<span class="meter alerts-meter ' + tone + '"><span class="track"><span class="fill" style="width:' + n + '%"></span></span><span class="val">' + esc(r.pct) + '%</span></span>';
  }
  function taskTable(rows, late) {
    return '<div class="table-wrap' + (late ? ' alerts-late' : '') + '"><table class="table"><thead><tr><th>Row</th><th>Task</th><th>Owner</th><th>' + (late ? 'Was due' : 'Due') + '</th><th>% complete</th><th class="num">' + (late ? 'Days late' : 'Days to end date') + '</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var d = r.end ? (late ? Con.daysBetween(r.end, runDate()) : Con.daysBetween(runDate(), r.end)) : null;
        return '<tr><td class="id">' + esc(r.row) + '</td><td class="alerts-task">' + esc(r.task) + '</td><td>' + (r.owner ? esc(r.owner) : '<span class="muted">No owner</span>') + '</td><td class="mono alerts-date">' + (r.end ? esc(Con.fmtDate(r.end)) : 'No end date') + '</td><td>' + meter(r, late ? 'poor' : '') + '</td>' +
          '<td class="num' + (late ? ' red-text' : '') + '">' + (d === null ? 'Not set' : d === 0 ? 'Due today' : d) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function card(w) {
    var sent = !!sentMap()[w.ws];
    var head = '<div class="card-head"><h3>' + esc(w.name) + '</h3>' + (w.pilot ? '<span class="tag">Pilot</span>' : '');
    if (!hasWork(w)) return '<section class="card">' + head + '</div><div class="card-body"><p class="muted small">Nothing is overdue or in progress on the run date, so there is no message to prepare.</p></div></section>';
    head += (sent ? '<span class="pill green"><span class="dot"></span>Sent by hand</span>' : '') +
      '<button class="btn sm" type="button" data-view="' + esc(w.ws) + '">View message</button><button class="btn sm" type="button" data-sent="' + esc(w.ws) + '" aria-pressed="' + sent + '">' + (sent ? 'Undo mark as sent' : 'Mark as sent by hand') + '</button></div>';
    return '<section class="card">' + head + '<div class="card-body stack">' +
      '<div class="alerts-to"><span class="eyebrow">Recipients</span><ul class="alerts-people">' + (recipients(w).map(function (p) {
        return '<li' + (p.email ? '' : ' class="missing"') + '><b>' + esc(p.name) + '</b><span class="mono">' + (p.email ? esc(p.email) : 'No email address') + '</span>' + (p.extra ? '<span class="muted">Owns a task, not on the member list</span>' : '') + '</li>';
      }).join('') || '<li class="missing"><b>Nobody is on this workstream yet.</b></li>') + '</ul>' +
      '<span class="eyebrow">Copied</span><p class="small">' + esc(andList(Con.state.pmTeam)) + ' <span class="muted">(project management team)</span></p></div>' +
      (w.exceptions.length ? '<div class="callout amber"><b>' + plural(w.exceptions.length, 'exception', 'exceptions') + '</b><div>' + w.exceptions.map(function (x) { return '<div><span class="mono">Row ' + esc(x.row) + '</span>: ' + esc(x.why) + '</div>'; }).join('') + '</div></div>' : '') +
      (w.overdue.length ? '<div><h4 class="alerts-h">Overdue <span class="mono muted">' + w.overdue.length + '</span></h4>' + taskTable(w.overdue, true) + '</div>' : '') +
      (w.inprogress.length ? '<div><h4 class="alerts-h">In progress <span class="mono muted">' + w.inprogress.length + '</span></h4>' + taskTable(w.inprogress, false) + '</div>' : '') + '</div></section>';
  }

  function viewMessage(w) {
    var full = messageText(w), brief = teamsText(w);
    var body = Con.openSide({
      title: 'Message for ' + w.name, sub: 'Run date ' + Con.fmtDate(runDate()),
      html: '<div class="alerts-side stack"><div class="row alerts-actions"><button class="btn sm" type="button" data-full>Copy message</button><button class="btn sm" type="button" data-brief>Copy short Teams version</button></div>' +
        '<div class="alerts-msg">' + esc(full) + '</div><h4>Short Teams version</h4><div class="alerts-msg">' + esc(brief) + '</div>' +
        '<p class="muted xsmall">Copying does not send anything. Paste it into an email or a chat yourself.</p></div>'
    });
    body.querySelector('[data-full]').onclick = function () { Con.copy(full); };
    body.querySelector('[data-brief]').onclick = function () { Con.copy(brief); };
  }

  Con.view('alerts', {
    title: 'Alerts',
    render: function (root) {
      var agent = Con.agent(ID), pilot = pilotOnly(), list = Con.engine.byWorkstream(runDate(), pilot), t = Con.engine.totals(runDate(), pilot);
      var due = list.filter(hasWork), sent = sentMap(), marked = due.filter(function (w) { return sent[w.ws]; }).length;
      function stat(v, l, tone) { return '<div class="stat ' + (tone || '') + '"><span class="v">' + esc(v) + '</span><span class="l">' + esc(l) + '</span></div>'; }

      root.innerHTML = Con.pageHead({
        eyebrow: 'Daily loop, step 2, ' + ID, title: 'Alerts',
        lede: 'The console prepares one message per workstream from the plan rows it holds. It does not send them: a person sends them, or the email flow does. Run date: ' + Con.fmtDate(runDate()) + '.',
        actionsHtml: '<label class="switch"><input type="checkbox" id="alerts-pilot"' + (pilot ? ' checked' : '') + '> Pilot workstreams only</label>'
      }) + '<div class="stats alerts-stats">' + stat(t.workstreams, t.workstreams === 1 ? 'workstream with something to send' : 'workstreams with something to send') + stat(t.overdue, 'overdue', t.overdue ? 'red' : '') + stat(t.inprogress, 'in progress') + stat(t.exceptions, t.exceptions === 1 ? 'exception, no owner or no email' : 'exceptions, no owner or no email', t.exceptions ? 'amber' : '') + '</div>' +
        '<section class="section"><div class="section-head"><h2>The two rules</h2><span class="muted small">Applied to each task on the run date. A task that is overdue is not listed again as in progress.</span></div>' +
        '<div class="table-wrap"><table class="table"><thead><tr><th>Bucket</th><th>A task is included when</th><th>What the message asks for</th></tr></thead><tbody>' +
        agent.rules.map(function (r) { return '<tr><td><b>' + esc(r.bucket) + '</b></td><td>' + esc(r.when) + '</td><td>' + esc(r.asks) + '</td></tr>'; }).join('') + '</tbody></table></div></section>' +
        '<section class="section"><div class="section-head"><h2>Workstreams</h2><span class="muted small">' + (pilot ? 'Pilot workstreams only.' : 'Every workstream held here.') + '</span></div>' +
        (list.length ? list.map(card).join('') : '<div class="state"><div class="glyph">0</div><h2>No workstreams to show.</h2><p>' + (pilot ? 'No workstream is marked as part of the pilot. Turn off the pilot switch to see them all.' : 'Add a workstream on the Workstreams screen.') + '</p></div>') + '</section>';

      function find(id) { return list.filter(function (w) { return w.ws === id; })[0]; }
      /* rerender, then put the scroll and the keyboard focus back */
      function redraw(sel) {
        var sc = document.getElementById('work-scroll'), top = sc.scrollTop;
        Con.rerender(); sc.scrollTop = top;
        var el = document.querySelector(sel); if (el) el.focus({ preventScroll: true });
      }
      root.querySelector('#alerts-pilot').onchange = function () {
        agent.settings.pilotOnly = this.checked;
        /* a pack prepared for the pilot does not cover the workstreams now added */
        if (!this.checked && Con.state.alerts.lastPrepared === runDate()) Con.state.alerts.lastPrepared = '';
        Con.closeSide(); Con.save(); redraw('#alerts-pilot');
      };
      root.querySelectorAll('[data-view]').forEach(function (b) { b.onclick = function () { viewMessage(find(b.getAttribute('data-view'))); }; });
      root.querySelectorAll('[data-sent]').forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-sent'), all = Con.state.alerts.sent, day = all[runDate()] || (all[runDate()] = {});
          if (day[id]) delete day[id]; else day[id] = true;
          Con.save(); redraw('[data-sent="' + id + '"]');
          Con.toast(find(id).name + (day[id] ? ' marked as sent by hand.' : ' is no longer marked as sent.'), day[id] ? 'green' : '');
        };
      });

      var g;
      if (Con.state.alerts.lastPrepared !== runDate()) {
        g = Con.setGate({ tone: 'awaiting', title: 'Today\'s alerts are not prepared.', sub: 'Preparing records a run in the run log. Nothing is sent.', actionsHtml: '<button class="btn primary" type="button" id="alerts-prepare">Prepare today\'s alerts</button>' });
        g.querySelector('#alerts-prepare').onclick = function () {
          Con.state.alerts.lastPrepared = runDate();
          Con.logRun(ID, t.exceptions ? 'warn' : 'ok', plural(t.workstreams, 'workstream', 'workstreams') + ', ' + t.overdue + ' overdue and ' + t.inprogress + ' in progress. Messages prepared.');
          redraw('#alerts-download');
          Con.toast(plural(t.workstreams, 'message', 'messages') + ' prepared. Nothing has been sent.', 'green');
        };
      } else {
        g = Con.setGate({
          tone: 'approved', title: 'Today\'s alerts are prepared.',
          sub: due.length ? marked + ' of ' + due.length + ' marked as sent by hand.' : 'No workstream has anything to send on this run date.',
          actionsHtml: '<button class="btn" type="button" id="alerts-download"' + (due.length ? '' : ' disabled') + '>Download all messages</button><button class="btn" type="button" id="alerts-next">Next: Replies</button>'
        });
        g.querySelector('#alerts-download').onclick = function () { Con.download('alert-messages-' + runDate() + '.txt', allMessages(due), 'text/plain'); };
        g.querySelector('#alerts-next').onclick = function () { Con.go('intake'); };
      }
    }
  });
})();
