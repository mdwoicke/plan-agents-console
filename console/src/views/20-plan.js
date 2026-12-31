/* Screen: plan. The copy of the plan rows the console holds. See src/CONTRACT.md. */
(function () {
  'use strict';
  var esc = Con.esc;
  var ui = { ws: '', bucket: 'all', q: '', sort: 'row', dir: 1 };
  var seenParams = null, openRow = null;
  var BUCKETS = {
    overdue: { label: 'Overdue', tone: 'red', order: 0 },
    inprogress: { label: 'In progress', tone: 'teal', order: 1 },
    notdue: { label: 'Not due', tone: '', order: 2 },
    complete: { label: 'Complete', tone: 'green', order: 3 }
  };
  var FILTERS = [['all', 'All'], ['overdue', 'Overdue'], ['inprogress', 'In progress'], ['notdue', 'Not due'], ['complete', 'Complete']];
  var COLS = [['row', 'Row'], ['task', 'Task'], ['ws', 'Workstream'], ['owner', 'Owner'], ['start', 'Start'], ['end', 'End'], ['pct', '% complete'], ['bucket', 'Bucket']];

  function runDate() { return Con.state.meta.runDate; }
  function bucketOf(r) { return r.pct >= 100 ? 'complete' : (Con.engine.bucket(r, runDate()) || 'notdue'); }
  function bucketPill(b) { var x = BUCKETS[b]; return '<span class="pill ' + x.tone + '"><span class="dot"></span>' + x.label + '</span>'; }
  function days(n) { return n + (n === 1 ? ' day' : ' days'); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function dateCell(iso) { return iso ? esc(Con.fmtDate(iso)) : '<span class="muted">No date</span>'; }
  function exceptionOf(r) {
    if (r.pct >= 100) return '';
    if (!r.owner) return 'No owner on this task.';
    if (!Con.email(r.owner)) return 'No email address for ' + r.owner + '.';
    return '';
  }
  function meter(r, b) {
    var w = Math.max(0, Math.min(100, Number(r.pct) || 0));
    return '<span class="meter plan-meter ' + (b === 'complete' ? 'good' : b === 'overdue' ? 'poor' : '') + '"><span class="track"><span class="fill" style="width:' + w + '%"></span></span><span class="val">' + esc(r.pct) + '%</span></span>';
  }
  function sideIsOpen() { return !document.getElementById('side').hidden; }
  /* the rows changed, so a pack prepared earlier for this run date no longer matches them */
  function rowsChanged() {
    if (Con.state.alerts.lastPrepared !== runDate()) return '';
    Con.state.alerts.lastPrepared = '';
    return ' Prepare today\'s alerts again so the messages match.';
  }

  /* ---------- sentence for the side panel ---------- */
  function why(r) {
    var rd = Con.fmtDate(runDate()), b = bucketOf(r);
    if (b === 'complete') return 'The task is 100% complete, so neither alert rule applies.';
    if (b === 'overdue') return 'The task is ' + r.pct + '% complete and its end date, ' + Con.fmtDate(r.end) + ', is before the run date, ' + rd + '. It is ' + days(Con.daysBetween(r.end, runDate())) + ' late.';
    if (b === 'inprogress') return 'The task is ' + r.pct + '% complete and its start date, ' + Con.fmtDate(r.start) + ', is the run date or earlier. ' + (r.end ? 'Its end date, ' + Con.fmtDate(r.end) + ', has not passed.' : 'It has no end date.');
    return r.start ? 'The task starts on ' + Con.fmtDate(r.start) + ', which is after the run date, ' + rd + ', so it is left out of the alerts for now.' : 'The task has no start date and is not past an end date, so neither alert rule applies.';
  }

  function showRow(n) {
    var r = Con.row(n);
    if (!r) { openRow = null; Con.closeSide(); return; }
    openRow = n;
    var b = bucketOf(r), ex = exceptionOf(r);
    var props = Con.state.proposals.filter(function (p) { return p.row === n; });
    var html = '<div class="plan-side stack"><div class="row">' + bucketPill(b) + '<span class="spacer"></span><button class="btn sm" type="button" data-edit>Edit this row</button></div>' +
      '<p>' + esc(why(r)) + '</p>' + (ex ? '<div class="callout amber"><b>Exception</b><span>' + esc(ex) + '</span></div>' : '') +
      '<dl class="kv"><dt>Workstream</dt><dd>' + esc(Con.wsName(r.ws)) + '</dd><dt>Owner</dt><dd>' + (r.owner ? esc(r.owner) : 'No owner') + '</dd>' +
      '<dt>Email</dt><dd class="mono plan-break">' + esc(Con.email(r.owner) || 'None held') + '</dd>' +
      '<dt>Start</dt><dd class="mono">' + dateCell(r.start) + '</dd><dt>End</dt><dd class="mono">' + dateCell(r.end) + '</dd><dt>Complete</dt><dd>' + meter(r, b) + '</dd></dl>' +
      '<h4>Proposed changes for this row</h4>' +
      (props.length ? props.map(function (p) {
        return '<div class="plan-prop"><div class="row"><span class="id">' + esc(p.id) + '</span><span class="spacer"></span>' + Con.pill('proposal', p.state) + '</div><b>' + esc(p.change) + '</b>' +
          '<div class="quote">' + esc(p.quote) + '</div><span class="muted xsmall">From ' + esc(p.from) + (p.reason ? '. ' + esc(p.reason) : '') + '</span></div>';
      }).join('') + '<div><button class="btn sm" type="button" data-review>Open the review queue</button></div>' : '<p class="muted">No changes have been proposed for this row.</p>') + '</div>';
    var body = Con.openSide({ title: r.task, sub: 'Row ' + r.row + ', ' + Con.wsName(r.ws), html: html });
    body.querySelector('[data-edit]').onclick = function () { editRow(n); };
    var rv = body.querySelector('[data-review]'); if (rv) rv.onclick = function () { Con.go('review'); };
  }

  /* ---------- edit one row ---------- */
  function editRow(n) {
    var r = Con.row(n); if (!r) return;
    var w = Con.ws(r.ws), names = w ? w.members.slice() : [];
    if (r.owner && names.indexOf(r.owner) < 0) names.push(r.owner);
    var dlg = Con.dialog({
      title: 'Edit row ' + r.row, confirmLabel: 'Save to this copy',
      bodyHtml: '<p class="muted small">' + esc(r.task) + '. This changes the copy held here so you can try the alert rules. It does not change the plan.</p>' +
        '<div class="field"><label for="plan-e-owner">Owner</label><select class="select" id="plan-e-owner"><option value="">No owner</option>' +
        names.map(function (m) { return '<option value="' + esc(m) + '"' + (m === r.owner ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('') + '</select></div>' +
        '<div class="grid2"><div class="field"><label for="plan-e-start">Start</label><input class="input" type="date" id="plan-e-start" value="' + esc(r.start) + '"></div>' +
        '<div class="field"><label for="plan-e-end">End</label><input class="input" type="date" id="plan-e-end" value="' + esc(r.end) + '"></div></div>' +
        '<div class="field"><label for="plan-e-pct">Percent complete</label><input class="input" type="number" min="0" max="100" step="1" id="plan-e-pct" value="' + esc(r.pct) + '"><span class="hint">A whole number from 0 to 100.</span></div>' +
        '<div class="field"><span class="err" id="plan-e-err" role="alert"></span></div>',
      onConfirm: function (d) {
        var s = d.querySelector('#plan-e-start'), e = d.querySelector('#plan-e-end'), raw = d.querySelector('#plan-e-pct').value.trim(), pct = Number(raw), err = '';
        if (s.validity.badInput || e.validity.badInput) err = 'Finish the date or clear it.';
        else if (s.value && e.value && e.value < s.value) err = 'The end date is before the start date.';
        else if (raw === '' || !isFinite(pct) || pct < 0 || pct > 100 || Math.floor(pct) !== pct) err = 'Percent complete must be a whole number from 0 to 100.';
        if (err) { d.querySelector('#plan-e-err').textContent = err; return false; }
        r.owner = d.querySelector('#plan-e-owner').value; r.start = s.value; r.end = e.value; r.pct = pct;
        var extra = rowsChanged();
        Con.save(); Con.rerender();
        Con.toast('Row ' + r.row + ' saved in this copy.' + extra, 'green');
      }
    });
    return dlg;
  }

  /* ---------- reading pasted lines ---------- */
  /* splits delimited text into [{line, cells}]. A quoted cell may hold the delimiter, line breaks and doubled quotes. */
  function splitCells(text, delim) {
    var out = [], cells = [], i = 0, line = 1, startLine = 1, n = text.length;
    function endRow() { if (cells.some(function (c) { return c.trim(); })) out.push({ line: startLine, cells: cells }); cells = []; }
    while (i < n) {
      var val = null, end = i;
      if (text[i] === '"') {
        var j = i + 1, buf = '';
        while (j < n) {
          if (text[j] === '"' && text[j + 1] === '"') { buf += '"'; j += 2; continue; }
          if (text[j] === '"') { if (j + 1 >= n || text[j + 1] === delim || text[j + 1] === '\n') { val = buf; end = j + 1; } break; }
          buf += text[j++];
        }
      }
      if (val === null) { end = i; while (end < n && text[end] !== delim && text[end] !== '\n') end++; val = text.slice(i, end); }
      else line += val.split('\n').length - 1;
      cells.push(val.replace(/\s+/g, ' ').trim());
      i = end;
      if (i >= n) break;
      if (text[i] === '\n') { endRow(); line++; startLine = line; }
      i++;
    }
    endRow();
    return out;
  }
  function norm(s) { return String(s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  var FIELDS = [
    { key: 'row', label: 'Row', exact: ['row', 'rownumber', 'rowno', 'rownum', 'rowid', 'planrow'], loose: /^row/ },
    { key: 'ws', label: 'Workstream', exact: ['workstream', 'workstreamname', 'stream'], loose: /workstream/ },
    { key: 'owner', label: 'Owner', exact: ['owner', 'taskowner', 'assignedto', 'assignee'], loose: /owner|assigned/ },
    { key: 'start', label: 'Start', exact: ['start', 'startdate'], loose: /^start|startdate/ },
    { key: 'end', label: 'End', exact: ['end', 'enddate', 'finish', 'finishdate', 'due', 'duedate'], loose: /^end|^finish|enddate|finishdate|duedate/ },
    { key: 'pct', label: '% Complete', exact: ['complete', 'percentcomplete', 'pctcomplete', 'percent', 'pct'], loose: /^(?!.*date).*(complete|percent)/ },
    { key: 'task', label: 'Task', exact: ['task', 'taskname', 'taskdescription', 'description'], loose: /task|description/ }
  ];
  function mapHeader(cells) {
    var heads = cells.map(norm), used = {}, map = {};
    [true, false].forEach(function (exact) {
      FIELDS.forEach(function (f) {
        if (map[f.key] != null) return;
        for (var i = 0; i < heads.length; i++) {
          if (!used[i] && heads[i] && (exact ? f.exact.indexOf(heads[i]) >= 0 : f.loose.test(heads[i]))) { map[f.key] = i; used[i] = true; return; }
        }
      });
    });
    return map;
  }
  /* returns an ISO date, '' for blank, or null when it cannot be read */
  function readDate(s) {
    if (!s) return '';
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]\d.*)?$/.exec(s), y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else { m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?: \d.*)?$/.exec(s); if (!m) return null; y = +m[3]; if (m[3].length === 2) y += 2000; mo = +m[1]; d = +m[2]; }
    var t = new Date(Date.UTC(y, mo - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
    return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2);
  }
  function findWs(name) {
    function key(s) { return norm(String(s).replace(/\s+(team|workstream)$/i, '')); }
    var k = key(name);
    return k ? Con.state.workstreams.filter(function (w) { return key(w.name) === k; })[0] : null;
  }
  /* {rows, bad:[{line, why}], error, fractions, undated} */
  function readPaste(text) {
    var res = { rows: [], bad: [], error: '', fractions: false, undated: 0 };
    text = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    if (!text.trim()) return res;
    var first = text.replace(/^\s*\n/, '').split('\n')[0];
    var recs = splitCells(text, first.indexOf('\t') >= 0 ? '\t' : ',');
    if (!recs.length) return res;
    var map = mapHeader(recs[0].cells);
    var missing = FIELDS.filter(function (f) { return map[f.key] == null; }).map(function (f) { return f.label; });
    if (missing.length) { res.error = 'The first line must be the header row. These columns were not found: ' + missing.join(', ') + '.'; return res; }
    recs = recs.slice(1);
    function cell(rec, k) { return rec.cells[map[k]] || ''; }
    /* a percent column copied without its format arrives as 0 to 1. Only read it that way when the whole column fits. */
    var figures = recs.map(function (r) { return cell(r, 'pct'); }).filter(Boolean);
    res.fractions = figures.some(function (f) { return /\./.test(f) && Number(f) > 0 && Number(f) < 1; }) && figures.every(function (f) { return Number(f) >= 0 && Number(f) <= 1; });
    var seen = {};
    recs.forEach(function (rec) {
      function bad(w) { res.bad.push({ line: rec.line, why: w }); }
      var rowText = cell(rec, 'row').replace(/,/g, ''), w = findWs(cell(rec, 'ws')), task = cell(rec, 'task');
      if (!/^\d+$/.test(rowText) || +rowText < 1) return bad('The row number is missing or is not a whole number.');
      if (seen[+rowText]) return bad('Row ' + (+rowText) + ' is already on an earlier line.');
      if (!w) return bad(cell(rec, 'ws') ? 'No workstream called "' + cell(rec, 'ws') + '" is held here.' : 'The workstream is missing.');
      if (!task) return bad('The task is missing.');
      var s = readDate(cell(rec, 'start')), e = readDate(cell(rec, 'end'));
      if (s === null || e === null) return bad('The ' + (s === null ? 'start' : 'end') + ' date could not be read.');
      var p = cell(rec, 'pct').replace(/\s*%$/, ''), pct = Number(p);
      if (res.fractions) pct = Math.round(pct * 10000) / 100;
      if (p === '' || !isFinite(pct) || pct < 0 || pct > 100) return bad('The percent complete is missing or is not from 0 to 100.');
      seen[+rowText] = true;
      if (!s || !e) res.undated++;
      /* whole numbers, rounded down so 99.6 never counts as complete */
      res.rows.push({ row: +rowText, ws: w.id, task: task, owner: cell(rec, 'owner'), start: s, end: e, pct: Math.floor(pct) });
    });
    return res;
  }

  function pasteRows() {
    var parsed = readPaste('');
    var dlg = Con.dialog({
      title: 'Paste rows from the export', confirmLabel: 'Replace all rows',
      bodyHtml: '<div class="field"><label for="plan-p-text">Rows, with the header row first</label><textarea class="textarea plan-paste mono" id="plan-p-text" spellcheck="false" placeholder="Row, Workstream, Task, Owner, Start, End, % Complete"></textarea>' +
        '<span class="hint">Copy the cells in Excel and paste them here. Columns needed: Row, Workstream, Task, Owner, Start, End and % Complete. Dates can be YYYY-MM-DD or M/D/YYYY.</span></div>' +
        '<div class="row plan-modes" role="radiogroup" aria-label="What to do with the rows held now"><label class="switch"><input type="radio" name="plan-p-mode" value="replace" checked> Replace all rows</label>' +
        '<label class="switch"><input type="radio" name="plan-p-mode" value="append"> Add to the rows held</label></div><div id="plan-p-out" class="stack" aria-live="polite"></div>' +
        '<p class="muted xsmall">The export date is set to the run date, ' + esc(Con.fmtDate(runDate())) + '. Changes already in the review queue stay there and keep their row numbers, so check them against the new rows.</p>',
      onConfirm: function (d) {
        if (!parsed.rows.length) return false;
        var append = mode(d) === 'append', plan = Con.state.plan;
        if (append) {
          var incoming = {}; parsed.rows.forEach(function (r) { incoming[r.row] = true; });
          plan.rows = plan.rows.filter(function (r) { return !incoming[r.row]; }).concat(parsed.rows);
        } else plan.rows = parsed.rows;
        plan.rows.sort(function (a, b) { return a.row - b.row; });
        plan.exportSaved = runDate();
        if (!append) plan.exportName = 'Rows pasted by hand';
        plan.pasted = append && plan.pasted !== 'all' ? 'some' : 'all';
        var extra = rowsChanged();
        Con.save(); Con.rerender();
        Con.toast(plural(parsed.rows.length, 'row', 'rows') + (append ? ' added or updated.' : ' now held.') + extra, 'green');
      }
    });
    function mode(d) { return d.querySelector('input[name=plan-p-mode]:checked').value; }
    var ta = dlg.querySelector('#plan-p-text'), out = dlg.querySelector('#plan-p-out'), ok = dlg.querySelector('[data-x=ok]');
    function preview() {
      var append = mode(dlg) === 'append', html = '';
      ok.disabled = !parsed.rows.length; ok.textContent = append ? 'Add these rows' : 'Replace all rows';
      if (parsed.error) html = '<div class="callout red"><b>Not read</b><span>' + esc(parsed.error) + '</span></div>';
      else if (ta.value.trim()) {
        var again = parsed.rows.filter(function (r) { return Con.row(r.row); }).length;
        html = '<div class="callout ' + (parsed.rows.length ? 'green' : 'red') + '"><b class="mono">' + parsed.rows.length + '</b><span>' + (parsed.rows.length === 1 ? 'row can' : 'rows can') + ' be read. ' +
          (append ? (again ? esc(again) + ' of them already held here will be overwritten.' : 'None of them is held here yet.') : 'They replace the ' + plural(Con.state.plan.rows.length, 'row', 'rows') + ' held now.') +
          (parsed.fractions ? ' Percentages were given as fractions, so 0.5 was read as 50%.' : '') + (parsed.undated ? ' ' + plural(parsed.undated, 'row has', 'rows have') + ' a blank date.' : '') + '</span></div>';
        if (parsed.bad.length) html += '<div class="callout amber"><b class="mono">' + parsed.bad.length + '</b><div><span>' + (parsed.bad.length === 1 ? 'line' : 'lines') + ' could not be read and will be left out.</span><ul class="plan-bad">' +
          parsed.bad.map(function (b) { return '<li><span class="mono">Line ' + b.line + '</span> ' + esc(b.why) + '</li>'; }).join('') + '</ul></div></div>';
      }
      out.innerHTML = html;
    }
    ta.oninput = function () { parsed = readPaste(ta.value); preview(); };
    dlg.querySelectorAll('input[name=plan-p-mode]').forEach(function (r) { r.onchange = preview; });
    preview();
  }

  function csv() {
    var rows = [['Row', 'Workstream', 'Task', 'Owner', 'Start', 'End', '% Complete', 'Bucket']];
    Con.state.plan.rows.forEach(function (r) { rows.push([r.row, Con.wsName(r.ws), r.task, r.owner, r.start, r.end, r.pct, BUCKETS[bucketOf(r)].label]); });
    return '\uFEFF' + rows.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
  }

  /* ---------- parts of the page ---------- */
  function statsHtml() {
    var rows = Con.state.plan.rows, plan = Con.state.plan, c = { overdue: 0, inprogress: 0, notdue: 0, complete: 0 }, ex = 0;
    rows.forEach(function (r) { c[bucketOf(r)]++; if (exceptionOf(r)) ex++; });
    var age = plan.exportSaved ? Con.daysBetween(plan.exportSaved, runDate()) : 0;
    function stat(v, l, tone) { return '<div class="stat ' + (tone || '') + '"><span class="v">' + esc(v) + '</span><span class="l">' + esc(l) + '</span></div>'; }
    return '<div class="stats">' + stat(rows.length, rows.length === 1 ? 'row held, all workstreams' : 'rows held, all workstreams') + stat(c.overdue, 'overdue', c.overdue ? 'red' : '') + stat(c.inprogress, 'in progress') + stat(c.complete, 'complete', c.complete ? 'green' : '') +
      stat(ex, 'with no owner or no email', ex ? 'amber' : '') +
      stat(plan.exportSaved ? Con.fmtDate(plan.exportSaved) : 'Not set', age > 0 ? 'export saved, ' + days(age) + ' before the run date' : age < 0 ? 'export saved, ' + days(-age) + ' after the run date' : 'export saved, same as the run date', age > 0 ? 'amber' : '') + '</div>' +
      (age > 0 ? '<div class="callout amber plan-gap"><b>The export is ' + days(age) + ' old.</b><span>Paste the rows from a newer export before you prepare the alerts, or carry on if nothing has changed.</span></div>' : '');
  }

  function visibleRows() {
    var q = ui.q.trim().toLowerCase();
    function val(r) {
      if (ui.sort === 'ws') return Con.wsName(r.ws).toLowerCase();
      if (ui.sort === 'bucket') return BUCKETS[bucketOf(r)].order;
      var v = r[ui.sort]; return typeof v === 'string' ? v.toLowerCase() : v;
    }
    return Con.state.plan.rows.filter(function (r) {
      if (ui.ws && r.ws !== ui.ws) return false;
      if (ui.bucket !== 'all' && bucketOf(r) !== ui.bucket) return false;
      return !q || (r.row + ' ' + r.task + ' ' + r.owner + ' ' + Con.wsName(r.ws)).toLowerCase().indexOf(q) >= 0;
    }).sort(function (a, b) { var x = val(a), y = val(b); return x < y ? -ui.dir : x > y ? ui.dir : a.row - b.row; });
  }

  function drawTable(box) {
    var rows = visibleRows(), total = Con.state.plan.rows.length;
    if (!rows.length) {
      box.innerHTML = '<div class="state"><div class="glyph">0</div><h2>' + (total ? 'No rows match these filters.' : 'No plan rows are held.') + '</h2><p>' + (total ? 'Change the workstream, the bucket or the search text.' : 'Use Paste rows to bring in rows from the export.') + '</p></div>';
      return;
    }
    box.innerHTML = '<p class="muted small plan-count">Showing <span class="mono">' + rows.length + '</span> of <span class="mono">' + total + '</span> rows. Click a row to see why it falls in its bucket.</p>' +
      '<div class="table-wrap"><table class="table"><thead><tr>' + COLS.map(function (c) {
        var on = ui.sort === c[0];
        return '<th aria-sort="' + (on ? (ui.dir > 0 ? 'ascending' : 'descending') : 'none') + '"><button class="plan-sort" type="button" data-sort="' + c[0] + '">' + c[1] + (on ? ' <span aria-hidden="true">' + (ui.dir > 0 ? '\u2191' : '\u2193') + '</span>' : '') + '</button></th>';
      }).join('') + '<th><span class="plan-hidden">Actions</span></th></tr></thead><tbody>' + rows.map(function (r) {
        var b = bucketOf(r), ex = exceptionOf(r);
        return '<tr class="clickable' + (ex ? ' amber-row' : '') + '" data-row="' + esc(r.row) + '"><td class="id">' + esc(r.row) + '</td><td class="plan-task"><button class="linkish" type="button">' + esc(r.task) + '</button>' + (ex ? '<span class="plan-reason">' + esc(ex) + '</span>' : '') + '</td>' +
          '<td>' + esc(Con.wsName(r.ws)) + '</td><td>' + (r.owner ? esc(r.owner) : '<span class="muted">No owner</span>') + '</td><td class="mono plan-date">' + dateCell(r.start) + '</td><td class="mono plan-date">' + dateCell(r.end) + '</td>' +
          '<td>' + meter(r, b) + '</td><td>' + bucketPill(b) + '</td><td><button class="btn sm" type="button" data-edit aria-label="Edit row ' + esc(r.row) + '">Edit</button></td></tr>';
      }).join('') + '</tbody></table></div>';
    box.querySelectorAll('[data-sort]').forEach(function (btn) {
      btn.onclick = function () {
        var k = btn.getAttribute('data-sort');
        if (ui.sort === k) ui.dir = -ui.dir; else { ui.sort = k; ui.dir = 1; }
        drawTable(box); box.querySelector('[data-sort="' + k + '"]').focus();
      };
    });
    box.querySelector('tbody').onclick = function (e) {
      var tr = e.target.closest('tr[data-row]'); if (!tr) return;
      var n = Number(tr.getAttribute('data-row'));
      if (e.target.closest('[data-edit]')) editRow(n); else showRow(n);
    };
  }

  Con.view('plan', {
    title: 'Plan export',
    render: function (root, params) {
      if (params !== seenParams) {
        seenParams = params; openRow = null; params = params || {};
        if (params.ws || params.bucket || params.row) { ui.ws = Con.ws(params.ws) ? params.ws : ''; ui.bucket = BUCKETS[params.bucket] ? params.bucket : 'all'; ui.q = ''; }
        if (params.row && Con.row(Number(params.row))) openRow = Number(params.row);
      } else if (!sideIsOpen()) openRow = null;
      if (ui.ws && !Con.ws(ui.ws)) ui.ws = '';

      var plan = Con.state.plan;
      var origin = plan.pasted === 'all' ? 'The rows were pasted in by hand.' : plan.pasted === 'some' ? 'Some rows were pasted in by hand and the rest are made-up samples.' : 'These rows are made-up samples.';
      root.innerHTML = Con.pageHead({
        eyebrow: 'Daily loop, step 1', title: 'Plan export',
        lede: 'This is the copy of the plan the console holds. The real export is an Excel file kept in ' + plan.folder + ', and the console does not read that file itself. ' + origin,
        actionsHtml: '<button class="btn" type="button" id="plan-csv">Download as CSV</button><button class="btn" type="button" id="plan-paste">Paste rows</button>'
      }) + '<div id="plan-stats"></div><div class="section"><div class="plan-controls">' +
        '<div class="field"><label for="plan-date">Run date</label><input class="input mono" type="date" id="plan-date" value="' + esc(runDate()) + '"></div>' +
        '<div class="field"><label for="plan-ws">Workstream</label><select class="select" id="plan-ws"><option value="">All workstreams</option>' +
        Con.state.workstreams.map(function (w) { return '<option value="' + esc(w.id) + '"' + (w.id === ui.ws ? ' selected' : '') + '>' + esc(w.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field plan-search"><label for="plan-q">Search</label><input class="input" type="search" id="plan-q" placeholder="Task, owner or row number" value="' + esc(ui.q) + '"></div>' +
        '<div class="field"><label id="plan-b-label">Bucket on the run date</label><div class="segmented" role="radiogroup" aria-labelledby="plan-b-label">' +
        FILTERS.map(function (f) { return '<button type="button" role="radio" data-bucket="' + f[0] + '" aria-checked="' + (ui.bucket === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div></div></div><div id="plan-table"></div></div>';

      var stats = root.querySelector('#plan-stats'), box = root.querySelector('#plan-table'), date = root.querySelector('#plan-date');
      stats.innerHTML = statsHtml(); drawTable(box);
      root.querySelector('#plan-csv').onclick = function () { Con.download('plan-rows-' + runDate() + '.csv', csv(), 'text/csv'); };
      root.querySelector('#plan-paste').onclick = pasteRows;
      /* redraw around the date box, not the box itself, so typing a date keeps its place */
      date.onchange = function () {
        if (!/^20\d\d-\d\d-\d\d$/.test(date.value)) return;
        Con.state.meta.runDate = date.value; Con.save();
        stats.innerHTML = statsHtml(); drawTable(box);
        if (openRow != null && sideIsOpen()) showRow(openRow);
      };
      date.onblur = function () { if (date.value !== runDate()) date.value = runDate(); };
      root.querySelector('#plan-ws').onchange = function () { ui.ws = this.value; drawTable(box); };
      root.querySelector('#plan-q').oninput = function () { ui.q = this.value; drawTable(box); };
      root.querySelectorAll('[data-bucket]').forEach(function (btn) {
        btn.onclick = function () {
          ui.bucket = btn.getAttribute('data-bucket');
          root.querySelectorAll('[data-bucket]').forEach(function (b) { b.setAttribute('aria-checked', String(b === btn)); });
          drawTable(box);
        };
      });
      if (openRow != null) showRow(openRow);
    }
  });
})();
