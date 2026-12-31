/* Readiness: capabilities, decisions, dependencies and milestones, all editable and saved in this browser. */
(function () {
  'use strict';
  var esc = Con.esc;
  var filter = 'all';   /* agent filter on the Capabilities tab */
  var flash = null;     /* id to scroll to and highlight once */
  var refocus = null;   /* data-key of the control to give the focus back to after a re-render */
  var TABS = [['capabilities', 'Capabilities'], ['decisions', 'Decisions'], ['dependencies', 'Dependencies'], ['milestones', 'Milestones']];

  function find(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function count(list, fn) { return list.filter(fn).length; }
  function agentTag(id) { var a = Con.agent(id); return '<span class="tag"' + (a ? ' title="' + esc(a.name) + '"' : '') + '>' + esc(id) + '</span>'; }
  function isOpen(d) { return d.state === 'open'; }
  function saved(msg) { Con.save(); Con.rerender(); Con.toast(msg, 'green'); }
  function tabOf(id) {
    var S = Con.state;
    if (find(S.capabilities, id)) return 'capabilities';
    if (find(S.decisions, id)) return 'decisions';
    if (find(S.milestones, id)) return 'milestones';
    return null;
  }

  /* ---------- form parts ---------- */
  function stateSelect(group, value) {
    var g = Con.state.states[group];
    return '<div class="field"><label for="readiness-state">State</label><select class="select" id="readiness-state">' + Object.keys(g).map(function (k) { return '<option value="' + esc(k) + '"' + (k === value ? ' selected' : '') + '>' + esc(g[k].label) + '</option>'; }).join('') + '</select></div>';
  }
  function ownerField(value) {
    var S = Con.state, names = S.pmTeam.concat(S.planEditors).filter(function (n, i, all) { return all.indexOf(n) === i; });
    return '<div class="field"><label for="readiness-owner">Owner</label><input class="input" id="readiness-owner" list="readiness-owners" value="' + esc(value) + '" autocomplete="off"><datalist id="readiness-owners">' + names.map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('') + '</datalist><span class="hint">Who will see this through. Leave it empty if nobody has it yet.</span></div>';
  }
  function val(dlg, id) { return dlg.querySelector('#' + id).value.trim(); }
  function showErr(dlg, id, msg) { var e = dlg.querySelector('#' + id); e.textContent = msg; e.hidden = false; return false; }

  /* ---------- capabilities ---------- */
  function capabilitiesHtml() {
    var S = Con.state;
    if (filter !== 'all' && !Con.agent(filter)) filter = 'all';
    var list = S.capabilities.filter(function (c) { return filter === 'all' || c.agent === filter; });
    var opts = [['all', 'All']].concat(S.agents.map(function (a) { return [a.id, a.id]; }));
    var head = '<div class="row readiness-bar"><div class="segmented" role="radiogroup" aria-label="Show capabilities for">' + opts.map(function (o) {
      return '<button type="button" role="radio" aria-checked="' + (filter === o[0]) + '" data-filter="' + esc(o[0]) + '" data-key="f-' + esc(o[0]) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div><span class="small muted">' + (filter === 'all' ? 'What every agent needs before it can run for real.' : 'What ' + esc(Con.agent(filter).name) + ' needs before it can run for real.') + '</span></div>';
    if (!list.length) return head + '<div class="state"><div class="glyph">0</div><h3>No capabilities are listed here.</h3><p>Choose All to see every capability.</p></div>';
    return head + '<div class="table-wrap"><table class="table"><thead><tr><th>Id</th><th>What is needed</th><th>Agent</th><th>State</th><th>Note</th><th>Owner</th><th><span class="readiness-sr">Edit</span></th></tr></thead><tbody>' + list.map(function (c) {
      return '<tr data-item="' + esc(c.id) + '"' + (c.state === 'decision' ? ' class="amber-row"' : '') + '><td><span class="id">' + esc(c.id) + '</span></td><td class="readiness-need">' + esc(c.need) + '</td><td>' + agentTag(c.agent) + '</td><td>' + Con.pill('capability', c.state) + '</td><td class="readiness-note muted">' + esc(c.note) + '</td><td>' + (c.owner ? esc(c.owner) : '<span class="muted">Not set</span>') +
        '</td><td><button type="button" class="btn sm" data-edit="' + esc(c.id) + '" data-key="e-' + esc(c.id) + '" aria-label="Edit ' + esc(c.id) + '">Edit</button></td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function editCapability(id) {
    var c = find(Con.state.capabilities, id); if (!c) return;
    Con.dialog({
      title: 'Edit ' + c.id, confirmLabel: 'Save changes',
      bodyHtml: '<p>' + esc(c.need) + '</p>' + stateSelect('capability', c.state) +
        '<div class="field"><label for="readiness-text">Note</label><textarea class="textarea" id="readiness-text">' + esc(c.note) + '</textarea></div>' + ownerField(c.owner),
      onConfirm: function (dlg) {
        c.state = val(dlg, 'readiness-state'); c.note = val(dlg, 'readiness-text'); c.owner = val(dlg, 'readiness-owner');
        refocus = 'e-' + c.id; saved(c.id + ' is saved.');
      }
    });
  }

  /* ---------- decisions ---------- */
  function decisionsHtml() {
    var S = Con.state;
    var head = '<div class="row readiness-bar"><span class="small muted">Questions a person must answer. An answer recorded here does not change a capability, so update that on its own tab.</span><span class="spacer"></span><button type="button" class="btn" data-add="1" data-key="add">Add a decision</button></div>';
    if (!S.decisions.length) return head + '<div class="state"><div class="glyph">0</div><h3>No decisions are listed.</h3><p>Add one when an agent waits on an answer.</p></div>';
    return head + '<div class="stack">' + S.decisions.map(function (d) {
      return '<article class="card' + (isOpen(d) ? ' amber-edge' : '') + '" data-item="' + esc(d.id) + '"><div class="card-pad readiness-dec"><div class="readiness-dec-main"><div class="row readiness-wrap"><span class="id">' + esc(d.id) + '</span>' + Con.pill('decision', d.state) + d.agents.map(agentTag).join('') + '</div>' +
        '<h3>' + esc(d.question) + '</h3><dl class="kv"><dt>' + (isOpen(d) ? 'Answer so far' : 'Answer') + '</dt><dd>' + (d.answer ? esc(d.answer) : '<span class="muted">Nothing recorded yet.</span>') + '</dd><dt>Owner</dt><dd>' + (d.owner ? esc(d.owner) : '<span class="muted">Not set</span>') + '</dd></dl></div>' +
        '<div class="readiness-dec-act"><button type="button" class="btn sm" data-answer="' + esc(d.id) + '" data-key="a-' + esc(d.id) + '">' + (isOpen(d) ? 'Record an answer' : 'Change the answer') + '</button>' +
        (isOpen(d) ? '' : '<button type="button" class="btn sm ghost" data-reopen="' + esc(d.id) + '">Reopen</button>') + '</div></div></article>';
    }).join('') + '</div>';
  }
  function answerDecision(id) {
    var d = find(Con.state.decisions, id); if (!d) return;
    Con.dialog({
      title: isOpen(d) ? 'Record an answer to ' + d.id : 'Change the answer to ' + d.id, confirmLabel: 'Save the answer',
      bodyHtml: '<p>' + esc(d.question) + '</p><div class="field"><label for="readiness-text">Answer</label><textarea class="textarea" id="readiness-text">' + esc(d.answer) + '</textarea><span class="err" id="readiness-err" role="alert" hidden></span></div>' +
        ownerField(d.owner) + stateSelect('decision', isOpen(d) ? 'answered' : d.state),
      onConfirm: function (dlg) {
        var st = val(dlg, 'readiness-state'), text = val(dlg, 'readiness-text');
        if (st === 'answered' && !text) return showErr(dlg, 'readiness-err', 'Write the answer, or set the state to something other than ' + Con.label('decision', 'answered') + '.');
        d.answer = text; d.owner = val(dlg, 'readiness-owner'); d.state = st;
        refocus = 'a-' + d.id; saved(d.id + ' is saved.');
      }
    });
  }
  function reopenDecision(id) {
    var d = find(Con.state.decisions, id); if (!d) return;
    d.state = 'open'; refocus = 'a-' + d.id; saved(d.id + ' is open again. The earlier answer is kept.');
  }
  function addDecision() {
    var S = Con.state;
    var top = S.decisions.reduce(function (m, d) { return Math.max(m, +String(d.id).split('-')[1] || 0); }, 0) + 1;
    var next = 'DEC-' + (top < 10 ? '0' : '') + top;
    Con.dialog({
      title: 'Add decision ' + next, confirmLabel: 'Add the decision',
      bodyHtml: '<div class="field"><label for="readiness-text">Question</label><textarea class="textarea" id="readiness-text"></textarea><span class="err" id="readiness-err" role="alert" hidden></span></div>' +
        '<fieldset class="readiness-set"><legend>Agents it affects</legend>' + S.agents.map(function (a) { return '<label class="check row"><input type="checkbox" value="' + esc(a.id) + '"><span class="id">' + esc(a.id) + '</span><span>' + esc(a.name) + '</span></label>'; }).join('') + '<span class="err xsmall" id="readiness-err2" role="alert" hidden></span></fieldset>' + ownerField(''),
      onConfirm: function (dlg) {
        var q = val(dlg, 'readiness-text'), agents = Array.prototype.map.call(dlg.querySelectorAll('.readiness-set input:checked'), function (i) { return i.value; });
        dlg.querySelector('#readiness-err').hidden = true; dlg.querySelector('#readiness-err2').hidden = true;
        if (!q) return showErr(dlg, 'readiness-err', 'Write the question.');
        if (!agents.length) return showErr(dlg, 'readiness-err2', 'Choose at least one agent.');
        S.decisions.push({ id: next, agents: agents, question: q, state: 'open', owner: val(dlg, 'readiness-owner'), answer: '' });
        flash = next; saved(next + ' is added.');
      }
    });
  }

  /* ---------- dependencies ---------- */
  function nodeHtml(id) {
    var a = Con.agent(id);
    return a ? '<div class="readiness-node"><div class="row"><span class="id">' + esc(a.id) + '</span><span class="spacer"></span>' + Con.pill('agent', a.status) + '</div><b>' + esc(a.name) + '</b></div>'
      : '<div class="readiness-node readiness-outside"><span class="id">Not one of these agents</span><b>' + esc(id) + '</b></div>';
  }
  function dependenciesHtml() {
    var S = Con.state, free = S.agents.filter(function (a) { return !S.dependencies.some(function (d) { return d.from === a.id; }); });
    var arrow = '<svg width="64" height="12" viewBox="0 0 64 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 6h60M56 1.5L61.5 6 56 10.5"/></svg>';
    return '<section class="section"><div class="section-head"><h2>What waits on what</h2></div>' +
      (S.dependencies.length ? '<div class="plain-rows">' + S.dependencies.map(function (d) {
        return '<div class="readiness-dep">' + nodeHtml(d.from) + '<div class="readiness-arrow"><span class="xsmall">waits on</span>' + arrow + '</div>' + nodeHtml(d.on) + '<p class="small">' + esc(d.text) + '</p></div>';
      }).join('') + '</div>' : '<div class="state"><div class="glyph">0</div><h3>No dependencies are listed.</h3></div>') +
      (S.dependencies.length && free.length ? '<p class="small muted">' + free.map(function (a) { return esc(a.name) + ' does not wait on another agent.'; }).join(' ') + '</p>' : '') + '</section>' +
      '<section class="section"><div class="section-head"><h2>Later version</h2><span class="small muted">Not part of what is being made ready now.</span></div><div class="plain-rows">' + S.agents.map(function (a) {
        return '<div class="prow"><span class="id">' + esc(a.id) + '</span><span class="grow"><b class="block small">' + esc(a.name) + '</b><span class="small muted">' + esc(a.later || 'Nothing is noted for a later version.') + '</span></span></div>';
      }).join('') + '</div></section>';
  }

  /* ---------- milestones ---------- */
  function milestonesHtml() {
    var S = Con.state;
    return '<div class="grid3">' + S.agents.map(function (a) {
      var list = S.milestones.filter(function (m) { return m.agent === a.id; }), done = count(list, function (m) { return m.done; });
      return '<section class="card"><div class="card-head"><div class="readiness-ms-head"><span class="id">' + esc(a.id) + '</span><h3>' + esc(a.name) + '</h3><div class="meter good readiness-meter"><span class="track"><span class="fill" style="width:' + (list.length ? Math.round(done / list.length * 100) : 0) + '%"></span></span><span class="val">' + done + ' of ' + list.length + '</span></div></div></div><div class="card-body">' +
        (list.length ? list.map(function (m) {
          return '<label class="check readiness-ms" data-item="' + esc(m.id) + '"><input type="checkbox" data-ms="' + esc(m.id) + '" data-key="m-' + esc(m.id) + '"' + (m.done ? ' checked' : '') + '><span>' + esc(m.text) + '<span class="id readiness-ms-id">' + esc(m.id) + '</span></span></label>';
        }).join('') : '<p class="small muted">No milestones are listed.</p>') + '</div></section>';
    }).join('') + '</div>';
  }

  /* ---------- page ---------- */
  function statsHtml() {
    var S = Con.state, need = count(S.capabilities, function (c) { return c.state === 'decision'; }), open = count(S.decisions, isOpen);
    function stat(tone, v, l) { return '<div class="stat ' + tone + '"><span class="v">' + v + '</span><span class="l">' + l + '</span></div>'; }
    return '<div class="stats readiness-stats">' + stat('', count(S.capabilities, function (c) { return c.state === 'ready'; }) + ' of ' + S.capabilities.length, 'capabilities ready') +
      stat(need ? 'amber' : '', need, need === 1 ? 'capability needs a decision' : 'capabilities need a decision') + stat(open ? 'amber' : '', open, open === 1 ? 'open decision' : 'open decisions') +
      stat('', count(S.milestones, function (m) { return m.done; }) + ' of ' + S.milestones.length, 'milestones done') + '</div>';
  }
  function tabsHtml(tab) {
    var S = Con.state, n = { capabilities: S.capabilities.length, decisions: S.decisions.length, dependencies: S.dependencies.length, milestones: S.milestones.length };
    return '<div class="tabs readiness-tabs" role="tablist" aria-label="Readiness">' + TABS.map(function (t) {
      return '<button type="button" role="tab" id="readiness-tab-' + t[0] + '" aria-controls="readiness-panel" aria-selected="' + (t[0] === tab) + '" data-tab="' + t[0] + '" data-key="t-' + t[0] + '">' + t[1] + '<span class="count">' + n[t[0]] + '</span></button>';
    }).join('') + '</div>';
  }
  function byAttr(root, name, value) { return Array.prototype.filter.call(root.querySelectorAll('[' + name + ']'), function (el) { return el.getAttribute(name) === value; })[0]; }

  Con.view('readiness', {
    title: 'Readiness',
    render: function (root, params) {
      var tab = TABS.some(function (t) { return t[0] === params.tab; }) ? params.tab : 'capabilities', arriving = false;
      if (params.focus) {
        /* take the focus out of the address, so a later save does not jump back to this row */
        var home = tabOf(params.focus);
        if (home) { tab = home; flash = params.focus; if (home === 'capabilities') filter = 'all'; }
        arriving = true;
        location.replace('#readiness?tab=' + tab);
      }
      var panels = { capabilities: capabilitiesHtml, decisions: decisionsHtml, dependencies: dependenciesHtml, milestones: milestonesHtml };
      root.innerHTML = Con.pageHead({ eyebrow: 'Administer', title: 'Readiness', lede: 'Everything the three agents need before they can run for real. Changes made here save in this browser.' }) +
        statsHtml() + tabsHtml(tab) + '<div id="readiness-panel" role="tabpanel" aria-labelledby="readiness-tab-' + tab + '">' + panels[tab]() + '</div>';

      root.querySelector('.readiness-tabs').onclick = function (e) { var b = e.target.closest('[data-tab]'); if (b && b.getAttribute('data-tab') !== tab) { refocus = b.getAttribute('data-key'); Con.go('readiness', { tab: b.getAttribute('data-tab') }); } };
      var panel = root.querySelector('#readiness-panel');
      panel.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-filter')) { filter = b.getAttribute('data-filter'); refocus = b.getAttribute('data-key'); Con.rerender(); }
        else if (b.hasAttribute('data-edit')) editCapability(b.getAttribute('data-edit'));
        else if (b.hasAttribute('data-answer')) answerDecision(b.getAttribute('data-answer'));
        else if (b.hasAttribute('data-reopen')) reopenDecision(b.getAttribute('data-reopen'));
        else if (b.hasAttribute('data-add')) addDecision();
      };
      panel.onchange = function (e) {
        var id = e.target.getAttribute('data-ms'), m = id && find(Con.state.milestones, id); if (!m) return;
        m.done = e.target.checked; refocus = 'm-' + id; Con.save(); Con.rerender();
      };

      if (arriving) return; /* the address change above draws the screen once more */
      if (refocus) { var el = byAttr(root, 'data-key', refocus); refocus = null; if (el) el.focus({ preventScroll: true }); }
      if (flash) {
        var id = flash; flash = null;
        setTimeout(function () { /* after the router has reset the scroll position */
          var item = byAttr(root, 'data-item', id); if (!item) return;
          item.scrollIntoView({ block: 'center' }); item.classList.add('readiness-flash');
          setTimeout(function () { item.classList.remove('readiness-flash'); }, 2400);
        }, 0);
      }
    }
  });
})();
