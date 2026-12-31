/* Run log: every run the console holds, and runs recorded by hand. */
(function () {
  'use strict';
  var MAX_DAYS = 14, refocus = null;
  var FILLS = ['log-a', 'log-b', 'log-c'];

  function isSample(r) { return Con.seed.runs.some(function (s) { return s.id === r.id && s.agent === r.agent && s.date === r.date && s.summary === r.summary; }); }
  function newest(a, b) { return a.date === b.date ? (a.id < b.id ? 1 : -1) : (a.date < b.date ? 1 : -1); }
  function short(iso) { return Con.fmtDate(iso).replace(/ \d+$/, ''); }

  function go(agent, result, focusId) {
    var p = {}; if (agent) p.agent = agent; if (result) p.result = result;
    refocus = focusId; Con.go('log', p);
  }

  function chartHtml(runs, agents) {
    var seen = {}, days = [];
    runs.forEach(function (r) { if (!seen[r.date]) { seen[r.date] = 1; days.push(r.date); } });
    days.sort();
    var cut = days.length > MAX_DAYS; days = days.slice(-MAX_DAYS);
    var n = {}, max = 2;
    runs.forEach(function (r) { var k = r.date + '|' + r.agent; n[k] = (n[k] || 0) + 1; if (days.indexOf(r.date) >= 0) max = Math.max(max, n[k]); });
    if (max % 2) max++;
    var W = 720, H = 190, left = 40, right = W - 16, top = 14, bottom = H - 28, slot = (right - left) / days.length;
    function y(v) { return bottom - (bottom - top) * v / max; }
    var bw = Math.min(26, (slot * 0.7) / agents.length), s = '';
    [0, max / 2, max].forEach(function (v) {
      s += '<line x1="' + left + '" x2="' + right + '" y1="' + y(v) + '" y2="' + y(v) + '" class="ch-grid" /><text x="' + (left - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end" class="ch-tick">' + v + '</text>';
    });
    var said = [], every = Math.ceil(days.length / 8);
    days.forEach(function (d, i) {
      var x0 = left + slot * i + (slot - bw * agents.length) / 2;
      agents.forEach(function (a, j) {
        var v = n[d + '|' + a.id] || 0; if (!v) return;
        said.push(Con.fmtDate(d) + ', ' + a.id + ': ' + v);
        s += '<rect x="' + (x0 + bw * j + 1).toFixed(1) + '" y="' + y(v).toFixed(1) + '" width="' + (bw - 2).toFixed(1) + '" height="' + (bottom - y(v)).toFixed(1) + '" rx="2" class="ch-bar ' + FILLS[j % FILLS.length] + '"><title>' + Con.esc(Con.fmtDate(d) + ', ' + a.id + ': ' + v + (v === 1 ? ' run' : ' runs')) + '</title></rect>';
      });
      if ((days.length - 1 - i) % every === 0) s += '<text x="' + (left + slot * (i + 0.5)).toFixed(1) + '" y="' + (bottom + 18) + '" text-anchor="middle" class="ch-tick">' + Con.esc(short(d)) + '</text>';
    });
    return '<figure class="chart card card-pad"><h3 class="chart-title">Runs per day, all agents</h3><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + Con.esc('Runs per day by agent. ' + said.join('. ') + '.') + '">' + s + '</svg>' +
      '<ul class="ch-legend">' + agents.map(function (a, j) { return '<li><span class="log-key ' + FILLS[j % FILLS.length] + '"></span><span class="mono">' + Con.esc(a.id) + '</span> ' + Con.esc(a.short) + '</li>'; }).join('') + '</ul>' +
      '<p class="xsmall muted log-under">Only days with a run are shown' + (cut ? ', and only the latest ' + MAX_DAYS + ' of them' : '') + '.</p></figure>';
  }

  function record(agentId) {
    Con.dialog({
      title: 'Record a run', confirmLabel: 'Record run',
      bodyHtml: '<p class="small muted">Use this for a run done in Copilot that the console did not see. It adds a line to this log and nothing else.</p>' +
        '<div class="field"><label for="log-r-agent">Agent</label><select class="select" id="log-r-agent">' + Con.state.agents.map(function (a) { return '<option value="' + Con.esc(a.id) + '"' + (a.id === agentId ? ' selected' : '') + '>' + Con.esc(a.id + ' ' + a.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="log-r-date">Date</label><input class="input" type="date" id="log-r-date" value="' + Con.esc(Con.state.meta.runDate) + '" /></div>' +
        '<div class="field"><label for="log-r-result">Result</label><select class="select" id="log-r-result">' + Object.keys(Con.state.states.run).map(function (k) { return '<option value="' + Con.esc(k) + '">' + Con.esc(Con.label('run', k)) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="log-r-sum">Summary</label><textarea class="textarea" id="log-r-sum"></textarea><span class="err" role="alert"></span></div>',
      onConfirm: function (d) {
        var date = d.querySelector('#log-r-date').value, sum = d.querySelector('#log-r-sum').value.trim(), err = d.querySelector('.err');
        if (!date) { err.textContent = 'Please choose a date.'; return false; }
        if (!sum) { err.textContent = 'Please write a short summary of the run.'; return false; }
        var run = Con.logRun(d.querySelector('#log-r-agent').value, d.querySelector('#log-r-result').value, sum, 'Recorded by hand');
        run.date = date;
        refocus = 'log-record'; Con.save(); Con.rerender(); Con.toast(run.id + ' recorded.', 'green');
      }
    });
  }

  function csv(rows) {
    var out = [['Run', 'Date', 'Agent', 'Result', 'Summary', 'How it was started', 'Sample']];
    rows.forEach(function (r) { out.push([r.id, r.date, r.agent, Con.label('run', r.result), r.summary, r.by, isSample(r) ? 'Yes' : 'No']); });
    return out.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
  }

  Con.view('log', {
    title: 'Run log',
    render: function (root, params) {
      var S = Con.state, box = document.createElement('div');
      root.appendChild(box);
      var agent = Con.agent(params.agent) ? params.agent : '', result = S.states.run[params.result] ? params.result : '';
      var rows = S.runs.filter(function (r) { return (!agent || r.agent === agent) && (!result || r.result === result); }).sort(newest);
      function n(k) { return S.runs.filter(function (r) { return r.result === k; }).length; }
      function stat(v, l, tone) { return '<div class="stat ' + (tone || '') + '"><span class="v">' + v + '</span><span class="l">' + l + '</span></div>'; }
      function radio(id, text) { return '<button type="button" role="radio" id="log-f-' + Con.esc(id || 'all') + '" data-agent="' + Con.esc(id) + '" aria-checked="' + (agent === id) + '">' + Con.esc(text) + '</button>'; }

      var table = rows.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Run</th><th>Date</th><th>Agent</th><th>Result</th><th>Summary</th><th>How it was started</th></tr></thead><tbody>' + rows.map(function (r) {
        return '<tr' + (r.result === 'warn' ? ' class="amber-row"' : '') + '><td class="log-nowrap"><span class="id">' + Con.esc(r.id) + '</span>' + (isSample(r) ? ' <span class="tag">Sample</span>' : '') + '</td><td class="mono log-nowrap">' + Con.esc(Con.fmtDate(r.date)) + '</td><td class="id">' + Con.esc(r.agent) + '</td><td>' + Con.pill('run', r.result) + '</td><td class="log-sum">' + Con.esc(r.summary) + '</td><td>' + Con.esc(r.by) + '</td></tr>';
      }).join('') + '</tbody></table></div>'
        : S.runs.length ? '<div class="state"><div class="glyph">0</div><h2>No runs match these filters.</h2><p>Choose another agent or result to see more.</p><div class="actions"><button class="btn" type="button" id="log-clear">Show all runs</button></div></div>'
          : '<div class="state"><div class="glyph">0</div><h2>No runs are held yet.</h2><p>Record a run that was done in Copilot, or prepare the alerts in this console.</p></div>';

      box.innerHTML = Con.pageHead({
        eyebrow: 'Administer', title: 'Run log',
        lede: 'What was run, when and how it went. The console does not see runs done in Copilot, so record those here by hand.',
        actionsHtml: '<button class="btn" type="button" id="log-csv"' + (rows.length ? '' : ' disabled') + '>Download as CSV</button><button class="btn" type="button" id="log-record">Record a run</button>'
      }) +
        '<div class="stats">' + stat(S.runs.length, S.runs.length === 1 ? 'run held' : 'runs held') + stat(n('ok'), 'completed', 'green') + stat(n('warn'), 'completed with a note', n('warn') ? 'amber' : '') + stat(n('fail'), 'failed', n('fail') ? 'red' : '') + '</div>' +
        (S.runs.length ? '<div class="section log-gap">' + chartHtml(S.runs, S.agents) + '</div>' : '') +
        '<section class="section log-gap"><div class="log-filters"><div class="segmented" role="radiogroup" aria-label="Agent">' + radio('', 'All') + S.agents.map(function (a) { return radio(a.id, a.id); }).join('') + '</div>' +
        '<label class="small" for="log-result">Result</label><select class="select log-result" id="log-result"><option value="">All results</option>' + Object.keys(S.states.run).map(function (k) { return '<option value="' + Con.esc(k) + '"' + (k === result ? ' selected' : '') + '>' + Con.esc(Con.label('run', k)) + '</option>'; }).join('') + '</select>' +
        '<span class="spacer"></span><span class="small muted"><span class="mono">' + rows.length + '</span> of <span class="mono">' + S.runs.length + '</span> runs shown</span></div>' + table + '</section>';

      Array.prototype.forEach.call(box.querySelectorAll('[data-agent]'), function (b) {
        b.addEventListener('click', function () { go(b.getAttribute('data-agent'), result, b.id); });
      });
      box.querySelector('#log-result').addEventListener('change', function () { go(agent, this.value, 'log-result'); });
      var clear = box.querySelector('#log-clear'); if (clear) clear.addEventListener('click', function () { go('', '', 'log-f-all'); });
      box.querySelector('#log-record').addEventListener('click', function () { record(agent); });
      box.querySelector('#log-csv').addEventListener('click', function () {
        Con.download('run-log-' + S.meta.runDate + '.csv', csv(rows), 'text/csv');
        Con.toast('Prepared a CSV of the ' + rows.length + (rows.length === 1 ? ' run' : ' runs') + ' shown.', 'green');
      });

      if (refocus) { var f = document.getElementById(refocus); refocus = null; if (f) f.focus({ preventScroll: true }); }
    }
  });
})();
