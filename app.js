/* 电商数据仓库设计 · 刷题应用
 * 纯前端，无需服务器：打开 index.html 即可使用，数据保存在浏览器 localStorage。
 */
(function () {
  'use strict';

  const STORE_KEY = 'dw-quiz-v1';
  const app = document.getElementById('app');
  const tabbar = document.getElementById('tabbar');
  const btnBack = document.getElementById('btnBack');

  const TYPE_LABEL = { single: '单选题', multiple: '多选题', fill: '填空题', short: '简答题', discuss: '讨论题' };
  const CHAPTER_NAME = {};
  QUESTIONS.forEach(q => { if (!CHAPTER_NAME[q.chapter]) CHAPTER_NAME[q.chapter] = KNOWLEDGE[q.chapter] ? KNOWLEDGE[q.chapter].title : `第${q.chapter}章`; });

  // ---------- state ----------
  const defaultState = () => ({
    answers: {},        // qid -> { correct: bool, given: string, ts: number }
    wrong: {},          // qid -> { count, lastTs, resolved: bool }
    settings: { instant: true, autoNext: false, theme: 'light', order: 'seq' },
    session: null,      // { mode, ids, index, results }
  });
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch (e) { return defaultState(); }
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
    renderChrome();
  }
  function qById(id) { return QUESTIONS.find(q => q.id === id); }

  // ---------- answer checking ----------
  function normalize(s) {
    return String(s || '').trim().toLowerCase()
      .replace(/[\s，。,.、；;：:！!？?（）()【】\[\]“”"'‘’]/g, '');
  }
  function checkAnswer(q, given) {
    if (q.type === 'single') return given === q.answer;
    if (q.type === 'multiple') {
      const a = given.split('').filter(Boolean).sort().join('');
      return a === q.answer.split('').sort().join('');
    }
    if (q.type === 'fill') {
      const target = normalize(q.answer);
      const g = normalize(given);
      if (!g) return false;
      // 允许多个可接受写法：英文答案也接受中文全称等常见写法
      const accepted = [target];
      if (target === 'executor') accepted.push(normalize('执行器'));
      if (target === '弹性分布式数据集') accepted.push(normalize('弹性分布式数据集合'), normalize('resilient distributed dataset'), 'rdd');
      return accepted.some(t => g === t || (t.length > 1 && g.includes(t)));
    }
    return null; // 主观题：自评
  }

  // ---------- session helpers ----------
  function filteredQuestions(opts) {
    opts = opts || {};
    let list = QUESTIONS.slice();
    if (opts.chapter && opts.chapter !== 'all') list = list.filter(q => q.chapter === opts.chapter);
    if (opts.types && opts.types.length) list = list.filter(q => opts.types.includes(q.type));
    if (opts.onlyWrong) list = list.filter(q => state.wrong[q.id]);
    if (opts.order === 'random') list = shuffle(list);
    return list;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function startSession(opts) {
    let ids;
    if (opts.ids) ids = opts.ids.slice();
    else {
      const list = filteredQuestions(opts);
      if (!list.length) { toast('没有符合条件的题目'); return; }
      ids = list.map(q => q.id);
    }
    state.session = { mode: opts.mode || 'practice', title: opts.title || '刷题', ids, index: 0, results: {}, answers: {} };
    save();
    go('quiz');
  }

  function recordAnswer(q, correct, given) {
    state.answers[q.id] = { correct, given: typeof given === 'string' ? given : JSON.stringify(given), ts: Date.now() };
    if (correct === false) {
      const w = state.wrong[q.id] || { count: 0 };
      state.wrong[q.id] = { count: w.count + 1, lastTs: Date.now(), resolved: false };
    } else if (correct === true && state.wrong[q.id]) {
      state.wrong[q.id].resolved = true;
    }
    if (state.session) state.session.results[q.id] = correct;
  }

  // ---------- routing ----------
  let route = { name: 'home' };
  const history = [];
  function go(name, params) {
    if (route.name !== name) history.push(route);
    route = Object.assign({ name }, params || {});
    document.onkeydown = null;
    btnBack.hidden = history.length === 0;
    render();
    window.scrollTo({ top: 0 });
  }
  function back() {
    if (state.session && route.name === 'quiz' && !confirmLeave()) return;
    route = history.pop() || { name: 'home' };
    btnBack.hidden = history.length === 0;
    render();
  }
  function confirmLeave() {
    // 刷题中途返回：保留会话即可，无需确认
    return true;
  }

  btnBack.addEventListener('click', back);
  tabbar.addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    history.length = 0;
    go(b.dataset.tab);
  });
  document.getElementById('btnTheme').addEventListener('click', () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    save(); render();
  });

  function renderChrome() {
    document.documentElement.dataset.theme = state.settings.theme;
    [...tabbar.querySelectorAll('button')].forEach(b => {
      b.classList.toggle('active', b.dataset.tab === route.name || (b.dataset.tab === 'practice' && route.name === 'quiz'));
    });
    document.getElementById('btnTheme').textContent = state.settings.theme === 'dark' ? '☀' : '◐';
  }

  function render() {
    renderChrome();
    const views = { home, practice, quiz, wrong, stats, wrongDetail, browse };
    (views[route.name] || home)();
  }

  // ---------- views ----------
  function home() {
    const answered = Object.keys(state.answers).length;
    const correct = Object.values(state.answers).filter(a => a.correct === true).length;
    const wrongCount = Object.keys(state.wrong).length;
    const pct = QUESTIONS.length ? Math.round(answered / QUESTIONS.length * 100) : 0;
    app.innerHTML = `
      <div class="card hero">
        <div class="hero-row">
          <div class="progress-ring" style="--p:${pct}"><div>${pct}%</div></div>
          <div style="min-width:0; flex:1">
            <h1>今天也来刷几题</h1>
            <p>共 ${QUESTIONS.length} 题 · 错题 ${wrongCount} 题待巩固</p>
            <div class="hero-stats">
              <div class="hero-stat"><b>${answered}</b><small>已做</small></div>
              <div class="hero-stat"><b>${answered ? Math.round(correct / answered * 100) : 0}%</b><small>正确率</small></div>
              <div class="hero-stat"><b>${wrongCount}</b><small>错题</small></div>
            </div>
          </div>
        </div>
      </div>

      <div class="home-layout">
        <section class="home-actions">
          <div class="section-head">
            <h2 class="section-title">快速开始</h2>
            <span class="muted small">挑一种方式进入练习</span>
          </div>
          <div class="grid cols-2">
            <button class="menu-btn" data-act="quick"><span class="icon-wrap">⚡</span><b>顺序刷题</b><small>按题型 / 章节顺序</small></button>
            <button class="menu-btn" data-act="random"><span class="icon-wrap">🎲</span><b>随机练习</b><small>打乱顺序抽查</small></button>
            <button class="menu-btn" data-act="wrong"><span class="icon-wrap">🔁</span><b>错题重刷</b><small>只做错过的题</small></button>
            <button class="menu-btn" data-act="browse"><span class="icon-wrap">📖</span><b>浏览题库</b><small>按章节看题</small></button>
          </div>
        </section>

        <section class="card chapter-card">
          <div class="section-head">
            <h2 class="section-title">按章节练习</h2>
          </div>
          <p class="muted small" style="margin:0 0 12px">选择题库范围，然后开始或查看题目。</p>
          <div class="chips" id="chapterChips">
            <button class="chip active" data-chapter="all">全部 ${QUESTIONS.length}</button>
            ${Object.entries(CHAPTER_NAME).map(([c, n]) => `<button class="chip" data-chapter="${c}">${n.replace(/^第/, '')} ${QUESTIONS.filter(q => q.chapter === c).length}</button>`).join('')}
          </div>
          <div class="row wrap" style="margin-top:16px">
            <button class="btn" id="startChapter">开始刷题</button>
            <button class="btn ghost" id="browseChapter">查看题目</button>
          </div>
        </section>
      </div>
    `;
    let selectedChapter = 'all';
    app.querySelector('#chapterChips').addEventListener('click', e => {
      const c = e.target.closest('.chip'); if (!c) return;
      selectedChapter = c.dataset.chapter;
      app.querySelectorAll('#chapterChips .chip').forEach(x => x.classList.toggle('active', x === c));
    });
    app.querySelector('#startChapter').onclick = () => startSession({ mode: 'practice', chapter: selectedChapter, title: selectedChapter === 'all' ? '全部章节' : CHAPTER_NAME[selectedChapter], order: 'seq' });
    app.querySelector('#browseChapter').onclick = () => go('browse', { chapter: selectedChapter });

    app.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'quick') startSession({ mode: 'practice', title: '顺序刷题', order: 'seq' });
      if (act === 'random') startSession({ mode: 'practice', title: '随机练习', order: 'random' });
      if (act === 'wrong') go('wrong');
      if (act === 'browse') go('browse', { chapter: 'all' });
    }));
  }

  function practice() {
    // 保留上次会话入口
    const s = state.session;
    app.innerHTML = `
      <div class="card">
        <h2>自由练习</h2>
        <p class="muted small">选择题型后开始，答题即时判分，错题自动进入错题本。</p>
        <div class="chips" id="typeChips">
          ${['single', 'multiple', 'fill', 'short', 'discuss'].map(t => `<button class="chip ${t === 'single' ? 'active' : ''}" data-type="${t}">${TYPE_LABEL[t]}</button>`).join('')}
        </div>
        <div class="row wrap" style="margin-top:12px">
          <button class="btn" id="startTypes">开始</button>
          <button class="btn ghost" id="startAllTypes">全部题型混合</button>
        </div>
      </div>
      ${s ? `
      <div class="card">
        <div class="row between"><b>继续上次练习</b><span class="badge gray">${s.title}</span></div>
        <p class="muted small">进度 ${s.index + 1} / ${s.ids.length}</p>
        <button class="btn block" id="resume">继续</button>
      </div>` : ''}
    `;
    let selected = new Set(['single']);
    app.querySelector('#typeChips').addEventListener('click', e => {
      const c = e.target.closest('.chip'); if (!c) return;
      const t = c.dataset.type;
      if (selected.has(t)) { selected.delete(t); c.classList.remove('active'); }
      else { selected.add(t); c.classList.add('active'); }
    });
    app.querySelector('#startTypes').onclick = () => startSession({ mode: 'practice', types: [...selected], title: '按题型练习', order: 'seq' });
    app.querySelector('#startAllTypes').onclick = () => startSession({ mode: 'practice', title: '全部题型混合', order: 'seq' });
    const resume = app.querySelector('#resume');
    if (resume) resume.onclick = () => go('quiz');
  }

  // ---------- quiz ----------
  function quiz() {
    const s = state.session;
    if (!s) { go('home'); return; }
    if (s.index >= s.ids.length) { quizResult(); return; }
    s.answers = s.answers || {};
    const q = qById(s.ids[s.index]);
    const prev = s.answers[q.id];
    const autoNext = state.settings.autoNext;
    let given = prev && prev.given !== undefined ? prev.given : '';
    let submitted = !!prev && state.settings.instant;

    app.innerHTML = `
      <div class="narrow">
        <div class="qbar">
          <button class="icon-btn sm" id="prevBtn" title="上一题" ${s.index === 0 ? 'disabled' : ''}>‹</button>
          <span class="count"><b>${s.index + 1}</b> / ${s.ids.length}</span>
          <div class="progress"><i style="width:${(s.index) / s.ids.length * 100}%"></i></div>
          <button class="chip" id="openPalette" title="答题卡">答题卡</button>
          <button class="chip ${autoNext ? 'active' : ''}" id="toggleAuto" title="答对后自动跳到下一题">自动下一题</button>
        </div>
        <div class="card" id="qcard"></div>
      </div>
      <div class="sheet-backdrop" id="paletteBackdrop"></div>
      <div class="sheet" id="paletteSheet" hidden>
        <div class="row between" style="margin-bottom:12px">
          <b>答题卡</b>
          <button class="icon-btn sm" id="closePalette">✕</button>
        </div>
        <div class="palette" id="paletteGrid"></div>
        <div class="palette-legend small muted">
          <span><i class="dot ok"></i>答对</span>
          <span><i class="dot bad"></i>答错</span>
          <span><i class="dot warn"></i>已作答</span>
          <span><i class="dot"></i>未作答</span>
        </div>
      </div>
    `;
    const goto = i => {
      if (i < 0 || i >= s.ids.length) return;
      s.index = i; save(); quiz();
    };
    app.querySelector('#prevBtn').onclick = () => goto(s.index - 1);
    app.querySelector('#toggleAuto').onclick = () => {
      state.settings.autoNext = !state.settings.autoNext;
      save(); quiz();
    };

    // 答题卡
    const sheet = app.querySelector('#paletteSheet');
    const backdrop = app.querySelector('#paletteBackdrop');
    const openPalette = () => {
      app.querySelector('#paletteGrid').innerHTML = s.ids.map((id, i) => {
        const r = s.results[id];
        const cls = r === true ? 'ok' : r === false ? 'bad' : (r === undefined && s.answers && s.answers[id]) ? 'warn' : '';
        return `<button class="palette-btn ${cls} ${i === s.index ? 'current' : ''}" data-i="${i}">${i + 1}</button>`;
      }).join('');
      sheet.hidden = false; backdrop.classList.add('show');
    };
    const closePalette = () => { sheet.hidden = true; backdrop.classList.remove('show'); };
    app.querySelector('#openPalette').onclick = openPalette;
    app.querySelector('#closePalette').onclick = closePalette;
    backdrop.onclick = closePalette;
    app.querySelector('#paletteGrid').onclick = e => {
      const b = e.target.closest('.palette-btn'); if (!b) return;
      closePalette(); goto(+b.dataset.i);
    };

    // 键盘快捷键（桌面）
    document.onkeydown = e => {
      if (e.target.matches('input, textarea')) return;
      if (e.key === 'ArrowLeft') goto(s.index - 1);
      if (e.key === 'ArrowRight') goto(s.index + 1);
    };
    renderQuestion();

    function renderQuestion() {
      const card = app.querySelector('#qcard');
      const showFeedback = submitted;
      const correct = submitted ? checkAnswer(q, given) : null;
      const meta = `
        <div class="q-meta">
          <span class="badge">${TYPE_LABEL[q.type]}</span>
          <span class="badge gray">${CHAPTER_NAME[q.chapter]}</span>
          <span class="badge gray">#${q.id}</span>
          ${state.wrong[q.id] ? `<span class="badge bad">错过 ${state.wrong[q.id].count} 次</span>` : ''}
        </div>`;
      let input = '';
      if (q.type === 'single' || q.type === 'multiple') {
        input = `<div class="options">${q.options.map(o => {
          const sel = q.type === 'multiple' ? given.includes(o.key) : given === o.key;
          const isCorrect = q.type === 'multiple' ? q.answer.includes(o.key) : q.answer === o.key;
          let cls = 'option';
          if (showFeedback) {
            cls += ' locked';
            if (isCorrect) cls += ' correct';
            else if (sel) cls += ' wrong';
          } else if (sel) cls += ' selected';
          return `<div class="${cls}" data-key="${o.key}">
            <span class="key">${o.key}</span><span class="txt">${escapeHtml(o.text)}</span>
          </div>`;
        }).join('')}</div>`;
      } else if (q.type === 'fill') {
        input = `<input class="fill-input" id="fillInput" placeholder="请输入答案" value="${escapeAttr(showFeedback ? given : given)}" ${showFeedback ? 'disabled' : ''} />`;
      } else {
        input = `<textarea class="short-input" id="shortInput" placeholder="写下你的要点（提交后与参考答案对照自评）" ${showFeedback ? 'disabled' : ''}>${escapeHtml(given)}</textarea>`;
      }

      let feedback = '';
      if (showFeedback) {
        if (correct === true) feedback = `<div class="feedback ok"><b>✓ 回答正确</b><div class="answer-line">正确答案：<span class="k">${escapeHtml(displayAnswer(q))}</span></div></div>`;
        else if (correct === false) feedback = `<div class="feedback bad"><b>✗ 回答错误</b><div class="answer-line">你的答案：${escapeHtml(displayGiven(q, given))}<br>正确答案：<span class="k">${escapeHtml(displayAnswer(q))}</span></div></div>`;
        else feedback = `<div class="feedback warn"><b>主观题 · 自评</b><div class="answer-line">请对照下方参考答案给自己打分。</div></div>`;
        const k = KNOWLEDGE[q.chapter];
        if (k) feedback += `<div class="knowledge"><h4>📌 知识点 · ${k.title}</h4><ul>${k.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></div>`;
        if (REFERENCE[q.id]) feedback += `<div class="knowledge"><h4>📝 参考答案</h4><div class="ref">${escapeHtml(REFERENCE[q.id])}</div></div>`;
      }

      card.innerHTML = `${meta}
        <p class="q-stem"><span class="num">${q.id}.</span>${escapeHtml(q.stem)}</p>
        ${input}
        ${feedback}
        <div class="actions">
          ${showFeedback ? `
            ${correct === null ? `<button class="btn ghost" id="selfOk">自评：答对</button><button class="btn danger" id="selfBad">自评：答错</button>` : ''}
            ${s.index > 0 ? `<button class="btn outline" id="prevBtn2">上一题</button>` : ''}
            <button class="btn" id="nextBtn">${s.index + 1 < s.ids.length ? '下一题' : '查看结果'}</button>
          ` : `
            <button class="btn ghost" id="skipBtn">跳过</button>
            <button class="btn" id="submitBtn">提交</button>
          `}
        </div>`;

      if (!showFeedback) {
        if (q.type === 'single' || q.type === 'multiple') {
          card.querySelectorAll('.option').forEach(el => el.onclick = () => {
            const k = el.dataset.key;
            if (q.type === 'multiple') {
              given = given.includes(k) ? given.replace(k, '') : given + k;
            } else {
              given = k;
            }
            renderQuestion();
          });
        } else if (q.type === 'fill') {
          card.querySelector('#fillInput').addEventListener('input', e => { given = e.target.value; });
        } else {
          card.querySelector('#shortInput').addEventListener('input', e => { given = e.target.value; });
        }
        card.querySelector('#submitBtn').onclick = () => submit();
        card.querySelector('#skipBtn').onclick = () => { s.index++; save(); quiz(); };
      } else {
        const next = card.querySelector('#nextBtn');
        next.onclick = () => { s.index++; save(); quiz(); };
        const prev2 = card.querySelector('#prevBtn2');
        if (prev2) prev2.onclick = () => goto(s.index - 1);
        if (correct === null) {
          card.querySelector('#selfOk').onclick = () => { recordAnswer(q, true, given); s.answers[q.id] = { correct: true, given }; save(); quiz(); };
          card.querySelector('#selfBad').onclick = () => { recordAnswer(q, false, given); s.answers[q.id] = { correct: false, given }; save(); quiz(); };
        }
      }
    }

    function submit() {
      if ((q.type === 'single' || q.type === 'multiple') && !given) { toast('请先选择答案'); return; }
      if (q.type === 'fill' && !String(given).trim()) { toast('请先填写答案'); return; }
      const c = checkAnswer(q, given);
      submitted = true;
      if (q.type === 'short' || q.type === 'discuss') {
        // 主观题：先展示参考答案，等待自评
        renderQuestion(); return;
      }
      recordAnswer(q, c, given);
      if (state.session) state.session.answers[q.id] = { correct: c, given };
      save(); renderQuestion();
      if (c === false) toast('答错了，看看下面的正确答案和知识点');
      else if (c === true && state.settings.autoNext) {
        setTimeout(() => { s.index++; save(); quiz(); }, 650);
      }
    }
  }

  function quizResult() {
    const s = state.session;
    const results = s.ids.map(id => s.results[id]).filter(r => r !== undefined);
    const right = results.filter(r => r === true).length;
    const total = results.length;
    const pct = total ? Math.round(right / total * 100) : 0;
    app.innerHTML = `
      <div class="narrow">
        <div class="card hero" style="text-align:center">
          <p style="margin:0 0 4px; font-size:13px; opacity:.9">本轮正确率</p>
          <div style="font-size:50px;font-weight:800;letter-spacing:-.03em;line-height:1.2">${pct}%</div>
          <div class="hero-stats" style="justify-content:center">
            <div class="hero-stat"><b>${total}</b><small>本轮题数</small></div>
            <div class="hero-stat"><b>${right}</b><small>答对</small></div>
            <div class="hero-stat"><b>${total - right}</b><small>答错</small></div>
          </div>
        </div>
        <div class="grid" style="gap:10px">
          <button class="btn block" id="redoWrong">重刷本轮错题</button>
          <button class="btn ghost block" id="again">再来一轮</button>
          <button class="btn outline block" id="toHome">返回首页</button>
        </div>
      </div>
    `;
    app.querySelector('#redoWrong').onclick = () => {
      const wrongIds = s.ids.filter(id => s.results[id] === false);
      if (!wrongIds.length) { toast('本轮没有错题 🎉'); return; }
      state.session = { mode: 'practice', title: '本轮错题', ids: wrongIds, index: 0, results: {}, answers: {} };
      save(); go('quiz');
    };
    app.querySelector('#again').onclick = () => {
      state.session = { mode: 'practice', title: s.title, ids: shuffle(s.ids), index: 0, results: {}, answers: {} };
      save(); go('quiz');
    };
    app.querySelector('#toHome').onclick = () => { state.session = null; save(); history.length = 0; go('home'); };
  }

  // ---------- wrong book ----------
  function wrong() {
    const entries = Object.entries(state.wrong).map(([id, w]) => ({ q: qById(+id), w })).filter(e => e.q);
    const unresolved = entries.filter(e => !e.w.resolved);
    app.innerHTML = `
      <div class="card">
        <div class="row between">
          <h2 style="margin:0">错题本</h2>
          <span class="badge bad">${entries.length} 题</span>
        </div>
        <p class="muted small" style="margin:8px 0 0">答错的题会自动收录；之后答对会标记为已订正。</p>
        <div class="row wrap" style="margin-top:12px">
          <button class="btn" id="redoAll" ${entries.length ? '' : 'disabled'}>重刷全部错题</button>
          <button class="btn ghost" id="redoUnresolved" ${unresolved.length ? '' : 'disabled'}>重刷未订正 (${unresolved.length})</button>
          <button class="btn danger" id="clear" ${entries.length ? '' : 'disabled'}>清空</button>
        </div>
      </div>
      <div class="card">
        ${entries.length ? entries.sort((a, b) => b.w.lastTs - a.w.lastTs).map(e => `
          <div class="list-item" data-id="${e.q.id}">
            <span class="idx ${e.w.resolved ? 'ok' : 'bad'}">${e.q.id}</span>
            <span class="body">${escapeHtml(e.q.stem)}</span>
            <span class="meta">${e.w.resolved ? '<span class="badge ok">已订正</span>' : '<span class="badge bad">×' + e.w.count + '</span>'}</span>
          </div>`).join('') : `<div class="empty"><div class="big">🎉</div>还没有错题，继续保持！</div>`}
      </div>
    `;
    const bind = (sel, fn) => { const el = app.querySelector(sel); if (el) el.onclick = fn; };
    bind('#redoAll', () => startSession({ mode: 'wrong', onlyWrong: true, title: '错题重刷', order: 'random' }));
    bind('#redoUnresolved', () => {
      const ids = unresolved.map(e => e.q.id);
      state.session = { mode: 'wrong', title: '未订正错题', ids, index: 0, results: {}, answers: {} };
      save(); go('quiz');
    });
    bind('#clear', () => { if (confirm('确定清空错题本？')) { state.wrong = {}; save(); render(); } });
    app.querySelectorAll('.list-item').forEach(el => el.onclick = () => go('wrongDetail', { id: +el.dataset.id }));
  }

  function wrongDetail() {
    const q = qById(route.id);
    const w = state.wrong[q.id];
    const a = state.answers[q.id];
    const k = KNOWLEDGE[q.chapter];
    app.innerHTML = `
      <div class="card">
        <div class="q-meta">
          <span class="badge">${TYPE_LABEL[q.type]}</span>
          <span class="badge gray">${CHAPTER_NAME[q.chapter]}</span>
          <span class="badge bad">错 ${w ? w.count : 0} 次</span>
        </div>
        <p class="q-stem">${escapeHtml(q.stem)}</p>
        ${q.options.length ? `<div class="options">${q.options.map(o => {
          const isCorrect = q.type === 'multiple' ? q.answer.includes(o.key) : q.answer === o.key;
          const wasGiven = a && (q.type === 'multiple' ? (a.given || '').includes(o.key) : a.given === o.key);
          return `<div class="option locked ${isCorrect ? 'correct' : wasGiven ? 'wrong' : ''}"><span class="key">${o.key}</span><span class="txt">${escapeHtml(o.text)}</span></div>`;
        }).join('')}</div>` : ''}
        <div class="feedback ${a && a.correct ? 'ok' : 'bad'}" style="margin-top:14px">
          <div class="answer-line">正确答案：<span class="k">${escapeHtml(displayAnswer(q))}</span></div>
          ${a ? `<div class="answer-line small">你上次作答：${escapeHtml(displayGiven(q, a.given))}</div>` : ''}
        </div>
        ${k ? `<div class="knowledge"><h4>📌 知识点 · ${k.title}</h4><ul>${k.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></div>` : ''}
        ${REFERENCE[q.id] ? `<div class="knowledge"><h4>📝 参考答案</h4><div class="ref">${escapeHtml(REFERENCE[q.id])}</div></div>` : ''}
        <div class="actions">
          <button class="btn" id="redoOne">立即重做</button>
          <button class="btn ghost" id="delOne">移出错题本</button>
        </div>
      </div>
    `;
    app.querySelector('#redoOne').onclick = () => startSession({ mode: 'wrong', onlyWrong: false, ids: [q.id], title: '错题重做' });
    app.querySelector('#delOne').onclick = () => { delete state.wrong[q.id]; save(); go('wrong'); };
  }

  // ---------- browse ----------
  function browse() {
    const chapter = route.chapter || 'all';
    const list = chapter === 'all' ? QUESTIONS : QUESTIONS.filter(q => q.chapter === chapter);
    app.innerHTML = `
      <div class="card">
        <h2>浏览题库</h2>
        <div class="chips" id="browseChips">
          <button class="chip ${chapter === 'all' ? 'active' : ''}" data-chapter="all">全部 ${QUESTIONS.length}</button>
          ${Object.entries(CHAPTER_NAME).map(([c, n]) => `<button class="chip ${chapter === c ? 'active' : ''}" data-chapter="${c}">${n.replace(/^第/, '')} ${QUESTIONS.filter(q => q.chapter === c).length}</button>`).join('')}
        </div>
      </div>
      <div class="card">
        ${list.map(q => `
          <div class="list-item" data-id="${q.id}">
            <span class="idx" style="${state.answers[q.id] ? (state.answers[q.id].correct ? 'background:var(--ok-soft);color:var(--ok);border-color:transparent' : 'background:var(--bad-soft);color:var(--bad);border-color:transparent') : ''}">${q.id}</span>
            <span class="body">${escapeHtml(q.stem)}</span>
            <span class="meta">${TYPE_LABEL[q.type]}</span>
          </div>`).join('')}
      </div>
    `;
    app.querySelector('#browseChips').addEventListener('click', e => {
      const c = e.target.closest('.chip'); if (!c) return;
      go('browse', { chapter: c.dataset.chapter });
    });
    app.querySelectorAll('.list-item').forEach(el => el.onclick = () => go('wrongDetail', { id: +el.dataset.id }));
  }

  // ---------- stats ----------
  function stats() {
    const answered = Object.entries(state.answers);
    const right = answered.filter(([, a]) => a.correct === true).length;
    const chRows = Object.entries(CHAPTER_NAME).map(([c, name]) => {
      const qs = QUESTIONS.filter(q => q.chapter === c);
      const done = qs.filter(q => state.answers[q.id]);
      const ok = done.filter(q => state.answers[q.id].correct).length;
      const pct = done.length ? Math.round(ok / done.length * 100) : 0;
      return `<div class="chapter-row">
        <span class="name">${escapeHtml(name)}</span>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <span class="val">${done.length}/${qs.length}</span>
      </div>`;
    }).join('');
    app.innerHTML = `
      <div class="stat-tiles">
        <div class="tile"><b>${answered.length}</b><small>已答题数</small></div>
        <div class="tile"><b>${answered.length ? Math.round(right / answered.length * 100) + '%' : '—'}</b><small>正确率</small></div>
        <div class="tile"><b>${Object.keys(state.wrong).length}</b><small>错题数</small></div>
      </div>
      <div class="stats-layout">
        <div class="card">
          <h2>各章节掌握情况</h2>
          ${chRows}
        </div>
        <div class="card">
          <h2>数据管理</h2>
          <p class="muted small" style="margin:8px 0 0">答题记录保存在本机浏览器中。换设备或清理浏览器数据会丢失，可先导出备份。</p>
          <div class="row wrap" style="margin-top:12px">
            <button class="btn ghost sm" id="export">导出备份</button>
            <button class="btn outline sm" id="import">导入备份</button>
            <button class="btn danger sm" id="reset">清空全部记录</button>
          </div>
          <input type="file" id="importFile" accept="application/json" hidden />
        </div>
      </div>
    `;
    app.querySelector('#export').onclick = () => {
      const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'shuati-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      URL.revokeObjectURL(a.href);
    };
    app.querySelector('#import').onclick = () => app.querySelector('#importFile').click();
    app.querySelector('#importFile').onchange = ev => {
      const f = ev.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const data = JSON.parse(r.result);
          state = Object.assign(defaultState(), data);
          save(); render(); toast('导入成功');
        } catch (e) { toast('文件格式不正确'); }
      };
      r.readAsText(f);
    };
    app.querySelector('#reset').onclick = () => {
      if (confirm('确定清空所有答题记录和错题？')) { state = defaultState(); save(); render(); }
    };
  }

  // ---------- helpers ----------
  function displayAnswer(q) {
    if (q.type === 'discuss') return '无标准答案（讨论题，见知识点与参考方向）';
    if (q.type === 'short') return '参考要点见下方';
    return q.answer;
  }
  function displayGiven(q, given) {
    if (!given) return '（未作答）';
    if (q.type === 'single' || q.type === 'multiple') {
      return given.split('').sort().map(k => {
        const o = q.options.find(x => x.key === k);
        return o ? `${k}. ${o.text}` : k;
      }).join('；');
    }
    return given;
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function escapeAttr(s) { return escapeHtml(s); }
  let toastTimer;
  function toast(msg) {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // ---------- start ----------
  render();
})();
