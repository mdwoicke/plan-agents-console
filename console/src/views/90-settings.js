/* Data and settings: run date, names, backup and restore, appearance. */
(function () {
  'use strict';
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  /* throws a plain sentence when the text is not a full console backup */
  function check(text) {
    var s;
    try { s = JSON.parse(text); } catch (e) { throw new Error('This file could not be read. Choose a backup downloaded from this console.'); }
    var lists = ['agents', 'workstreams', 'roster', 'pmTeam', 'planEditors', 'replies', 'meetings', 'proposals', 'capabilities', 'decisions', 'dependencies', 'milestones', 'runs'];
    var ok = s && s.meta && s.meta.runDate && s.states && s.alerts && s.plan && Array.isArray(s.plan.rows) && lists.every(function (k) { return Array.isArray(s[k]); });
    if (!ok) throw new Error('This file is not a complete console backup, so nothing was changed.');
    return s;
  }
  function syncTheme() {
    Array.prototype.forEach.call(document.querySelectorAll('.settings-theme button'), function (b) {
      b.setAttribute('aria-checked', String(b.getAttribute('data-theme-pick') === document.documentElement.dataset.theme));
    });
  }
  /* bound once: keeps the choice here right when the top bar button is used */
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#theme-toggle')) syncTheme(); });

  Con.view('settings', {
    title: 'Data and settings',
    render: function (root) {
      var S = Con.state, M = S.meta, box = document.createElement('div');
      root.appendChild(box);
      function stat(v, l) { return '<div class="stat"><span class="v">' + v + '</span><span class="l">' + l + '</span></div>'; }
      function card(title, body) { return '<section class="card"><div class="card-head"><h3>' + title + '</h3></div><div class="card-body stack">' + body + '</div></section>'; }

      box.innerHTML = Con.pageHead({ eyebrow: 'Administer', title: 'Data and settings', lede: 'What this console holds, where it is kept and how to back it up.' }) +
        '<div class="settings-stack">' +
        card('What this console is, and is not',
          '<p class="settings-text">This is a local console for the three project plan agents. It holds each agent\'s set-up and rules, applies the two alert rules to the plan rows it holds, holds the review queue of proposed plan changes, and tracks capabilities, decisions, dependencies and runs.</p>' +
          '<p class="settings-text">It does not start, schedule or configure the agents in Copilot. It does not send email, post to Teams or change the plan.</p>' +
          '<div class="callout"><b class="settings-nowrap">Kept in this browser only</b><span>Everything you change is stored in this browser on this computer. Nobody else sees it, and clearing the browser data removes it. Download a backup to keep a copy or to move it.</span></div>' +
          '<p class="small muted">' + Con.esc(M.sampleNote) + '</p>') +
        '<section class="section"><div class="section-head"><h2>What is held</h2></div><div class="stats">' +
        stat(S.plan.rows.length, 'plan rows') + stat(S.replies.length, 'replies') + stat(S.meetings.length, 'meetings') + stat(S.proposals.length, 'proposals') + stat(S.runs.length, 'runs') + stat(S.capabilities.length, 'capabilities') + stat(S.decisions.length, 'decisions') + '</div></section>' +
        '<div class="grid2 settings-cards">' +
        card('Run date and names',
          '<div class="field"><label for="settings-date">Run date</label><div class="row"><input class="input settings-date" type="date" id="settings-date" value="' + Con.esc(M.runDate) + '" /><button class="btn" type="button" id="settings-today">Use today</button></div><span class="hint">The date used to work out which tasks are overdue and which are in progress. The sample tasks were written for ' + Con.esc(Con.fmtDate(Con.seed.meta.runDate)) + '.</span></div>' +
          '<div class="field"><label for="settings-programme">Programme name</label><input class="input" id="settings-programme" value="' + Con.esc(M.programme) + '" /></div>' +
          '<div class="field"><label for="settings-scope">Scope</label><input class="input" id="settings-scope" value="' + Con.esc(M.scope) + '" /><span class="hint">Both are shown in the bar at the top of every screen.</span></div>') +
        card('Appearance',
          '<div class="row"><div class="segmented settings-theme" role="radiogroup" aria-label="Appearance"><button type="button" role="radio" data-theme-pick="dark">Dark</button><button type="button" role="radio" data-theme-pick="light">Light</button></div></div><p class="small muted">The choice is remembered in this browser. It is not part of a backup.</p>') +
        '</div>' +
        card('Backup, restore and reset',
          '<div class="settings-act"><div><b>Download a backup</b><p class="small muted">Saves everything the console holds as one file.</p></div><button class="btn" type="button" id="settings-backup">Download a backup</button></div>' +
          '<div class="settings-act"><div><label for="settings-file"><b>Restore from a backup</b></label><p class="small muted">Replaces everything held here with the contents of the file. You are asked before anything is replaced.</p></div><input type="file" id="settings-file" class="small" accept=".json,application/json" /></div>' +
          '<div id="settings-error" role="alert"></div>' +
          '<div class="settings-act"><div><b>Reset to the sample data</b><p class="small muted">Removes every change made in this browser and starts again.</p></div><button class="btn danger" type="button" id="settings-reset">Reset to the sample data</button></div>') +
        '</div>';
      syncTheme();

      function el(id) { return box.querySelector('#' + id); }
      function setDate(v) {
        M.runDate = v; el('settings-date').value = v;
        Con.save(); Con.toast('Run date set to ' + Con.fmtDate(v) + '.', 'green');
      }
      /* fields save without a redraw, so a click that ends typing in a field still lands */
      el('settings-date').addEventListener('change', function () {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(this.value)) { this.value = M.runDate; Con.toast('Please choose a full date. The run date was not changed.', 'red'); return; }
        setDate(this.value);
      });
      el('settings-today').addEventListener('click', function () { setDate(today()); });
      [['settings-programme', 'programme', 'Programme name'], ['settings-scope', 'scope', 'Scope']].forEach(function (f) {
        el(f[0]).addEventListener('change', function () {
          var v = this.value.trim();
          if (!v) { this.value = M[f[1]]; Con.toast(f[2] + ' cannot be empty. It was not changed.', 'red'); return; }
          M[f[1]] = v; Con.save(); Con.toast(f[2] + ' saved.', 'green');
        });
      });
      el('settings-backup').addEventListener('click', function () {
        Con.download('agent-console-backup-' + M.runDate + '.json', Con.exportJson(), 'application/json');
        Con.toast('Backup prepared for download.', 'green');
      });
      function showError(msg) {
        el('settings-error').innerHTML = msg ? '<div class="callout red"><b class="settings-nowrap">The backup was not restored</b><span>' + Con.esc(msg) + '</span></div>' : '';
      }
      el('settings-file').addEventListener('change', function () {
        var input = this, file = input.files[0]; if (!file) return;
        showError('');
        var rd = new FileReader();
        rd.onerror = function () { input.value = ''; showError('The file could not be opened.'); };
        rd.onload = function () {
          input.value = '';
          var text = String(rd.result), s;
          try { s = check(text); } catch (e) { showError(e.message); return; }
          if (!document.body.contains(box)) return; /* the person has moved to another screen */
          Con.dialog({
            title: 'Restore this backup?', confirmLabel: 'Replace and restore', confirmClass: 'danger',
            bodyHtml: '<p><b>' + Con.esc(file.name) + '</b> has a run date of ' + Con.esc(Con.fmtDate(s.meta.runDate)) + ' and holds ' + s.plan.rows.length + ' plan rows, ' + s.proposals.length + ' proposals and ' + s.runs.length + ' runs.</p><p>Everything held in this browser now will be replaced. This cannot be undone unless you have a backup.</p>',
            onConfirm: function () {
              try { Con.importJson(text); Con.toast('Backup restored.', 'green'); } catch (e) { showError(e.message); }
            }
          });
        };
        rd.readAsText(file);
      });
      el('settings-reset').addEventListener('click', function () {
        Con.dialog({
          title: 'Reset to the sample data?', confirmLabel: 'Reset the console', confirmClass: 'danger',
          bodyHtml: '<p>Every change made in this browser will be removed, including reviewed proposals, recorded runs and set-up changes. This cannot be undone unless you have a backup.</p>',
          onConfirm: function () { Con.reset(); Con.toast('The sample data is back.', 'green'); }
        });
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-theme-pick]'), function (b) {
        b.addEventListener('click', function () {
          var t = b.getAttribute('data-theme-pick');
          document.documentElement.dataset.theme = t;
          try { localStorage.setItem('agentconsole.theme', t); } catch (e) {}
          syncTheme();
        });
      });
    }
  });
})();
