/* Workstreams: who gets the alerts. */
(function () {
  'use strict';
  var refocus = null;
  function saveAndDraw(msg, focusId) { refocus = focusId || null; Con.save(); Con.rerender(); Con.toast(msg, 'green'); }
  function goodEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); }
  function same(a, b) { return String(a).trim().toLowerCase() === String(b).trim().toLowerCase(); }
  function rosterFind(name) { return Con.state.roster.filter(function (p) { return same(p.name, name); })[0]; }
  function noEmail() { return '<span class="tag amber">No email address</span>'; }


  function newId(name) {
    var base = 'WS-' + ((name.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3)) || 'NEW'), id = base, n = 2;
    while (Con.ws(id)) { id = base + n; n++; }
    return id;
  }

  function addWorkstream() {
    Con.dialog({
      title: 'Add a workstream', confirmLabel: 'Add workstream',
      bodyHtml: '<div class="field"><label for="teams-new">Name</label><input class="input" id="teams-new" /><span class="hint">It starts outside the pilot, with no members.</span><span class="err" role="alert"></span></div>',
      onConfirm: function (dlg) {
        var v = dlg.querySelector('#teams-new').value.trim(), err = dlg.querySelector('.err');
        if (!v) { err.textContent = 'Please give the workstream a name.'; return false; }
        if (Con.state.workstreams.some(function (w) { return same(w.name, v); })) { err.textContent = 'There is already a workstream with this name.'; return false; }
        Con.state.workstreams.push({ id: newId(v), name: v, pilot: false, lead: '', members: [] });
        saveAndDraw(v + ' added.', 'teams-add');
      }
    });
  }

  function addMember(w) {
    var free = Con.state.roster.filter(function (p) { return w.members.indexOf(p.name) < 0; });
    var dlg = Con.dialog({
      title: 'Add a member to ' + w.name, confirmLabel: 'Add member',
      bodyHtml: '<div class="field"><label for="teams-who">Person</label><select class="select" id="teams-who">' +
        free.map(function (p, i) { return '<option value="' + i + '">' + Con.esc(p.name) + '</option>'; }).join('') +
        '<option value="new">Someone not on the roster</option></select></div>' +
        '<div class="stack" id="teams-newperson"><div class="field"><label for="teams-name">Name</label><input class="input" id="teams-name" /><span class="hint">Write it exactly as it appears in the plan, so tasks match the person.</span></div>' +
        '<div class="field"><label for="teams-email">Email address</label><input class="input" id="teams-email" type="email" /><span class="hint">You can leave this empty and add it later. The person is also added to the roster.</span></div></div>' +
        '<div class="field"><span class="err" role="alert"></span></div>',
      onConfirm: function (d) {
        var pick = d.querySelector('#teams-who').value, err = d.querySelector('.err'), name;
        if (pick !== 'new') { name = free[+pick].name; }
        else {
          name = d.querySelector('#teams-name').value.trim();
          var email = d.querySelector('#teams-email').value.trim();
          if (!name) { err.textContent = 'Please write a name.'; return false; }
          if (rosterFind(name)) { err.textContent = 'This person is already on the roster. ' + (w.members.some(function (m) { return same(m, name); }) ? 'They are a member of this workstream.' : 'Pick them from the list.'); return false; }
          if (email && !goodEmail(email)) { err.textContent = 'This does not look like an email address.'; return false; }
          Con.state.roster.push({ name: name, email: email });
        }
        if (!w.members.some(function (m) { return same(m, name); })) w.members.push(name);
        saveAndDraw(name + ' added to ' + w.name + '.', 'teams-addm-' + w.id);
      }
    });
    var who = dlg.querySelector('#teams-who'), np = dlg.querySelector('#teams-newperson');
    function sync() { np.style.display = who.value === 'new' ? '' : 'none'; }
    who.addEventListener('change', sync); sync();
  }

  function editEmail(p, i) {
    Con.dialog({
      title: 'Edit the email address for ' + p.name, confirmLabel: 'Save email address',
      bodyHtml: '<div class="field"><label for="teams-edit">Email address</label><input class="input" id="teams-edit" type="email" value="' + Con.esc(p.email) + '" /><span class="hint">Leave it empty if the address is not known.</span><span class="err" role="alert"></span></div>',
      onConfirm: function (d) {
        var v = d.querySelector('#teams-edit').value.trim();
        if (v && !goodEmail(v)) { d.querySelector('.err').textContent = 'This does not look like an email address.'; return false; }
        p.email = v; saveAndDraw('Email address saved for ' + p.name + '.', 'teams-email-' + i);
      }
    });
  }

  function editPm() {
    function names(s) {
      var out = [];
      s.split(',').forEach(function (x) { x = x.trim(); if (x && !out.some(function (y) { return same(x, y); })) out.push(x); });
      return out;
    }
    Con.dialog({
      title: 'Edit the project management team', confirmLabel: 'Save names',
      bodyHtml: '<div class="field"><label for="teams-pm">Copied on every alert</label><input class="input" id="teams-pm" value="' + Con.esc(Con.state.pmTeam.join(', ')) + '" /><span class="hint">Put a comma between names.</span></div>' +
        '<div class="field"><label for="teams-ed">May edit the plan</label><input class="input" id="teams-ed" value="' + Con.esc(Con.state.planEditors.join(', ')) + '" /><span class="hint">This is a record. It does not change who has access to the plan.</span><span class="err" role="alert"></span></div>',
      onConfirm: function (d) {
        var pm = names(d.querySelector('#teams-pm').value), ed = names(d.querySelector('#teams-ed').value);
        if (!pm.length || !ed.length) { d.querySelector('.err').textContent = 'Each list needs at least one name.'; return false; }
        Con.state.pmTeam = pm; Con.state.planEditors = ed;
        saveAndDraw('Project management team saved.', 'teams-pm-edit');
      }
    });
  }

  function wsCard(w, e) {
    var rows = Con.state.plan.rows.filter(function (r) { return r.ws === w.id; }).length, id = Con.esc(w.id);
    var over = e ? e.overdue.length : 0, prog = e ? e.inprogress.length : 0;
    var members = w.members.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Member</th><th>Email address</th><th><span class="teams-sr">Action</span></th></tr></thead><tbody>' + w.members.map(function (m, i) {
      var email = Con.email(m);
      return '<tr><td>' + Con.esc(m) + '</td><td class="teams-mail">' + (email ? Con.esc(email) : noEmail()) + '</td><td class="teams-act"><button class="btn ghost sm" type="button" data-remove="' + i + '" data-ws="' + id + '" aria-label="Remove ' + Con.esc(m) + ' from ' + Con.esc(w.name) + '">Remove</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="small muted">No members yet. An alert for this workstream would have nobody to go to.</p>';
    return '<section class="card"><div class="card-head"><div class="teams-title"><span class="id">' + id + '</span><h3>' + Con.esc(w.name) + '</h3></div><label class="switch"><input type="checkbox" id="teams-pilot-' + id + '" data-pilot="' + id + '"' + (w.pilot ? ' checked' : '') + ' />In the pilot</label></div>' +
      '<div class="card-body stack"><div class="exec-nums"><div><span class="v num">' + rows + '</span><span class="l">' + (rows === 1 ? 'plan row' : 'plan rows') + '</span></div><div><span class="v num' + (over ? ' red-text' : '') + '">' + over + '</span><span class="l">overdue</span></div><div><span class="v num">' + prog + '</span><span class="l">in progress</span></div></div>' +
      '<div class="field"><label for="teams-lead-' + id + '">Lead</label><select class="select" id="teams-lead-' + id + '" data-lead="' + id + '"><option value="">No lead chosen</option>' + w.members.map(function (m) {
        return '<option value="' + Con.esc(m) + '"' + (m === w.lead ? ' selected' : '') + '>' + Con.esc(m) + '</option>';
      }).join('') + '</select></div>' + members +
      '<div><button class="btn sm" type="button" id="teams-addm-' + id + '" data-addm="' + id + '">Add member</button></div></div></section>';
  }

  Con.view('teams', {
    title: 'Workstreams',
    render: function (root) {
      var S = Con.state, box = document.createElement('div');
      root.appendChild(box);
      var byWs = {}, missing = {}, runDate = S.meta.runDate;
      Con.engine.byWorkstream(runDate, false).forEach(function (e) { byWs[e.ws] = e; });
      S.plan.rows.forEach(function (r) {
        if (!r.owner || S.roster.some(function (p) { return p.name === r.owner; })) return;
        (missing['n:' + r.owner] = missing['n:' + r.owner] || { name: r.owner, rows: [] }).rows.push(r.row);
      });
      var gone = Object.keys(missing).map(function (k) { return missing[k]; });
      var bare = S.roster.filter(function (p) { return !p.email; }).length;
      var pilots = S.workstreams.filter(function (w) { return w.pilot; }).length;

      function stat(v, l, tone) { return '<div class="stat ' + (tone || '') + '"><span class="v">' + v + '</span><span class="l">' + l + '</span></div>'; }

      box.innerHTML = Con.pageHead({
        eyebrow: 'Administer', title: 'Workstreams',
        lede: 'Who gets the alerts. Each workstream message is prepared for every member, with the project management team copied.',
        actionsHtml: '<button class="btn" type="button" id="teams-add">Add workstream</button>'
      }) +
        '<div class="stats">' + stat(S.workstreams.length, S.workstreams.length === 1 ? 'workstream' : 'workstreams') + stat(pilots, 'in the pilot') + stat(S.roster.length, S.roster.length === 1 ? 'person on the roster' : 'people on the roster') + stat(bare, bare === 1 ? 'person with no email address' : 'people with no email address', bare ? 'amber' : '') + '</div>' +
        '<section class="section teams-gap"><div class="section-head"><h2>Workstreams</h2><span class="small muted">Task counts are for ' + Con.esc(Con.fmtDate(runDate)) + '. ' + Con.esc(S.meta.sampleNote) + '</span></div>' +
        (S.workstreams.length ? '<div class="grid2 teams-cards">' + S.workstreams.map(function (w) { return wsCard(w, byWs[w.id]); }).join('') + '</div>' : '<div class="state"><div class="glyph">W</div><h2>There are no workstreams yet.</h2><p>Add one to record who gets its alerts.</p></div>') + '</section>' +
        '<section class="section"><div class="section-head"><h2>Roster</h2><span class="small muted">Everyone who can be added to a workstream</span></div>' +
        (gone.length ? '<div class="callout amber"><b class="teams-nowrap">Not on the roster</b><span>' + (gone.length === 1 ? 'This person has' : 'These people have') + ' tasks in the plan but no email address here: ' + gone.map(function (g) {
          return Con.esc(g.name) + ' (' + (g.rows.length === 1 ? 'row ' : 'rows ') + '<span class="mono">' + g.rows.map(Con.esc).join(', ') + '</span>)';
        }).join(', ') + '. Add them to a workstream to put them on the roster.</span></div>' : '') +
        (S.roster.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Email address</th><th>Workstreams</th><th><span class="teams-sr">Action</span></th></tr></thead><tbody>' + S.roster.map(function (p, i) {
          var inWs = S.workstreams.filter(function (w) { return w.members.indexOf(p.name) >= 0; });
          return '<tr' + (p.email ? '' : ' class="amber-row"') + '><td>' + Con.esc(p.name) + '</td><td>' + (p.email ? Con.esc(p.email) : noEmail()) + '</td><td>' + (inWs.length ? '<span class="teams-tags">' + inWs.map(function (w) { return '<span class="tag">' + Con.esc(w.name) + '</span>'; }).join('') + '</span>' : '<span class="muted">None</span>') + '</td><td class="teams-act"><button class="btn sm" type="button" id="teams-email-' + i + '" data-email="' + i + '" aria-label="Edit the email address for ' + Con.esc(p.name) + '">Edit</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="state"><div class="glyph">0</div><h2>The roster is empty.</h2><p>Add a member to a workstream and they will appear here.</p></div>') + '</section>' +
        '<section class="section"><div class="card"><div class="card-head"><h3>Project management team</h3><button class="btn sm" type="button" id="teams-pm-edit">Edit names</button></div><div class="card-body"><dl class="kv teams-kv"><dt>Copied on every alert</dt><dd>' + Con.esc(S.pmTeam.join(', ')) + '</dd><dt>May edit the plan</dt><dd>' + Con.esc(S.planEditors.join(', ')) + '. Nobody else, and no agent, edits the plan.</dd></dl></div></div></section>';

      function each(sel, fn) { Array.prototype.forEach.call(box.querySelectorAll(sel), fn); }
      each('[data-pilot]', function (el) {
        el.addEventListener('change', function () {
          var w = Con.ws(el.getAttribute('data-pilot')); w.pilot = el.checked;
          saveAndDraw(w.name + (w.pilot ? ' is recorded as in the pilot.' : ' is recorded as outside the pilot.'), el.id);
        });
      });
      each('[data-lead]', function (el) {
        el.addEventListener('change', function () {
          var w = Con.ws(el.getAttribute('data-lead')); w.lead = el.value;
          saveAndDraw(w.lead ? w.lead + ' is now the lead for ' + w.name + '.' : w.name + ' has no lead.', el.id);
        });
      });
      each('[data-remove]', function (el) {
        el.addEventListener('click', function () {
          var w = Con.ws(el.getAttribute('data-ws')), name = w.members.splice(+el.getAttribute('data-remove'), 1)[0], wasLead = w.lead === name;
          if (wasLead) w.lead = '';
          saveAndDraw(name + ' removed from ' + w.name + '.' + (wasLead ? ' It now has no lead.' : ''), 'teams-addm-' + w.id);
        });
      });
      each('[data-addm]', function (el) { el.addEventListener('click', function () { addMember(Con.ws(el.getAttribute('data-addm'))); }); });
      each('[data-email]', function (el) { el.addEventListener('click', function () { var i = +el.getAttribute('data-email'); editEmail(S.roster[i], i); }); });
      box.querySelector('#teams-add').addEventListener('click', addWorkstream);
      box.querySelector('#teams-pm-edit').addEventListener('click', editPm);

      if (refocus) { var f = document.getElementById(refocus); refocus = null; if (f) f.focus({ preventScroll: true }); }
    }
  });
})();
