// "As in the exam" mode, shared by the three test sites: all questions on one page, no hints, the result only at the end.
// The layout follows the university's testing page, but without its logo and name: this is a rehearsal, not that system.
// Options: { id, title, items: [{ n, q, options, answer, img, why | note }], hash, back, save(q, ok), risk(q) -> html }
(function () {
  'use strict';
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const $ = s => document.querySelector(s);
  const key = o => 'exam-view:' + o.id; // the unfinished attempt: { list: [[number, option order]], ans: { number: option } }
  const load = o => { try { const d = JSON.parse(localStorage.getItem(key(o))); return d && d.list.length ? d : null; } catch (e) { return null; } };
  const store = (o, d) => { try { d ? localStorage.setItem(key(o), JSON.stringify(d)) : localStorage.removeItem(key(o)); } catch (e) {} };
  let draft = null; // also in memory, in case the browser keeps no storage

  const CSS = `
body.ex{background:#fff;padding:0}body.ex .top{display:none}body.ex main{max-width:none;margin:0;padding:0}
.ex-side{position:fixed;left:0;top:0;bottom:0;width:72px;background:#3b4248;display:flex;flex-direction:column;align-items:center;gap:22px;padding-top:14px;z-index:6}
.ex-tile{width:46px;height:50px;background:#c8243b;color:#fff;font:700 24px/50px "Segoe UI",sans-serif;text-align:center}
.ex-side small{color:#e6e8ea;font:700 8px/1 "Segoe UI",sans-serif;letter-spacing:.2px;margin-top:-16px}
.ex-side svg{width:24px;height:24px;fill:none;stroke:#e6e8ea;stroke-width:2}
.ex-top{position:fixed;left:72px;right:0;top:0;min-height:58px;background:#fff;border-bottom:1px solid #e3e5e8;display:flex;align-items:center;gap:12px;padding:8px 24px;z-index:5;font-size:15px;color:#5d666e}
.ex-top b{color:#2b3238;font-weight:600}.ex-top span{flex:1;min-width:0}
.ex-btn{font:600 15px "Segoe UI",system-ui,sans-serif;background:#c8243b;color:#fff;border:0;border-radius:4px;padding:10px 16px;cursor:pointer;text-decoration:none;white-space:nowrap}
.ex-btn.alt{background:#fff;color:#4a535b;border:1px solid #c9ced3}
.ex-page{margin-left:72px;padding:70px 24px 60px;color:#2b3238;font:16px/1.45 "Segoe UI",system-ui,sans-serif}
.ex-q{border:0;margin:0;padding:0;min-width:0}.ex-no{color:#6b757d;padding:16px 6px 10px}.ex-text{font-weight:700;font-size:17px;padding:0 6px 10px}
.ex-q img{display:block;max-width:100%;height:auto;margin:0 6px 10px}
.ex-o{display:flex;align-items:center;gap:22px;padding:12px 8px;border-bottom:1px solid #e3e5e8;cursor:pointer}
.ex-o:nth-of-type(odd){background:#fafafb}
.ex-o input{appearance:none;-webkit-appearance:none;flex:none;width:22px;height:22px;margin:0;border-radius:50%;background:#e9ebed;cursor:pointer}
.ex-o input:checked{background:#fff;border:7px solid #b8344a}
.ex-o input:focus-visible{outline:2px solid #2f6fde;outline-offset:2px}
.ex-o.good{background:#e0f5ea}.ex-o.wrong{background:#fde8ec}.ex-o em{font-style:normal;font-weight:600;font-size:14px;margin-left:auto;white-space:nowrap}
.ex-done .ex-o,.ex-done .ex-o input{cursor:default}.ex-why{color:#5d666e;font-size:14px;padding:8px 6px}
.ex-foot{text-align:right;color:#7b858d;font-size:13px;padding:24px 6px 0}
.ex-dlg{position:fixed;inset:0;background:rgba(20,30,40,.5);display:flex;align-items:center;justify-content:center;padding:16px;z-index:20}
.ex-dlg>div{background:#fff;color:#17212b;border-radius:14px;padding:20px;max-width:420px;width:100%}
.ex-dlg h2{margin:0 0 8px}.ex-dlg p{margin:0 0 14px}.ex-dlg .ex-btn{display:block;width:100%;margin-top:8px}
@media (max-width:640px){.ex-side{display:none}.ex-top{left:0;padding:8px 12px}.ex-page{margin-left:0;padding:70px 8px 50px}.ex-o{gap:12px}.ex-btn{padding:10px 12px}}`;
  const ICONS = ['<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M12 16v4M8 20h8"/>', '<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>',
    '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 13l2 2 4-4"/>', '<path d="M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z"/>'];

  function frame(top, body, done) {
    if (!$('#ex-css')) { const s = document.createElement('style'); s.id = 'ex-css'; s.textContent = CSS; document.head.appendChild(s); }
    document.body.classList.add('ex');
    $('#app').innerHTML = '<div class="ex-side" aria-hidden="true"><div class="ex-tile">Т</div><small>ТРЕНИРОВКА</small>' + ICONS.map(p => '<svg viewBox="0 0 24 24">' + p + '</svg>').join('') + '</div>' +
      '<div class="ex-top">' + top + '</div><div class="ex-page' + (done ? ' ex-done' : '') + '">' + body + '<div class="ex-foot">Тренировка для подготовки, не официальная система тестирования</div></div>';
  }
  const images = q => [].concat(q.img || []).map(src => '<img src="' + esc(src) + '" alt="изображение к вопросу">').join('');

  function dialog(html, onPick) {
    const d = document.createElement('div'); d.className = 'ex-dlg'; d.innerHTML = '<div role="dialog" aria-modal="true">' + html + '</div>';
    if (!$('#ex-css')) { const s = document.createElement('style'); s.id = 'ex-css'; s.textContent = CSS; document.head.appendChild(s); }
    document.body.appendChild(d);
    const close = () => { d.remove(); document.removeEventListener('keydown', esc1); window.removeEventListener('hashchange', close); };
    const esc1 = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc1); window.addEventListener('hashchange', close);
    d.onclick = e => { const b = e.target.closest('[data-v]'); if (b) { close(); onPick(b.dataset.v); } else if (e.target === d) close(); };
    const f = d.querySelector('[data-v]'); if (f) f.focus();
  }

  // Asks how many questions, then opens o.hash; the site's router calls show() there.
  function start(o) {
    const all = o.items.length, old = load(o);
    const go = () => { if (location.hash === o.hash) show(o); else location.hash = o.hash; };
    dialog('<h2>Как на экзамене</h2><p>Все вопросы на одной странице, без подсказок. Ответ можно поменять, результат будет в конце.</p>' +
      (old ? '<button class="ex-btn" data-v="old">Продолжить: отвечено ' + Object.keys(old.ans).length + ' из ' + old.list.length + '</button>' : '') +
      [20, 40].filter(n => n < all).map(n => '<button class="ex-btn' + (old ? ' alt' : '') + '" data-v="' + n + '">Случайные ' + n + ' вопросов</button>').join('') +
      '<button class="ex-btn alt" data-v="' + all + '">Все ' + all + ' вопросов</button><button class="ex-btn alt" data-v="">Отмена</button>', v => {
      if (!v) return;
      if (v !== 'old') { draft = { id: o.id, list: shuffle(o.items).slice(0, +v).map(q => [q.n, shuffle(q.options.map((_, i) => i))]), ans: {} }; store(o, draft); }
      go();
    });
  }

  function show(o) {
    const d = load(o) || (draft && draft.id === o.id ? draft : null); if (!d) return false;
    const by = {}; o.items.forEach(q => { by[q.n] = q; });
    d.list = d.list.filter(x => by[x[0]] && x[1].length === by[x[0]].options.length); if (!d.list.length) { store(o, null); return false; }
    const n = d.list.length, count = () => 'Отвечено <b>' + Object.keys(d.ans).length + '</b> из <b>' + n + '</b>';
    frame('<span id="ex-count" aria-live="polite">' + count() + '</span><a class="ex-btn alt" href="' + o.back + '">Выйти</a><button class="ex-btn" id="ex-end">Завершить</button>',
      d.list.map(([num, order], i) => { const q = by[num]; order = [q.answer].concat(order.filter(k => k !== q.answer)); // the right answer goes first
        return '<fieldset class="ex-q" id="ex-' + i + '" aria-labelledby="ex-t' + i + '"><div class="ex-no">Вопрос № ' + (i + 1) + '</div><div class="ex-text" id="ex-t' + i + '">' + esc(q.q) + '</div>' + images(q) +
          order.map(k => '<label class="ex-o"><input type="radio" name="ex-' + i + '" data-n="' + num + '" value="' + k + '"' + (d.ans[num] === k ? ' checked' : '') + '><span>' + esc(q.options[k]) + '</span></label>').join('') + '</fieldset>'; }).join(''));
    $('.ex-page').onchange = e => { const r = e.target; if (r.dataset.n === undefined) return; d.ans[r.dataset.n] = +r.value; store(o, d); $('#ex-count').innerHTML = count(); };
    $('#ex-end').onclick = () => {
      const left = d.list.findIndex(x => d.ans[x[0]] === undefined), miss = n - Object.keys(d.ans).length;
      if (!miss) return dialog('<h2>Завершить тест?</h2><p>Ответы уже нельзя будет поменять.</p><button class="ex-btn" data-v="end">Завершить</button><button class="ex-btn alt" data-v="">Вернуться</button>', v => { if (v) finish(o, d, by); });
      dialog('<h2>Без ответа: ' + miss + '</h2><p>Пропущенные вопросы засчитаются как ошибки.</p><button class="ex-btn" data-v="go">К пропущенному вопросу</button><button class="ex-btn alt" data-v="end">Всё равно завершить</button>', v => {
        if (v === 'end') finish(o, d, by); else $('#ex-' + left).scrollIntoView({ block: 'center' });
      });
    };
    window.scrollTo(0, 0);
    return true;
  }

  function finish(o, d, by) {
    store(o, null); draft = null;
    let ok = 0;
    const rows = d.list.map(([num, order], i) => {
      const q = by[num], a = d.ans[num], good = a === q.answer; if (good) ok++;
      if (a !== undefined) o.save(q, good); // a skipped question does not touch the progress
      const why = q.why || q.note;
      return '<div class="ex-q" data-ok="' + (good ? 1 : 0) + '"' + (good ? ' hidden' : '') + '><div class="ex-no">Вопрос № ' + (i + 1) + (a === undefined ? ' · без ответа' : '') + '</div><div class="ex-text">' + esc(q.q) + (o.risk ? o.risk(q) : '') + '</div>' + images(q) +
        order.map(k => '<div class="ex-o' + (k === q.answer ? ' good' : k === a ? ' wrong' : '') + '"><input type="radio" disabled' + (k === a ? ' checked' : '') + ' aria-label="' + (k === a ? 'твой ответ' : 'вариант') + '"><span>' + esc(q.options[k]) + '</span>' + (k === q.answer ? '<em>✓ верный</em>' : k === a ? '<em>твой ответ</em>' : '') + '</div>').join('') +
        (why ? '<div class="ex-why">' + esc(why) + '</div>' : '') + '</div>';
    }).join('');
    const n = d.list.length, bad = n - ok;
    frame('<span><b>Результат: ' + ok + ' из ' + n + ' · ' + Math.round(ok / n * 100) + '%</b></span><button class="ex-btn" id="ex-again">Ещё раз</button><a class="ex-btn alt" href="' + o.back + '">К тесту</a>',
      '<p>' + (bad ? 'Ошибок и пропусков: ' + bad + '. Они ниже, верный вариант выделен зелёным.' : 'Все ответы верные!') + '</p>' + (ok ? '<label><input type="checkbox" id="ex-all"> показать и верные ответы</label>' : '') + rows, true);
    if ($('#ex-all')) $('#ex-all').onchange = e => document.querySelectorAll('.ex-q[data-ok="1"]').forEach(x => { x.hidden = !e.target.checked; });
    $('#ex-again').onclick = () => start(o);
    window.scrollTo(0, 0);
  }

  window.ExamView = { start, show, close: () => document.body.classList.remove('ex') };
})();
