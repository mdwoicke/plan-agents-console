/* Review queue. Cards, actions and the source panel come from Con.reviewUi in 40-intake.js. */
(function () {
  'use strict';
  var esc = Con.esc, ui = Con.reviewUi;

  function textList(list) {
    return list.map(function (p) { return Con.wsName(p.ws) + ', ' + ui.place(p) + ': ' + p.change + (/[.!?]$/.test(p.change) ? '' : '.'); }).join('\n');
  }

  function queue(list) {
    if (!list.length) return ui.empty('Nothing is waiting in this view.', 'Change the filters to see other changes, or open the accepted list.');
    var groups = Con.state.workstreams.map(function (w) { return { name: w.name, items: list.filter(function (p) { return p.ws === w.id; }) }; });
    groups.push({ name: 'No workstream', items: list.filter(function (p) { return !Con.ws(p.ws); }) });
    return groups.filter(function (g) { return g.items.length; }).map(function (g) {
      return '<div class="section"><div class="section-head"><h2>' + esc(g.name) + '</h2><span class="num muted small">' + g.items.length + '</span></div>' + ui.cards(ui.sortOpenFirst(g.items)) + '</div>';
    }).join('');
  }

  function acceptedTable(list) {
    if (!list.length) return ui.empty('No accepted changes in this view.', 'Accepted changes are listed here for a project manager to enter by hand.');
    var done = list.filter(function (p) { return p.entered; }).length;
    return '<div class="intake-bar"><span class="meter good review-meter"><span class="track"><span class="fill" style="width:' + Math.round(100 * done / list.length) + '%"></span></span><span class="val">' + done + '/' + list.length + '</span></span><span class="muted small">entered by hand. Tick a line after you have entered it.</span></div>' +
      '<div class="table-wrap"><table class="table review-table"><thead><tr><th>ID</th><th>Workstream</th><th>Row</th><th>Task</th><th>Change</th><th>From</th><th>Accepted on</th><th>Entered</th><th></th></tr></thead><tbody>' +
      list.map(function (p) {
        var r = p.row == null ? null : Con.row(p.row), place = ui.place(p);
        return '<tr><td><button class="linkish id" type="button" data-open-id="' + esc(p.id) + '">' + esc(p.id) + '</button></td><td>' + esc(Con.wsName(p.ws)) + '</td><td>' + (p.row != null ? ui.num(p.row) : esc(place.charAt(0).toUpperCase() + place.slice(1))) + '</td><td>' + esc(r ? r.task : p.row != null ? 'Not in the plan rows held here' : 'New item') + '</td><td>' + esc(p.change) + '</td><td>' + esc(p.from) +
          '</td><td class="num">' + esc(Con.fmtDate(p.decidedOn)) + '</td><td><label class="review-entered"><input type="checkbox" data-entered="' + esc(p.id) + '"' + (p.entered ? ' checked' : '') + ' /> ' + (p.target === 'IRAD' ? 'Entered in the IRAD log' : 'Entered in the plan') + '</label></td><td><button class="btn ghost sm" type="button" data-act="undo" data-id="' + esc(p.id) + '">Undo</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function acceptPlain(plain, inView) {
    var left = inView.length - plain.length;
    Con.dialog({
      title: 'Accept ' + ui.plural(plain.length, 'plain change') + '?', confirmLabel: 'Accept ' + plain.length, confirmClass: 'approve',
      bodyHtml: '<p>These are the changes in this view that are waiting for review with nothing flagged. The plan does not change. They join the list to enter by hand.</p><div class="plain-rows">' +
        plain.map(function (p) { return '<div class="prow"><span class="id">' + esc(p.id) + '</span><span class="grow small">' + esc(Con.wsName(p.ws)) + ', ' + esc(ui.place(p)) + ': ' + esc(p.change) + '</span></div>'; }).join('') + '</div>' +
        (left ? '<div class="callout amber"><b>Left for you</b><span>' + ui.plural(left, 'flagged change stays', 'flagged changes stay') + ' in the queue: to check first, not matched, or different from what the plan holds.</span></div>' : ''),
      onConfirm: function () {
        ui.decide(plain.map(function (p) { return p.id; }), 'approved');
        Con.rerender(); Con.toast(ui.plural(plain.length, 'change') + ' accepted. The plan has not changed.', 'green');
      }
    });
  }

  Con.view('review', {
    title: 'Review queue',
    render: function (root, params) {
      var source = params.source === 'AGT-05' || params.source === 'AGT-06' ? params.source : '', ws = params.ws === 'none' || Con.ws(params.ws) ? params.ws : '';
      var focus = ui.find(params.focus), tab = params.tab || (focus && !ui.isOpen(focus) ? focus.state : 'open');
      if (['open', 'approved', 'rejected'].indexOf(tab) < 0) tab = 'open';
      if (params.focus) params.tab = tab; /* settle the tab on landing, so deciding the linked item does not switch tabs */
      var seen = Con.proposals({ source: source }).filter(function (p) { return !ws || (ws === 'none' ? !Con.ws(p.ws) : p.ws === ws); });
      var open = seen.filter(ui.isOpen), yes = seen.filter(function (p) { return p.state === 'approved'; }), no = seen.filter(function (p) { return p.state === 'rejected'; }), plain = open.filter(ui.isPlain);
      function total(s) { return Con.proposals({ state: s }).length; }
      var waiting = Con.openCount(), accepted = total('approved'), checks = total('check'), lost = total('unmatched');
      var body = tab === 'approved' ? acceptedTable(yes) : tab === 'rejected' ? (no.length ? ui.cards(no) : ui.empty('No rejected changes in this view.', 'A rejected change stays here and can be put back in the queue.'))
        : (open.length ? '<div class="intake-bar"><span class="review-keys">With a change selected: <kbd>A</kbd> accept <kbd>R</kbd> reject <kbd>J</kbd> <kbd>K</kbd> or <kbd>&darr;</kbd> <kbd>&uarr;</kbd> move <kbd>Enter</kbd> open the source</span><span class="spacer"></span><button class="btn" type="button" id="review-plain"' + (plain.length ? '' : ' disabled') + '>Accept all plain ones in view</button></div>' : '') + queue(open);
      root.innerHTML = Con.pageHead({
        eyebrow: 'Step 5 \u00b7 AGT-05 and AGT-06', title: 'Review queue',
        lede: 'Nothing here changes the plan. The changes you accept become a list that a project manager enters by hand.'
      }) + '<div class="intake-page"><div class="stats">' + ui.stat(waiting, 'waiting for a decision, flagged ones included', waiting ? 'amber' : '') + ui.stat(checks, 'to check first', checks ? 'amber' : '') + ui.stat(lost, 'not matched', lost ? 'red' : '') +
        ui.stat(accepted, 'accepted', accepted ? 'green' : '') + ui.stat(total('rejected'), 'rejected') + '</div>' +
        '<div class="intake-bar">' + ui.segmented('source', 'Where the change came from', [['', 'All'], ['AGT-05', 'Replies'], ['AGT-06', 'Meeting notes']], source) +
        '<select class="select review-ws" id="review-ws" aria-label="Workstream"><option value="">All workstreams</option>' + ui.wsOptions(ws) + '<option value="none"' + (ws === 'none' ? ' selected' : '') + '>No workstream</option></select></div>' +
        '<div class="section">' + ui.tabs([{ id: 'open', label: 'To review', count: open.length }, { id: 'approved', label: 'Accepted', count: yes.length }, { id: 'rejected', label: 'Rejected', count: no.length }], tab) + body + '</div></div>';

      var page = root.querySelector('.intake-page');
      ui.bind(page, 'review');
      page.querySelector('#review-ws').onchange = function () { ui.setParams('review', { ws: this.value }); };
      var all = page.querySelector('#review-plain'); if (all) all.onclick = function () { acceptPlain(plain, open); };
      [].forEach.call(page.querySelectorAll('[data-open-id]'), function (b) { b.onclick = function () { ui.openSource(b.getAttribute('data-open-id')); }; });
      [].forEach.call(page.querySelectorAll('[data-entered]'), function (b) {
        b.onchange = function () {
          var id = b.getAttribute('data-entered'), sc = document.getElementById('work-scroll'), top = sc.scrollTop;
          ui.find(id).entered = b.checked; Con.save(); Con.rerender(); sc.scrollTop = top;
          var again = document.querySelector('[data-entered="' + id + '"]'); if (again) again.focus({ preventScroll: true });
        };
      });

      var irad = Con.proposals({ state: 'approved' }).filter(function (p) { return p.target === 'IRAD'; }).length;
      var g = Con.setGate({
        tone: waiting ? 'awaiting' : 'approved',
        title: waiting ? ui.plural(waiting, 'change is', 'changes are') + ' waiting for a decision.' : 'Every change has a decision. ' + ui.plural(accepted, 'accepted change is', 'accepted changes are') + ' ready to enter in the plan.',
        sub: accepted ? 'The list holds all ' + accepted + ' accepted, whatever filter is on.' + (irad ? ' ' + irad + ' of them ' + (irad === 1 ? 'belongs' : 'belong') + ' in the IRAD log, not the plan.' : '') : 'No changes are accepted yet, so there is no list to download.',
        actionsHtml: '<button class="btn" type="button" data-x="copy"' + (accepted ? '' : ' disabled') + '>Copy as text</button><button class="btn primary" type="button" data-x="csv"' + (accepted ? '' : ' disabled') + '>Download the accepted list</button>'
      });
      g.querySelector('[data-x=copy]').onclick = function () { Con.copy(textList(Con.proposals({ state: 'approved' }))); };
      g.querySelector('[data-x=csv]').onclick = function () { Con.download('accepted-changes-' + Con.state.meta.runDate + '.csv', Con.acceptedCsv(), 'text/csv'); };
    }
  });
})();
