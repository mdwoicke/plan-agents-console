/* Meeting notes (AGT-06). Cards, actions and the source panel come from Con.reviewUi in 40-intake.js. */
(function () {
  'use strict';
  var esc = Con.esc, ui = Con.reviewUi;

  function addNotes() {
    Con.dialog({
      title: 'Add meeting notes', confirmLabel: 'Add the notes',
      bodyHtml: '<div class="callout"><span>Adding notes makes no suggestions. The agent makes the suggestions. Here you can add one by hand once the notes are saved.</span></div>' +
        '<div class="field"><label for="mn-title">Meeting title</label><input class="input" id="mn-title" /></div>' +
        '<div class="field"><label for="mn-date">Date</label><input class="input" id="mn-date" type="date" value="' + esc(Con.state.meta.runDate) + '" /></div>' +
        '<div class="field"><label for="mn-text">Notes</label><textarea class="textarea" id="mn-text" rows="6"></textarea><span class="hint">One item per line.</span></div><span class="intake-err" data-err></span>',
      onConfirm: function (d) {
        var title = d.querySelector('#mn-title').value.trim(), date = d.querySelector('#mn-date').value;
        var lines = d.querySelector('#mn-text').value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        var err = !title ? 'Give the meeting a title.' : !date ? 'Choose the date.' : !lines.length ? 'Write at least one line of notes.' : '';
        if (err) { d.querySelector('[data-err]').textContent = err; return false; }
        var id = ui.nextId('MT-', Con.state.meetings, 2);
        Con.state.meetings.push({ id: id, title: title, date: date, notesSource: 'Added in the console', lines: lines.map(function (t, i) { return { n: i + 1, text: t }; }) });
        Con.save(); Con.rerender();
        Con.toast(id + ' added with ' + ui.plural(lines.length, 'line') + '.', 'green');
      }
    });
  }

  function addSuggestion(m) {
    var kinds = ['decision', 'new-risk', 'date', 'new-task', 'blocker'], ws = (Con.state.workstreams[0] || {}).id;
    /* start from the workstream the meeting's other suggestions belong to */
    var other = Con.proposals({ source: 'AGT-06' }).filter(function (p) { return p.ref === m.id; })[0]; if (other && Con.ws(other.ws)) ws = other.ws;
    function rows(id) { return '<option value="">No row, this is new</option>' + ui.rowOptions(id); }
    var dlg = Con.dialog({
      title: 'Add a suggestion', confirmLabel: 'Add the suggestion',
      bodyHtml: '<div class="field"><label for="sg-line">Line of the notes</label><select class="select" id="sg-line">' + m.lines.map(function (l) { return '<option value="' + esc(l.n) + '">' + esc(l.n) + '. ' + esc(l.text) + '</option>'; }).join('') + '</select></div>' +
        '<div class="grid2"><div class="field"><label for="sg-target">Where it belongs</label><select class="select" id="sg-target"><option value="Plan">Plan</option><option value="IRAD">IRAD</option></select></div>' +
        '<div class="field"><label for="sg-kind">Kind</label><select class="select" id="sg-kind">' + kinds.map(function (k) { return '<option value="' + k + '">' + esc(ui.kinds[k]) + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="field"><label for="sg-ws">Workstream</label><select class="select" id="sg-ws">' + ui.wsOptions(ws) + '</select></div>' +
        '<div class="field"><label for="sg-row">Plan row</label><select class="select" id="sg-row">' + rows(ws) + '</select><span class="hint">Optional.</span></div>' +
        '<div class="field"><label for="sg-change">Suggested change</label><input class="input" id="sg-change" /></div><span class="intake-err" data-err></span>',
      onConfirm: function (d) {
        function val(id) { return d.querySelector(id).value; }
        var change = val('#sg-change').trim(), n = Number(val('#sg-line')), line = m.lines.filter(function (l) { return l.n === n; })[0], row = Con.row(Number(val('#sg-row'))), target = val('#sg-target');
        if (!line || !change) { d.querySelector('[data-err]').textContent = 'Choose a line and write the change.'; return false; }
        var id = ui.nextId('MN-', Con.state.proposals, 3);
        Con.state.proposals.push({ id: id, source: 'AGT-06', ref: m.id, line: line.n, target: target, ws: val('#sg-ws'), row: row ? row.row : null, kind: val('#sg-kind'), change: change, quote: line.text, from: m.title,
          match: row ? 'Plan row' : target === 'IRAD' ? 'New IRAD entry' : 'New plan row', state: 'pending', reason: '', by: 'Added by hand' });
        Con.save(); Con.rerender();
        Con.toast(id + ' added. It waits for review.', 'green');
      }
    });
    dlg.querySelector('#sg-ws').onchange = function () { dlg.querySelector('#sg-row').innerHTML = rows(this.value); };
  }

  function meetingCard(m, all, target) {
    var mine = all.filter(function (p) { return p.ref === m.id; }), shown = ui.sortOpenFirst(mine.filter(function (p) { return !target || p.target === target; }));
    return '<section class="card"><div class="card-head"><div class="notes-head"><h3>' + esc(m.title) + '</h3><span class="muted small"><span class="id">' + esc(m.id) + '</span> ' + ui.num(Con.fmtDate(m.date)) + ', ' + esc(m.notesSource) + '</span></div>' +
      ui.sampleTag('meetings', m.id) + '<button class="btn sm" type="button" data-suggest="' + esc(m.id) + '">Add a suggestion</button></div><div class="card-body notes-body"><ol class="notes-lines">' +
      m.lines.map(function (l) {
        var cites = mine.filter(function (p) { return p.line === l.n; });
        return '<li><span class="n">' + esc(l.n) + '</span><span class="t">' + esc(l.text) + '</span><span class="c">' + (cites.length ? cites.map(function (p) { return '<span class="tag">' + esc(p.id) + '</span>'; }).join('') : '<span class="muted xsmall">Nothing suggested</span>') + '</span></li>';
      }).join('') + '</ol>' + (shown.length ? ui.cards(shown) : '<p class="muted small">' + (mine.length ? 'No suggestions for ' + (target === 'IRAD' ? 'the IRAD log' : 'the plan') + ' came from these notes.' : 'No suggestions have been made from these notes.') + '</p>') + '</div></section>';
  }

  Con.view('notes', {
    title: 'Meeting notes',
    render: function (root, params) {
      var agent = Con.agent('AGT-06'), all = Con.proposals({ source: 'AGT-06' }), target = params.target === 'Plan' || params.target === 'IRAD' ? params.target : '';
      function split(list) { return { Plan: list.filter(function (p) { return p.target === 'Plan'; }).length, IRAD: list.filter(function (p) { return p.target === 'IRAD'; }).length }; }
      var fresh = all.filter(function (p) { return /^New/.test(p.match || ''); }), checks = all.filter(function (p) { return p.state === 'check'; }).length, a = split(all), n = split(fresh);
      var early = agent.status === 'mostly';
      root.innerHTML = Con.pageHead({
        eyebrow: 'Step 4 \u00b7 ' + agent.id, title: 'Meeting notes',
        lede: 'Each suggestion comes from one line of the notes and is tied to a plan row or an IRAD entry, or marked as new. A person adds notes here, because this console does not read OneNote.',
        actionsHtml: '<button class="btn" type="button" id="notes-add">Add meeting notes</button>'
      }) + '<div class="intake-page"><div class="callout"><b>' + esc(Con.label('agent', agent.status)) + '</b><div class="intake-more"><span>' +
        (early ? 'This agent is mostly built and has not been run for real yet. ' : '') + 'The meetings marked Sample are made up.</span><span class="muted">' + esc(agent.kit) + '</span><span class="muted">Later: ' + esc(agent.later) + '</span></div></div>' +
        '<div class="stats">' + ui.stat(Con.state.meetings.length, 'meetings held') + ui.stat(all.length, 'suggestions, ' + a.Plan + ' for the plan and ' + a.IRAD + ' for the IRAD log') + ui.stat(checks, 'to check first', checks ? 'amber' : '') +
        ui.stat(fresh.length, 'new items, ' + n.Plan + ' for the plan and ' + n.IRAD + ' for the IRAD log') + '</div>' +
        '<div class="intake-bar">' + ui.segmented('target', 'Show suggestions for', [['Plan', 'Plan'], ['IRAD', 'IRAD'], ['', 'All']], target) + '<span class="muted small">Filters the suggestions under each meeting.</span></div>' +
        (Con.state.meetings.length ? Con.state.meetings.map(function (m) { return meetingCard(m, all, target); }).join('') : ui.empty('No meetings are held here.', 'Add meeting notes to start.')) + '</div>';
      var page = root.querySelector('.intake-page');
      ui.bind(page, 'notes');
      root.querySelector('#notes-add').onclick = addNotes;
      [].forEach.call(page.querySelectorAll('[data-suggest]'), function (b) {
        b.onclick = function () { addSuggestion(Con.state.meetings.filter(function (m) { return m.id === b.getAttribute('data-suggest'); })[0]); };
      });
      ui.sourceGate('AGT-06', 'meeting notes');
    }
  });
})();
