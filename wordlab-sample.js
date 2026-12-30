// The sample class: dashboard.html?sample=1. A made-up class anyone can look around, signed in or
// not, before setting up their own. Every student here is invented. It swaps the database client
// for one that only knows this class, so nothing is read from or saved to a real account.
(function () {
  'use strict';
  if (!/[?&]sample=1(&|$)/.test(location.search)) return;

  var CLASS_ID = 'sample-class', SET_ID = 'sample-set';
  // name, level, how often they get things right, what they find hard, stretch, support, language
  var WHO = [
    ['Amara', 's3l', .92, null, true], ['Billy', 's3e', .78, null], ['Charlotte', 's3e', .88, null],
    ['Dinh', 's3e', .71, 'phoneme-splitter', false, false, 'vi'], ['Ella', 's3l', .85, null], ['Finn', 's2l', .58, 'breakdown-blitz', false, true],
    ['Grace', 's3e', .81, null], ['Harvey', 's3e', .66, 'meaning-mode'], ['Isla', 's3l', .94, null, true],
    ['Jarrah', 's3e', .76, 'homophone-hunter'], ['Kiran', 's3l', .83, null], ['Lily', 's2l', .62, 'syllable-splitter', false, true]
  ];
  var DONE = {
    'sound-sorter': ['Long A:ai', 'Long A:ay', 'Long A:a_e', 'Long E:ee', 'Long E:ea', 'Long I:igh', 'Long O:oa'],
    'phoneme-splitter': ['Starter:ship', 'Starter:bridge', 'Level Up:sprint', 'Level Up:thread', 'Challenge:strength'],
    'syllable-splitter': ['2 syllables:tiger', '2 syllables:butter', '3 syllables:remember', '3 syllables:computer', '4+ syllables:information'],
    'breakdown-blitz': ['unhappiness', 'playful', 'rework', 'fearless', 'discovery', 'priceless', 'promotion'],
    'meaning-mode': ['prefix:un', 'prefix:re', 'prefix:dis', 'prefix:pre', 'suffix:ful', 'suffix:less', 'suffix:ness'],
    'mission-mode': ['prefix:un', 'prefix:re', 'prefix:mis', 'suffix:ing', 'suffix:able', 'suffix:ion'],
    'root-lab': ['Starter:teacher', 'Starter:telescope', 'Level Up:transport'],
    'homophone-hunter': ["mode1:there/their/they're", 'mode1:to/too/two', 'mode2:hear/here'],
    'word-spectrum': ['synonym:happy', 'antonym:expand', 'spectrum:Temperature'],
    'speed-mode': ['play', 'act', 'port'],
    'word-study': ['transport', 'invisible']
  };
  var WORDS = ['replay', 'return', 'rebuild', 'rewrite', 'reheat', 'reconnect', 'recycle', 'refill'];

  // The same class every visit: a small repeatable number sequence instead of Math.random
  var seed = 7;
  function next() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  var assigned = [], checkIns = [];
  var students = WHO.map(function (w, i) {
    var id = 'sample-' + (i + 1), results = {}, stretch = {};
    Object.keys(DONE).forEach(function (act) {
      if (next() < .14) return;                     // nobody has played everything
      results[act] = {};
      DONE[act].forEach(function (cat) {
        if (next() < .22) return;
        var total = 3 + Math.floor(next() * 9), chance = w[2] - (w[3] === act ? .28 : 0) + (next() - .5) * .22;
        var correct = Math.max(0, Math.min(total, Math.round(total * chance)));
        results[act][cat] = { correct: correct, total: total, totalTime: total * (4000 + Math.floor(next() * 5000)) };
        if (w[4] && act === 'breakdown-blitz') stretch[act] = Object.assign(stretch[act] || {}, { [cat]: { correct: Math.round(total * .6), total: total, totalTime: total * 7000 } });
      });
    });
    var marks = WORDS.map(function (word) { var ok = next() < w[2]; return { word: word, typed: ok ? word : word.replace(/^re/, 'ree'), correct: ok }; });
    assigned.push({ id: 'a' + i, spelling_set_id: SET_ID, student_id: id, active: true, practice_mode: 'all', struggling_threshold: 50, assigned_at: new Date(Date.now() - 6 * 864e5).toISOString(), completed_at: null });
    checkIns.push({ id: 'c' + i, spelling_set_id: SET_ID, student_id: id, results: marks, score: marks.filter(function (m) { return m.correct; }).length, total: marks.length,
      session_started_at: new Date(Date.now() - 2 * 864e5).toISOString(), created_at: new Date(Date.now() - 2 * 864e5).toISOString() });
    return { id: id, name: w[0], student_code: '', extension_mode: !!w[4], extension_activities: [], support_mode: !!w[5], eald_language: w[6] || null,
      stage: w[1], stage_overrides: {}, focus_words: [], results: results, stretchResults: stretch, lastActive: Date.now() - Math.floor(next() * (i % 3 ? 5 : 90)) * 36e5 };
  });

  var TABLES = {
    classes: [{ id: CLASS_ID, name: 'Sample class', settings: {} }],
    students: students,
    class_spelling_sets: [{ id: SET_ID, class_id: CLASS_ID, name: 'Week 4: re- words', set_number: 1, stage_group: null, assessment_mode: 'student', assessment_started_at: null,
      priority: 'mixed', games: null, note: null, words: WORDS.map(function (w) { return { word: w }; }), created_at: new Date(Date.now() - 6 * 864e5).toISOString() }],
    spelling_set_assignments: assigned,
    spelling_check_in_results: checkIns,
    student_progress: [{ student_id: 'sample-1' }]
  };

  var NOT_SAVED = "This is a sample class, so changes aren't saved.";
  function toast() {
    var t = document.getElementById('sampleToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'sampleToast'; t.setAttribute('role', 'status');
      t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10001;background:#fff;color:#1e1b4b;padding:14px 22px;border-radius:12px;font:700 14px Lexend,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4);';
      document.body.appendChild(t);
    }
    t.textContent = NOT_SAVED; t.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(function () { t.hidden = true; }, 3500);
  }
  function query(table) {
    var one = false, write = false;
    var q = new Proxy(function () {}, {
      get: function (_, k) {
        if (k === 'then') return function (ok, no) {
          var rows = TABLES[table] || [];
          if (write) toast();
          return Promise.resolve(write ? { data: null, error: { message: NOT_SAVED } } : { data: one ? rows[0] || null : rows, error: null, count: rows.length }).then(ok, no);
        };
        if (k === 'single' || k === 'maybeSingle') return function () { one = true; return q; };
        if (k === 'insert' || k === 'update' || k === 'upsert' || k === 'delete') return function () { write = true; return q; };
        // Paging: everything is on the first page
        if (k === 'range') return function (from) { if (from > 0) table = ''; return q; };
        return function () { return q; };
      }
    });
    return q;
  }
  var client = {
    from: query,
    rpc: function (name) { return Promise.resolve(/^get_/.test(name) ? { data: null, error: null } : (toast(), { data: null, error: { message: NOT_SAVED } })); },
    auth: {
      getSession: function () { return Promise.resolve({ data: { session: { user: { id: 'sample', email: '' }, access_token: '' } }, error: null }); },
      getUser: function () { return Promise.resolve({ data: { user: { id: 'sample', email: '' } }, error: null }); },
      onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },
      signOut: function () { return Promise.resolve({ error: null }); }
    }
  };
  window.supabase.createClient = function () { return client; };

  var W = WordLabData;
  W.requireTeacherAuth = function () { return Promise.resolve({ id: 'sample', email: '' }); };
  W.getTeacherRecord = function () { return Promise.resolve(null); };
  W.isAiEnabled = function () { return Promise.resolve(false); };
  W.getClasses = function () { return Promise.resolve([{ id: CLASS_ID, name: 'Sample class', class_code: '', students: students }]); };
  W.getClass = function () { return Promise.resolve({ id: CLASS_ID, name: 'Sample class', created: Date.now(), students: students }); };
  W.getClassCrownEnabled = function () { return Promise.resolve(false); };
  W.saveClassSettings = function () { toast(); return Promise.reject(new Error(NOT_SAVED)); };

  document.documentElement.classList.add('sample-class');
  document.addEventListener('DOMContentLoaded', function () {
    var style = document.createElement('style');
    style.textContent = '.sample-class #logoutBtn,.sample-class #exportBtn,.sample-class .gd-pageHero-cta,.sample-class .gd-controlsBar-export,.sample-class header nav a:not([href="landing.html"]),.sample-class header nav button:not(#dashTourBtn),.sample-class #studentModeBtn{display:none!important}' +
      '#sampleBar{background:#312e81;color:#e0e7ff;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 20px;padding:10px 20px;font:600 14px Lexend,sans-serif;text-align:center}' +
      '#sampleBar a{background:#fff;color:#312e81;font-weight:800;text-decoration:none;border-radius:10px;min-height:44px;padding:0 18px;display:inline-flex;align-items:center}';
    document.head.appendChild(style);
    var bar = document.createElement('div');
    bar.id = 'sampleBar';
    bar.innerHTML = '<span>This is a sample class. The students are made up and nothing you change is saved.</span><a>Set up my own class</a>';
    // Someone already signed in goes to set-up, anyone else to sign-up
    var signedIn = Object.keys(localStorage).some(function (k) { return /^sb-.*-auth-token$/.test(k); });
    bar.querySelector('a').href = signedIn ? 'onboarding.html' : 'teacher-signup.html';
    document.querySelector('header').insertAdjacentElement('afterend', bar);
  });
})();
