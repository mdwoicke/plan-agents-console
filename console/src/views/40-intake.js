/* Replies (AGT-05), and Con.reviewUi: the proposal card, its actions and the reply matcher, shared with 50-notes.js and 60-review.js. */
(function () {
  'use strict';
  var esc = Con.esc;
  var ui = Con.reviewUi = {};
  var KINDS = { percent: 'Percent complete', risk: 'End date risk', blocker: 'Blocker', date: 'Date change', status: 'Status', decision: 'Decision', 'new-risk': 'New risk', 'new-task': 'New task' };
  var NO_CHANGE = 'No change stated';
  var sideId = null, focusDone = '';

  /* ---------- small helpers ---------- */
  ui.kinds = KINDS;
  ui.plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  ui.num = function (v) { return '<span class="num">' + esc(v) + '</span>'; };
  ui.stat = function (v, label, tone) { return '<div class="stat ' + (tone || '') + '"><span class="v">' + esc(v) + '</span><span class="l">' + esc(label) + '</span></div>'; };
  ui.empty = function (title, text) { return '<div class="state"><div class="glyph">0</div><h2>' + esc(title) + '</h2><p>' + esc(text) + '</p></div>'; };
  ui.isOpen = function (p) { return Con.OPEN_STATES.indexOf(p.state) >= 0; };
  ui.find = function (id) { return Con.state.proposals.filter(function (p) { return p.id === id; })[0]; };
  /* next id in a list, for example nextId('PU-', Con.state.proposals, 3) */
  ui.nextId = function (prefix, list, width) {
    var max = 0;
    list.forEach(function (x) { if (String(x.id).indexOf(prefix) === 0) max = Math.max(max, parseInt(String(x.id).slice(prefix.length), 10) || 0); });
    var s = String(max + 1);
    while (s.length < width) s = '0' + s;
    return prefix + s;
  };
  ui.isSample = function (listName, id) { return (Con.seed[listName] || []).some(function (x) { return x.id === id; }); };
  ui.sampleTag = function (listName, id) { return '<span class="tag">' + (ui.isSample(listName, id) ? 'Sample' : 'Added in the console') + '</span>'; };
  /* where a change belongs, in words. Used in the text list and the hand-entry table */
  ui.place = function (p) {
    if (p.row != null) return 'row ' + p.row;
    if (p.target === 'IRAD') return 'new IRAD entry';
    return p.source === 'AGT-06' ? 'new plan row' : 'no row';
  };
  function pctOf(p) {
    var m = /from (?:about )?(\d+(?:\.\d+)?)% to (?:about )?(\d+(?:\.\d+)?)%/i.exec(p.change || '');
    return m ? { from: +m[1], to: +m[2] } : null;
  }
  /* true when the change was written against a figure the plan row no longer holds */
  ui.mismatch = function (p) {
    if (p.row == null) return false;
    var r = Con.row(p.row), m = pctOf(p);
    return !r || !!(m && m.from !== r.pct);
  };
  ui.needsRow = function (p) { return p.state === 'unmatched' || (ui.isOpen(p) && p.change === NO_CHANGE); };
  ui.isPlain = function (p) { return p.state === 'pending' && !ui.needsRow(p) && !ui.mismatch(p); };
  ui.sortOpenFirst = function (list) {
    function rank(p) { return p.state === 'unmatched' ? 0 : p.state === 'check' ? 1 : p.state === 'pending' ? 2 : 3; }
    return list.map(function (p, i) { return { p: p, i: i }; }).sort(function (a, b) { return rank(a.p) - rank(b.p) || a.i - b.i; }).map(function (x) { return x.p; });
  };
  ui.rowOptions = function (wsId, chosen) {
    return Con.state.workstreams.filter(function (w) { return !wsId || w.id === wsId; }).map(function (w) {
      var opts = Con.state.plan.rows.filter(function (r) { return r.ws === w.id; }).map(function (r) {
        return '<option value="' + esc(r.row) + '"' + (r.row === chosen ? ' selected' : '') + '>Row ' + esc(r.row) + ': ' + esc(r.task) + ' (' + esc(r.pct) + '%)</option>';
      }).join('');
      return wsId ? opts : '<optgroup label="' + esc(w.name) + '">' + opts + '</optgroup>';
    }).join('');
  };
  ui.wsOptions = function (chosen) {
    return Con.state.workstreams.map(function (w) { return '<option value="' + esc(w.id) + '"' + (w.id === chosen ? ' selected' : '') + '>' + esc(w.name) + '</option>'; }).join('');
  };

  /* ---------- the proposal card ---------- */
  function pctLine(p) {
    var m = pctOf(p), r = p.row == null ? null : Con.row(p.row);
    if (!m || !r) return '';
    function bar(label, v, tone) {
      return '<span class="meter ' + tone + '"><span>' + label + '</span><span class="track"><span class="fill" style="width:' + Math.max(0, Math.min(100, Number(v) || 0)) + '%"></span></span><span class="val">' + esc(v) + '%</span></span>';
    }
    return '<div class="intake-pct">' + bar('Plan holds', r.pct, '') + bar('Proposed', m.to, '') + '</div>';
  }
  function notes(p) {
    var h = '';
    if ((p.state === 'check' || p.state === 'unmatched') && p.reason) {
      h += '<div class="callout ' + (p.state === 'check' ? 'amber' : 'red') + '"><b>' + esc(Con.label('proposal', p.state)) + '</b><span>' + esc(p.reason) + '</span></div>';
    }
    if (ui.isOpen(p) && ui.mismatch(p)) {
      var r = Con.row(p.row), m = pctOf(p);
      h += '<div class="callout amber"><b>Plan differs</b><span>' + (r ? 'This change starts from ' + esc(m.from) + '%, but row ' + esc(p.row) + ' now holds ' + esc(r.pct) + '%.' : 'Row ' + esc(p.row) + ' is not in the plan rows held here.') + '</span></div>';
    }
    return h;
  }
  function decided(p) {
    return esc(Con.label('proposal', p.state)) + (p.decidedOn ? ' on ' + ui.num(Con.fmtDate(p.decidedOn)) : '') + '.' + (p.decisionNote ? ' Reason: ' + esc(p.decisionNote) : '');
  }
  ui.card = function (p) {
    var open = ui.isOpen(p), r = p.row == null ? null : Con.row(p.row), acts;
    if (!open) acts = '<button class="btn sm" type="button" data-act="undo">Undo</button>';
    else acts = (ui.needsRow(p)
      ? '<button class="btn sm" type="button" data-act="pick">Pick the row</button>'
      : '<button class="btn approve sm" type="button" data-act="accept">Accept</button>') + '<button class="btn danger sm" type="button" data-act="reject">Reject</button>';
    var edge = p.state === 'check' ? ' amber-edge' : p.state === 'unmatched' ? ' red-edge' : '';
    return '<article class="card intake-card' + edge + '" tabindex="0" role="group" data-pid="' + esc(p.id) + '"' + (open ? ' data-open="1"' : '') + ' aria-label="' + esc(p.id + ', ' + p.change) + '">' +
      '<div class="intake-head"><span class="id">' + esc(p.id) + '</span><span class="tag">' + esc(p.source) + '</span>' + (p.target ? '<span class="tag">' + esc(p.target) + '</span>' : '') +
      '<span class="tag">' + esc(KINDS[p.kind] || p.kind) + '</span>' + (p.by ? '<span class="tag">' + esc(p.by) + '</span>' : '') + '<span class="spacer"></span>' + Con.pill('proposal', p.state) + '</div>' +
      '<div class="intake-change">' + esc(p.change) + '</div>' +
      '<div class="intake-task">' + esc(Con.wsName(p.ws)) + ', ' + (p.row != null ? 'row ' + ui.num(p.row) + ': <b>' + esc(r ? r.task : 'not in the plan rows held here') + '</b>' : esc(ui.place(p))) + '</div>' +
      pctLine(p) + '<div class="quote">' + esc(p.quote) + '</div>' + notes(p) +
      '<div class="intake-foot"><span class="intake-meta">From ' + esc(p.from) + ', <span class="id">' + esc(p.ref) + '</span>' + (p.line ? ' line ' + ui.num(p.line) : '') + '. Matched by: ' + esc(p.match) + '.' +
      (open ? '' : '<br>' + decided(p)) + '</span>' + acts + '</div></article>';
  };
  ui.cards = function (list) { return '<div class="intake-list">' + list.map(ui.card).join('') + '</div>'; };

  /* ---------- source panel ---------- */
  ui.openSource = function (id) {
    var p = ui.find(id); if (!p) return;
    var h = '', title, sub;
    if (p.source === 'AGT-06') {
      var m = Con.state.meetings.filter(function (x) { return x.id === p.ref; })[0];
      title = m ? m.title : p.from; sub = m ? m.id + ', ' + Con.fmtDate(m.date) : p.ref;
      h += '<h4>Meeting notes</h4>' + (m ? m.lines.map(function (l) {
        return '<div class="intake-src-line' + (l.n === p.line ? ' on' : '') + '"><span class="num">' + esc(l.n) + '</span><span>' + esc(l.text) + '</span></div>';
      }).join('') + '<p class="intake-side muted">Notes kept in: ' + esc(m.notesSource) + '</p>' : '<p>The meeting is not held here.</p>');
    } else {
      var rp = Con.state.replies.filter(function (x) { return x.id === p.ref; })[0];
      title = 'Reply from ' + p.from; sub = rp ? rp.id + ', ' + Con.fmtDate(rp.received) : p.ref;
      if (rp) {
        var at = p.quote ? rp.text.indexOf(p.quote) : -1;
        h += '<h4>Whole reply</h4><p class="intake-src">' + (at < 0 ? esc(rp.text) : esc(rp.text.slice(0, at)) + '<mark>' + esc(p.quote) + '</mark>' + esc(rp.text.slice(at + p.quote.length))) + '</p>';
      } else h += '<p>The reply is not held here.</p>';
    }
    var r = p.row == null ? null : Con.row(p.row);
    h += '<div class="intake-side"><h4>Proposed change</h4><p><span class="id">' + esc(p.id) + '</span> ' + esc(p.change) + '</p><p>' + Con.pill('proposal', p.state) + '</p>' + notes(p) +
      '<h4>Plan row</h4>' + (r ? '<dl class="kv"><dt>Row</dt><dd class="num">' + esc(r.row) + '</dd><dt>Task</dt><dd>' + esc(r.task) + '</dd><dt>Workstream</dt><dd>' + esc(Con.wsName(r.ws)) + '</dd><dt>Owner</dt><dd>' + esc(r.owner || 'No owner') +
      '</dd><dt>Start</dt><dd class="num">' + esc(Con.fmtDate(r.start)) + '</dd><dt>End</dt><dd class="num">' + esc(Con.fmtDate(r.end)) + '</dd><dt>Complete</dt><dd class="num">' + esc(r.pct) + '%</dd></dl>'
        : '<p>' + (p.row != null ? 'Row ' + esc(p.row) + ' is not in the plan rows held here.' : 'Not tied to a plan row.') + '</p>') + '</div>';
    Con.openSide({ title: title, sub: sub, html: h });
    sideId = id;
  };

  /* ---------- decisions ---------- */
  /* record a decision on one or more proposals, and log the review once when the last open one is decided */
  ui.decide = function (ids, decision, note) {
    var before = Con.openCount();
    ids.forEach(function (id) { Con.decide(id, decision, note); });
    var meta = Con.state.meta;
    if (before > 0 && Con.openCount() === 0 && meta.reviewLogged !== meta.runDate) {
      meta.reviewLogged = meta.runDate;
      Con.logRun('AGT-05', 'ok', 'Review finished. ' + Con.proposals({ state: 'approved' }).length + ' accepted, ' + Con.proposals({ state: 'rejected' }).length + ' rejected.', 'Reviewed in the console');
      Con.toast('Every change has a decision. The review is in the run log.', 'green');
    }
  };
  /* redraw after a change, keep the scroll position and put focus on the next open card */
  function redraw(id, change) {
    var sc = document.getElementById('work-scroll'), top = sc.scrollTop;
    var ids = [].map.call(document.querySelectorAll('#view [data-pid]'), function (c) { return c.getAttribute('data-pid'); }), i = ids.indexOf(id);
    change(); Con.rerender(); sc.scrollTop = top;
    [id].concat(ids.slice(i + 1), ids.slice(0, Math.max(i, 0)).reverse()).some(function (x) {
      var c = document.querySelector('#view [data-pid="' + x + '"][data-open]');
      if (c) focusCard(c);
      return !!c;
    });
    if (sideId === id && !document.getElementById('side').hidden) ui.openSource(id);
  }
  function focusCard(c) { c.focus({ preventScroll: true }); if (c.scrollIntoView) c.scrollIntoView({ block: 'nearest' }); }

  /* Con.dialog has no close hook, so watch for the overlay to empty and give a cancelled card its focus back */
  function refocusOnClose(id) {
    var ov = document.getElementById('overlay');
    new MutationObserver(function (list, watch) {
      if (ov.firstChild) return;
      watch.disconnect();
      var c = document.querySelector('#view [data-pid="' + id + '"]');
      if (c && document.activeElement === document.body) c.focus({ preventScroll: true });
    }).observe(ov, { childList: true });
  }

  ui.act = function (what, id) {
    var p = ui.find(id); if (!p) return;
    if (what === 'accept') {
      if (!ui.isOpen(p)) return;
      if (ui.needsRow(p)) { ui.act('pick', id); return; }
      redraw(id, function () { ui.decide([id], 'approved'); });
      Con.toast(id + ' accepted. The plan has not changed.', 'green');
    } else if (what === 'undo') {
      if (ui.isOpen(p)) return;
      var entered = p.entered;
      redraw(id, function () { delete p.entered; Con.decide(id, p.was || 'pending'); });
      Con.toast(id + ' is back in the review queue.' + (entered ? ' It was ticked as entered by hand, so check the plan.' : ''), entered ? 'amber' : '');
    } else if (what === 'reject') {
      if (!ui.isOpen(p)) return;
      Con.dialog({
        title: 'Reject ' + id + '?', confirmLabel: 'Reject', confirmClass: 'danger',
        bodyHtml: '<p>' + esc(p.change) + '</p><div class="field"><label for="rv-why">Reason</label><textarea class="textarea" id="rv-why"></textarea><span class="hint">Optional. It is kept with the change.</span></div>',
        onConfirm: function (d) { var why = d.querySelector('#rv-why').value.trim(); redraw(id, function () { ui.decide([id], 'rejected', why); }); }
      });
      refocusOnClose(id);
    } else if (what === 'pick') pickRow(p);
  };
  function pickRow(p) {
    Con.dialog({
      title: 'Pick the row for ' + p.id, confirmLabel: 'Use this row',
      bodyHtml: '<div class="quote">' + esc(p.quote) + '</div>' +
        '<div class="field"><label for="rv-row">Plan row</label><select class="select" id="rv-row"><option value="">Choose a row</option>' + ui.rowOptions(Con.ws(p.ws) ? p.ws : '', p.row) + '</select></div>' +
        '<div class="field"><label for="rv-change">Change to make</label><input class="input" id="rv-change" value="' + esc(p.change === NO_CHANGE ? '' : p.change) + '" /><span class="hint">Say what should change, for example: Change complete from 5% to 20%. If no change is needed, cancel and reject the item.</span></div><span class="intake-err" data-err></span>',
      onConfirm: function (d) {
        var row = Con.row(Number(d.querySelector('#rv-row').value)), change = d.querySelector('#rv-change').value.trim();
        if (!row || !change) { d.querySelector('[data-err]').textContent = !row ? 'Choose a row first.' : 'Write the change to make.'; return false; }
        var m = /^Change complete to (\d+(?:\.\d+)?)%$/.exec(change);
        redraw(p.id, function () {
          p.row = row.row; p.ws = row.ws; p.match = 'Picked by a project manager'; p.state = 'pending'; p.reason = '';
          if (/^Change complete /.test(change)) p.kind = 'percent';
          p.change = m ? 'Change complete from ' + row.pct + '% to ' + m[1] + '%' : change;
          Con.save();
        });
        Con.toast(p.id + ' is now tied to row ' + row.row + ' and waits for review.', 'green');
      }
    });
    refocusOnClose(p.id);
  }

  /* ---------- wiring. el must be made fresh on each render, never the #view element itself ---------- */
  ui.setParams = function (viewId, changes) {
    var out = {}, cur = Con.params();
    Object.keys(cur).forEach(function (k) { if (k !== 'focus') out[k] = cur[k]; });
    Object.keys(changes).forEach(function (k) { if (changes[k]) out[k] = changes[k]; else delete out[k]; });
    Con.go(viewId, out);
  };
  ui.bind = function (el, viewId) {
    el.addEventListener('click', function (e) {
      var set = e.target.closest('[data-param]'), act = e.target.closest('[data-act]'), card = e.target.closest('[data-pid]'), c = {};
      if (set) { c[set.getAttribute('data-param')] = set.getAttribute('data-value'); ui.setParams(viewId, c); return; }
      if (act) { ui.act(act.getAttribute('data-act'), act.getAttribute('data-id') || (card && card.getAttribute('data-pid'))); return; }
      if (e.target.closest('a,button,input,select,textarea,label')) return;
      if (card && !String(window.getSelection ? window.getSelection() : '')) ui.openSource(card.getAttribute('data-pid'));
    });
    el.addEventListener('keydown', function (e) {
      var card = e.target;
      if (!card.hasAttribute || !card.hasAttribute('data-pid') || e.ctrlKey || e.altKey || e.metaKey) return;
      var k = e.key.toLowerCase(), id = card.getAttribute('data-pid'), step = k === 'j' || k === 'arrowdown' ? 1 : k === 'k' || k === 'arrowup' ? -1 : 0;
      if (step) {
        var all = [].slice.call(el.querySelectorAll('[data-pid]')), next = all[all.indexOf(card) + step];
        e.preventDefault(); if (next) focusCard(next);
      } else if (k === 'enter') { e.preventDefault(); ui.openSource(id); }
      else if ((k === 'a' || k === 'r') && !e.repeat) { e.preventDefault(); ui.act(k === 'a' ? 'accept' : 'reject', id); }
    });
    /* a link may name one card to land on: #review?focus=PU-009 */
    var f = Con.params().focus, key = viewId + f;
    if (!f) focusDone = '';
    else if (focusDone !== key) {
      focusDone = key;
      setTimeout(function () { var c = [].filter.call(el.querySelectorAll('[data-pid]'), function (x) { return x.getAttribute('data-pid') === f; })[0]; if (c) focusCard(c); }, 0);
    }
  };
  ui.tabs = function (items, current) {
    return '<div class="tabs" role="tablist">' + items.map(function (t) {
      return '<button type="button" role="tab" aria-selected="' + (t.id === current) + '" data-param="tab" data-value="' + esc(t.id) + '">' + esc(t.label) + '<span class="count">' + esc(t.count) + '</span></button>';
    }).join('') + '</div>';
  };
  ui.segmented = function (param, label, items, current) {
    return '<div class="segmented" role="radiogroup" aria-label="' + esc(label) + '">' + items.map(function (t) {
      return '<button type="button" role="radio" aria-checked="' + (t[0] === current) + '" data-param="' + esc(param) + '" data-value="' + esc(t[0]) + '">' + esc(t[1]) + '</button>';
    }).join('') + '</div>';
  };
  /* the bottom bar on the two agent screens */
  ui.sourceGate = function (agentId, what) {
    var n = Con.openCount(agentId), g;
    if (n) {
      g = Con.setGate({ tone: 'awaiting', title: ui.plural(n, 'proposed change is', 'proposed changes are') + ' waiting for review.', sub: 'Nothing here changes the plan or the IRAD log.', actionsHtml: '<button class="btn primary" type="button" data-x="queue">Go to the review queue</button>' });
    } else {
      g = Con.setGate({ tone: 'approved', title: 'No proposed changes from ' + what + ' are waiting for review.', sub: 'Accepted changes are listed in the review queue for a project manager to enter by hand.', actionsHtml: '<button class="btn" type="button" data-x="queue">Open the review queue</button>' });
    }
    g.querySelector('[data-x=queue]').onclick = function () { Con.go('review', { source: agentId }); };
  };

  /* ---------- the simple matcher ---------- */
  function sentences(text) {
    return text.replace(/([.!?])[ \t]+(?=\S)/g, function (all, mark, at, whole) { return /\bno$/i.test(whole.slice(0, at)) ? all : mark + '\n'; }).split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  /* row mentions in a sentence: [{rows:[12], at:0}]. "rows 12 and 13" counts as one mention of two rows */
  function mentions(s) {
    var out = [], m, re = /\brows\s*#?\s*(\d+(?!\d|\s*%)(?:\s*(?:,\s*and|,|and|&)\s*\d+(?!\d|\s*%|\s*percent))*)|\brow\s*(?:number|no\.?)?\s*#?\s*(\d+)(?!\d|\s*%)/gi;
    while ((m = re.exec(s))) out.push({ rows: (m[1] || m[2]).match(/\d+/g).map(Number), at: m.index });
    return out;
  }
  function negated(s, word) { return new RegExp('(?:\\b(?:not|no|never|without|cannot)\\b|n[\'\u2019]t\\b)[^,.;:]{0,25}\\b' + word, 'i').test(s); }
  /* what a piece of text says about a row: [{kind, to, stated, change, why:[...]}] */
  function findings(s) {
    var out = [], all = [], m, re = /(\d+(?:\.\d+)?)\s*(?:%|percent\b|per cent\b)/gi;
    while ((m = re.exec(s))) all.push(+m[1]);
    var ft = /from\s+(?:about\s+)?(\d+(?:\.\d+)?)\s*%?\s+to\s+(?:about\s+)?(\d+(?:\.\d+)?)\s*(?:%|percent\b|per cent\b)/i.exec(s);
    var word = /\b(?:complete|done)\b/i.test(s) && !negated(s, '(?:complete|done)\\b');
    if (all.length) {
      var f = { kind: 'percent', to: ft ? +ft[2] : all[0], stated: ft ? +ft[1] : null, why: [] };
      if (!ft && all.length > 1) f.why.push('The sentence gives more than one percentage.');
      if (f.to > 100) f.why.push('The figure is over 100%.');
      if (/(?:%|percent|per cent)\s*(?:is\s+)?(?:left|remaining|to go|sure|confident|certain)\b/i.test(s)) f.why.push('The figure may not be the percent complete.');
      out.push(f);
    } else if (word) {
      out.push({ kind: 'percent', to: 100, stated: null, why: /\b(?:almost|nearly|mostly|partly|half|will|should|would|when|once|until|by|if|before|after|apart from|except)\b|\bto be\b/i.test(s) ? ['The wording may mean the task is not finished yet.'] : [] });
    }
    if (/\bat risk\b/i.test(s) && !negated(s, 'at risk\\b')) out.push({ kind: 'risk', change: 'Mark the end date at risk', why: [] });
    if (/\b(?:blocked|blockers?)\b/i.test(s) && !negated(s, '(?:blocked|blockers?)\\b')) out.push({ kind: 'blocker', change: 'Record the blocker described in the reply', why: [] });
    return out;
  }
  /* pure: returns {items:[proposals without ids], quiet:[row numbers named with no change found]} */
  ui.matchReply = function (reply) {
    var items = [], quiet = [], seen = {}, anyRow = false, last = null;
    function base(row, ws, quote) { return { source: 'AGT-05', ref: reply.id, ws: ws, row: row, quote: quote, from: reply.from, by: 'Simple matcher' }; }
    function add(rowNo, s, f, extra) {
      var r = Con.row(rowNo), w = Con.ws(r.ws), p = base(r.row, r.ws, s), why = f.why.concat(extra);
      p.kind = f.kind;
      p.change = f.kind === 'percent' ? 'Change complete from ' + r.pct + '% to ' + f.to + '%' : f.change;
      if (f.kind === 'percent') {
        if (f.stated != null && f.stated !== r.pct) why.push('The reply starts from ' + f.stated + '%, but the plan holds ' + r.pct + '%.');
        if (f.to === r.pct) why.push('The plan already holds this figure.');
        else if (f.to < r.pct) why.push('The figure is lower than the plan holds.');
      }
      if (!w || w.members.indexOf(reply.from) < 0) why.push('The sender is not on the roster for this task\'s workstream.');
      p.match = 'Row number'; p.state = why.length ? 'check' : 'pending'; p.reason = why.join(' ');
      var key = r.row + '|' + p.change;
      if (!seen[key]) { seen[key] = true; items.push(p); }
    }
    sentences(reply.text).forEach(function (s) {
      var ms = mentions(s), total = ms.reduce(function (n, m) { return n + m.rows.length; }, 0);
      if (!ms.length) {
        if (last != null) findings(s).forEach(function (f) { add(last, s, f, ['This sentence names no row. It was read as being about row ' + last + ', named just before it.']); });
        return;
      }
      anyRow = true; last = null;
      ms.forEach(function (m, i) {
        var fs = findings(ms.length === 1 ? s : s.slice(m.at, ms[i + 1] ? ms[i + 1].at : s.length));
        m.rows.forEach(function (n) {
          if (!Con.row(n)) {
            var p = base(null, reply.ws, s), pc = fs.filter(function (f) { return f.kind === 'percent'; })[0];
            p.kind = pc ? 'percent' : 'status'; p.change = pc ? 'Change complete to ' + pc.to + '%' : fs[0] ? fs[0].change : NO_CHANGE;
            p.match = 'None'; p.state = 'unmatched'; p.reason = 'Row ' + n + ' is not in the plan rows held here.';
            items.push(p); return;
          }
          if (total === 1) last = n;
          if (!fs.length) quiet.push(n);
          fs.forEach(function (f) { add(n, s, f, total > 1 ? ['The sentence names more than one row.'] : []); });
        });
      });
    });
    if (!anyRow) {
      var p = base(null, reply.ws, reply.text), pc = findings(reply.text).filter(function (f) { return f.kind === 'percent'; })[0];
      p.kind = pc ? 'percent' : 'status'; p.change = pc ? 'Change complete to ' + pc.to + '%' : NO_CHANGE;
      p.match = 'None'; p.state = 'unmatched'; p.reason = 'The reply gives no row number.';
      items.push(p);
    }
    return { items: items, quiet: quiet.filter(function (n, i) { return quiet.indexOf(n) === i && !items.some(function (p) { return p.row === n; }); }) };
  };
  /* tasks in today's alert for the pilot workstreams that no reply has touched */
  ui.noReply = function () {
    var has = {}, out = [];
    Con.proposals({ source: 'AGT-05' }).forEach(function (p) { if (p.row != null) has[p.row] = true; });
    Con.engine.byWorkstream(null, true).forEach(function (w) {
      w.overdue.concat(w.inprogress).forEach(function (r) { if (!has[r.row]) out.push(r); });
    });
    return out;
  };

  /* ---------- the Replies screen ---------- */
  function addReply() {
    Con.dialog({
      title: 'Add a reply', confirmLabel: 'Add the reply',
      bodyHtml: '<div class="callout"><b>Simple matcher</b><span>When you save, a simple matcher in this console looks for row numbers, percentages and a few words. It is here for trying the flow. It is not the agent itself.</span></div>' +
        '<div class="field"><label for="in-from">Sender</label><select class="select" id="in-from"><option value="">Choose a person</option>' + Con.state.roster.map(function (r) { return '<option>' + esc(r.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="in-other">Or type another name</label><input class="input" id="in-other" /><span class="hint">Used instead of the list when filled in.</span></div>' +
        '<div class="field"><label for="in-text">Reply text</label><textarea class="textarea" id="in-text" rows="5"></textarea><span class="hint">For example: Row 14 is now at 60%. End date at risk.</span></div><span class="intake-err" data-err></span>',
      onConfirm: function (d) {
        var name = d.querySelector('#in-other').value.trim() || d.querySelector('#in-from').value, text = d.querySelector('#in-text').value.replace(/\r/g, '').trim();
        if (!name || !text) { d.querySelector('[data-err]').textContent = !name ? 'Choose or type a sender.' : 'Paste the reply text.'; return false; }
        var known = Con.state.roster.filter(function (r) { return r.name.toLowerCase() === name.toLowerCase(); })[0]; if (known) name = known.name;
        var w = Con.state.workstreams.filter(function (x) { return x.members.indexOf(name) >= 0; })[0];
        var reply = { id: ui.nextId('RP-', Con.state.replies, 2), from: name, ws: w ? w.id : '', received: Con.state.meta.runDate, text: text }, found = ui.matchReply(reply);
        Con.state.replies.push(reply);
        found.items.forEach(function (p) { p.id = ui.nextId('PU-', Con.state.proposals, 3); Con.state.proposals.push(p); });
        Con.save(); Con.rerender();
        Con.toast('Reply ' + reply.id + ' added. ' + ui.plural(found.items.length, 'item') + ' proposed.' + (found.quiet.length ? ' No change was found for row ' + found.quiet.join(', row ') + '.' : ''), found.items.length ? 'green' : 'amber');
      }
    });
  }
  function noReplyTable(rows) {
    if (!rows.length) return ui.empty('Every alerted task has a reply.', 'Each overdue or in progress task in the pilot workstreams has at least one proposed update.');
    var today = Con.state.meta.runDate;
    return '<p class="muted small">Overdue and in progress tasks in the pilot workstreams that no proposed update is tied to.</p><div class="table-wrap"><table class="table"><thead><tr><th class="num">Row</th><th>Task</th><th>Workstream</th><th>Owner</th><th>Due</th><th class="num">Complete</th><th class="num">Days late</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var late = r.end && r.end < today ? Con.daysBetween(r.end, today) : 0;
        return '<tr><td class="num">' + esc(r.row) + '</td><td>' + esc(r.task) + '</td><td>' + esc(Con.wsName(r.ws)) + '</td><td>' + esc(r.owner || 'No owner') + '</td><td class="num">' + esc(Con.fmtDate(r.end)) + '</td><td class="num">' + esc(r.pct) + '%</td><td class="num">' + (late ? '<span class="tag red">' + late + '</span>' : '0') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function replyList() {
    if (!Con.state.replies.length) return ui.empty('No replies are held here.', 'Add a reply to see how it turns into proposed updates.');
    return '<div class="intake-list">' + Con.state.replies.map(function (r) {
      var n = Con.proposals({ source: 'AGT-05' }).filter(function (p) { return p.ref === r.id; }).length;
      return '<div class="card intake-reply' + (n ? '' : ' amber-edge') + '"><div class="intake-head"><span class="id">' + esc(r.id) + '</span><b>' + esc(r.from) + '</b><span class="muted small">' + esc(Con.wsName(r.ws)) + ', ' + ui.num(Con.fmtDate(r.received)) + '</span><span class="spacer"></span>' + ui.sampleTag('replies', r.id) +
        '<span class="tag">' + ui.plural(n, 'item') + '</span></div><div class="quote">' + esc(r.text) + '</div>' +
        (n ? '' : '<div class="callout amber"><b>Nothing proposed</b><span>No change was found in this reply. Read it and check whether anything was missed.</span></div>') + '</div>';
    }).join('') + '</div>';
  }
  Con.view('intake', {
    title: 'Replies',
    render: function (root, params) {
      var agent = Con.agent('AGT-05'), route = (agent.settings || {}).replyRoute, notChosen = !route || /^not chosen$/i.test(route);
      var dec = Con.state.decisions.filter(function (d) { return d.id === 'DEC-02'; })[0], mine = Con.proposals({ source: 'AGT-05' }), silent = ui.noReply();
      function count(state) { return mine.filter(function (p) { return p.state === state; }).length; }
      var tabs = [{ id: 'pending', label: 'Proposed updates', count: count('pending') }, { id: 'check', label: 'Check first', count: count('check') }, { id: 'unmatched', label: 'Not matched', count: count('unmatched') },
        { id: 'noreply', label: 'No reply', count: silent.length }, { id: 'read', label: 'Replies read', count: Con.state.replies.length }];
      var focus = ui.find(params.focus), tab = params.tab || (focus && focus.source === 'AGT-05' ? focus.was || focus.state : '');
      if (!tabs.some(function (t) { return t.id === tab; })) tab = 'pending';
      if (params.focus) params.tab = tab; /* settle the tab on landing, so deciding the linked item does not switch tabs */
      var body;
      if (tab === 'noreply') body = noReplyTable(silent);
      else if (tab === 'read') body = replyList();
      else {
        var here = mine.filter(function (p) { return (ui.isOpen(p) ? p.state : p.was) === tab; }), open = here.filter(ui.isOpen), done = here.filter(function (p) { return !ui.isOpen(p); });
        body = (open.length ? ui.cards(open) : ui.empty('Nothing is waiting here.', 'New items appear when a reply is added.')) + (done.length ? '<div class="section-head"><h2>Already decided</h2><span class="num muted small">' + done.length + '</span></div>' + ui.cards(done) : '');
      }
      root.innerHTML = Con.pageHead({
        eyebrow: 'Step 3 \u00b7 ' + agent.id, title: 'Replies',
        lede: 'A person adds each reply here, because this console does not read an inbox. ' + (notChosen ? 'The route that replies will arrive by is not chosen yet.' : 'The route set for replies is: ' + route + '.'),
        actionsHtml: '<button class="btn" type="button" id="intake-add">Add a reply</button>'
      }) + '<div class="intake-page">' +
        (dec ? '<div class="callout' + (dec.state === 'open' ? ' amber' : '') + '"><b>Reply route</b><div class="intake-more"><span>' + esc(dec.question) + '</span>' + (dec.answer ? '<span class="muted">' + esc(dec.answer) + '</span>' : '') + '</div><button class="btn sm" type="button" id="intake-dec">Open ' + esc(dec.id) + '</button></div>' : '') +
        '<div class="stats">' + ui.stat(Con.state.replies.length, 'replies held') + ui.stat(count('pending'), 'updates proposed, waiting for review') + ui.stat(count('check'), 'to check first', count('check') ? 'amber' : '') +
        ui.stat(count('unmatched'), 'not matched', count('unmatched') ? 'red' : '') + ui.stat(silent.length, 'alerted tasks with no reply') + '</div>' +
        '<div class="section">' + ui.tabs(tabs, tab) + body + '</div></div>';
      ui.bind(root.querySelector('.intake-page'), 'intake');
      root.querySelector('#intake-add').onclick = addReply;
      if (dec) root.querySelector('#intake-dec').onclick = function () { Con.go('readiness', { tab: 'decisions', focus: dec.id }); };
      ui.sourceGate('AGT-05', 'replies');
    }
  });
})();
