(function () {
  'use strict';

  const DATA = window.APP_DATA;
  const QUESTIONS = DATA.questions;
  const BY_ID = {}; QUESTIONS.forEach(function (q) { BY_ID[q.id] = q; });
  const TOTAL = QUESTIONS.length;

  const C = {
    VARIANT_SIZE: 100,
    EXAM_COUNT: 100,
    EXAM_SECONDS: 80 * 60,
    EXAM_PASS: 60,
    DON_CARD: '5614682110994961',
    DON_NAME: 'Ibroximjon Odilov',
  };
  const VARIANT_COUNT = Math.ceil(TOTAL / C.VARIANT_SIZE);

  // ---------- storage ----------
  const KEY = 'attestatsiya.sessions.v2';
  function loadAll() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function saveAll(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function getSession(slot) { return loadAll()[slot] || null; }
  function putSession(slot, s) { const a = loadAll(); a[slot] = s; saveAll(a); }
  function delSession(slot) { const a = loadAll(); delete a[slot]; saveAll(a); }
  function slotOf(mode, vi) { return mode === 'VARIANTS' ? 'V' + vi : mode; }

  // ---------- helpers ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seededShuffle(arr, seed) {
    const a = arr.slice(); const rnd = mulberry32(seed >>> 0);
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function optionsFor(question, seed) {
    const opts = [{ text: question.correct, correct: true }];
    question.wrong.forEach(function (w) { opts.push({ text: w, correct: false }); });
    return seededShuffle(opts, (seed * 1000003 + question.id) >>> 0);
  }
  function fmtTime(s) {
    s = Math.max(0, s | 0);
    return String((s / 60) | 0).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function answeredCount(s) { return Object.keys(s.answers).length; }
  function correctCount(s) { return Object.keys(s.answers).filter(function (k) { return s.answers[k].correct; }).length; }

  function newSession(mode, vi) {
    let ids;
    if (mode === 'VARIANTS') {
      ids = QUESTIONS.slice((vi - 1) * C.VARIANT_SIZE, vi * C.VARIANT_SIZE).map(function (q) { return q.id; });
    } else if (mode === 'EXAM') {
      ids = seededShuffle(QUESTIONS.map(function (q) { return q.id; }), (Math.random() * 1e9) >>> 0).slice(0, C.EXAM_COUNT);
    } else {
      ids = QUESTIONS.map(function (q) { return q.id; });
    }
    return {
      mode: mode, vi: vi || null, ids: ids, answers: {}, current: 0,
      seed: (Math.random() * 1e9) >>> 0,
      status: 'IN_PROGRESS',
      remaining: mode === 'EXAM' ? C.EXAM_SECONDS : null,
      examStarted: mode !== 'EXAM',
    };
  }
  function ensureSession(mode, vi) {
    const slot = slotOf(mode, vi);
    let s = getSession(slot);
    if (!s) { s = newSession(mode, vi); putSession(slot, s); }
    return s;
  }

  // ---------- toast & dialog ----------
  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 1600);
  }
  function dialog(title, text, confirmLabel, onConfirm, dismissLabel) {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = '<div class="dialog"><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' +
      '<div class="dialog-actions"><button class="text-btn" data-x>' + esc(dismissLabel || 'Bekor qilish') +
      '</button><button class="text-btn" data-ok>' + esc(confirmLabel) + '</button></div></div>';
    document.body.appendChild(ov);
    function close() { ov.remove(); }
    ov.querySelector('[data-x]').onclick = close;
    ov.querySelector('[data-ok]').onclick = function () { close(); onConfirm(); };
    ov.onclick = function (e) { if (e.target === ov) close(); };
  }
  function copyCard() {
    const num = C.DON_CARD;
    function done() { toast('Karta raqami nusxalandi'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(num).then(done).catch(fallback);
    } else { fallback(); }
    function fallback() {
      const ta = document.createElement('textarea'); ta.value = num; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove(); done();
    }
  }
  function donationHTML() {
    return '<div class="donation"><h3>💜 Loyihani qo\'llab-quvvatlash</h3>' +
      '<p class="muted" style="margin:2px 0 10px;font-size:13px">Kartani bosib raqamni nusxalang</p>' +
      '<div class="don-card" data-copy><div class="row"><span class="don-label">BANK KARTASI</span>' +
      '<span class="spacer"></span><span class="don-chip"></span></div>' +
      '<div class="don-number">' + C.DON_CARD.replace(/(.{4})/g, '$1 ').trim() + '</div>' +
      '<div class="row"><div><div class="don-label">KARTA EGASI</div><div class="don-holder">' +
      C.DON_NAME.toUpperCase() + '</div></div></div></div>' +
      '<button class="btn btn-tonal btn-block" data-copy style="margin-top:10px">📋 Karta raqamini nusxalash</button></div>';
  }
  function wireDonation(root) {
    root.querySelectorAll('[data-copy]').forEach(function (el) { el.onclick = copyCard; });
  }

  // ---------- router ----------
  let timerId = null;
  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
  function go(hash) { if (('#' + hash) === location.hash) render(); else location.hash = hash; }
  window.addEventListener('hashchange', render);

  function render() {
    stopTimer();
    const h = location.hash.replace(/^#/, '') || '/';
    const parts = h.split('/').filter(Boolean);
    const root = document.getElementById('app');
    window.scrollTo(0, 0);
    if (parts[0] === 'variants') return renderVariants(root);
    if (parts[0] === 'quiz') return renderQuiz(root, (parts[1] || '').toUpperCase(), parts[2] ? parseInt(parts[2], 10) : null);
    if (parts[0] === 'result') return renderResult(root, (parts[1] || '').toUpperCase(), parts[2] ? parseInt(parts[2], 10) : null);
    return renderDashboard(root);
  }

  // ---------- dashboard ----------
  function modeProgress(slot) {
    const s = getSession(slot);
    if (!s) return null;
    return { answered: answeredCount(s), total: s.ids.length, finished: s.status === 'FINISHED' };
  }
  function renderDashboard(root) {
    let completedVariants = 0;
    for (let i = 1; i <= VARIANT_COUNT; i++) {
      const s = getSession('V' + i);
      if (s && (s.status === 'FINISHED' || answeredCount(s) >= s.ids.length)) completedVariants++;
    }
    const exam = modeProgress('EXAM');
    const mar = modeProgress('MARATHON');

    function status(p, color) {
      if (!p || (p.answered === 0 && !p.finished)) return '';
      const label = p.finished ? 'Yakunlandi' : ('Davom etmoqda • ' + p.answered + '/' + p.total);
      const pct = p.total ? Math.round(p.answered / p.total * 100) : 0;
      return '<div class="mode-status" style="color:' + color + '">' + label + '</div>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;background:' + color + '"></div></div>';
    }
    function resetBtn(mode) { return '<button class="reset-btn" data-reset="' + mode + '" title="Boshidan">↻</button>'; }

    root.innerHTML =
      '<div class="brand"><h1>Attestatsiya Test</h1><p>Pedagogika va psixologiya — YaDA 2026</p>' +
      '<span class="stat-pill">📚 Jami savollar: ' + TOTAL + '</span></div>' +
      '<div class="list">' +
        card('grid', 'var(--accent-variants)', '🗂️', 'Variantlar',
          'Savollar 100 tadan variantlarga bo\'lingan. Ketma-ket javob, xato bo\'lsa to\'g\'ri javob ko\'rinadi.',
          '<div class="mode-status" style="color:var(--accent-variants)">' + completedVariants + '/' + VARIANT_COUNT + ' variant yakunlandi</div>', '', 'go-variants') +
        card('exam', 'var(--accent-exam)', '⏱️', 'Imtihon',
          '100 ta tasodifiy savol, 80 daqiqa vaqt. Haqiqiy attestatsiya simulyatsiyasi.',
          status(exam, 'var(--accent-exam)'), (exam && exam.answered > 0) || (exam && exam.finished) ? resetBtn('EXAM') : '', 'go-exam') +
        card('marathon', 'var(--accent-marathon)', '♾️', 'Marafon',
          'Barcha savollar ketma-ket. To\'xtagan joyingiz saqlanadi.',
          status(mar, 'var(--accent-marathon)'), (mar && mar.answered > 0) || (mar && mar.finished) ? resetBtn('MARATHON') : '', 'go-marathon') +
        donationHTML() +
      '</div>';

    function card(id, color, icon, title, desc, statusHtml, resetHtml, action) {
      return '<div class="mode-card" data-action="' + action + '">' +
        '<div class="mode-icon" style="background:' + color + '22;color:' + color + '">' + icon + '</div>' +
        '<div class="mode-body"><div class="mode-title">' + title + '</div><div class="mode-desc">' + desc + '</div>' + statusHtml + '</div>' +
        resetHtml + '<span class="chevron">›</span></div>';
    }

    root.querySelectorAll('[data-action]').forEach(function (el) {
      el.onclick = function (e) {
        if (e.target.closest('[data-reset]')) return;
        const a = el.getAttribute('data-action');
        if (a === 'go-variants') go('/variants');
        else if (a === 'go-exam') go('/quiz/exam');
        else if (a === 'go-marathon') go('/quiz/marathon');
      };
    });
    root.querySelectorAll('[data-reset]').forEach(function (el) {
      el.onclick = function (e) {
        e.stopPropagation();
        const mode = el.getAttribute('data-reset');
        const name = mode === 'EXAM' ? 'Imtihon' : 'Marafon';
        dialog('Boshidan boshlansinmi?', name + ' javoblari o\'chiriladi.', 'Ha, boshidan', function () {
          delSession(mode); render();
        });
      };
    });
    wireDonation(root);
  }

  // ---------- variants list ----------
  function renderVariants(root) {
    let rows = '';
    for (let i = 1; i <= VARIANT_COUNT; i++) {
      const s = getSession('V' + i);
      const qCount = Math.min(C.VARIANT_SIZE, TOTAL - (i - 1) * C.VARIANT_SIZE);
      const ans = s ? answeredCount(s) : 0;
      const fin = s && (s.status === 'FINISHED' || ans >= qCount);
      const cor = s ? correctCount(s) : 0;
      const pct = qCount ? Math.round(ans / qCount * 100) : 0;
      const started = ans > 0 || fin;
      let st = 'Boshlanmagan';
      if (fin) st = 'Yakunlandi • ' + cor + '/' + qCount + ' to\'g\'ri';
      else if (started) st = 'Davom etmoqda • ' + ans + '/' + qCount;
      rows += '<div class="variant-card" data-v="' + i + '">' +
        '<div class="variant-badge">' + (fin ? '✓' : i) + '</div>' +
        '<div class="mode-body"><div class="mode-title">Variant ' + i + '</div>' +
        '<div class="mode-desc">' + qCount + ' ta savol</div>' +
        '<div class="mode-status" style="color:var(--accent-variants)">' + st + '</div></div>' +
        (started ? '<button class="reset-btn" data-rv="' + i + '">↻</button>' : '') +
        '<span class="chevron">' + (started ? pct + '%' : '›') + '</span></div>';
    }
    root.innerHTML = topbar('Variantlar', '/') + '<div class="list">' + rows + '</div>';
    wireBack(root);
    root.querySelectorAll('[data-v]').forEach(function (el) {
      el.onclick = function (e) {
        if (e.target.closest('[data-rv]')) return;
        go('/quiz/variants/' + el.getAttribute('data-v'));
      };
    });
    root.querySelectorAll('[data-rv]').forEach(function (el) {
      el.onclick = function (e) {
        e.stopPropagation();
        const i = el.getAttribute('data-rv');
        dialog('Boshidan boshlansinmi?', 'Variant ' + i + ' javoblari o\'chiriladi.', 'Ha, boshidan', function () {
          delSession('V' + i); render();
        });
      };
    });
  }

  function topbar(title, backHash, rightHtml) {
    return '<div class="topbar"><button class="icon-btn" data-back>←</button>' +
      '<span class="topbar-title">' + esc(title) + '</span>' + (rightHtml || '') + '</div>';
  }
  function wireBack(root, handler) {
    const b = root.querySelector('[data-back]');
    if (b) b.onclick = handler || function () { history.length > 1 ? history.back() : go('/'); };
  }

  // ---------- quiz ----------
  function renderQuiz(root, mode, vi) {
    const slot = slotOf(mode, vi);
    let s = ensureSession(mode, vi);
    const title = mode === 'VARIANTS' ? ('Variant ' + vi) : (mode === 'EXAM' ? 'Imtihon' : 'Marafon');
    const immediate = mode !== 'EXAM';

    // EXAM start screen
    if (mode === 'EXAM' && (!s.examStarted || s.status === 'FINISHED')) {
      root.innerHTML = topbar(title, '/') +
        '<div class="exam-start"><div class="big-icon">⏱️</div><h2>Imtihon</h2>' +
        '<div>' + C.EXAM_COUNT + ' ta tasodifiy savol</div><div>' + (C.EXAM_SECONDS / 60) + ' daqiqa vaqt</div>' +
        '<div class="muted">O\'tish uchun: ' + C.EXAM_PASS + '%</div>' +
        '<div class="warn">Diqqat: "Boshlash"dan keyin taymer ishga tushadi. Imtihondan chiqsangiz test yakunlanadi.</div>' +
        '<button class="btn btn-primary btn-block" data-start>Boshlash</button></div>';
      wireBack(root);
      root.querySelector('[data-start]').onclick = function () {
        const fresh = newSession('EXAM', null); fresh.examStarted = true; putSession('EXAM', fresh); render();
      };
      return;
    }

    const total = s.ids.length;
    const q = BY_ID[s.ids[s.current]];
    const opts = optionsFor(q, s.seed);
    const ans = s.answers[s.current];
    const answered = !!ans;
    const reveal = s.status === 'FINISHED' || (immediate && answered);

    // top bar right: timer (exam) + reset
    let right = '';
    if (mode === 'EXAM' && s.examStarted && s.status !== 'FINISHED') {
      const urg = s.remaining <= 300;
      right += '<span class="timer-chip ' + (urg ? 'urgent' : '') + '" id="timer">⏱ ' + fmtTime(s.remaining) + '</span>';
    }
    if (answeredCount(s) > 0 && s.status !== 'FINISHED') {
      right += '<button class="icon-btn" data-reset title="Boshidan">↻</button>';
    }

    // progress
    let progress;
    if (mode === 'EXAM') {
      let dots = '';
      for (let i = 0; i < total; i++) {
        const cls = (i === s.current ? 'dot current' : 'dot') + (s.answers[i] ? ' filled' : '');
        dots += '<span class="' + cls + '"></span>';
      }
      progress = '<div class="dots" id="dots">' + dots + '</div>';
    } else {
      progress = '<div class="progress-bar-top"><div style="width:' + ((s.current + 1) / total * 100) + '%"></div></div>';
    }

    // options
    let optHtml = '';
    opts.forEach(function (o, i) {
      let cls = 'option';
      if (reveal && o.correct) cls += ' correct';
      else if (reveal && ans && o.text === ans.selected) cls += ' wrong';
      else if (!reveal && ans && o.text === ans.selected) cls += ' selected';
      const lockable = s.status === 'FINISHED' || (immediate && answered);
      if (lockable) cls += ' disabled';
      optHtml += '<button class="' + cls + '" data-opt="' + i + '"><span class="option-letter">' +
        String.fromCharCode(65 + i) + '</span><span>' + esc(o.text) + '</span></button>';
    });

    // bottom bar
    const isLast = s.current === total - 1;
    let bottom;
    if (s.status === 'FINISHED') {
      bottom = '<button class="btn btn-primary btn-block" data-finish>Natijani ko\'rish</button>';
    } else {
      const nextEnabled = immediate ? answered : true;
      bottom = (s.current > 0 ? '<button class="btn btn-outline" data-prev>Oldingi</button>' : '') +
        '<span class="spacer"></span>' +
        '<button class="btn btn-primary" data-next ' + (nextEnabled ? '' : 'disabled') + '>' +
        (isLast ? 'Yakunlash' : 'Keyingi') + '</button>';
    }

    const finishedBanner = s.status === 'FINISHED'
      ? '<div class="subject-chip" style="background:var(--correct-bg);color:var(--correct-on)">Bu test yakunlangan — javoblar ko\'rsatilmoqda</div>' : '';

    root.innerHTML = topbar(title, '/', right) + progress +
      '<div class="screen-pad" style="display:flex;flex-direction:column;gap:12px;padding-bottom:90px">' +
      '<div class="qmeta"><span>Savol ' + (s.current + 1) + ' / ' + total + '</span><span>' + answeredCount(s) + ' javob berildi</span></div>' +
      '<span class="subject-chip">' + esc(q.subject) + '</span>' + finishedBanner +
      '<div class="question-card">' + esc(q.question) + '</div>' +
      '<div class="options">' + optHtml + '</div></div>' +
      '<div class="bottombar">' + bottom + '</div>';

    // back handling (exam in progress = warn)
    const examInProgress = mode === 'EXAM' && s.examStarted && s.status !== 'FINISHED';
    wireBack(root, function () {
      if (examInProgress) {
        dialog('Imtihonni yakunlaysizmi?', 'Imtihondan chiqsangiz test yakunlanadi va natija ko\'rsatiladi.', 'Ha, yakunlash', function () {
          finish(s, slot, mode, vi);
        }, 'Davom etish');
      } else { go('/'); }
    });

    // options
    root.querySelectorAll('[data-opt]').forEach(function (el) {
      el.onclick = function () {
        const o = opts[parseInt(el.getAttribute('data-opt'), 10)];
        if (s.status === 'FINISHED') return;
        if (immediate && s.answers[s.current]) return;
        s.answers[s.current] = { qid: q.id, selected: o.text, correct: o.correct };
        putSession(slot, s); render();
      };
    });
    const prev = root.querySelector('[data-prev]'); if (prev) prev.onclick = function () { s.current--; putSession(slot, s); render(); };
    const next = root.querySelector('[data-next]'); if (next) next.onclick = function () {
      if (isLast) { finish(s, slot, mode, vi); } else { s.current++; putSession(slot, s); render(); }
    };
    const fin = root.querySelector('[data-finish]'); if (fin) fin.onclick = function () { go('/result/' + mode.toLowerCase() + (vi ? '/' + vi : '')); };
    const rb = root.querySelector('[data-reset]'); if (rb) rb.onclick = function () {
      dialog('Boshidan boshlansinmi?', 'Hozirgi javoblaringiz o\'chiriladi va test 1-savoldan boshlanadi.', 'Ha, boshidan', function () {
        delSession(slot);
        if (mode === 'EXAM') render(); else { ensureSession(mode, vi); render(); }
      });
    };

    // exam timer
    if (examInProgress) {
      const tEl = document.getElementById('timer');
      timerId = setInterval(function () {
        s.remaining = Math.max(0, s.remaining - 1);
        if (tEl) {
          tEl.textContent = '⏱ ' + fmtTime(s.remaining);
          tEl.classList.toggle('urgent', s.remaining <= 300);
        }
        if (s.remaining % 5 === 0) putSession(slot, s);
        if (s.remaining <= 0) { putSession(slot, s); finish(s, slot, mode, vi); }
      }, 1000);
    }

    // scroll current dot into view (exam)
    if (mode === 'EXAM') {
      const dotsEl = document.getElementById('dots');
      const cur = dotsEl && dotsEl.children[s.current];
      if (cur && cur.scrollIntoView) cur.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  }

  function finish(s, slot, mode, vi) {
    stopTimer();
    s.status = 'FINISHED';
    putSession(slot, s);
    go('/result/' + mode.toLowerCase() + (vi ? '/' + vi : ''));
  }

  // ---------- result ----------
  function renderResult(root, mode, vi) {
    const slot = slotOf(mode, vi);
    const s = getSession(slot);
    if (!s) { go('/'); return; }
    const total = s.ids.length;
    const correct = correctCount(s);
    const answered = answeredCount(s);
    const unanswered = total - answered;
    const pct = total ? Math.round(correct / total * 100) : 0;
    const isExam = mode === 'EXAM';
    const passed = isExam ? pct >= C.EXAM_PASS : null;
    const ringColor = passed === true ? 'var(--correct)' : passed === false ? 'var(--wrong)' : 'var(--primary)';

    let badge = '';
    if (passed === true) badge = '<span class="badge pass">O\'tdingiz ✓ (kerak: ' + C.EXAM_PASS + '%)</span>';
    else if (passed === false) badge = '<span class="badge fail">O\'tmadingiz (kerak: ' + C.EXAM_PASS + '%)</span>';
    let duration = '';
    if (isExam && s.remaining != null) duration = '<div class="muted">Sarflangan vaqt: ' + fmtTime(C.EXAM_SECONDS - s.remaining) + '</div>';

    let review = '';
    s.ids.forEach(function (id, pos) {
      const q = BY_ID[id]; const a = s.answers[pos];
      const ok = a && a.correct;
      const yourColor = a ? (ok ? 'var(--correct)' : 'var(--wrong)') : 'var(--on-variant)';
      review += '<div class="review-item"><div class="review-q">' + (pos + 1) + '. ' + esc(q.question) + '</div>' +
        '<div class="review-line"><span class="dotmark" style="background:' + yourColor + '"></span><span style="color:' + yourColor + '">' +
        (a ? 'Siz: ' + esc(a.selected) : 'Javob berilmagan') + '</span></div>' +
        (ok ? '' : '<div class="review-line"><span class="dotmark" style="background:var(--correct)"></span><span style="color:var(--correct)">To\'g\'ri: ' + esc(q.correct) + '</span></div>') +
        '</div>';
    });

    root.innerHTML = topbar('Natija', '/') +
      '<div class="result-wrap"><div class="score-card">' +
      '<div class="ring" style="background:conic-gradient(' + ringColor + ' ' + (pct * 3.6) + 'deg, var(--surface-variant) 0)">' +
      '<div class="ring-inner"><div class="ring-pct">' + pct + '%</div><div class="ring-sub">' + correct + '/' + total + '</div></div></div>' +
      badge + duration +
      '<div class="stats-row">' +
      '<div class="stat"><b style="color:var(--correct)">' + correct + '</b><span class="muted">To\'g\'ri</span></div>' +
      '<div class="stat"><b style="color:var(--wrong)">' + (total - correct - unanswered) + '</b><span class="muted">Xato</span></div>' +
      '<div class="stat"><b class="muted">' + unanswered + '</b><span class="muted">Javobsiz</span></div>' +
      '</div></div>' +
      '<button class="btn btn-outline btn-block" data-toggle>Javoblarni ko\'rish</button>' +
      '<button class="btn btn-tonal btn-block" data-retry>Qayta urinish</button>' +
      '<button class="btn btn-primary btn-block" data-home>Bosh sahifa</button>' +
      '<div id="review" style="display:none;flex-direction:column;gap:10px;margin-top:6px"><h3>Javoblar tahlili (' + total + ')</h3>' + review + '</div>' +
      donationHTML() + '</div>';

    wireBack(root, function () { go('/'); });
    const rev = root.querySelector('#review');
    root.querySelector('[data-toggle]').onclick = function (e) {
      const show = rev.style.display === 'none';
      rev.style.display = show ? 'flex' : 'none';
      e.target.textContent = show ? 'Javoblarni yashirish' : 'Javoblarni ko\'rish';
    };
    root.querySelector('[data-retry]').onclick = function () {
      delSession(slot);
      go('/quiz/' + mode.toLowerCase() + (vi ? '/' + vi : ''));
    };
    root.querySelector('[data-home]').onclick = function () { go('/'); };
    wireDonation(root);
  }

  // start
  render();
})();
