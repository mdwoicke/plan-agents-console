/* Screen: guides. The user guide and documents for each agent. See src/CONTRACT.md. */
(function () {
  var esc = Con.esc;
  var refocus = null;

  function store() { return Con.seed.guides || { items: [] }; }
  function items() { return store().items || []; }

  /* A link to a file works only when the console is opened from its project folder or with npm start. */
  function href(it, file) {
    var g = store(), base = location.protocol === 'file:' ? (it.fileBase || g.fileBase) : (/^https?:$/.test(location.protocol) ? (it.httpBase || g.httpBase) : null);
    if (!base || !/\.[a-z0-9]+$/i.test(file)) return null;
    return base + it.folder + '/' + file.split('/').map(encodeURIComponent).join('/');
  }
  Con.guideFor = function (id) { return items().filter(function (x) { return x.id === id; })[0] || null; };
  Con.guideDocsHtml = function (id) {
    var it = Con.guideFor(id);
    if (!it) return '<p class="small muted">No documents are listed for this agent.</p>';
    var linked = false;
    var rows = it.files.map(function (f) {
      var h = href(it, f.file);
      if (h) linked = true;
      return '<tr><td>' + (h ? '<a class="mono small" href="' + esc(h) + '" target="_blank" rel="noopener">' + esc(f.file) + '</a>' : '<span class="mono small">' + esc(f.file) + '</span>') + '</td><td>' + esc(f.what) + '</td></tr>';
    }).join('');
    return '<div class="table-wrap"><table class="table"><thead><tr><th>File</th><th>What it is for</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + (it.note ? '<p class="small muted">' + esc(it.note) + '</p>' : '') +
      '<p class="xsmall muted">Files are in the <span class="mono">' + esc(it.folder) + '</span> folder of the ' + esc(store().where || 'project') + '. ' +
      (linked ? 'A link opens the file in a new tab.' : 'The links work when this page is opened from its project folder.') + '</p>';
  };

  function ul(list) { return list && list.length ? '<ul class="guides-ul">' + list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : ''; }
  function table(heads, rows) {
    if (!rows.length) return '';
    return '<div class="table-wrap"><table class="table guides-table"><thead><tr>' + heads.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td>' + (i === 0 ? '<b>' + esc(c) + '</b>' : (c && c.html ? c.html : esc(c))) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  var typeN = 0, typeText = {};
  function typed(text) {
    if (!text) return '';
    var k = 't' + (typeN++); typeText[k] = text;
    return '<div class="guides-type"><span class="eyebrow">Type this</span><pre>' + esc(text) + '</pre><button class="btn sm ghost" type="button" data-copy="' + k + '">Copy</button></div>';
  }
  function card(n, title, body) {
    return '<section class="card" id="guides-s' + n + '"><div class="card-head"><span class="num muted">' + n + '</span><h3>' + esc(title) + '</h3></div><div class="card-body stack">' + body + '</div></section>';
  }

  function sections(it) {
    var g = it.guide, out = [];
    function add(title, body) { if (body) out.push({ title: title, body: body }); }
    add('What it does', g.summary.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
      '<div class="guides-two"><div><h4>Use it when</h4>' + ul(g.useWhen) + '</div><div><h4>It is not for</h4>' + ul(g.notFor) + '</div></div>');
    add('Before you start', table(['You need', 'Detail'], g.before.map(function (b) { return [b.need, b.detail]; })));
    add('What to give it', table(['Document', 'What it is used for', 'File types', 'Needed', 'Tips'], g.inputs.map(function (i) {
      return [i.name, i.what, i.formats, { html: '<span class="tag' + (/^req/i.test(i.required) ? ' teal' : '') + '">' + esc(i.required) + '</span>' }, i.tips || ''];
    })));
    add('How to run it, step by step', '<ol class="guides-steps">' + g.steps.map(function (s) {
      return '<li><b>' + esc(s.title) + '</b><p>' + esc(s.detail) + '</p>' + typed(s.type) + '</li>';
    }).join('') + '</ol>');
    add('What you get back', g.outputs.map(function (o) {
      return '<div class="guides-out"><div class="row"><span class="mono guides-file">' + esc(o.file) + '</span><span class="spacer"></span><span class="tag">' + esc(o.format) + '</span></div><p class="small">' + esc(o.purpose) + '</p>' +
        table(['Part', 'What it shows'], (o.parts || []).map(function (p) { return [p.name, p.shows]; })) + '</div>';
    }).join(''));
    add('How to read and review the output', table(['Step', 'What to do'], g.reading.map(function (r) { return [r.title, r.detail]; })));
    add('The rules it follows', table(['Rule', 'What the agent does'], g.rules.map(function (r) { return [r.rule, r.detail]; })));
    add('Examples', g.examples.map(function (x) {
      return '<div class="guides-out"><p><b>' + esc(x.situation) + '</b></p>' + typed(x.type) + '<p class="small">' + esc(x.result) + '</p></div>';
    }).join('') + (g.options && g.options.length ? '<h4>Options you can ask for</h4>' + g.options.map(function (o) {
      return '<div class="guides-out"><p><b>' + esc(o.name) + '.</b> ' + esc(o.detail) + '</p>' + typed(o.type) + '</div>';
    }).join('') : ''));
    add('If something goes wrong', table(['What you see', 'Likely reason', 'What to do'], g.trouble.map(function (t) { return [t.problem, t.cause, t.fix]; })));
    add('Limits to know about', ul(g.limits));
    add('Review checklist', '<ul class="guides-check">' + g.checklist.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' +
      (g.afterwards && g.afterwards.length ? '<h4>What happens next</h4>' + ul(g.afterwards) : ''));
    add('Documents and words used', Con.guideDocsHtml(it.id) + (g.glossary && g.glossary.length ? '<h4>Words used in the output</h4>' +
      table(['Word', 'Meaning'], g.glossary.map(function (x) { return [x.term, x.meaning]; })) : ''));
    return out;
  }

  Con.view('guides', {
    title: 'User guides',
    render: function (root, params) {
      var list = items();
      if (!list.length) { root.innerHTML = Con.pageHead({ eyebrow: 'Administer', title: 'User guides', lede: 'No user guides are held in this console.' }); return; }
      var it = Con.guideFor(params.id) || list[0], g = it.guide;
      typeN = 0; typeText = {};
      var secs = sections(it);
      var pick = list.map(function (x) {
        return '<button type="button" class="agents-pick" id="guides-pick-' + esc(x.id) + '" data-pick="' + esc(x.id) + '"' + (x.id === it.id ? ' aria-current="true"' : '') + '><span class="id">' + esc(x.id) + '</span><b>' + esc(x.guide.name) + '</b><span class="xsmall muted">' + secs.length + ' parts</span></button>';
      }).join('');
      var pdf = it.files.filter(function (f) { return /user-guide\.pdf$/.test(f.file); })[0], pdfHref = pdf && href(it, pdf.file);
      var head = '<section class="card card-pad stack"><div class="row"><span class="id">' + esc(it.id) + '</span><h2>' + esc(g.name) + '</h2><span class="spacer"></span>' +
        (pdfHref ? '<a class="btn sm" href="' + esc(pdfHref) + '" target="_blank" rel="noopener">Open the PDF</a>' : '') +
        (Con.agent(it.id) ? '<a class="btn sm" href="#agents?id=' + esc(encodeURIComponent(it.id)) + '">Open its set-up</a>' : '') + '</div>' +
        '<p>' + esc(g.tagline) + '</p><p class="small muted">For: ' + esc(g.audience) + '</p>' +
        '<div class="guides-toc">' + secs.map(function (s, i) { return '<button class="btn sm ghost" type="button" data-jump="' + (i + 1) + '"><span class="num muted">' + (i + 1) + '</span> ' + esc(s.title) + '</button>'; }).join('') + '</div></section>';
      root.innerHTML = Con.pageHead({
        eyebrow: 'Administer', title: 'User guides',
        lede: 'How to use each agent: what to give it, how to run it, how to read what comes back and what to do when something goes wrong.'
      }) +
        '<div class="callout"><b class="agents-nowrap">Written from the kits</b><span>Each guide was written from the agent\'s own files and sample output. The steps have not been checked against the agent running in Copilot, so correct a guide where the agent behaves differently.</span></div>' +
        '<div class="agents-layout guides-layout"><nav class="agents-list" aria-label="Choose a guide">' + pick + '</nav><div class="agents-detail stack">' + head +
        secs.map(function (s, i) { return card(i + 1, s.title, s.body); }).join('') + '</div></div>';

      function each(sel, fn) { Array.prototype.forEach.call(root.querySelectorAll(sel), fn); }
      each('[data-pick]', function (b) { b.addEventListener('click', function () { refocus = b.id; Con.go('guides', { id: b.getAttribute('data-pick') }); }); });
      each('[data-jump]', function (b) { b.addEventListener('click', function () { var el = root.querySelector('#guides-s' + b.getAttribute('data-jump')); if (el) el.scrollIntoView({ block: 'start' }); }); });
      each('[data-copy]', function (b) { b.addEventListener('click', function () { Con.copy(typeText[b.getAttribute('data-copy')]); }); });
      if (refocus) { var f = root.querySelector('#' + refocus); if (f) f.focus(); refocus = null; }
    }
  });
})();
