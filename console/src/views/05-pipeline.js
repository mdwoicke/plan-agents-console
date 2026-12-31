/* Agent pipeline: the leadership view. Backlog, in progress, completed, shipped, for every agent. */
(function () {
  'use strict';
  var esc = Con.esc;
  var COLS = [
    { key: 'backlog', title: 'Backlog', sub: 'Requested, not started.', mark: '' },
    { key: 'progress', title: 'In progress', sub: 'Being worked on now.', mark: 'running' },
    { key: 'completed', title: 'Completed', sub: 'Built. Not yet with its owner.', mark: 'waiting' },
    { key: 'shipped', title: 'Shipped', sub: 'Handed to its owner.', mark: 'done' }
  ];
  var KIND = { agent: 'Agent', work: 'Work item', request: 'Request' };

  function data() { return Con.state.pipeline || { items: [] }; }
  function column(it) { return it.stage === 'completed' && it.shipped ? 'shipped' : it.stage; }
  function inCol(key) { return data().items.filter(function (it) { return column(it) === key; }); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function find(id) { return data().items.filter(function (it) { return it.id === id; })[0]; }

  function statsHtml() {
    var b = inCol('backlog').length, p = inCol('progress').length, c = inCol('completed').length, s = inCol('shipped').length;
    return '<div class="stats">' +
      '<div class="stat"><span class="v">' + b + '</span><span class="l">in the backlog</span></div>' +
      '<div class="stat"><span class="v">' + p + '</span><span class="l">in progress</span></div>' +
      '<div class="stat ' + (c ? 'amber' : '') + '"><span class="v">' + c + '</span><span class="l">completed, waiting to ship</span></div>' +
      '<div class="stat ' + (s ? 'green' : '') + '"><span class="v">' + s + '</span><span class="l">shipped to their owners</span></div></div>';
  }

  function cardHtml(it) {
    var col = column(it), lines = '';
    if (it.owner) lines += '<div class="pipeline-line"><span class="eyebrow">Owner</span><span>' + esc(it.owner) + '</span></div>';
    if (col === 'backlog') {
      lines += '<div class="pipeline-line"><span class="eyebrow">Asked by</span><span>' + esc(it.askedBy) + '</span></div>';
      lines += '<p class="small muted">' + esc(it.purpose) + '</p>';
    }
    if (col === 'progress') {
      lines += '<p class="small">' + esc(it.step) + '</p>';
      lines += '<div class="pipeline-line"><span class="eyebrow">Expected finish</span><span>' + esc(it.finish || 'Not set') + '</span></div>';
    }
    if (col === 'completed') {
      lines += '<p class="small">' + esc(it.step) + '.</p>';
      lines += '<div class="pipeline-line"><span class="eyebrow">Before it ships</span><span>' + esc(it.left) + '</span></div>';
    }
    if (col === 'shipped') lines += '<div class="pipeline-line"><span class="eyebrow">Shipped</span><span class="num">' + esc(Con.fmtDate(it.shippedOn)) + '</span></div>';
    var foot = '';
    if (col === 'completed') foot = '<div class="pipeline-foot"><button type="button" class="btn sm" data-ship="' + esc(it.id) + '">Mark as shipped</button></div>';
    if (col === 'shipped') foot = '<div class="pipeline-foot"><button type="button" class="btn ghost sm" data-unship="' + esc(it.id) + '">Undo</button></div>';
    return '<article class="card pipeline-card"><div class="row"><span class="id">' + esc(it.id) + '</span><span class="spacer"></span><span class="tag">' + esc(KIND[it.kind] || '') + (it.area ? ', ' + esc(it.area) : '') + '</span></div>' +
      '<h4>' + esc(it.name) + '</h4>' + lines + foot + '</article>';
  }

  function boardHtml() {
    return '<div class="pipeline-board">' + COLS.map(function (c) {
      var list = inCol(c.key);
      return '<section class="pipeline-col" aria-label="' + esc(c.title) + '"><div class="pipeline-colhead"><i class="smark ' + c.mark + '"></i><b>' + esc(c.title) + '</b><span class="num muted">' + list.length + '</span></div>' +
        '<p class="xsmall muted pipeline-colsub">' + esc(c.sub) + '</p>' +
        (list.length ? list.map(cardHtml).join('') : '<p class="pipeline-empty small muted">' + (c.key === 'shipped' ? 'Nothing has been shipped yet.' : 'Nothing here.') + '</p>') + '</section>';
    }).join('') + '</div>';
  }

  function tableHtml() {
    var agents = data().items.filter(function (it) { return it.kind === 'agent'; });
    return '<div class="section pipeline-first"><div class="section-head"><h2>Every agent</h2><span class="small muted">Who owns it and whether it has been handed over.</span></div>' +
      '<div class="table-wrap"><table class="table"><thead><tr><th>ID</th><th>Agent</th><th>Owner</th><th>Built</th><th>Shipped</th><th>Where it stands</th><th>Left before it ships</th></tr></thead><tbody>' +
      agents.map(function (it) {
        return '<tr' + (it.shipped ? '' : ' class="amber-row"') + '><td class="id">' + esc(it.id) + '</td><td><b>' + esc(it.name) + '</b>' + (Con.guideFor(it.id) ? '<br><a class="small" href="#guides?id=' + esc(encodeURIComponent(it.id)) + '">User guide</a>' : '') + '</td><td>' + esc(it.owner) + '</td><td class="num">' + esc(Con.fmtDate(it.completedOn)) + '</td><td>' +
          (it.shipped ? '<span class="pill green"><span class="dot"></span>Shipped ' + esc(Con.fmtDate(it.shippedOn)) + '</span>' : '<span class="pill amber"><span class="dot"></span>Not yet</span>') +
          '</td><td>' + esc(it.step) + '</td><td>' + (it.shipped ? '' : esc(it.left)) + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }

  function updateText() {
    var p = data(), out = [];
    function head(t) { out.push(''); out.push(t); }
    out.push('AI agents: weekly update, ' + Con.fmtDate(p.thisReview));
    head('Completed since ' + Con.fmtDate(p.lastReview));
    var recent = p.items.filter(function (it) { return it.stage === 'completed' && it.completedOn > p.lastReview; });
    if (recent.length) recent.forEach(function (it) { out.push('- ' + it.id + ' ' + it.name + ' (owner: ' + it.owner + ')'); }); else out.push('- Nothing new.');
    head('Shipped to stakeholders');
    var done = inCol('shipped'), wait = inCol('completed');
    if (done.length) done.forEach(function (it) { out.push('- ' + it.id + ' ' + it.name + ', shipped to ' + it.owner + ' on ' + Con.fmtDate(it.shippedOn)); }); else out.push('- Nothing shipped yet.');
    wait.forEach(function (it) { out.push('- Not yet: ' + it.id + ' ' + it.name + '. ' + it.left); });
    head('In progress');
    inCol('progress').forEach(function (it) { out.push('- ' + it.name + '. ' + it.step + ' Expected finish: ' + (it.finish || 'not set') + '.'); });
    head('Backlog');
    inCol('backlog').forEach(function (it) { out.push('- ' + it.id + ' ' + it.name + ' (' + it.area + ', asked by ' + it.askedBy + ')'); });
    return out.join('\n').replace(/^\n/, '');
  }

  Con.view('pipeline', {
    title: 'Agent pipeline',
    render: function (root) {
      var p = data(), wait = inCol('completed').length, shipped = inCol('shipped').length;
      root.innerHTML = Con.pageHead({
        eyebrow: 'Leadership view',
        title: 'Agent pipeline',
        lede: 'Every agent and request in one place: what is waiting, what is being worked on, what is built, and what has reached its owner. ' + (p.sample ? 'The entries on this screen are examples, dated ' : 'This screen shows the real status as of ') + Con.fmtDate(p.thisReview) + '. ' + (p.shippedMeans || ''),
        actionsHtml: '<button type="button" class="btn" id="pipeline-copy">Copy weekly update</button>'
      }) + statsHtml() +
        '<div class="callout ' + (wait ? 'amber' : 'green') + ' pipeline-note"><b>' + (wait ? 'Waiting to ship' : 'All shipped') + '</b><span>' +
        (wait ? plural(wait, 'completed agent has', 'completed agents have') + ' not been handed to ' + (wait === 1 ? 'its owner' : 'their owners') + ' yet. ' + plural(shipped, 'agent has', 'agents have') + ' shipped.' : 'Every completed agent is with its owner.') +
        ' Next review: ' + esc(Con.fmtDate(p.nextReview)) + '.</span></div>' +
        tableHtml() + '<div class="section"><div class="section-head"><h2>The whole pipeline</h2><span class="small muted">Agents, work in progress and requests, by stage.</span></div>' + boardHtml() + '</div>';

      root.querySelector('#pipeline-copy').onclick = function () { Con.copy(updateText()); Con.toast('Weekly update copied.', 'green'); };
      Array.prototype.forEach.call(root.querySelectorAll('[data-ship]'), function (b) {
        b.onclick = function () {
          var it = find(b.getAttribute('data-ship')); if (!it) return;
          it.shipped = true; it.shippedOn = Con.state.meta.runDate; Con.save(); Con.rerender();
          Con.toast(it.name + ' is recorded as shipped. This only updates this console.', 'green');
        };
      });
      Array.prototype.forEach.call(root.querySelectorAll('[data-unship]'), function (b) {
        b.onclick = function () {
          var it = find(b.getAttribute('data-unship')); if (!it) return;
          it.shipped = false; it.shippedOn = ''; Con.save(); Con.rerender();
        };
      });
    }
  });
})();
