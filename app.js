(function () {
  'use strict';
  const TESTS = window.TESTS;
  const T = {}; TESTS.forEach(t => { T[t.id] = t; t.byN = {}; t.items.forEach(q => { t.byN[q.n] = q; }); });
  const SET = 30;
  // Theory: questions with written answers (theory.js), studied as a cheat sheet and as flash cards.
  const THEORY = window.THEORY || [];
  const TH = {}; THEORY.forEach(t => { TH[t.id] = t; });
  const TK = window.TVMS_TICKETS || null;

  // ---------- storage: per question right/wrong counts and last result ----------
  const KEY = 'zubrim-tests-v1';
  let S; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));
  const TS = id => (S[id] = S[id] || { q: {}, best: {} });
  const qs = (id, n) => { const s = TS(id); return (s.q[n] = s.q[n] || { ok: 0, bad: 0, last: null }); };
  const known = id => (S['th:' + id] = S['th:' + id] || {});
  const knownCount = t => t.items.filter(q => known(t.id)[q.n] === true).length;
  const learned = (id, n) => { const s = TS(id).q[n]; return !!s && s.last === true && s.ok >= 2; };

  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Reliability mark shown right after a question whose answer key is not confirmed.
  const riskHTML = q => q.risk === 'red' ? ' <span class="risk red">ненадёжный ответ</span>' : q.risk === 'yellow' ? ' <span class="risk yellow">спорный ответ</span>' : '';
  // A disputed question: the main answer, the options that could also be right, and those the exam system did not accept.
  const KIND = { ok: ['✓', 'основной ответ'], maybe: ['?', 'тоже может быть верным'], bad: ['✗', 'Platonus не засчитал'] };
  const altsHTML = (q, show, cls = '') => [[q.answer, 'ok', q.why || '']].concat(q.alts).map(([k, kind, why]) =>
    '<div class="ans alt ' + kind + cls + '"><span class="alt-tag">' + KIND[kind][0] + ' ' + KIND[kind][1] + '</span><span class="alt-text">' + show(q.options[k]) + '</span>' + (why ? '<span class="alt-why">' + esc(why) + '</span>' : '') + '</div>').join('');
  let keyHandler = null;
  const setKeys = fn => { if (keyHandler) document.removeEventListener('keydown', keyHandler); keyHandler = fn; if (fn) document.addEventListener('keydown', fn); };

  function setNav(t) {
    $('#tname').textContent = t ? ' · ' + t.short : '';
    $('#back').hidden = !t;
  }

  // ---------- home ----------
  function home() {
    setNav(null); setKeys(null);
    app.innerHTML = '<a class="card search-card" href="#/search"><b>🔎 Шпаргалка: поиск по всем вопросам</b><span class="small muted">набери слово из вопроса или ответа — список появится сразу</span></a>' +
      '<h1>Какой тест учим?</h1>' +
      '<p class="muted">Наборы по 30 вопросов, весь тест и случайные 30. Сразу видно, где правильный ответ. Прогресс хранится в этом браузере.</p>' +
      TESTS.map(t => {
        const n = t.items.length, l = t.items.filter(q => learned(t.id, q.n)).length;
        return '<a class="card test-card" href="#/' + t.id + '"><div class="row"><span class="emoji">' + t.emoji + '</span><span class="grow"><h2>' + esc(t.title) + '</h2>' +
          (t.when ? '<div class="small muted">' + esc(t.when) + '</div>' : '') + '</span></div>' +
          '<div class="row small muted" style="margin-top:10px"><span class="grow">' + n + ' вопросов</span><span>выучено ' + l + '/' + n + '</span></div>' +
          '<div class="bar"><i style="width:' + (l / n * 100) + '%"></i></div>' + (t.note ? '<div class="note small" style="margin-top:10px">' + t.note + '</div>' : '') + '</a>';
      }).join('') +
      (THEORY.length ? '<h2>Теория: вопросы с ответами</h2>' + THEORY.map(t => {
        const n = t.items.length, k = knownCount(t);
        return '<a class="card test-card" href="#/' + t.id + '"><div class="row"><span class="emoji">' + t.emoji + '</span><span class="grow"><h2>' + esc(t.title) + '</h2>' +
          '<div class="small muted">' + n + ' теоретических вопросов к экзамену</div></span></div>' +
          '<div class="row small muted" style="margin-top:10px"><span class="grow">шпаргалка и карточки</span><span>знаю ' + k + '/' + n + '</span></div>' +
          '<div class="bar"><i style="width:' + (k / n * 100) + '%"></i></div></a>';
      }).join('') : '') +
      '<p class="small muted" style="margin-top:16px">«Выучено» — вопрос, на который ты ответил(а) правильно минимум 2 раза, и последний раз тоже правильно.</p>';
  }

  // ---------- test page ----------
  function testPage(t) {
    setNav(t); setKeys(null);
    const n = t.items.length, sets = Math.ceil(n / SET), best = TS(t.id).best;
    const wrong = t.items.filter(q => TS(t.id).q[q.n] && TS(t.id).q[q.n].last === false).length;
    const l = t.items.filter(q => learned(t.id, q.n)).length;
    let html = '<h1>' + t.emoji + ' ' + esc(t.title) + '</h1>' + (t.when ? '<p class="muted small">' + esc(t.when) + '</p>' : '') +
      '<div class="card"><div class="row"><b class="grow">Выучено</b><span>' + l + '/' + n + '</span></div><div class="bar"><i style="width:' + (l / n * 100) + '%"></i></div></div>' +
      (t.note ? '<div class="note small">' + t.note + '</div>' : '') +
      '<h2>Наборы по ' + SET + '</h2><div class="sets">';
    for (let i = 0; i < sets; i++) {
      const a = i * SET + 1, b = Math.min(n, (i + 1) * SET), key = 's' + i;
      const lset = t.items.slice(a - 1, b).filter(q => learned(t.id, q.n)).length;
      html += '<button class="card set" data-mode="' + key + '"><b>' + a + '–' + b + '</b><span class="small muted">выучено ' + lset + '/' + (b - a + 1) + (best[key] != null ? ' · лучший ' + best[key] + '%' : '') + '</span></button>';
    }
    html += '</div><h2>Проверка</h2>' +
      (window.ExamView ? '<button class="card wide" id="exview"><b>🖥 Как на экзамене</b><span class="small muted">все вопросы на одной странице, без подсказок, результат в конце</span></button>' : '') +
      '<button class="card wide" data-mode="all"><b>Весь тест: ' + n + ' вопросов</b><span class="small muted">' + (best.all != null ? 'лучший результат ' + best.all + '%' : 'как на настоящем тесте') + '</span></button>' +
      '<button class="card wide" data-mode="rand"><b>Случайные 30</b><span class="small muted">из всех ' + n + ' вопросов' + (best.rand != null ? ' · лучший ' + best.rand + '%' : '') + '</span></button>' +
      '<button class="card wide" data-mode="wrong"' + (wrong ? '' : ' disabled') + '><b>Работа над ошибками</b><span class="small muted">' + (wrong ? wrong + ' вопросов, где последний ответ был неверным' : 'ошибок пока нет') + '</span></button>' +
      '<a class="card wide" href="#/' + t.id + '/list"><b>Все вопросы с ответами</b><span class="small muted">прочитать подряд, как шпаргалку</span></a>' +
      '<div class="row" style="margin-top:18px"><button class="btn small" id="reset">Сбросить прогресс этого теста</button></div>';
    app.innerHTML = html;
    if ($('#exview')) $('#exview').onclick = () => window.ExamView.start(examOf(t));
    app.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => askShuffle(t, b.dataset.mode));
    $('#reset').onclick = () => { if (confirm('Сбросить прогресс теста «' + t.title + '»?')) { S[t.id] = { q: {}, best: {} }; save(); testPage(t); } };
  }

  // "As in the exam": one page, no hints, the result at the end (exam-view.js).
  const examOf = t => ({ id: t.id, title: t.title, items: t.items, hash: '#/' + t.id + '/exam-view', back: '#/' + t.id, risk: riskHTML,
    save: (q, ok) => { const s = qs(t.id, q.n); ok ? s.ok++ : s.bad++; s.last = ok; save(); } });

  function modeItems(t, mode) {
    if (mode === 'all') return { list: t.items.slice(), name: 'Весь тест' };
    if (mode === 'rand') return { list: shuffle(t.items).slice(0, SET), name: 'Случайные 30', forceShuffle: true };
    if (mode === 'wrong') return { list: t.items.filter(q => TS(t.id).q[q.n] && TS(t.id).q[q.n].last === false), name: 'Работа над ошибками' };
    const i = +mode.slice(1); return { list: t.items.slice(i * SET, (i + 1) * SET), name: 'Вопросы ' + (i * SET + 1) + '–' + Math.min(t.items.length, (i + 1) * SET) };
  }

  // Before every test: shuffle the questions or keep their order?
  function askShuffle(t, mode) {
    const m = modeItems(t, mode);
    if (!m.list.length) return;
    if (m.forceShuffle) return run(t, mode, m, false);
    const dlg = document.createElement('div');
    dlg.className = 'modal';
    dlg.innerHTML = '<div class="modal-box"><h2 style="margin-top:0">' + esc(m.name) + '</h2><p>Перемешать вопросы?</p>' +
      '<div class="row"><button class="btn primary grow" data-s="1">Перемешать</button><button class="btn grow" data-s="0">По порядку</button></div>' +
      '<p class="small muted" style="margin-bottom:0">Варианты ответа перемешиваются всегда, чтобы правильный не стоял на одном месте.</p></div>';
    document.body.appendChild(dlg);
    dlg.onclick = e => {
      const b = e.target.closest('[data-s]');
      if (b) { dlg.remove(); run(t, mode, m, b.dataset.s === '1'); }
      else if (e.target === dlg) dlg.remove();
    };
  }

  // ---------- quiz ----------
  function run(t, mode, m, shuf) {
    const list = shuf ? shuffle(m.list) : m.list.slice();
    const res = []; let i = 0;
    location.hash = '#/' + t.id + '/quiz';
    const show = () => {
      const q = list[i];
      const order = shuffle(q.options.map((_, k) => k));
      app.innerHTML = '<div class="row small"><b class="grow">' + esc(m.name) + '</b><span>' + (i + 1) + ' / ' + list.length + ' · верно ' + res.filter(r => r.ok).length + '</span></div>' +
        '<div class="bar" style="margin:8px 0 12px"><i style="width:' + (i / list.length * 100) + '%"></i></div>' +
        '<div class="card"><div class="small muted">Вопрос № ' + q.n + '</div><div class="qtext">' + esc(q.q) + riskHTML(q) + '</div>' +
        (q.img ? q.img.map(src => '<img class="qimg" src="' + src + '" alt="изображение к вопросу" loading="lazy">').join('') : '') +
        '<div class="opts">' + order.map((k, j) => '<button class="opt" data-k="' + k + '"><span class="key">' + (j + 1) + '</span><span>' + esc(q.options[k]) + '</span></button>').join('') + '</div><div id="fb"></div></div>' +
        '<div class="row"><button class="btn small" id="quit">Закончить</button></div>';
      let answered = false;
      const pick = k => {
        if (answered) return; answered = true;
        const ok = k === q.answer;
        const s = qs(t.id, q.n); ok ? s.ok++ : s.bad++; s.last = ok; save();
        res.push({ n: q.n, ok, picked: k });
        app.querySelectorAll('.opt').forEach(b => { b.disabled = true; const bk = +b.dataset.k; if (bk === q.answer) b.classList.add('ok'); else if (bk === k) b.classList.add('no'); });
        $('#fb').innerHTML = '<div class="fb ' + (ok ? 'good' : 'bad') + '">' + (ok ? '✅ Верно' : '❌ Неверно — правильный ответ выделен зелёным') + '</div>' +
          '<button class="btn primary big" id="next">' + (i + 1 < list.length ? 'Дальше →' : 'Итог') + '</button>';
        $('#next').onclick = next; $('#next').focus({ preventScroll: true });
        if (ok) $('#fb').scrollIntoView({ block: 'nearest' }); else $('#fb').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
      const next = () => { i++; i < list.length ? (show(), window.scrollTo(0, 0)) : finish(); };
      app.querySelectorAll('.opt').forEach(b => b.onclick = () => pick(+b.dataset.k));
      $('#quit').onclick = () => res.length ? finish() : (location.hash = '#/' + t.id);
      setKeys(e => {
        if (e.key >= '1' && e.key <= '5' && !answered) { const b = app.querySelectorAll('.opt')[+e.key - 1]; if (b) pick(+b.dataset.k); }
        else if ((e.key === 'Enter' || e.key === ' ') && answered) { e.preventDefault(); next(); }
      });
    };
    const finish = () => {
      setKeys(null);
      const ok = res.filter(r => r.ok).length, pct = Math.round(ok / res.length * 100);
      const best = TS(t.id).best, key = mode;
      if (res.length === list.length && mode !== 'wrong') { best[key] = Math.max(best[key] || 0, pct); save(); }
      const bad = res.filter(r => !r.ok);
      app.innerHTML = '<h1>' + ok + ' из ' + res.length + ' · ' + pct + '%</h1>' +
        '<div class="card"><div class="bar"><i style="width:' + pct + '%"></i></div><p>' + (pct >= 90 ? 'Отлично! 🎉' : pct >= 70 ? 'Хорошо. Повтори ошибки — и будет отлично.' : 'Пройди ошибки и попробуй ещё раз.') + '</p>' +
        '<div class="row">' + (bad.length ? '<button class="btn primary" id="again-bad">Повторить ' + bad.length + ' ошибок</button>' : '') + '<button class="btn" id="again">Ещё раз</button><a class="btn" href="#/' + t.id + '">К тесту</a></div></div>' +
        (bad.length ? '<h2>Ошибки</h2>' + bad.map(r => { const q = t.byN[r.n]; return '<div class="card"><div class="small muted">№ ' + q.n + '</div><div class="qtext small-q">' + esc(q.q) + riskHTML(q) + '</div><div class="ans no">✗ ' + esc(q.options[r.picked]) + '</div><div class="ans ok">✓ ' + esc(q.options[q.answer]) + '</div></div>'; }).join('') : '');
      if ($('#again-bad')) $('#again-bad').onclick = () => run(t, 'wrong', { list: bad.map(r => t.byN[r.n]), name: 'Ошибки этого раунда' }, true);
      $('#again').onclick = () => askShuffle(t, mode);
      window.scrollTo(0, 0);
    };
    show();
  }

  // The cheat sheet pages copy the look of the "as in the exam" page (exam-view.js): white page, dark side bar, white top bar.
  const SX = `body.sx{background:#fff;font-family:"Segoe UI",system-ui,sans-serif;color:#2b3238}
body.sx .top{background:#fff;border-bottom:1px solid #e3e5e8;margin-left:72px;min-height:58px;padding:8px 24px}
body.sx .logo{color:#2b3238;font-weight:600;font-size:16px}body.sx .logo span{color:#5d666e}
body.sx .switch{color:#4a535b;border:1px solid #c9ced3;border-radius:4px;padding:9px 14px;font-size:15px;font-weight:600}
body.sx main{max-width:none;margin:0 0 0 72px;padding:16px 24px 60px}
body.sx h1{font-size:20px;font-weight:600;color:#2b3238}
body.sx .search{border:1px solid #c9ced3;border-radius:4px;font-size:16px}body.sx .search:focus{border-color:#b8344a}
body.sx .sel{border:1px solid #c9ced3;border-radius:4px}
body.sx .btn{background:#fff;color:#4a535b;border:1px solid #c9ced3;border-radius:4px;font-weight:600}
body.sx .card{border-radius:4px;box-shadow:none}
.sx-side{display:none}body.sx .sx-side{position:fixed;left:0;top:0;bottom:0;width:72px;background:#3b4248;display:flex;flex-direction:column;align-items:center;gap:22px;padding-top:14px;z-index:6}
.sx-tile{width:46px;height:50px;background:#c8243b;color:#fff;font:700 24px/50px "Segoe UI",sans-serif;text-align:center}
.sx-side small{color:#e6e8ea;font:700 8px/1 "Segoe UI",sans-serif;margin-top:-16px}
.sx-q{background:#fff;color:#2b3238;font:16px/1.45 "Segoe UI",system-ui,sans-serif;margin:0 0 10px;padding:0}
.sx-no{color:#6b757d;padding:16px 6px 10px}.sx-text{font-weight:700;font-size:17px;padding:0 6px 10px}
.sx-o{display:flex;align-items:center;gap:22px;padding:12px 8px;border-bottom:1px solid #e3e5e8}.sx-o:nth-of-type(odd){background:#fafafb}
.sx-o input{appearance:none;-webkit-appearance:none;flex:none;width:22px;height:22px;margin:0;border-radius:50%;background:#e9ebed}
.sx-o input:checked{background:#fff;border:7px solid #b8344a}.sx-o.good{background:#e0f5ea}.sx-alts{padding:6px;font-size:14px}
#lst.hidden-ans .sx-o.good{background:transparent}#lst.hidden-ans .sx-o:nth-of-type(odd){background:#fafafb}#lst.hidden-ans .sx-o input:checked{background:#e9ebed;border:0}
@media (max-width:640px){body.sx .sx-side{display:none}body.sx .top,body.sx main{margin-left:0}body.sx main{padding:12px 8px 50px}.sx-o{gap:12px}}`;
  function sxCSS() {
    if (!document.getElementById('sx-css')) {
      const st = document.createElement('style'); st.id = 'sx-css'; st.textContent = SX; document.head.appendChild(st);
      document.body.insertAdjacentHTML('afterbegin', '<div class="sx-side" aria-hidden="true"><div class="sx-tile">Т</div><small>ТРЕНИРОВКА</small></div>');
    }
    document.body.classList.add('sx');
  }
  // ---------- list with answers ----------
  function list(t) {
    setNav(t); setKeys(null); sxCSS();
    const exam = q => { const order = $('#hide').checked ? q.options.map((o, k) => k) : [q.answer].concat(q.options.map((o, k) => k).filter(k => k !== q.answer));
      return '<div class="sx-q"><div class="sx-no">Вопрос № ' + q.n + '</div><div class="sx-text">' + esc(q.q) + riskHTML(q) + '</div>' +
        (q.img ? q.img.map(src => '<img class="qimg" src="' + src + '" alt="" loading="lazy">').join('') : '') +
        order.map(k => '<div class="sx-o' + (k === q.answer ? ' good' : '') + '"><input type="radio" disabled' + (k === q.answer ? ' checked' : '') + '><span>' + esc(q.options[k]) + '</span></div>').join('') +
        (q.alts ? '<div class="sx-alts">' + altsHTML(q, esc) + '</div>' : '') + '</div>'; };
    const small = q => '<details class="card litem"><summary><span class="small muted">№ ' + q.n + '</span> ' + esc(q.q) + riskHTML(q) +
        (q.alts ? altsHTML(q, esc, ' la') : '<div class="ans ok la">✓ ' + esc(q.options[q.answer]) + '</div>') + '</summary>' +
        (q.img ? q.img.map(src => '<img class="qimg" src="' + src + '" alt="" loading="lazy">').join('') : '') +
        '<ul class="allopts">' + q.options.map((o, k) => '<li class="' + (k === q.answer ? 'ok' : '') + '">' + esc(o) + '</li>').join('') + '</ul>' +
        (q.why && !q.alts ? '<div class="small muted">Почему: ' + esc(q.why) + '</div>' : '') + '</details>';
    app.innerHTML = '<h1>' + esc(t.title) + ': ответы</h1>' +
      '<div class="row" style="margin-bottom:8px"><label class="grow"><input type="checkbox" id="hide"> скрыть ответы (проверь себя)</label><button class="btn small" id="sc"></button></div><div id="lst"></div>';
    const draw = () => { $('#sc').textContent = compact ? '⤢ Развернуть' : '⤡ Свернуть'; $('#lst').innerHTML = t.items.map(compact ? small : exam).join(''); };
    $('#sc').onclick = () => { compact = !compact; try { localStorage.setItem('search-compact', compact ? '1' : ''); } catch (e) {} draw(); };
    $('#hide').onchange = () => { $('#lst').classList.toggle('hidden-ans', $('#hide').checked); draw(); };
    draw();
  }

  // ---------- theory: cheat sheet ----------
  const answerHTML = q => '<div class="short"><b>Коротко:</b> ' + esc(q.short) + '</div><div class="full">' + q.a + '</div>';
  function theoryPage(t) {
    setNav(t); setKeys(null);
    const n = t.items.length, k = knownCount(t), kn = known(t.id);
    const unknown = t.items.filter(q => kn[q.n] === false).length;
    app.innerHTML = '<h1>' + t.emoji + ' ' + esc(t.title) + '</h1>' +
      '<div class="card"><div class="row"><b class="grow">Знаю</b><span>' + k + '/' + n + '</span></div><div class="bar"><i style="width:' + (k / n * 100) + '%"></i></div></div>' +
      (t.note ? '<div class="note small">' + t.note + '</div>' : '') +
      (TK && TK.theoryId === t.id ? '<h2>Задачи</h2>' +
        '<a class="card wide hot" href="#/' + t.id + '/tickets"><b>📝 Разборы билетов</b><span class="small muted">' + TK.tickets.length + ' билета: каждая задача по шагам, подсказка, ответ и где ошибаются</span></a>' +
        '<a class="card wide" href="#/' + t.id + '/calc"><b>🧮 Калькулятор задач 5 и 6</b><span class="small muted">вставь свои числа — получишь решение по шагам</span></a>' : '') +
      '<h2>Проверь себя</h2>' +
      '<button class="card wide" data-c="order"><b>Карточки по порядку</b><span class="small muted">вопрос → вспомни ответ → «Знаю» или «Повторить»</span></button>' +
      '<button class="card wide" data-c="shuf"><b>Карточки вперемешку</b><span class="small muted">все ' + n + ' вопросов в случайном порядке</span></button>' +
      '<button class="card wide" data-c="bad"' + (unknown ? '' : ' disabled') + '><b>Только «Повторить»</b><span class="small muted">' + (unknown ? unknown + ' вопросов, которые пока не знаешь' : 'таких пока нет') + '</span></button>' +
      '<h2>Все вопросы с ответами</h2><p class="muted small">Нажми на вопрос, чтобы открыть ответ.</p>' +
      '<div class="row" style="margin-bottom:8px"><button class="btn small" id="openall">Раскрыть все</button><button class="btn small" id="closeall">Свернуть все</button></div>' +
      t.items.map(q => '<details class="card litem th"><summary><span class="small muted">№ ' + q.n + '</span> ' + esc(q.q) +
        (kn[q.n] === true ? ' <span class="tag ok">знаю</span>' : kn[q.n] === false ? ' <span class="tag no">повторить</span>' : '') + '</summary>' + answerHTML(q) + '</details>').join('') +
      '<div class="row" style="margin-top:18px"><button class="btn small" id="reset">Сбросить отметки «знаю»</button></div>';
    app.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      const c = b.dataset.c;
      const list = c === 'bad' ? t.items.filter(q => kn[q.n] === false) : c === 'shuf' ? shuffle(t.items) : t.items.slice();
      cards(t, list, c === 'bad' ? 'Повторение' : c === 'shuf' ? 'Вперемешку' : 'По порядку');
    });
    $('#openall').onclick = () => app.querySelectorAll('details.th').forEach(d => d.open = true);
    $('#closeall').onclick = () => app.querySelectorAll('details.th').forEach(d => d.open = false);
    $('#reset').onclick = () => { if (confirm('Сбросить отметки по «' + t.short + '»?')) { S['th:' + t.id] = {}; save(); theoryPage(t); } };
  }

  // ---------- theory: flash cards ----------
  function cards(t, list, name) {
    if (!list.length) return;
    location.hash = '#/' + t.id + '/quiz';
    const res = []; let i = 0;
    const show = () => {
      const q = list[i];
      app.innerHTML = '<div class="row small"><b class="grow">' + esc(name) + '</b><span>' + (i + 1) + ' / ' + list.length + ' · знаю ' + res.filter(r => r.ok).length + '</span></div>' +
        '<div class="bar" style="margin:8px 0 12px"><i style="width:' + (i / list.length * 100) + '%"></i></div>' +
        '<div class="card"><div class="small muted">Вопрос № ' + q.n + '</div><div class="qtext">' + esc(q.q) + '</div>' +
        '<p class="small muted">Ответь вслух или про себя, потом открой ответ и честно оцени.</p>' +
        '<button class="btn primary big" id="show">Показать ответ</button><div id="ans"></div></div>' +
        '<div class="row"><button class="btn small" id="quit">Закончить</button></div>';
      let shown = false;
      const reveal = () => {
        if (shown) return; shown = true;
        $('#show').remove();
        $('#ans').innerHTML = answerHTML(q) + '<div class="row" style="margin-top:12px"><button class="btn grow okb" id="yes">✅ Знаю</button><button class="btn grow nob" id="no">🔁 Повторить</button></div>';
        $('#yes').onclick = () => mark(true); $('#no').onclick = () => mark(false);
      };
      const mark = ok => { known(t.id)[q.n] = ok; save(); res.push({ n: q.n, ok }); i++; i < list.length ? (show(), window.scrollTo(0, 0)) : finish(); };
      $('#show').onclick = reveal;
      $('#quit').onclick = () => res.length ? finish() : (location.hash = '#/' + t.id);
      setKeys(e => {
        if ((e.key === 'Enter' || e.key === ' ') && !shown) { e.preventDefault(); reveal(); }
        else if (shown && e.key === '1') mark(true);
        else if (shown && e.key === '2') mark(false);
      });
    };
    const finish = () => {
      setKeys(null);
      const ok = res.filter(r => r.ok).length, bad = res.filter(r => !r.ok);
      app.innerHTML = '<h1>Знаю ' + ok + ' из ' + res.length + '</h1>' +
        '<div class="card"><div class="bar"><i style="width:' + (ok / res.length * 100) + '%"></i></div>' +
        '<p>' + (bad.length ? 'Повтори вопросы ниже и пройди их ещё раз.' : 'Все ответы знаешь! 🎉') + '</p>' +
        '<div class="row">' + (bad.length ? '<button class="btn primary" id="again-bad">Повторить ' + bad.length + '</button>' : '') + '<a class="btn" href="#/' + t.id + '">К вопросам</a></div></div>' +
        (bad.length ? '<h2>Повторить</h2>' + bad.map(r => { const q = t.items.find(x => x.n === r.n); return '<details class="card litem th"><summary><span class="small muted">№ ' + q.n + '</span> ' + esc(q.q) + '</summary>' + answerHTML(q) + '</details>'; }).join('') : '');
      if ($('#again-bad')) $('#again-bad').onclick = () => cards(t, bad.map(r => t.items.find(x => x.n === r.n)), 'Повторение');
      window.scrollTo(0, 0);
    };
    show();
  }

  // ---------- cheat sheet: live search over all tests and theory ----------
  const norm = s => String(s).toLowerCase().replace(/ё/g, 'е').replace(/<[^>]+>/g, ' ').replace(/[^0-9a-zа-я]+/g, ' ').trim();
  let INDEX = null;
  const buildIndex = () => {
    INDEX = [];
    TESTS.forEach(t => t.items.forEach(q => INDEX.push({ t, q, kind: 'test', text: norm(q.q + ' ' + q.options.join(' ')) })));
    THEORY.forEach(t => t.items.forEach(q => INDEX.push({ t, q, kind: 'theory', text: norm(q.q + ' ' + q.short + ' ' + q.a) })));
    if (TK && TH[TK.theoryId]) TK.tickets.forEach(b => b.tasks.forEach(z => INDEX.push({ t: TH[TK.theoryId], q: { n: b.n + '.' + z.k, q: z.cond, z, b }, kind: 'task', text: norm('задача билет ' + z.cond + ' ' + z.answer) })));
  };
  // Highlight query words in already-escaped text.
  const mark = (html, words) => {
    if (!words.length) return html;
    const re = new RegExp('(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/е/g, '[её]')).join('|') + ')', 'gi');
    return html.replace(re, '<mark>$1</mark>');
  };
  let lastQuery = '', lastScope = '';
  let compact = false; try { compact = !!localStorage.getItem('search-compact'); } catch (e) {}
  function search() {
    setNav(null); setKeys(null);
    $('#back').hidden = false;
    if (!INDEX) buildIndex();
    const scopes = TESTS.concat(THEORY);
    sxCSS();
    app.innerHTML = '<h1>🔎 Шпаргалка</h1>' +
      '<input id="sq" class="search" type="search" placeholder="Слово или кусок вопроса / ответа" autocomplete="off" value="' + esc(lastQuery) + '">' +
      '<div class="row small" style="margin:8px 0"><select id="ss" class="sel"><option value="">Все тесты</option>' +
      scopes.map(t => '<option value="' + t.id + '"' + (t.id === lastScope ? ' selected' : '') + '>' + esc(t.short) + '</option>').join('') + '</select><span class="muted grow" id="sn"></span><button class="btn small" id="sc"></button></div>' +
      '<div id="sr"></div>';
    const inp = $('#sq'), sel = $('#ss');
    const render = () => {
      lastQuery = inp.value; lastScope = sel.value;
      const words = norm(inp.value).split(' ').filter(Boolean);

      const found = INDEX.filter(e => (!sel.value || e.t.id === sel.value) && (words.length ? words.every(w => e.text.includes(w)) : e.kind === 'test'));
      const shown = words.length ? found.slice(0, 60) : found; // empty search: every test question
      $('#sn').textContent = found.length ? 'найдено: ' + found.length + (found.length > shown.length ? ' (показаны первые ' + shown.length + ', уточни запрос)' : '') : 'ничего не найдено';
      $('#sr').innerHTML = shown.map(({ t, q, kind }) => {
        const head = '<div class="small muted">' + t.emoji + ' ' + esc(t.short) + ' · № ' + q.n + '</div><div class="qtext small-q">' + mark(esc(q.q), words) + (kind === 'test' ? riskHTML(q) : '') + '</div>';
        if (kind === 'task') return '<div class="card"><div class="small muted">' + t.emoji + ' ' + esc(t.short) + ' · билет ' + q.b.n + ', задача ' + q.z.k + '</div><div class="qtext small-q">' + mark(q.z.cond, words) + '</div>' +
          '<div class="ans ok">Ответ: ' + q.z.answer + '</div><a class="small" href="#/' + t.id + '/tickets/' + q.b.n + '">разбор по шагам →</a></div>';
        if (kind === 'theory') return '<details class="card litem th"><summary>' + head + '<div class="short"><b>Коротко:</b> ' + mark(esc(q.short), words) + '</div></summary><div class="full">' + q.a + '</div></details>';
        if (compact) { const other = q.options.map((o, k) => k).filter(k => k !== q.answer && !(q.alts || []).some(x => x[0] === k) && words.some(w => norm(q.options[k]).includes(w)));
          return '<div class="card">' + head + (q.alts ? altsHTML(q, o => mark(esc(o), words)) : '<div class="ans ok">✓ ' + mark(esc(q.options[q.answer]), words) + '</div>') +
            other.map(k => '<div class="ans other small">✗ ' + mark(esc(q.options[k]), words) + '</div>').join('') + '</div>'; }
        // Looks like the "as in the exam" page: all options, the right one first and checked.
        const order = [q.answer].concat(q.options.map((o, k) => k).filter(k => k !== q.answer));
        return '<div class="sx-q"><div class="sx-no">' + t.emoji + ' ' + esc(t.short) + ' · Вопрос № ' + q.n + '</div><div class="sx-text">' + mark(esc(q.q), words) + riskHTML(q) + '</div>' +
          order.map(k => '<div class="sx-o' + (k === q.answer ? ' good' : '') + '"><input type="radio" disabled' + (k === q.answer ? ' checked' : '') + ' aria-label="' + (k === q.answer ? 'верный' : 'вариант') + '"><span>' + mark(esc(q.options[k]), words) + '</span></div>').join('') +
          (q.alts ? '<div class="sx-alts">' + altsHTML(q, o => mark(esc(o), words)) + '</div>' : '') + '</div>';
      }).join('');
    };
    const scBtn = () => { $('#sc').textContent = compact ? '⤢ Развернуть' : '⤡ Свернуть'; };
    $('#sc').onclick = () => { compact = !compact; try { localStorage.setItem('search-compact', compact ? '1' : ''); } catch (e) {} scBtn(); render(); };
    scBtn();
    inp.oninput = render; sel.onchange = render;
    render();
    inp.focus();
  }

  // ---------- TVMS: worked ticket solutions ----------
  function ticketsPage(t, bn) {
    setNav(t); setKeys(null);
    const b = TK.tickets.find(x => x.n === bn) || TK.tickets[0];
    const th = t.items.find(q => q.n === b.theory);
    app.innerHTML = '<p class="small"><a href="#/' + t.id + '">← к вопросам ' + esc(t.short) + '</a></p><h1>📝 Разборы билетов</h1>' +
      '<p class="muted small">В каждом билете задача 1 — теория, задачи 2–6 — всегда одних и тех же типов. Сначала попробуй сам: открой идею, потом шаги по одному.</p>' +
      '<details class="card"><summary><b>Как решать каждый тип задач</b> <span class="small muted">(шаблоны)</span></summary>' +
      TK.types.map(y => '<h3 class="ty">' + esc(y.title) + '</h3><div class="full">' + y.how + '</div>').join('') + '</details>' +
      '<div class="tabs">' + TK.tickets.map(x => '<a class="tab' + (x.n === b.n ? ' on' : '') + '" href="#/' + t.id + '/tickets/' + x.n + '">Билет ' + x.n + '</a>').join('') + '</div>' +
      '<details class="card litem th"><summary><span class="tag k">1</span> <b>Теория.</b> ' + esc(th.q) + '</summary>' + answerHTML(th) + '</details>' +
      b.tasks.map((z, i) => '<div class="card task" data-i="' + i + '"><div class="row"><span class="tag k">' + z.k + '</span><span class="small muted grow">' + esc(TK.types.find(y => y.k === z.k).title.replace(/^Задача \d — /, '')) + '</span></div>' +
        '<div class="cond">' + z.cond + '</div>' +
        '<div class="idea" hidden>💡 <b>Идея:</b> ' + z.idea + '</div><ol class="steps"></ol><div class="final" hidden><div class="answer">Ответ: ' + z.answer + '</div>' +
        (z.trap ? '<div class="trap">⚠️ <b>Где ошибаются:</b> ' + z.trap + '</div>' : '') + '</div>' +
        '<div class="row tbtns"><button class="btn small" data-a="idea">💡 Идея</button><button class="btn small primary" data-a="step">Следующий шаг</button><button class="btn small" data-a="all">Показать всё</button></div></div>').join('') +
      '<div class="row" style="margin-top:14px">' + (b.n > 1 ? '<a class="btn" href="#/' + t.id + '/tickets/' + (b.n - 1) + '">← Билет ' + (b.n - 1) + '</a>' : '') +
      (b.n < TK.tickets.length ? '<a class="btn primary" href="#/' + t.id + '/tickets/' + (b.n + 1) + '">Билет ' + (b.n + 1) + ' →</a>' : '') + '</div>';
    app.querySelectorAll('.task').forEach(card => {
      const z = b.tasks[+card.dataset.i], ol = card.querySelector('.steps');
      const done = () => { card.querySelector('.final').hidden = false; card.querySelector('.tbtns').remove(); };
      const step = () => { const k = ol.children.length; if (k < z.steps.length) ol.insertAdjacentHTML('beforeend', '<li>' + z.steps[k] + '</li>'); if (ol.children.length >= z.steps.length) done(); };
      card.querySelectorAll('[data-a]').forEach(btn => btn.onclick = () => {
        const a = btn.dataset.a;
        if (a === 'idea') { card.querySelector('.idea').hidden = false; btn.remove(); }
        else if (a === 'step') { card.querySelector('.idea').hidden = false; step(); }
        else { card.querySelector('.idea').hidden = false; while (ol.children.length < z.steps.length) step(); }
      });
    });
  }

  // ---------- TVMS: calculators for task types 5 and 6 ----------
  const fmt = v => { if (!isFinite(v)) return '—'; const r = Math.round(v * 10000) / 10000; return String(r).replace('.', ',').replace('-', '−'); };
  const nums = s => s.trim() ? s.trim().split(/[\s;]+/).map(x => x.replace(',', '.')).map(x => x === 'p' || x === '?' ? null : Number(x)) : [];
  function calcPage(t) {
    setNav(t); setKeys(null);
    app.innerHTML = '<p class="small"><a href="#/' + t.id + '">← к вопросам ' + esc(t.short) + '</a></p><h1>🧮 Калькулятор задач 5 и 6</h1>' +
      '<p class="muted small">Числа через пробел или «;», дробные можно с запятой: <code>1,5 2 2,5 3</code>. Решение пересчитывается сразу.</p>' +
      '<div class="card"><h2 style="margin-top:0">Задача 5: закон распределения</h2>' +
      '<label class="fl">значения x<sub>i</sub><input id="dx" class="search sm" value="1 2 3 5"></label>' +
      '<label class="fl">вероятности p<sub>i</sub> (неизвестную напиши как <code>p</code>)<input id="dp" class="search sm" value="0,2 p 0,3 0,1"></label><div id="dout" class="full"></div></div>' +
      '<div class="card"><h2 style="margin-top:0">Задача 6: выборка и доверительный интервал</h2>' +
      '<label class="fl">варианты x<sub>i</sub><input id="sx" class="search sm" value="2 4 6 8"></label>' +
      '<label class="fl">частоты n<sub>i</sub><input id="sn2" class="search sm" value="10 20 15 5"></label>' +
      '<label class="fl">t (для 0,95 это 1,96)<input id="st" class="search sm" value="1,96"></label><div id="sout" class="full"></div></div>';
    const disc = () => {
      const x = nums($('#dx').value), p = nums($('#dp').value), out = $('#dout');
      if (!x.length || x.length !== p.length || x.some(v => v === null || isNaN(v)) || p.some(v => v !== null && isNaN(v))) { out.innerHTML = '<p class="muted">Нужно одинаковое число значений и вероятностей.</p>'; return; }
      const miss = p.filter(v => v === null).length, known = p.filter(v => v !== null).reduce((a, b) => a + b, 0);
      if (miss > 1) { out.innerHTML = '<p class="muted">Неизвестная вероятность может быть только одна.</p>'; return; }
      let html = '<ol>';
      if (miss) { const pv = 1 - known; html += '<li>p = 1 − (' + p.filter(v => v !== null).map(fmt).join(' + ') + ') = <b>' + fmt(pv) + '</b></li>'; p[p.indexOf(null)] = pv; }
      const sum = p.reduce((a, b) => a + b, 0);
      const ord = x.map((v, i) => [v, p[i]]).sort((a, b) => a[0] - b[0]);
      const M = ord.reduce((a, [v, q]) => a + v * q, 0), M2 = ord.reduce((a, [v, q]) => a + v * v * q, 0), D = M2 - M * M;
      html += '<li>M(X) = ' + ord.map(([v, q]) => (v < 0 ? '(' + fmt(v) + ')' : fmt(v)) + '·' + fmt(q)).join(' + ') + ' = <b>' + fmt(M) + '</b></li>' +
        '<li>M(X²) = ' + ord.map(([v, q]) => fmt(v * v) + '·' + fmt(q)).join(' + ') + ' = ' + fmt(M2) + '</li>' +
        '<li>D(X) = ' + fmt(M2) + ' − ' + fmt(M) + '² = <b>' + fmt(D) + '</b>, σ = √D ≈ ' + fmt(Math.sqrt(Math.max(D, 0))) + '</li>';
      let acc = 0, f = '<li>F(x) = 0 при x ≤ ' + fmt(ord[0][0]);
      ord.forEach(([v, q], i) => { acc += q; f += i < ord.length - 1 ? ';<br>' + fmt(acc) + ' при ' + fmt(v) + ' &lt; x ≤ ' + fmt(ord[i + 1][0]) : ';<br>' + fmt(acc) + ' при x &gt; ' + fmt(v) + '.'; });
      html += f + '</li></ol>';
      if (Math.abs(sum - 1) > 1e-9 || p.some(v => v < 0)) html += '<p class="trap">⚠️ Сумма вероятностей ' + fmt(sum) + ', а должна быть 1 (и все p ≥ 0). Проверь числа.</p>';
      out.innerHTML = html;
    };
    const samp = () => {
      const x = nums($('#sx').value), n = nums($('#sn2').value), t1 = Number($('#st').value.replace(',', '.')), out = $('#sout');
      if (!x.length || x.length !== n.length || x.concat(n).some(v => v === null || isNaN(v)) || !(t1 > 0)) { out.innerHTML = '<p class="muted">Нужно одинаковое число вариантов и частот.</p>'; return; }
      const N = n.reduce((a, b) => a + b, 0);
      if (N < 2) { out.innerHTML = '<p class="muted">Объём выборки должен быть больше 1.</p>'; return; }
      const S = x.reduce((a, v, i) => a + v * n[i], 0), m = S / N;
      const SS = x.reduce((a, v, i) => a + n[i] * (v - m) * (v - m), 0), s2 = SS / (N - 1), s = Math.sqrt(s2), d = t1 * s / Math.sqrt(N);
      out.innerHTML = '<table class="tt"><tr><th>x<sub>i</sub></th><th>n<sub>i</sub></th><th>x<sub>i</sub>n<sub>i</sub></th><th>x<sub>i</sub> − x̄</th><th>n<sub>i</sub>(x<sub>i</sub> − x̄)²</th></tr>' +
        x.map((v, i) => '<tr><td>' + fmt(v) + '</td><td>' + fmt(n[i]) + '</td><td>' + fmt(v * n[i]) + '</td><td>' + fmt(v - m) + '</td><td>' + fmt(n[i] * (v - m) * (v - m)) + '</td></tr>').join('') +
        '<tr><th>Σ</th><th>' + fmt(N) + '</th><th>' + fmt(S) + '</th><th></th><th>' + fmt(SS) + '</th></tr></table>' +
        '<ol><li>n = ' + fmt(N) + '</li><li>x̄ = ' + fmt(S) + ' / ' + fmt(N) + ' = <b>' + fmt(m) + '</b></li>' +
        '<li>s² = ' + fmt(SS) + ' / ' + fmt(N - 1) + ' = <b>' + fmt(s2) + '</b>; s = ' + fmt(s) + '</li>' +
        '<li>δ = ' + fmt(t1) + ' · ' + fmt(s) + ' / √' + fmt(N) + ' = ' + fmt(d) + '</li>' +
        '<li>Доверительный интервал: <b>' + fmt(m - d) + ' &lt; a &lt; ' + fmt(m + d) + '</b></li></ol>';
    };
    ['#dx', '#dp'].forEach(id => $(id).oninput = disc);
    ['#sx', '#sn2', '#st'].forEach(id => $(id).oninput = samp);
    disc(); samp();
  }

  function route() {
    const h = (location.hash || '#/').replace(/^#\/?/, '').split('/');
    const t = T[h[0]];
    if (window.ExamView) window.ExamView.close();
    document.body.classList.remove('sx');
    window.scrollTo(0, 0);
    if (h[0] === 'search') return search();
    if (TH[h[0]]) {
      if (h[1] === 'tickets' && TK) return ticketsPage(TH[h[0]], +h[2] || 1);
      if (h[1] === 'calc' && TK) return calcPage(TH[h[0]]);
      return h[1] === 'quiz' ? undefined : theoryPage(TH[h[0]]);
    }
    if (!t) return home();
    if (h[1] === 'list') return list(t);
    if (h[1] === 'exam-view') { setNav(t); setKeys(null); if (!(window.ExamView && window.ExamView.show(examOf(t)))) location.replace('#/' + t.id); return; }
    if (h[1] === 'quiz') return; // quiz renders itself; reload goes back to the test page below
    testPage(t);
  }
  window.addEventListener('hashchange', route);
  if (/\/quiz$/.test(location.hash)) location.hash = location.hash.replace(/\/quiz$/, '');
  route();
})();
