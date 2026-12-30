// Word Labs: getting a class started. Used by onboarding, Class Setup, the teacher home page and
// the dashboard, so names, login cards and the checklist work the same everywhere.
// Stores nothing of its own: the checklist is worked out from the class each time.
(function (root) {
  'use strict';

  // Year level → the level a new class starts on (WLStage). A mixed class gets no level, which
  // shows every level's words until the teacher sets each student in the Levels window.
  var YEARS = [
    { id: 'y2', label: 'Year 2', stage: 's2e' },
    { id: 'y3', label: 'Year 3', stage: 's2e' },
    { id: 'y4', label: 'Year 4', stage: 's2l' },
    { id: 'y5', label: 'Year 5', stage: 's3e' },
    { id: 'y6', label: 'Year 6', stage: 's3l' },
    { id: 'mixed', label: 'Mixed or other', stage: null }
  ];
  function stageForYear(id) {
    var y = YEARS.filter(function (x) { return x.id === id; })[0];
    return y ? y.stage : null;
  }

  // ── Names ────────────────────────────────────────────────────
  function _splitRow(line, sep) {
    if (sep === '\t') return line.split('\t').map(function (c) { return c.trim(); });
    var out = [], cur = '', quoted = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === '"') { if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted; }
      else if (ch === ',' && !quoted) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }
  var FIRST = /^(preferred|given|first)([\s_]?(first|given))?[\s_]?names?$/i;
  var LAST = /^(last|family|sur)[\s_]?names?$/i;
  var PLAIN = /^(name|names|student|students|pupil|student[\s_]?names?|full[\s_]?name)$/i;

  // Typed lines, a pasted spreadsheet column (or several), or a CSV file. Returns one entry per
  // student, from the first name column when the list has one. Other columns are thrown away here,
  // so surnames, ID numbers and dates in a class list never leave the teacher's computer.
  function parseNames(text) {
    var lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (!lines.length) return [];
    var sep = lines.some(function (l) { return l.indexOf('\t') !== -1; }) ? '\t' : ',';
    var rows = lines.map(function (l) { return _splitRow(l, sep); });
    // One line of names separated by commas: Emma, Liam, Olivia
    if (rows.length === 1 && rows[0].length > 1) rows = rows[0].map(function (n) { return [n]; });
    var head = rows[0], col = -1, last = -1;
    head.forEach(function (h, i) {
      if (FIRST.test(h) && (col === -1 || /^preferred/i.test(h))) col = i;
      if (LAST.test(h)) last = i;
    });
    var hasHead = col !== -1 || last !== -1 || head.some(function (h) { return PLAIN.test(h); });
    if (hasHead) {
      if (col === -1) head.forEach(function (h, i) { if (col === -1 && PLAIN.test(h)) col = i; });
      if (col === -1) col = last === 0 ? 1 : 0;
      rows.shift();
    } else {
      // No headings: "Smith, Emma" is surname first when every row has exactly two columns
      col = sep === ',' && rows.length > 1 && rows.every(function (r) { return r.length === 2 && r[1]; }) ? 1 : 0;
    }
    return rows.map(function (r) {
      // A quoted "Smith, Emma" in one cell
      var v = (r[col] || '').replace(/^['"\s]+|['"\s]+$/g, '').replace(/\s+/g, ' ');
      var m = /^[^,]+,\s*(.+)$/.exec(v);
      return m ? m[1] : v;
    }).filter(function (n) { return n && /[^\d\s.\-]/.test(n); });
  }

  // "Emma Smith" looks like it has a surname. "Sam B" and "Student 4" don't.
  function looksLikeSurname(name) {
    if (/^student \d+$/i.test(name)) return false;
    var parts = name.split(' ');
    return parts.length > 1 && parts[parts.length - 1].replace(/\W/g, '').length > 2;
  }

  // First names only. Two Emmas become Emma S and Emma T, so each can find their own name.
  function firstNamesOnly(names) {
    var firsts = names.map(function (n) { return looksLikeSurname(n) ? n.split(' ')[0] : n; });
    var count = {};
    firsts.forEach(function (f) { var k = f.toLowerCase(); count[k] = (count[k] || 0) + 1; });
    return names.map(function (n, i) {
      if (count[firsts[i].toLowerCase()] < 2 || !looksLikeSurname(n)) return firsts[i];
      return firsts[i] + ' ' + n.split(' ').pop().charAt(0).toUpperCase();
    });
  }
  function duplicates(names) {
    var seen = {}, out = [];
    names.forEach(function (n) {
      var k = n.toLowerCase();
      if (seen[k] && out.indexOf(n) === -1) out.push(n);
      seen[k] = true;
    });
    return out;
  }
  // Cards for a class whose names aren't to hand yet: renamed later in Class Setup.
  function numberedNames(count) {
    var n = Math.max(1, Math.min(40, parseInt(count, 10) || 0)), out = [];
    for (var i = 1; i <= n; i++) out.push('Student ' + i);
    return out;
  }

  // ── Login cards and the board view ───────────────────────────
  function _esc(s) { return WordLabData.escapeHtml(s); }
  function classUrl(code) {
    return new URL('landing.html?class=' + encodeURIComponent(code), root.location.href).href;
  }
  function _loadQR() {
    if (root.QRCode) return Promise.resolve(true);
    return new Promise(function (done) {
      var s = document.createElement('script');
      s.src = 'vendor/qrcode.min.js';
      s.onload = function () { done(!!root.QRCode); };
      s.onerror = function () { done(false); };
      document.head.appendChild(s);
    });
  }
  // The code holds the web address and class code only, never a student's own login code.
  async function qrDataUrl(code, size) {
    if (!(await _loadQR())) return '';
    var box = document.createElement('div');
    new root.QRCode(box, { text: classUrl(code), width: size, height: size, colorDark: '#0d0b1a', colorLight: '#ffffff', correctLevel: root.QRCode.CorrectLevel.M });
    var canvas = box.querySelector('canvas');
    return canvas ? canvas.toDataURL('image/png') : '';
  }

  // The window has to open straight from the click: opened after a wait for the database, browsers
  // treat it as a pop-up and block it. `load` returns { school, name, code, students }.
  async function printCards(load) {
    var win = root.open('', '_blank');
    if (!win) { root.alert('Your browser blocked the login cards. Allow pop-ups for this site, then try again.'); return false; }
    win.document.write('<!doctype html><title>Login cards</title><p style="font-family:sans-serif;padding:24px;">Getting your login cards ready...</p>');
    try {
      var c = await load();
      if (!c.students.length) { win.close(); root.alert('Add some students first, then print their cards.'); return false; }
      var qr = c.code ? await qrDataUrl(c.code, 160) : '';
      var host = _esc(root.location.host), title = (c.school ? _esc(c.school) + ': ' : '') + _esc(c.name);
      var cards = c.students.map(function (s) {
        return '<div class="card"><div class="top"><div><div class="name">' + _esc(s.name) + '</div><div class="site">' + host + '</div></div>' +
          (qr ? '<img src="' + qr + '" alt="">' : '') + '</div><div class="codes"><div><div class="label">Class code</div><div class="code">' + _esc(c.code) +
          '</div></div><div><div class="label">Your code</div><div class="code mine">' + _esc(s.student_code || '') + '</div></div></div></div>';
      }).join('');
      win.document.open();
      win.document.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Login cards: ' + _esc(c.name) + '</title>' +
        '<link rel="stylesheet" href="' + new URL('fonts/lexend.css', root.location.href).href + '"><style>' +
        '@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font-family:Lexend,Arial,sans-serif;margin:0;color:#0f172a}' +
        '.head{text-align:center;padding:16px 16px 0;margin-bottom:6mm}.head h1{font-size:18px;color:#312e81;margin:0 0 4px}.head p{font-size:12px;color:#475569;margin:0}' +
        '.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:5mm;padding:0 4mm}' +
        '.card{border:1.5px dashed #a5b4fc;border-radius:10px;padding:10px 14px;break-inside:avoid}' +
        '.top{display:flex;justify-content:space-between;gap:10px;align-items:center;min-height:68px}.top img{width:64px;height:64px}' +
        '.name{font-size:19px;font-weight:800;color:#1e1b4b;overflow-wrap:anywhere}.site{font-size:11px;font-weight:600;color:#4338ca;margin-top:2px}' +
        '.codes{display:flex;gap:16px;margin-top:8px}.label{font-size:9px;font-weight:700;color:#475569}' +
        '.code{font-size:19px;font-weight:800;color:#0f172a;letter-spacing:.14em}.mine{color:#4338ca}' +
        '.bar{text-align:center;padding:20px}.bar button{padding:12px 32px;background:#4338ca;color:#fff;border:0;border-radius:10px;font:800 14px Lexend,sans-serif;cursor:pointer}' +
        '@media print{.bar{display:none}.head{padding-top:0}}</style></head><body><div class="bar"><button id="go">Print these cards</button></div>' +
        '<div class="head"><h1>' + title + '</h1><p>Cut along the dashed lines. ' + (qr ? 'On a tablet, scan the square to fill in the class code.' : '') + '</p></div>' +
        '<div class="grid">' + cards + '</div></body></html>');
      win.document.close();
      win.document.getElementById('go').addEventListener('click', function () { win.print(); });
      return true;
    } catch (e) {
      win.close();
      root.alert("Couldn't make the login cards. Please try again.");
      console.error('printCards failed', e);
      return false;
    }
  }

  // Full-screen "how to log in" for the classroom board.
  async function showBoard(name, code) {
    var last = document.activeElement;
    var old = document.getElementById('wlBoard'); if (old) old.remove();
    var el = document.createElement('div');
    el.id = 'wlBoard';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'How students log in');
    el.innerHTML = '<style>#wlBoard{position:fixed;inset:0;z-index:10000;background:#f8fafc;color:#0f172a;font-family:Lexend,sans-serif;overflow:auto;display:flex;flex-direction:column;padding:clamp(20px,4vw,56px)}' +
      '#wlBoard .bTop{display:flex;justify-content:space-between;gap:16px;align-items:center}#wlBoard h2{font-size:clamp(22px,3vw,40px);font-weight:800;margin:0;color:#312e81}' +
      '#wlBoard button{border:2px solid #c7d2fe;background:#fff;color:#312e81;border-radius:12px;padding:10px 20px;font:700 16px Lexend,sans-serif;min-height:44px;cursor:pointer}' +
      '#wlBoard .bMain{flex:1;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:clamp(24px,6vw,96px);padding:24px 0}' +
      '#wlBoard ol{list-style:none;margin:0;padding:0;display:grid;gap:clamp(18px,3.4vh,40px);font-size:clamp(18px,2.2vw,32px);font-weight:600;flex:0 1 auto}' +
      '#wlBoard strong{display:block;font-weight:800;color:#4338ca;font-size:1.5em;line-height:1.2;overflow-wrap:anywhere}#wlBoard .bCode{font-size:2.7em;letter-spacing:.12em}' +
      '#wlBoard figure{margin:0;text-align:center;font-size:clamp(14px,1.4vw,20px);font-weight:600;color:#334155}#wlBoard img{width:clamp(200px,30vh,340px);display:block;margin:0 auto 12px}</style>' +
      '<div class="bTop"><h2></h2><button type="button">Close</button></div><div class="bMain"><ol><li>Go to<strong class="bHost"></strong></li>' +
      '<li>Type our class code<strong class="bCode"></strong></li><li>Pick your name, then type the code on your card</li></ol><figure hidden><img alt="Square code that opens Word Labs with the class code filled in">Or scan this on a tablet</figure></div>';
    el.querySelector('h2').textContent = name;
    el.querySelector('.bHost').textContent = root.location.host + root.location.pathname.replace(/\/[^/]*$/, '');
    el.querySelector('.bCode').textContent = code;
    var btn = el.querySelector('button');
    function close() { document.removeEventListener('keydown', key); el.remove(); if (last && last.focus) last.focus(); }
    function key(e) { if (e.key === 'Escape') close(); if (e.key === 'Tab') { e.preventDefault(); btn.focus(); } }
    btn.addEventListener('click', close);
    document.addEventListener('keydown', key);
    document.body.appendChild(el);
    btn.focus();
    var qr = await qrDataUrl(code, 340);
    if (qr) { el.querySelector('img').src = qr; el.querySelector('figure').hidden = false; }
  }

  // Play as a student in this class, adding the teacher's own player the first time.
  async function playAsStudent(classId) {
    if (!(await WordLabData.getTeacherStudent(classId))) await WordLabData.createTeacherStudent(classId, 'Teacher');
    if (!(await WordLabData.enterStudentMode(classId))) throw new Error('Could not open the student view. Please try again.');
    root.location.href = 'landing.html';
  }

  // ── Checklist ────────────────────────────────────────────────
  // Where a class is up to. Real students only: the teacher's own player doesn't count.
  async function progress(cls) {
    var teacherIds = await WordLabData.getClassTeacherIds(cls.id);
    var ids = (cls.students || []).map(function (s) { return s.id; }).filter(function (id) { return teacherIds.indexOf(id) === -1; });
    var played = false;
    if (ids.length) {
      var r = await WordLabData._sb().from('student_progress').select('student_id').in('student_id', ids).limit(1);
      if (r.error) throw r.error;
      played = !!(r.data && r.data.length);
    }
    return { students: ids.length, played: played };
  }

  // Shows what's left between making a class and the first student playing, then gets out of the way.
  async function renderChecklist(el, classes) {
    if (!el) return;
    el.style.display = 'none';
    var states = await Promise.all(classes.map(progress));
    if (!classes.length || states.some(function (s) { return s.played; })) return;
    var at = 0;
    states.forEach(function (s, i) { if (s.students && !states[at].students) at = i; });
    var cls = classes[at], st = states[at];
    var steps = [
      { done: true, text: 'Make your class' },
      { done: st.students > 0, text: st.students ? st.students + (st.students === 1 ? ' student' : ' students') + ' added' : 'Add your students' },
      { done: false, text: 'Students log in and play their first round' }
    ];
    el.innerHTML = '<style>.wlCheck{background:#1e293b;border:1px solid rgba(165,180,252,.35);border-radius:18px;padding:22px 26px;display:flex;flex-wrap:wrap;gap:18px 32px;align-items:center;justify-content:space-between;color:#e2e8f0;font-family:Lexend,sans-serif}' +
      '.wlCheck h2{font-size:20px;font-weight:800;color:#fff;margin:0 0 12px}.wlCheck ol{list-style:none;margin:0;padding:0;display:grid;gap:9px;font-size:14px;font-weight:600}' +
      '.wlCheck li{display:flex;gap:10px;align-items:center}.wlCheck li i{width:22px;height:22px;border-radius:50%;border:2px solid #818cf8;flex:0 0 auto;display:grid;place-items:center;font:800 12px Lexend,sans-serif;color:#0f172a}' +
      '.wlCheck li.done{color:#a7b4c8}.wlCheck li.done i{background:#4ade80;border-color:#4ade80}.wlCheck .acts{display:flex;flex-wrap:wrap;gap:10px}' +
      '.wlCheck .acts>*{display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border-radius:12px;font:700 14px Lexend,sans-serif;text-decoration:none;cursor:pointer;background:transparent;border:1.5px solid rgba(165,180,252,.45);color:#e0e7ff}' +
      '.wlCheck .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.wlCheck .acts>.main{background:#4f46e5;border-color:#4f46e5;color:#fff}</style><section class="wlCheck" aria-label="Getting started"><div><h2></h2><ol>' +
      steps.map(function (s) { return '<li class="' + (s.done ? 'done' : '') + '"><i aria-hidden="true">' + (s.done ? '✓' : '') + '</i><span>' + _esc(s.text) + (s.done ? '<span class="sr-only"> (done)</span>' : '') + '</span></li>'; }).join('') +
      '</ol></div><div class="acts"></div></section>';
    el.querySelector('h2').textContent = st.students ? cls.name + ' is ready to play' : 'Next: add students to ' + cls.name;
    var acts = el.querySelector('.acts');
    function add(text, main, run) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = text; if (main) b.className = 'main';
      b.addEventListener('click', run); acts.appendChild(b);
    }
    if (st.students) {
      add('Show login steps on the board', true, function () { showBoard(cls.name, cls.class_code); });
      add('Print login cards', false, function () { printCards(function () { return Promise.resolve({ name: cls.name, code: cls.class_code, students: cls.students }); }); });
    } else {
      add('Add students', true, function () { root.location.href = 'onboarding.html'; });
      add('See it as a student', false, function () { playAsStudent(cls.id).catch(function (e) { root.alert(e.message || e); }); });
    }
    el.style.display = '';
  }

  // Asking to join a school (school_join_requests.sql): colleagues who asked, or this teacher's own
  // request. Nothing shows when there is neither. Returns the status for the page to use.
  async function renderJoin(el) {
    var r = await WordLabData._sb().rpc('school_join_status');
    var s = !r.error && r.data;
    if (!el || !s) return null;
    el.textContent = '';
    function node(tag, css, text) { var n = document.createElement(tag); n.style.cssText = css; if (text) n.textContent = text; return n; }
    function box() {
      var b = node('div', 'background:#1e293b;border:1px solid rgba(165,180,252,.35);border-radius:14px;padding:16px 20px;margin-bottom:12px;display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center;justify-content:space-between;color:#e2e8f0;font-family:Lexend,sans-serif;font-size:14px;line-height:1.5');
      el.appendChild(b); return b;
    }
    var P = 'margin:0;flex:1 1 260px;min-width:0;overflow-wrap:anywhere';
    if (s.mine) box().appendChild(node('p', P, s.mine.status === 'pending'
      ? "You've asked to join " + s.mine.school_name + ". You don't need to wait: set up your classes now and they'll move across when a colleague says yes."
      : 'Your request to join ' + s.mine.school_name + " wasn't accepted. Your classes and students are still here and work as normal. If that seems wrong, talk to your colleague or email nick@wordlabs.app."));
    (s.requests || []).forEach(function (q) {
      var b = box(), msg = node('p', P), who = node('strong', 'color:#fff', q.email || 'A teacher');
      msg.setAttribute('role', 'status');
      msg.append(who, " has asked to join your school. Only say yes if you know them. They won't see any of your classes unless you add them to one.");
      var acts = node('div', 'display:flex;gap:10px;flex-wrap:wrap');
      [['Let them join', true], ['No', false]].forEach(function (o) {
        var btn = node('button', 'min-height:44px;padding:0 20px;border-radius:12px;font:700 14px Lexend,sans-serif;cursor:pointer;color:#fff;border:1.5px solid ' + (o[1] ? '#4f46e5;background:#4f46e5' : 'rgba(165,180,252,.45);background:transparent'), o[0]);
        btn.type = 'button';
        btn.setAttribute('aria-label', o[0] + ': ' + (q.email || 'this teacher'));
        btn.addEventListener('click', async function () {
          acts.querySelectorAll('button').forEach(function (x) { x.disabled = true; });
          var a = await WordLabData._sb().rpc('answer_school_join', { p_id: q.id, p_accept: o[1] });
          var d = !a.error && a.data;
          if (d && d.ok) { acts.remove(); msg.textContent = d.joined ? (q.email || 'They') + ' has joined your school. To share a class, add them in Class Setup under Teachers on this class.' : 'Request turned down.'; return; }
          msg.textContent = d && d.error === 'needs_support' ? 'This account has its own subscription, so it needs to be joined by hand. Email nick@wordlabs.app.'
            : d && d.error === 'not_found' ? 'This request has already been answered.' : "That didn't work. Refresh the page and try again.";
          acts.remove();
        });
        acts.appendChild(btn);
      });
      b.append(msg, acts);
    });
    el.style.display = el.children.length ? '' : 'none';
    return s;
  }

  var api = {
    YEARS: YEARS, stageForYear: stageForYear, parseNames: parseNames, looksLikeSurname: looksLikeSurname,
    firstNamesOnly: firstNamesOnly, duplicates: duplicates, numberedNames: numberedNames,
    printCards: printCards, showBoard: showBoard, playAsStudent: playAsStudent, renderChecklist: renderChecklist, renderJoin: renderJoin
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WLSetup = api;
})(typeof window !== 'undefined' ? window : globalThis);
