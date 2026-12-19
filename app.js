/* 期末续命站：电商数据仓库设计 · 数据库原理 · 大数据分析 · 数据结构
 * 纯前端，无需服务器：打开 index.html 即可使用，数据保存在浏览器 localStorage。
 * 四门课程的答题记录、错题本、练习会话完全独立。
 */
(function () {
  'use strict';

  const STORE_KEY = 'dw-quiz-v1';
  const app = document.getElementById('app');
  const tabbar = document.getElementById('tabbar');
  const btnBack = document.getElementById('btnBack');
  const btnCourse = document.getElementById('btnCourse');

  const TYPE_LABEL = {
    single: '单选题', multiple: '多选题', judge: '判断题', fill: '填空题',
    short: '简答题', comprehensive: '综合题', design: '设计题', discuss: '讨论题'
  };
  const TYPE_ORDER = ['single', 'multiple', 'judge', 'fill', 'short', 'comprehensive', 'design', 'discuss'];
  const SUBJECTIVE = new Set(['short', 'comprehensive', 'design', 'discuss']);
  const WRONG_QUIPS = [
    '这题不怪你，题干长得像毕业论文。',
    '你的答案很有创意，可惜阅卷老师不认创意。',
    '差一点点——差的是整个知识点。',
    '你精准地避开了所有正确选项，这也是一种天赋。',
    '错一次记一辈子，这波其实不亏。',
    '你的直觉很勇敢，方向很自由。',
    '标准答案选择了别人，但知识点还可以追回来。',
    '错题 +1，离上岸又远了一步（开玩笑的）。',
    '错得很有个性，但考试只认标准答案。',
    '其实你会，只是刚才脑子里先跳出了别的。'
  ];

  const DW_CHAPTERS = {};
  Object.entries(KNOWLEDGE).forEach(([k, v]) => { DW_CHAPTERS[k] = v.title; });

  const COURSES = [
    {
      id: 'dw', code: 'DW', name: '电商数据仓库设计', subtitle: '大数据 · Spark · 数据仓库',
      desc: '大数据概念、Spark 运行架构与 RDD、Spark SQL、Streaming 与综合案例。',
      chapters: DW_CHAPTERS, questions: QUESTIONS, knowledge: KNOWLEDGE, reference: REFERENCE
    },
    {
      id: 'db', code: 'DB', name: '数据库原理', subtitle: '关系模型 · SQL · 事务与设计',
      desc: '绪论、关系模型、SQL、安全性、关系数据理论、数据库设计与事务并发。',
      chapters: DB_CHAPTERS, questions: DB_QUESTIONS, knowledge: DB_KNOWLEDGE, reference: DB_REFERENCE
    },
    {
      id: 'bd', code: 'BD', name: '大数据分析', subtitle: '统计分析 · 机器学习 · 深度学习',
      desc: '大数据概述、Excel 统计分析、回归与聚类、推荐系统、文本挖掘、启发式算法、SVM 与神经网络。',
      chapters: BD_CHAPTERS, questions: BD_QUESTIONS, knowledge: BD_KNOWLEDGE, reference: BD_REFERENCE
    },
    {
      id: 'ds', code: 'DS', name: '数据结构', subtitle: '线性表 · 树 · 图 · 查找排序',
      desc: '绪论、线性表、栈和队列、串、树与二叉树、图、查找、排序，含参考答案与解析。',
      chapters: DS_CHAPTERS, questions: DS_QUESTIONS, knowledge: DS_KNOWLEDGE, reference: DS_REFERENCE,
      selfEval: true
    }
  ];

  // ---------- state ----------
  const defaultCourseState = () => ({ answers: {}, wrong: {}, session: null });
  const defaultState = () => ({
    settings: { instant: true, autoNext: false, theme: 'light', order: 'seq' },
    lastCourse: null,
    courses: {},
    exam: null
  });
  let state = load();

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) { /* ignore */ }
    if (!raw) return defaultState();
    let data;
    try { data = JSON.parse(raw); } catch (e) { return defaultState(); }
    const s = defaultState();
    s.settings = Object.assign(s.settings, data.settings || {});
    if (data.courses) {
      s.courses = data.courses;
      s.lastCourse = data.lastCourse || null;
    } else {
      // 兼容旧版单课程数据：整份记录归属到“电商数据仓库设计”
      s.courses = { dw: { answers: data.answers || {}, wrong: data.wrong || {}, session: data.session || null } };
      s.lastCourse = (data.answers && Object.keys(data.answers).length) || data.wrong || data.session ? 'dw' : null;
    }
    Object.values(s.courses).forEach(c => {
      c.answers = c.answers || {};
      c.wrong = c.wrong || {};
      c.session = c.session || null;
    });
    s.exam = data.exam || null;
    if (!COURSES.some(c => c.id === s.lastCourse)) s.lastCourse = null;
    return s;
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
    renderChrome();
  }
  function cur() { return COURSES.find(c => c.id === state.lastCourse) || null; }
  function cs() {
    const c = cur();
    if (!c) return null;
    if (!state.courses[c.id]) state.courses[c.id] = defaultCourseState();
    return state.courses[c.id];
  }
  function courseState(id) {
    if (!state.courses[id]) state.courses[id] = defaultCourseState();
    return state.courses[id];
  }
  function qById(id) {
    const c = cur();
    return c ? c.questions.find(q => q.id === id) : null;
  }

  // ---------- answer checking ----------
  function normalize(s) {
    return String(s || '').trim().toLowerCase()
      .replace(/[\s，。,.、；;：:！!？?（）()【】\[\]“”"'‘’]/g, '');
  }
  function checkAnswer(q, given) {
    if (q.answer === null || q.answer === undefined || q.answer === '') return null; // 原卷未提供答案：自评
    if (q.type === 'judge') return given === q.answer;
    if (q.type === 'single') return given === q.answer;
    if (q.type === 'multiple') {
      const a = given.split('').filter(Boolean).sort().join('');
      return a === q.answer.split('').sort().join('');
    }
    if (q.type === 'fill') {
      const target = normalize(q.answer);
      const g = normalize(given);
      if (!g) return false;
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
    const c = cur();
    if (!c) return [];
    let list = c.questions.slice();
    if (opts.chapter && opts.chapter !== 'all') list = list.filter(q => q.chapter === opts.chapter);
    if (opts.types && opts.types.length) list = list.filter(q => opts.types.includes(q.type));
    if (opts.onlyWrong) list = list.filter(q => cs().wrong[q.id]);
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
    const S = cs();
    if (!S) { go('courses'); return; }
    let ids;
    if (opts.ids) ids = opts.ids.slice();
    else {
      const list = filteredQuestions(opts);
      if (!list.length) { toast('没有符合条件的题目'); return; }
      ids = list.map(q => q.id);
    }
    S.session = { mode: opts.mode || 'practice', title: opts.title || '刷题', ids, index: 0, results: {}, answers: {} };
    save();
    go('quiz');
  }
  function recordAnswer(q, correct, given) {
    const S = cs();
    S.answers[q.id] = { correct, given: typeof given === 'string' ? given : JSON.stringify(given), ts: Date.now() };
    if (correct === false) {
      const w = S.wrong[q.id] || { count: 0 };
      S.wrong[q.id] = { count: w.count + 1, lastTs: Date.now(), resolved: false };
    } else if (correct === true && S.wrong[q.id]) {
      S.wrong[q.id].resolved = true;
    }
    if (S.session) S.session.results[q.id] = correct;
  }

  // ---------- routing ----------
  let route = { name: cur() ? 'home' : 'courses' };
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
    route = history.pop() || { name: cur() ? 'home' : 'courses' };
    btnBack.hidden = history.length === 0;
    render();
  }
  function selectCourse(id, target) {
    if (!state.courses[id]) state.courses[id] = defaultCourseState();
    state.lastCourse = id;
    save();
    history.length = 0;
    route = { name: 'home' };
    btnBack.hidden = true;
    render();
    window.scrollTo({ top: 0 });
  }

  btnBack.addEventListener('click', back);
  tabbar.addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    history.length = 0;
    if (!cur() && b.dataset.tab !== 'fun' && b.dataset.tab !== 'exam') { go('courses'); return; }
    go(b.dataset.tab);
  });
  document.querySelector('.brand').addEventListener('click', () => go('courses'));
  btnCourse.addEventListener('click', () => go('courses'));
  document.getElementById('btnTheme').addEventListener('click', () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    save(); render();
  });

  function renderChrome() {
    document.documentElement.dataset.theme = state.settings.theme;
    const inExam = /^exam/.test(route.name) && state.exam;
    const examCourse = inExam ? COURSES.find(x => x.id === state.exam.courseId) : null;
    const c = examCourse || cur();
    document.documentElement.dataset.course = c ? c.id : '';
    const title = document.querySelector('.brand-title');
    const sub = document.querySelector('.brand-sub');
    const logo = document.querySelector('.logo');
    if (title) title.textContent = c ? c.name : '期末续命站';
    if (sub) sub.textContent = inExam ? '模拟考试 · 100 分' : c ? c.subtitle : '四门课程 · 独立进度';
    if (logo) logo.textContent = c ? c.code : '60';
    btnCourse.querySelector('b').textContent = c ? c.code : '课程';
    [...tabbar.querySelectorAll('button')].forEach(b => {
      const on = b.dataset.tab === route.name ||
        (b.dataset.tab === 'practice' && route.name === 'quiz') ||
        (b.dataset.tab === 'exam' && /^exam/.test(route.name)) ||
        (b.dataset.tab === 'browse' && route.name === 'browse');
      b.classList.toggle('active', on);
    });
    document.getElementById('btnTheme').textContent = state.settings.theme === 'dark' ? '☀' : '◐';
  }

  function render() {
    renderChrome();
    const views = { courses, home, practice, quiz, wrong, stats, wrongDetail, browse, fun, exam, examQuiz, examResult };
    (views[route.name] || home)();
  }

  // ---------- 课程选择 ----------
  function courses() {
    app.innerHTML = `
      <section class="page-head">
        <span class="eyebrow">期末续命站</span>
        <h1>今天想续哪门课？</h1>
        <p>四门课的题库、进度、错题本各管各的，互不打扰。选一门，开始续命。</p>
      </section>
      <div class="course-grid">
        ${COURSES.map(courseCard).join('')}
      </div>
      <p class="muted small center" style="margin-top:6px">答题记录保存在本机浏览器，可在“统计”里导出备份。</p>
    `;
    app.querySelectorAll('.course-card').forEach(card => {
      const id = card.dataset.id;
      card.querySelector('[data-act="enter"]').onclick = () => selectCourse(id);
      card.querySelector('[data-act="browse"]').onclick = () => { selectCourse(id); go('browse', { chapter: 'all' }); };
      card.addEventListener('click', e => {
        if (e.target.closest('button')) return;
        selectCourse(id);
      });
    });
  }

  function courseCard(c) {
    const S = state.courses[c.id] || { answers: {}, wrong: {} };
    const answers = S.answers || {};
    const answered = Object.keys(answers).length;
    const total = c.questions.length;
    const right = Object.values(answers).filter(a => a.correct === true).length;
    const acc = answered ? Math.round(right / answered * 100) : 0;
    const wrong = Object.keys(S.wrong || {}).length;
    const pct = total ? Math.round(answered / total * 100) : 0;
    const counts = {};
    c.questions.forEach(q => { counts[q.type] = (counts[q.type] || 0) + 1; });
    const mix = TYPE_ORDER.filter(t => counts[t]).map(t => `<span>${TYPE_LABEL[t]} ${counts[t]}</span>`).join('');
    return `
      <article class="course-card" data-id="${c.id}" data-course="${c.id}" tabindex="0">
        <div class="course-top">
          <span class="course-logo">${c.code}</span>
          <div class="course-name">
            <h2>${escapeHtml(c.name)}</h2>
            <p>${escapeHtml(c.desc)}</p>
          </div>
          <span class="badge gray">${total} 题</span>
        </div>
        <div class="course-mix">${mix}</div>
        <div class="course-progress">
          <div class="course-progress-head"><span>学习进度</span><b>${pct}%</b></div>
          <div class="bar"><i style="width:${pct}%"></i></div>
        </div>
        <div class="course-stats">
          <div><b>${answered}</b><small>已做</small></div>
          <div><b>${answered ? acc + '%' : '—'}</b><small>正确率</small></div>
          <div><b>${wrong}</b><small>错题</small></div>
        </div>
        <div class="course-actions">
          <button class="btn" data-act="enter">进入课程</button>
          <button class="btn outline" data-act="browse">浏览题库</button>
        </div>
      </article>`;
  }

  // ---------- 课程首页 ----------
  function home() {
    const c = cur();
    if (!c) { courses(); return; }
    const S = cs();
    const total = c.questions.length;
    const answered = Object.keys(S.answers).length;
    const correct = Object.values(S.answers).filter(a => a.correct === true).length;
    const wrongCount = Object.entries(S.wrong).filter(([, w]) => !w.resolved).length;
    const wrongAll = Object.keys(S.wrong).length;
    const pct = total ? Math.round(answered / total * 100) : 0;
    const chapters = Object.entries(c.chapters).map(([key, name]) => ({
      key, name, count: c.questions.filter(q => q.chapter === key).length
    })).filter(x => x.count > 0);

    app.innerHTML = `
      <div class="card hero">
        <div class="hero-top">
          <span class="hero-tag">${c.code} · 当前课程</span>
          <button class="hero-switch" id="switchCourse">切换课程</button>
        </div>
        <div class="hero-row">
          <div class="progress-ring" style="--p:${pct}"><div>${pct}%</div></div>
          <div style="min-width:0; flex:1">
            <h1>今天也来刷几题</h1>
            <p>${escapeHtml(c.name)} · 共 ${total} 题 · 错题 ${wrongCount} 题待巩固</p>
            <div class="hero-stats">
              <div class="hero-stat"><b>${answered}</b><small>已做</small></div>
              <div class="hero-stat"><b>${answered ? Math.round(correct / answered * 100) : 0}%</b><small>正确率</small></div>
              <div class="hero-stat"><b>${wrongAll}</b><small>错题</small></div>
            </div>
          </div>
        </div>
      </div>

      <button class="fun-strip exam-strip" data-act="exam">
        <span class="fun-strip-emoji">🎓</span>
        <span class="fun-strip-copy">
          <b>模拟考试 <span class="fun-strip-badge">100 分</span></b>
          <span class="fun-strip-games">
            <em>随机组卷</em>
            <em>交卷批改</em>
            <em>错题复盘</em>
          </span>
          <small>挑一门课，20 道客观题，看看自己能考几分</small>
        </span>
        <span class="fun-strip-go">去考试 →</span>
      </button>

      <button class="fun-strip" data-act="fun">
        <span class="fun-strip-emoji">🎡</span>
        <span class="fun-strip-copy">
          <b>摸鱼专区 <span class="fun-strip-badge">彩蛋</span></b>
          <span class="fun-strip-games">
            <em>今天吃什么大转盘</em>
            <em>该不该翘课</em>
            <em>期末成绩预测</em>
          </span>
          <small>刷累了进来转一把，不耽误（太多）学习</small>
        </span>
        <span class="fun-strip-go">去摸鱼 →</span>
      </button>

      <div class="home-layout">
        <section class="home-actions">
          <div class="section-head">
            <h2 class="section-title">快速开始</h2>
            <span class="muted small">挑一种方式进入练习</span>
          </div>
          <div class="grid cols-2">
            <button class="menu-btn" data-act="quick"><span class="icon-wrap">⚡</span><b>顺序刷题</b><small>按章节与题型顺序</small></button>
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
            <button class="chip active" data-chapter="all">全部 ${total}</button>
            ${chapters.map(x => `<button class="chip" data-chapter="${x.key}">${escapeHtml(x.name.replace(/^第/, ''))} ${x.count}</button>`).join('')}
          </div>
          <div class="row wrap" style="margin-top:16px">
            <button class="btn" id="startChapter">开始刷题</button>
            <button class="btn ghost" id="browseChapter">查看题目</button>
          </div>
        </section>
      </div>
    `;

    let selectedChapter = 'all';
    app.querySelector('#switchCourse').onclick = () => go('courses');
    app.querySelector('#chapterChips').addEventListener('click', e => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      selectedChapter = chip.dataset.chapter;
      app.querySelectorAll('#chapterChips .chip').forEach(x => x.classList.toggle('active', x === chip));
    });
    app.querySelector('#startChapter').onclick = () => startSession({
      mode: 'practice', chapter: selectedChapter,
      title: selectedChapter === 'all' ? `${c.name} · 全部章节` : c.chapters[selectedChapter],
      order: 'seq'
    });
    app.querySelector('#browseChapter').onclick = () => go('browse', { chapter: selectedChapter });

    app.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'quick') startSession({ mode: 'practice', title: `${c.name} · 顺序刷题`, order: 'seq' });
      if (act === 'random') startSession({ mode: 'practice', title: `${c.name} · 随机练习`, order: 'random' });
      if (act === 'wrong') go('wrong');
      if (act === 'browse') go('browse', { chapter: 'all' });
      if (act === 'fun') go('fun');
      if (act === 'exam') go('exam');
    }));
  }

  // ---------- 自由练习 ----------
  function practice() {
    const c = cur();
    if (!c) { courses(); return; }
    const S = cs();
    const present = TYPE_ORDER.filter(t => c.questions.some(q => q.type === t));
    const counts = {};
    c.questions.forEach(q => { counts[q.type] = (counts[q.type] || 0) + 1; });
    const s = S.session;
    app.innerHTML = `
      <div class="card">
        <h2>自由练习 · ${escapeHtml(c.name)}</h2>
        <p class="muted small">选择题型后开始，答题即时判分，错题自动进入错题本。</p>
        <div class="chips" id="typeChips">
          ${present.map((t, i) => `<button class="chip ${i === 0 ? 'active' : ''}" data-type="${t}">${TYPE_LABEL[t]} ${counts[t]}</button>`).join('')}
        </div>
        <div class="row wrap" style="margin-top:12px">
          <button class="btn" id="startTypes">开始</button>
          <button class="btn ghost" id="startAllTypes">全部题型混合</button>
        </div>
      </div>
      ${s ? `
      <div class="card">
        <div class="row between"><b>继续上次练习</b><span class="badge gray">${escapeHtml(s.title || '')}</span></div>
        <p class="muted small">进度 ${s.index + 1} / ${s.ids.length}</p>
        <button class="btn block" id="resume">继续</button>
      </div>` : ''}
    `;
    const selected = new Set([present[0]]);
    app.querySelector('#typeChips').addEventListener('click', e => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      const t = chip.dataset.type;
      if (selected.has(t)) { selected.delete(t); chip.classList.remove('active'); }
      else { selected.add(t); chip.classList.add('active'); }
    });
    app.querySelector('#startTypes').onclick = () => {
      if (!selected.size) { toast('请至少选择一种题型'); return; }
      startSession({ mode: 'practice', types: [...selected], title: `${c.name} · 按题型练习`, order: 'seq' });
    };
    app.querySelector('#startAllTypes').onclick = () => startSession({ mode: 'practice', title: `${c.name} · 全部题型混合`, order: 'seq' });
    const resume = app.querySelector('#resume');
    if (resume) resume.onclick = () => go('quiz');
  }

  // ---------- quiz ----------
  function quiz() {
    const c = cur();
    const S = cs();
    if (!c || !S) { go('courses'); return; }
    const s = S.session;
    if (!s) { go('home'); return; }
    if (s.index >= s.ids.length) { quizResult(); return; }
    s.answers = s.answers || {};
    const q = qById(s.ids[s.index]);
    if (!q) { go('home'); return; }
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
      const options = q.type === 'judge'
        ? [{ key: 'T', text: '正确' }, { key: 'F', text: '错误' }]
        : q.options;
      const meta = `
        <div class="q-meta">
          <span class="badge">${TYPE_LABEL[q.type]}</span>
          <span class="badge gray">${escapeHtml(c.chapters[q.chapter] || '')}</span>
          <span class="badge gray">#${q.id}</span>
          ${S.wrong[q.id] ? `<span class="badge bad">错过 ${S.wrong[q.id].count} 次</span>` : ''}
        </div>`;
      let input = '';
      if (q.type === 'single' || q.type === 'multiple' || q.type === 'judge') {
        input = `<div class="options">${options.map(o => {
          const sel = q.type === 'multiple' ? given.includes(o.key) : given === o.key;
          const isCorrect = q.type === 'multiple' ? q.answer.includes(o.key) : q.answer === o.key;
          let cls = 'option';
          if (showFeedback) {
            cls += ' locked';
            if (!q.answer) { if (sel) cls += ' selected'; }
            else if (isCorrect) cls += ' correct';
            else if (sel) cls += ' wrong';
          } else if (sel) cls += ' selected';
          return `<div class="${cls}" data-key="${o.key}">
            <span class="key">${o.key === 'T' ? '✓' : o.key === 'F' ? '✗' : o.key}</span><span class="txt">${escapeHtml(o.text)}</span>
          </div>`;
        }).join('')}</div>`;
      } else if (q.type === 'fill') {
        input = `<input class="fill-input" id="fillInput" placeholder="请输入答案" value="${escapeAttr(given)}" ${showFeedback ? 'disabled' : ''} />`;
      } else {
        const ph = q.type === 'comprehensive' || q.type === 'design'
          ? '写出 SQL / 关系模式或设计思路，提交后对照参考答案自评'
          : '写下你的要点（提交后与参考答案对照自评）';
        input = `<textarea class="short-input" id="shortInput" placeholder="${ph}" ${showFeedback ? 'disabled' : ''}>${escapeHtml(given)}</textarea>`;
      }

      let feedback = '';
      if (showFeedback) {
        if (correct === true) feedback = `<div class="feedback ok"><b>✓ 回答正确</b><div class="answer-line">正确答案：<span class="k">${escapeHtml(displayAnswer(q))}</span></div></div>`;
        else if (correct === false) feedback = `<div class="feedback bad wrong-card">
          <span class="fail-stamp">错题 +1</span>
          <b>✗ 这题跑偏了</b>
          <div class="answer-line">你的答案：${escapeHtml(displayGiven(q, given))}</div>
          <div class="right-answer"><span>正确答案</span><b>${escapeHtml(answerDetail(q))}</b></div>
          <div class="quip">💬 ${escapeHtml(WRONG_QUIPS[q.id % WRONG_QUIPS.length])}</div>
        </div>`;
        else feedback = (!q.answer && !c.reference[q.id])
          ? `<div class="feedback warn"><b>原卷未提供标准答案 · 自评</b><div class="answer-line">请对照知识点自己判断对错，再点下方按钮记录。</div></div>`
          : `<div class="feedback warn"><b>主观题 · 自评</b><div class="answer-line">请对照下方参考答案给自己打分。</div></div>`;
        const k = c.knowledge[q.chapter];
        if (k) feedback += `<div class="knowledge"><h4>📌 知识点 · ${escapeHtml(k.title)}</h4><ul>${k.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></div>`;
        if (q.explain) feedback += `<div class="knowledge"><h4>💡 解析</h4><div class="ref">${escapeHtml(q.explain)}</div></div>`;
        if (c.reference[q.id]) feedback += `<div class="knowledge"><h4>📝 参考答案</h4><div class="ref">${escapeHtml(c.reference[q.id])}</div></div>`;
      }

      card.classList.remove('shake');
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
      if (showFeedback && correct === false) card.classList.add('shake');

      if (!showFeedback) {
        if (q.type === 'single' || q.type === 'multiple' || q.type === 'judge') {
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
        card.querySelector('#nextBtn').onclick = () => { s.index++; save(); quiz(); };
        const prev2 = card.querySelector('#prevBtn2');
        if (prev2) prev2.onclick = () => goto(s.index - 1);
        if (correct === null) {
          card.querySelector('#selfOk').onclick = () => { recordAnswer(q, true, given); s.answers[q.id] = { correct: true, given }; save(); quiz(); };
          card.querySelector('#selfBad').onclick = () => { recordAnswer(q, false, given); s.answers[q.id] = { correct: false, given }; save(); quiz(); };
        }
      }
    }

    function submit() {
      if ((q.type === 'single' || q.type === 'multiple' || q.type === 'judge') && !given) { toast('请先选择答案'); return; }
      if (q.type === 'fill' && !String(given).trim()) { toast('请先填写答案'); return; }
      const result = checkAnswer(q, given);
      submitted = true;
      if (SUBJECTIVE.has(q.type) || result === null) {
        renderQuestion(); return;
      }
      recordAnswer(q, result, given);
      if (S.session) S.session.answers[q.id] = { correct: result, given };
      save(); renderQuestion();
      if (result === false) toast('答错了，看看下面的正确答案和知识点');
      else if (result === true && state.settings.autoNext) {
        setTimeout(() => { s.index++; save(); quiz(); }, 650);
      }
    }
  }

  function quizResult() {
    const S = cs();
    const c = cur();
    const s = S.session;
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
          <button class="btn outline block" id="toHome">返回课程首页</button>
        </div>
      </div>
    `;
    app.querySelector('#redoWrong').onclick = () => {
      const wrongIds = s.ids.filter(id => s.results[id] === false);
      if (!wrongIds.length) { toast('本轮没有错题 🎉'); return; }
      S.session = { mode: 'practice', title: `${c.name} · 本轮错题`, ids: wrongIds, index: 0, results: {}, answers: {} };
      save(); go('quiz');
    };
    app.querySelector('#again').onclick = () => {
      S.session = { mode: 'practice', title: s.title, ids: shuffle(s.ids), index: 0, results: {}, answers: {} };
      save(); go('quiz');
    };
    app.querySelector('#toHome').onclick = () => { S.session = null; save(); history.length = 0; go('home'); };
  }

  // ---------- wrong book ----------
  function wrong() {
    const c = cur();
    if (!c) { courses(); return; }
    const S = cs();
    const entries = Object.entries(S.wrong).map(([id, w]) => ({ q: qById(+id), w })).filter(e => e.q);
    const unresolved = entries.filter(e => !e.w.resolved);
    app.innerHTML = `
      <div class="card">
        <div class="row between">
          <h2 style="margin:0">错题本 · ${escapeHtml(c.name)}</h2>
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
    bind('#redoAll', () => startSession({ mode: 'wrong', onlyWrong: true, title: `${c.name} · 错题重刷`, order: 'random' }));
    bind('#redoUnresolved', () => {
      const ids = unresolved.map(e => e.q.id);
      S.session = { mode: 'wrong', title: `${c.name} · 未订正错题`, ids, index: 0, results: {}, answers: {} };
      save(); go('quiz');
    });
    bind('#clear', () => { if (confirm('确定清空本课程的错题本？')) { S.wrong = {}; save(); render(); } });
    app.querySelectorAll('.list-item').forEach(el => el.onclick = () => go('wrongDetail', { id: +el.dataset.id }));
  }

  function wrongDetail() {
    const c = cur();
    const S = cs();
    const q = qById(route.id);
    if (!q) { go('home'); return; }
    const w = S.wrong[q.id];
    const a = S.answers[q.id];
    const k = c.knowledge[q.chapter];
    const options = q.type === 'judge'
      ? [{ key: 'T', text: '正确' }, { key: 'F', text: '错误' }]
      : q.options;
    app.innerHTML = `
      <div class="card">
        <div class="q-meta">
          <span class="badge">${TYPE_LABEL[q.type]}</span>
          <span class="badge gray">${escapeHtml(c.chapters[q.chapter] || '')}</span>
          ${w ? `<span class="badge bad">错 ${w.count} 次</span>` : ''}
        </div>
        <p class="q-stem">${escapeHtml(q.stem)}</p>
        ${options.length ? `<div class="options">${options.map(o => {
          const isCorrect = q.type === 'multiple' ? q.answer.includes(o.key) : q.answer === o.key;
          const wasGiven = a && (q.type === 'multiple' ? (a.given || '').includes(o.key) : a.given === o.key);
          return `<div class="option locked ${isCorrect ? 'correct' : wasGiven ? 'wrong' : ''}"><span class="key">${o.key === 'T' ? '✓' : o.key === 'F' ? '✗' : o.key}</span><span class="txt">${escapeHtml(o.text)}</span></div>`;
        }).join('')}</div>` : ''}
        <div class="feedback ${a ? (a.correct ? 'ok' : 'bad') : ''}" style="margin-top:14px">
          <div class="answer-line">${q.answer
            ? `正确答案：<span class="k">${escapeHtml(displayAnswer(q))}</span>`
            : c.reference[q.id]
              ? '本题为客观题，参考答案见下方，请自行对照判断。'
              : '本题原卷未提供答案，请对照下方知识点自行判断。'}</div>
          ${a ? `<div class="answer-line small">你上次作答：${escapeHtml(displayGiven(q, a.given))}</div>` : ''}
        </div>
        ${k ? `<div class="knowledge"><h4>📌 知识点 · ${escapeHtml(k.title)}</h4><ul>${k.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></div>` : ''}
        ${q.explain ? `<div class="knowledge"><h4>💡 解析</h4><div class="ref">${escapeHtml(q.explain)}</div></div>` : ''}
        ${c.reference[q.id] ? `<div class="knowledge"><h4>📝 参考答案</h4><div class="ref">${escapeHtml(c.reference[q.id])}</div></div>` : ''}
        <div class="actions">
          <button class="btn" id="redoOne">立即重做</button>
          <button class="btn ghost" id="delOne">移出错题本</button>
        </div>
      </div>
    `;
    app.querySelector('#redoOne').onclick = () => startSession({ mode: 'wrong', ids: [q.id], title: `${c.name} · 错题重做` });
    app.querySelector('#delOne').onclick = () => { delete S.wrong[q.id]; save(); go('wrong'); };
  }

  // ---------- browse ----------
  function browse() {
    const c = cur();
    if (!c) { courses(); return; }
    const S = cs();
    const chapter = route.chapter || 'all';
    const list = chapter === 'all' ? c.questions : c.questions.filter(q => q.chapter === chapter);
    const chapters = Object.entries(c.chapters).map(([key, name]) => ({
      key, name, count: c.questions.filter(q => q.chapter === key).length
    })).filter(x => x.count > 0);
    app.innerHTML = `
      <div class="card">
        <h2>浏览题库 · ${escapeHtml(c.name)}</h2>
        <p class="muted small" style="margin:4px 0 12px">共 ${c.questions.length} 题，点击任意题目查看答案与知识点。</p>
        <div class="chips" id="browseChips">
          <button class="chip ${chapter === 'all' ? 'active' : ''}" data-chapter="all">全部 ${c.questions.length}</button>
          ${chapters.map(x => `<button class="chip ${chapter === x.key ? 'active' : ''}" data-chapter="${x.key}">${escapeHtml(x.name.replace(/^第/, ''))} ${x.count}</button>`).join('')}
        </div>
      </div>
      <div class="card">
        ${list.map(q => `
          <div class="list-item" data-id="${q.id}">
            <span class="idx" style="${S.answers[q.id] ? (S.answers[q.id].correct ? 'background:var(--ok-soft);color:var(--ok);border-color:transparent' : 'background:var(--bad-soft);color:var(--bad);border-color:transparent') : ''}">${q.id}</span>
            <span class="body">${escapeHtml(q.stem)}</span>
            <span class="meta">${TYPE_LABEL[q.type]}</span>
          </div>`).join('')}
      </div>
    `;
    app.querySelector('#browseChips').addEventListener('click', e => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      go('browse', { chapter: chip.dataset.chapter });
    });
    app.querySelectorAll('.list-item').forEach(el => el.onclick = () => go('wrongDetail', { id: +el.dataset.id }));
  }

  // ---------- stats ----------
  function stats() {
    const c = cur();
    if (!c) { courses(); return; }
    const S = cs();
    const answered = Object.entries(S.answers);
    const right = answered.filter(([, a]) => a.correct === true).length;
    const rows = Object.entries(c.chapters).map(([key, name]) => {
      const qs = c.questions.filter(q => q.chapter === key);
      if (!qs.length) return '';
      const done = qs.filter(q => S.answers[q.id]);
      const ok = done.filter(q => S.answers[q.id].correct).length;
      const pct = done.length ? Math.round(ok / done.length * 100) : 0;
      return `<div class="chapter-row">
        <span class="name">${escapeHtml(name)}</span>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <span class="val">${done.length}/${qs.length}</span>
      </div>`;
    }).join('');
    app.innerHTML = `
      <div class="page-subhead">
        <h1>学习统计</h1>
        <span class="badge">${c.code} · ${escapeHtml(c.name)}</span>
      </div>
      <div class="stat-tiles">
        <div class="tile"><b>${answered.length}</b><small>已答题数</small></div>
        <div class="tile"><b>${answered.length ? Math.round(right / answered.length * 100) + '%' : '—'}</b><small>正确率</small></div>
        <div class="tile"><b>${Object.keys(S.wrong).length}</b><small>错题数</small></div>
      </div>
      <div class="stats-layout">
        <div class="card">
          <h2>各章节掌握情况</h2>
          ${rows || '<div class="empty">还没有可统计的章节</div>'}
        </div>
        <div class="card">
          <h2>数据管理</h2>
          <p class="muted small" style="margin:8px 0 0">答题记录保存在本机浏览器中。换设备或清理浏览器数据会丢失，可先导出备份。四门课程共用一份备份文件。</p>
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
          state = normalizeImported(data);
          save(); go('home'); toast('导入成功');
        } catch (e) { toast('文件格式不正确'); }
      };
      r.readAsText(f);
    };
    app.querySelector('#reset').onclick = () => {
      if (confirm('确定清空四门课程的所有答题记录和错题？')) {
        state = defaultState();
        save(); history.length = 0; go('courses');
      }
    };
  }

  function normalizeImported(data) {
    const s = defaultState();
    s.settings = Object.assign(s.settings, data.settings || {});
    if (data.courses) {
      s.courses = data.courses;
      s.lastCourse = data.lastCourse || null;
    } else {
      s.courses = { dw: { answers: data.answers || {}, wrong: data.wrong || {}, session: data.session || null } };
      s.lastCourse = 'dw';
    }
    Object.values(s.courses).forEach(x => {
      x.answers = x.answers || {}; x.wrong = x.wrong || {}; x.session = x.session || null;
    });
    s.exam = data.exam || null;
    if (!COURSES.some(c => c.id === s.lastCourse)) s.lastCourse = cur() ? cur().id : 'dw';
    return s;
  }

  // ---------- 模拟考试 ----------
  const EXAM_TYPES = ['single', 'multiple', 'judge', 'fill'];
  const EXAM_PLAN = { single: 8, judge: 5, fill: 4, multiple: 3 };
  const EXAM_TOTAL = 20;
  const EXAM_GRADES = [
    { min: 95, emoji: '🏆', title: '封神', comment: '这分数建议直接去当助教，老师都得反过来问你。' },
    { min: 90, emoji: '👑', title: '卷王本王', comment: '别人还在翻书，你已经交卷了。可以，但别在群里炫耀。' },
    { min: 80, emoji: '😎', title: '稳过型选手', comment: '老师看了会点头，就是别飘，期末还有大题等着你。' },
    { min: 70, emoji: '🙂', title: '安全区选手', comment: '及格是底线，你已经越过了底线一点点。' },
    { min: 60, emoji: '😅', title: '压线勇士', comment: '一分不多，一分不少，惊险落地，落地就行。' },
    { min: 40, emoji: '🫠', title: '补考预备役', comment: '试卷和你的缘分，大概只到选择题为止。' },
    { min: 0, emoji: '💀', title: '重修体验官', comment: '建议把这份卷子裱起来，警醒后人，也警醒自己。' }
  ];

  function buildExamPaper(c) {
    const used = new Set();
    const ids = [];
    Object.keys(EXAM_PLAN).forEach(type => {
      shuffle(c.questions.filter(q => q.type === type)).slice(0, EXAM_PLAN[type])
        .forEach(q => { used.add(q.id); ids.push(q.id); });
    });
    if (ids.length < EXAM_TOTAL) {
      shuffle(c.questions.filter(q => !used.has(q.id) && EXAM_TYPES.includes(q.type)))
        .slice(0, EXAM_TOTAL - ids.length).forEach(q => ids.push(q.id));
    }
    return shuffle(ids.slice(0, EXAM_TOTAL));
  }

  function startExam(courseId) {
    const c = COURSES.find(x => x.id === courseId);
    if (!c) return;
    const ex = state.exam;
    if (ex && !ex.finished) {
      const prev = COURSES.find(x => x.id === ex.courseId);
      if (!confirm(`「${prev ? prev.name : '上一场'}」的考试还没交卷，重新开始会覆盖它，继续吗？`)) return;
    }
    const ids = buildExamPaper(c);
    if (ids.length < 5) { toast('这门课的客观题太少，换一门试试'); return; }
    state.exam = { courseId, ids, index: 0, answers: {}, startedAt: Date.now(), finished: false };
    save();
    history.length = 0;
    go('examQuiz');
  }

  function exam() {
    const ex = state.exam;
    const unfinished = ex && !ex.finished ? ex : null;
    const exCourse = unfinished ? COURSES.find(x => x.id === unfinished.courseId) : null;
    const answered = unfinished
      ? unfinished.ids.filter(id => { const a = unfinished.answers[id]; return a && String(a.given || '').trim() !== ''; }).length
      : 0;
    app.innerHTML = `
      <div class="page-subhead">
        <h1>模拟考试 🎓</h1>
        <span class="badge">100 分 · 随机组卷</span>
      </div>
      <p class="muted small" style="margin:0 0 14px">每场从所选课程随机抽 ${EXAM_TOTAL} 道客观题，满分 100。考试中不提示对错，交卷后统一批改，还能逐题复盘。</p>
      ${unfinished && exCourse ? `
        <div class="card exam-resume">
          <div>
            <span class="badge">未交卷</span>
            <h2 style="margin:8px 0 4px">${escapeHtml(exCourse.name)}</h2>
            <p class="muted small" style="margin:0">已答 ${answered} / ${unfinished.ids.length} 题 · 进度会自动保存</p>
          </div>
          <div class="row wrap">
            <button class="btn" id="resumeExam">继续考试</button>
            <button class="btn ghost" id="dropExam">放弃重选</button>
          </div>
        </div>` : ''}
      <div class="exam-course-grid">
        ${COURSES.map(c => {
          const obj = c.questions.filter(q => EXAM_TYPES.includes(q.type)).length;
          return `<button class="exam-course" data-course="${c.id}">
            <span class="exam-course-code">${c.code}</span>
            <b>${escapeHtml(c.name)}</b>
            <small>${escapeHtml(c.subtitle)}</small>
            <em>${obj} 道客观题可选</em>
          </button>`;
        }).join('')}
      </div>
      <div class="card">
        <h2 style="margin:0 0 10px">考试规则</h2>
        <ul class="exam-rules">
          <li>随机抽 ${EXAM_TOTAL} 题，单选 / 判断 / 填空 / 多选混排，满分 100。</li>
          <li>考试中不会提示对错；没答的题按 0 分算，随时可以交卷。</li>
          <li>交卷后给出分数、评语和错题解析；模考记录独立保存，不打扰日常刷题进度。</li>
        </ul>
      </div>
    `;
    const resume = app.querySelector('#resumeExam');
    if (resume) resume.onclick = () => go('examQuiz');
    const drop = app.querySelector('#dropExam');
    if (drop) drop.onclick = () => {
      if (confirm('放弃这场未交卷的考试？')) { state.exam = null; save(); render(); }
    };
    app.querySelectorAll('.exam-course').forEach(el => el.onclick = () => startExam(el.dataset.course));
  }

  function examQuiz() {
    const ex = state.exam;
    const c = ex ? COURSES.find(x => x.id === ex.courseId) : null;
    if (!ex || !c) { go('exam'); return; }
    if (ex.finished) { examResult(); return; }
    if (ex.index >= ex.ids.length) { finishExam(); return; }
    const q = c.questions.find(x => x.id === ex.ids[ex.index]);
    if (!q) { go('exam'); return; }
    ex.answers = ex.answers || {};
    const rec = ex.answers[q.id] || {};
    let given = rec.given || '';
    const per = Math.round(100 / ex.ids.length * 10) / 10;

    app.innerHTML = `
      <div class="narrow">
        <div class="qbar">
          <button class="icon-btn sm" id="prevBtn" title="上一题" ${ex.index === 0 ? 'disabled' : ''}>‹</button>
          <span class="count"><b>${ex.index + 1}</b> / ${ex.ids.length}</span>
          <div class="progress"><i style="width:${ex.index / ex.ids.length * 100}%"></i></div>
          <button class="chip" id="openPalette" title="答题卡">答题卡</button>
          <button class="chip handin" id="handIn">交卷</button>
        </div>
        <div class="card" id="qcard"></div>
        <p class="muted small exam-note">考试模式：不显示对错 · 每题 ${per} 分 · 选择自动保存</p>
      </div>
      <div class="sheet-backdrop" id="paletteBackdrop"></div>
      <div class="sheet" id="paletteSheet" hidden>
        <div class="row between" style="margin-bottom:12px">
          <b>答题卡</b>
          <button class="icon-btn sm" id="closePalette">✕</button>
        </div>
        <div class="palette" id="paletteGrid"></div>
        <div class="palette-legend small muted">
          <span><i class="dot warn"></i>已答</span>
          <span><i class="dot"></i>未答</span>
          <span><i class="dot ok"></i>当前</span>
        </div>
      </div>
    `;
    const card = app.querySelector('#qcard');
    const goto = i => {
      if (i < 0 || i >= ex.ids.length) return;
      ex.index = i; save(); examQuiz();
    };
    const persist = () => { ex.answers[q.id] = { given }; save(); };
    app.querySelector('#prevBtn').onclick = () => goto(ex.index - 1);
    app.querySelector('#handIn').onclick = () => finishExam();

    const sheet = app.querySelector('#paletteSheet');
    const backdrop = app.querySelector('#paletteBackdrop');
    const openPalette = () => {
      app.querySelector('#paletteGrid').innerHTML = ex.ids.map((id, i) => {
        const a = ex.answers[id];
        const cls = i === ex.index ? 'ok' : (a && String(a.given || '').trim() !== '') ? 'warn' : '';
        return `<button class="palette-btn ${cls} ${i === ex.index ? 'current' : ''}" data-i="${i}">${i + 1}</button>`;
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
    document.onkeydown = e => {
      if (e.target.matches('input, textarea')) return;
      if (e.key === 'ArrowLeft') goto(ex.index - 1);
      if (e.key === 'ArrowRight') goto(ex.index + 1);
    };

    const options = q.type === 'judge'
      ? [{ key: 'T', text: '正确' }, { key: 'F', text: '错误' }]
      : q.options;
    let input = '';
    if (q.type === 'single' || q.type === 'multiple' || q.type === 'judge') {
      input = `<div class="options">${options.map(o => {
        const sel = q.type === 'multiple' ? given.includes(o.key) : given === o.key;
        return `<div class="option${sel ? ' selected' : ''}" data-key="${o.key}">
          <span class="key">${o.key === 'T' ? '✓' : o.key === 'F' ? '✗' : o.key}</span><span class="txt">${escapeHtml(o.text)}</span>
        </div>`;
      }).join('')}</div>`;
    } else {
      input = `<input class="fill-input" id="fillInput" placeholder="请输入答案" value="${escapeAttr(given)}" />`;
    }
    card.innerHTML = `
      <div class="q-meta">
        <span class="badge">${TYPE_LABEL[q.type]}</span>
        <span class="badge gray">${escapeHtml(c.chapters[q.chapter] || '')}</span>
        <span class="badge gray">#${q.id}</span>
        <span class="badge gray">${per} 分</span>
      </div>
      <p class="q-stem"><span class="num">${q.id}.</span>${escapeHtml(q.stem)}</p>
      ${input}
      <div class="actions">
        ${ex.index > 0 ? `<button class="btn outline" id="prevBtn2">上一题</button>` : ''}
        <button class="btn" id="nextBtn">${ex.index + 1 < ex.ids.length ? '下一题' : '交卷'}</button>
      </div>`;
    if (q.type === 'single' || q.type === 'multiple' || q.type === 'judge') {
      card.querySelectorAll('.option').forEach(el => el.onclick = () => {
        const k = el.dataset.key;
        given = q.type === 'multiple' ? (given.includes(k) ? given.replace(k, '') : given + k) : k;
        persist(); examQuiz();
      });
    } else {
      card.querySelector('#fillInput').addEventListener('input', e => { given = e.target.value; ex.answers[q.id] = { given }; });
    }
    card.querySelector('#nextBtn').onclick = () => {
      if (ex.index + 1 < ex.ids.length) goto(ex.index + 1);
      else finishExam();
    };
    const prev2 = card.querySelector('#prevBtn2');
    if (prev2) prev2.onclick = () => goto(ex.index - 1);
  }

  function finishExam() {
    const ex = state.exam;
    const c = ex ? COURSES.find(x => x.id === ex.courseId) : null;
    if (!ex || !c) { go('exam'); return; }
    const blanks = ex.ids.filter(id => { const a = ex.answers[id]; return !a || String(a.given || '').trim() === ''; }).length;
    if (blanks && !confirm(`还有 ${blanks} 题没作答，未答按 0 分算，确定交卷？`)) return;
    ex.ids.forEach(id => {
      const q = c.questions.find(x => x.id === id);
      const a = ex.answers[id] || (ex.answers[id] = {});
      a.given = a.given === undefined ? '' : a.given;
      a.correct = checkAnswer(q, a.given) === true;
    });
    ex.finished = true;
    ex.finishedAt = Date.now();
    ex.index = ex.ids.length;
    save();
    go('examResult');
  }

  function examResult() {
    const ex = state.exam;
    const c = ex ? COURSES.find(x => x.id === ex.courseId) : null;
    if (!ex || !c || !ex.finished) { go('exam'); return; }
    const total = ex.ids.length;
    const rightIds = ex.ids.filter(id => ex.answers[id] && ex.answers[id].correct === true);
    const wrongIds = ex.ids.filter(id => ex.answers[id] && ex.answers[id].correct === false);
    const blank = total - rightIds.length - wrongIds.length;
    const score = Math.round(rightIds.length / total * 100);
    const grade = EXAM_GRADES.find(g => score >= g.min) || EXAM_GRADES[EXAM_GRADES.length - 1];
    const secs = Math.max(0, Math.round((Date.now() - (ex.startedAt || Date.now())) / 1000));
    const used = secs >= 60 ? `${Math.floor(secs / 60)} 分 ${secs % 60} 秒` : `${secs} 秒`;

    app.innerHTML = `
      <div class="narrow">
        <div class="card hero exam-result">
          <span class="score-stamp ${score >= 60 ? 'pass' : 'fail'}">${score >= 60 ? 'PASS' : 'RETAKE'}</span>
          <p class="exam-cap">${escapeHtml(c.name)} · 模拟考试</p>
          <div class="score-line"><span class="score-num" id="scoreNum">0</span><span class="score-unit">分</span></div>
          <p class="score-tag">${grade.emoji} ${escapeHtml(grade.title)}</p>
          <p class="score-comment">${escapeHtml(grade.comment)}</p>
          ${score >= 90 ? '<div class="score-burst">🎉 ✨ 🎊</div>' : ''}
          <div class="hero-stats" style="justify-content:center">
            <div class="hero-stat"><b>${rightIds.length}</b><small>答对</small></div>
            <div class="hero-stat"><b>${wrongIds.length}</b><small>答错</small></div>
            <div class="hero-stat"><b>${blank}</b><small>未答</small></div>
            <div class="hero-stat"><b>${used}</b><small>用时</small></div>
          </div>
        </div>
        <div class="card">
          <div class="row between" style="margin-bottom:12px">
            <h2 style="margin:0">答题回顾</h2>
            <span class="badge ${wrongIds.length ? 'bad' : 'ok'}">${wrongIds.length ? '答错 ' + wrongIds.length + ' 题' : '全对'}</span>
          </div>
          ${wrongIds.length ? wrongIds.map(id => {
            const q = c.questions.find(x => x.id === id);
            const a = ex.answers[id] || {};
            return `
            <details class="exam-wrong-item">
              <summary><b>#${q.id}</b> ${escapeHtml(q.stem)}</summary>
              <div class="exam-wrong-body">
                <div class="answer-line">你的答案：${escapeHtml(displayGiven(q, a.given))}</div>
                <div class="right-answer"><span>正确答案</span><b>${escapeHtml(answerDetail(q))}</b></div>
                ${c.knowledge[q.chapter] ? `<div class="knowledge"><h4>📌 知识点 · ${escapeHtml(c.knowledge[q.chapter].title)}</h4><ul>${c.knowledge[q.chapter].points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></div>` : ''}
                ${q.explain ? `<div class="knowledge"><h4>💡 解析</h4><div class="ref">${escapeHtml(q.explain)}</div></div>` : ''}
                ${c.reference[id] ? `<div class="knowledge"><h4>📝 参考答案</h4><div class="ref">${escapeHtml(c.reference[id])}</div></div>` : ''}
              </div>
            </details>`;
          }).join('') : '<div class="empty"><div class="big">🎯</div>这一卷没有错题，稳。</div>'}
        </div>
        <div class="grid" style="gap:10px">
          <button class="btn block" id="againExam">再考一次（重新随机出题）</button>
          <div class="grid cols-2" style="gap:10px">
            <button class="btn ghost" id="toWrongBook" ${wrongIds.length ? '' : 'disabled'}>错题加入错题本</button>
            <button class="btn outline" id="changeCourse">换一门科目</button>
          </div>
          <button class="btn ghost block" id="examHome">返回首页</button>
        </div>
      </div>
    `;

    const numEl = app.querySelector('#scoreNum');
    const t0 = performance.now();
    let settled = false;
    const tick = now => {
      const p = Math.min(1, (now - t0) / 900);
      numEl.textContent = Math.round(score * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
      else settled = true;
    };
    requestAnimationFrame(tick);
    setTimeout(() => { if (!settled) numEl.textContent = score; }, 1300);

    app.querySelector('#againExam').onclick = () => startExam(c.id);
    app.querySelector('#changeCourse').onclick = () => go('exam');
    app.querySelector('#examHome').onclick = () => { history.length = 0; go(cur() ? 'home' : 'courses'); };
    const toWrong = app.querySelector('#toWrongBook');
    if (toWrong) toWrong.onclick = () => {
      const S = courseState(c.id);
      wrongIds.forEach(id => {
        const w = S.wrong[id] || { count: 0 };
        S.wrong[id] = { count: w.count + 1, lastTs: Date.now(), resolved: false };
        S.answers[id] = { correct: false, given: ex.answers[id].given, ts: Date.now() };
      });
      save();
      toWrong.disabled = true;
      toWrong.textContent = `已加入「${c.name}」错题本 ✓`;
      toast(`已把 ${wrongIds.length} 道错题加入错题本`);
    };
  }

  // ---------- 摸鱼一下 ----------
  const FOOD_WHEEL = [
    { name: '食堂一楼', tip: '三块五的套餐，穷学生最后的体面。' },
    { name: '食堂二楼', tip: '加两块钱多一勺肉，这波不亏。' },
    { name: '麻辣香锅', tip: '吃完这顿，明天开始减肥（第 37 次宣言）。' },
    { name: '黄焖鸡米饭', tip: '全国统一味道，闭眼点都不会错。' },
    { name: '外卖凑单', tip: '起送差 3 块，最后点了 28。经典操作。' },
    { name: '泡面加蛋', tip: '宿舍夜宵之王，配剧食用最佳。' },
    { name: '兰州拉面', tip: '老板手一抖，牛肉薄如蝉翼。' },
    { name: '减肥不吃', tip: '嘴上说不吃，最后点了杯奶茶。' }
  ];
  const WHEEL_COLORS = ['#f97316', '#f59e0b', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899', '#ef4444'];
  const SKIP_VERDICTS = [
    { k: 'bad', t: '翘！', d: '这节课的空调坏了，去了也是蒸桑拿。' },
    { k: 'ok', t: '老实去上课', d: '老师今天心情不错，点名概率极高。别问，问就是经验。' },
    { k: 'warn', t: '去，但带本书', d: '坐最后一排：眼睛在听课，脑袋在放假，最低成本出勤。' },
    { k: 'ok', t: '必须去', d: '这节课会讲考试原题。你不去，隔壁床的会去。' },
    { k: 'bad', t: '翘了睡回笼觉', d: '人生苦短，但补考更短，自己权衡。' },
    { k: 'warn', t: '先去了再说', d: '点完名再溜，这叫战术性在场。' },
    { k: 'ok', t: '去，还要坐前排', d: '让老师记住你的脸，期末多一丝慈悲。' },
    { k: 'bad', t: '翘，去图书馆', d: '同样是自学，姿势好歹体面一点。' }
  ];

  // 小玩意：每种 12 个结果，每轮随机顺序、不重复
  const TOY_SETS = {
    early: [
      { v: '3 分', s: '床把你焊死了，早八对你来说只是个传说。' },
      { v: '12 分', s: '闹钟响了七遍，你在梦里按掉了六遍，第七遍吵醒了室友。' },
      { v: '21 分', s: '人是起来了，但灵魂还在枕头里，要中午才到。' },
      { v: '30 分', s: '洗漱完发现已经上课十分钟，你决定先买个包子压压惊。' },
      { v: '38 分', s: '坐在最后一排，用外套盖住脸，假装自己是个靠垫。' },
      { v: '47 分', s: '踩点进门，老师和你在门口同时抬头，气氛有一点点尴尬。' },
      { v: '56 分', s: '勉强及格。到是到了，前二十分钟全用来唤醒自己。' },
      { v: '65 分', s: '能听进去一半，另一半在想中午吃什么。' },
      { v: '74 分', s: '状态还行，笔记抄了半页，虽然自己都看不懂。' },
      { v: '83 分', s: '作息基本正常，偶尔提前十分钟到，还能顺手占个后排。' },
      { v: '92 分', s: '早八常客，老师点名时第一时间举手，眼里还有光。' },
      { v: '100 分', s: '生物钟比校车还准。早八前跑完两圈，回来还背了二十个单词。' }
    ],
    reason: [
      { v: '闹钟响的时候宿舍正好停电，我摸黑找到了手机，但没找到门。', s: '停电型理由，胜在画面感强。', text: true },
      { v: '室友的呼噜属于非遗级别，我被绑架了一整晚，刚逃回来。', s: '把锅甩给室友，体现团队协作精神。', text: true },
      { v: '在楼下帮六个人带饭，六种口味都不要香菜，我像个外卖中转站。', s: '为集体服务而迟到，道德高地站得很稳。', text: true },
      { v: '宿舍门禁把我锁在了门里，宿管阿姨说等她吃完这口早饭。', s: '不可抗力，附带一个目击证人。', text: true },
      { v: '自行车链条掉了，我推着车走了两公里，顺便上了一节体育课。', s: '身体得到了锻炼，课程得到了缺席。', text: true },
      { v: '学长临时找我给毕设救火，我人没到，但精神到场了。', s: '舍己为人，就是有点对不起老师。', text: true },
      { v: '昨晚复习太投入，梦里还在推导公式，醒来发现已经第三节课。', s: '努力过头型，成绩单会记得你的。', text: true },
      { v: '校门口的红绿灯坏了，我和一群大爷大妈在斑马线前研究了十分钟。', s: '交通背锅，顺便参与了社会实践。', text: true },
      { v: '洗面奶用完了，我挤了三次牙膏才发现不对，只好重新洗了一遍脸。', s: '细节真实，老师听了都替你疼。', text: true },
      { v: '图书馆的位置被人占了，我在整栋楼里寻找人生的方向。', s: '学习意愿强烈，只是目的地不明。', text: true },
      { v: '室友半夜发烧，我陪他去了校医院，顺便体验了凌晨四点的校园。', s: '道德满分，勇气加分。', text: true },
      { v: '出门前发现作业本落在教室，跑回去拿，结果教室门也锁了。', s: '努力了，但命运不同意。', text: true }
    ],
    love: [
      { v: '1%', s: '缘分暂时在维修。先把自己从被窝里搬出来再说。' },
      { v: '8%', s: '你的社交圈只有室友和外卖小哥，样本量太小。' },
      { v: '15%', s: '暗恋对象把你当兄弟，兄弟是不会有结果的。' },
      { v: '24%', s: '桃花长在选课系统里，抢不到就是没有。' },
      { v: '33%', s: '有人在偷偷看你，是图书馆管理员，在看你有没有占座。' },
      { v: '42%', s: '有点苗头。把上课偷看换成一句你好，就能往前走一步。' },
      { v: '51%', s: '半数概率。你的问题不是没人喜欢，是你不回消息。' },
      { v: '62%', s: '桃花在路上，注意查收。别穿拖鞋下楼去拿。' },
      { v: '71%', s: '有戏。对方已经在等你先开口了，别让人家等到毕业。' },
      { v: '80%', s: '月老给你牵好线了，就看你愿不愿意抬头看人。' },
      { v: '89%', s: '表白成功率很高，唯一的风险是你临场忘词。' },
      { v: '97%', s: '缘分已到门口，敲门声就是那句：一起去吃饭吗？' }
    ],
    mood: [
      { v: '🧟 行尸走肉', s: '电量 3%，目前仅支持签到、点头和回宿舍。' },
      { v: '🧋 半糖微醺', s: '能上课，但只能上一半。剩下一半靠咖啡因硬撑。' },
      { v: '🐶 精神小狗', s: '状态好得反常，建议立刻去学习，别浪费这波天赐。' },
      { v: '🐟 咸鱼上岸', s: '今天的你居然想学习，建议马上行动，明天就不一定了。' },
      { v: '🦉 夜行生物', s: '白天像关机，晚上像开机。你的黄金时段在凌晨一点。' },
      { v: '🚀 考前火箭', s: 'DDL 越近你越快，平时三天的活，现在三小时干完。' },
      { v: '🐼 国宝模式', s: '黑眼圈已经成精。建议今晚十二点前上床，真的。' },
      { v: '🍜 碳水驱动', s: '刚吃完一碗面，血糖上头，只适合散步和发呆。' },
      { v: '🐹 仓鼠囤积', s: '收藏了 40 个学习视频，一个没看，但收藏本身很治愈。' },
      { v: '☕ 咖啡成瘾', s: '第三杯了，手有点抖，但思路前所未有地清晰。' },
      { v: '🐢 慢速加载', s: '脑子转得慢，但一直在转，给自己一点缓冲时间。' },
      { v: '🌞 满血复活', s: '睡够了、吃好了、还想学习，这种日子一年没几天。' }
    ],
    wallet: [
      { v: '还剩 2.8 元', s: '已经超度。接下来靠室友的泡面和你的自尊心续命。' },
      { v: '还剩 19 元', s: '余额和你的希望一样渺茫，先别打开外卖软件。' },
      { v: '还剩 39 元', s: '开始认真研究哪个窗口能免费加饭，并学会了微笑。' },
      { v: '还剩 55 元', s: '进入生存模式：早饭一个包子，午饭一个包子，晚饭喝水。' },
      { v: '还剩 86 元', s: '危险区。开始研究哪个窗口最便宜，并假装自己爱吃素。' },
      { v: '还剩 120 元', s: '勉强撑到周末，前提是这周不聚餐、不网购、不点奶茶。' },
      { v: '还剩 200 元', s: '还有救，但要开始记账了。你上个月也是这么想的。' },
      { v: '还剩 300 元', s: '看似还行，但离月底还有 20 天，这个数学不太行。' },
      { v: '还剩 480 元', s: '暂时体面。建议把购物车里的东西先删一半再睡。' },
      { v: '还剩 780 元', s: '安全区。别再打开购物软件，不然明天就回到 300。' },
      { v: '还剩 1500 元', s: '本月小康。可以请室友喝杯奶茶，换点月底的人情。' },
      { v: '还剩 2600 元', s: '本月首富。建议低调，不然借钱的人会排队到宿舍楼下。' }
    ],
    paper: [
      { v: '3%', s: '奇迹。你已经写完初稿，现在只是在纠结参考文献格式。' },
      { v: '9%', s: '有点反人类。文档有 20 页，标题还是上周定的。' },
      { v: '16%', s: '开局顺利。你甚至给每一章都起了小标题。' },
      { v: '24%', s: '还有救。你打开了文档，写了标题，然后关掉了。' },
      { v: '33%', s: '目录列了八条，正文停在第一章第一段。' },
      { v: '41%', s: '你已经下载了 30 篇参考文献，一篇没读，但心里很踏实。' },
      { v: '52%', s: '经典拖延。先整理桌面，再泡杯咖啡，一天就没了。' },
      { v: '61%', s: '你开始研究论文排版，因为排版比写内容容易多了。' },
      { v: '70%', s: '晚期。你给论文想了个更酷的标题，正文仍然是空的。' },
      { v: '80%', s: '重症。你甚至开始打扫宿舍，只为了不做正事。' },
      { v: '90%', s: '只剩最后一晚。你准备好了通宵，也准备好了第二天崩溃。' },
      { v: '99%', s: 'Deadline 战神。不到最后一晚，灵感绝不降临。' }
    ]
  };
  const TOY_ORDER = {};
  // 每轮把 12 个结果洗牌，同一轮内不重复；每个人看到的顺序也不同
  function nextToy(kind) {
    const sets = TOY_SETS[kind];
    if (!sets) return null;
    let o = TOY_ORDER[kind];
    if (!o || o.i >= o.order.length) {
      const order = sets.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = order[i]; order[i] = order[j]; order[j] = t;
      }
      o = TOY_ORDER[kind] = { order, i: 0 };
    }
    return sets[o.order[o.i++]];
  }

  function fun() {
    const seg = 360 / FOOD_WHEEL.length;
    const stops = FOOD_WHEEL.map((f, i) =>
      `${WHEEL_COLORS[i % WHEEL_COLORS.length]} ${i * seg}deg ${(i + 1) * seg}deg`).join(', ');
    const labels = FOOD_WHEEL.map((f, i) => {
      const a = i * seg + seg / 2;
      return `<span class="wheel-label" style="transform: rotate(${a}deg) translateY(-92px) rotate(${-a}deg)">${escapeHtml(f.name)}</span>`;
    }).join('');

    app.innerHTML = `
      <div class="page-subhead">
        <h1>摸鱼一下 🐟</h1>
        <span class="badge">彩蛋 · 与考试无关</span>
      </div>
      <p class="muted small" style="margin:0 0 14px">学到头秃的时候来转一转。命运不一定给你答案，但至少能决定今天吃什么。</p>

      <div class="fun-layout">
        <section class="card wheel-card">
          <div class="section-head">
            <h2 class="section-title">今天吃什么</h2>
            <span class="muted small">选择困难症福音</span>
          </div>
          <div class="wheel-box">
            <div class="wheel" id="wheel" style="background: conic-gradient(${stops})">${labels}</div>
            <div class="wheel-pointer"></div>
            <button class="wheel-spin" id="spin">开转</button>
          </div>
          <div class="wheel-result" id="wheelResult">
            <b>还没转呢</b>
            <small>点中间那颗按钮，把午饭交给天意</small>
          </div>
        </section>

        <div class="fun-side">
          <section class="card">
            <div class="section-head"><h2 class="section-title">该不该翘课</h2></div>
            <p class="muted small" style="margin:0 0 12px">纠结的时候，让玄学替你做决定。</p>
            <div class="fate-output" id="fateOut"><b>还在犹豫？</b><small>点一下，听天由命</small></div>
            <button class="btn ghost block sm" id="fateBtn" style="margin-top:12px">抽个签</button>
          </section>

          <section class="card">
            <div class="section-head"><h2 class="section-title">期末成绩预测</h2></div>
            <p class="muted small" style="margin:0 0 12px">基于玄学，以及一点点统计学（并没有）。</p>
            <div class="grade-output" id="gradeOut"><b>—</b><small>点一下，提前体验查分的心跳</small></div>
            <button class="btn ghost block sm" id="gradeBtn" style="margin-top:12px">预测我的期末</button>
          </section>
        </div>
      </div>

      <section class="card">
        <div class="section-head">
          <h2 class="section-title">更多小玩意</h2>
          <span class="muted small">点一下换一种，12 种随机不重样</span>
        </div>
        <div class="toy-grid">
          <div class="toy">
            <div class="toy-head"><span class="toy-emoji">🥱</span><b>早八生存指数</b></div>
            <div class="toy-out" id="earlyOut"><b>—</b><small>看看你今天能不能活过早八</small></div>
            <button class="btn ghost block sm" data-toy="early">测一下</button>
          </div>
          <div class="toy">
            <div class="toy-head"><span class="toy-emoji">📝</span><b>请假理由生成器</b></div>
            <div class="toy-out" id="reasonOut"><b>—</b><small>迟到被问起时，总得有个说法</small></div>
            <button class="btn ghost block sm" data-toy="reason">换一条</button>
          </div>
          <div class="toy">
            <div class="toy-head"><span class="toy-emoji">💘</span><b>本学期脱单概率</b></div>
            <div class="toy-out" id="loveOut"><b>—</b><small>纯玄学，不负责售后</small></div>
            <button class="btn ghost block sm" data-toy="love">算一算</button>
          </div>
          <div class="toy">
            <div class="toy-head"><span class="toy-emoji">🧠</span><b>今日精神状态</b></div>
            <div class="toy-out" id="moodOut"><b>—</b><small>人还在，魂不一定</small></div>
            <button class="btn ghost block sm" data-toy="mood">照一照</button>
          </div>
          <div class="toy">
            <div class="toy-head"><span class="toy-emoji">💸</span><b>本月余额体检</b></div>
            <div class="toy-out" id="walletOut"><b>—</b><small>花钱一时爽，月底火葬场</small></div>
            <button class="btn ghost block sm" data-toy="wallet">查余额</button>
          </div>
          <div class="toy">
            <div class="toy-head"><span class="toy-emoji">🐌</span><b>论文拖延指数</b></div>
            <div class="toy-out" id="paperOut"><b>—</b><small>检测你和 deadline 的距离</small></div>
            <button class="btn ghost block sm" data-toy="paper">测一测</button>
          </div>
        </div>
      </section>

      <section class="card reward-card">
        <div class="reward-copy">
          <span class="badge">投喂作者</span>
          <h2>请我喝杯奶茶 🧋</h2>
          <p class="muted small" style="margin:8px 0 0">刷题刷到怀疑人生？请我喝一杯，我替你分担一半的报错（另一半还得你自己扛）。</p>
          <ul class="reward-lines">
            <li>本站永久免费，但作者的电费和发量不是。</li>
            <li>打赏不退，知识也不退。</li>
            <li>1 分是爱，0 元是缘，扫码是缘上加爱。</li>
          </ul>
          <p class="reward-note">本码仅用于投喂作者：不卖答案、不卖成绩、不卖保研名额（真的没有）。</p>
        </div>
        <figure class="reward-qr">
          <img src="assets/reward-qr.png" alt="微信收款码" onerror="this.closest('.reward-qr').classList.add('missing')" />
          <div class="reward-fallback"><span>🧋</span><small>把收款码图片保存为<br>assets/reward-qr.png</small></div>
          <figcaption>微信扫码 · 金额随意</figcaption>
        </figure>
      </section>
    `;

    // 转盘
    const wheel = app.querySelector('#wheel');
    const resultEl = app.querySelector('#wheelResult');
    const spinBtn = app.querySelector('#spin');
    let angle = 0, spinning = false;
    spinBtn.onclick = () => {
      if (spinning) return;
      spinning = true;
      spinBtn.disabled = true;
      resultEl.innerHTML = '<b>转起来了…</b><small>命运的锅盖正在揭开</small>';
      const i = Math.floor(Math.random() * FOOD_WHEEL.length);
      const jitter = (Math.random() - 0.5) * (seg - 18);
      const desired = ((360 - (i * seg + seg / 2) + jitter) % 360 + 360) % 360;
      const target = angle + 1440 + ((desired - (angle % 360)) + 360) % 360;
      angle = target;
      wheel.style.transform = `rotate(${angle}deg)`;
      setTimeout(() => {
        spinning = false;
        spinBtn.disabled = false;
        const w = ((angle % 360) + 360) % 360;
        app.querySelectorAll('.wheel-label').forEach((el, idx) => {
          const a = idx * seg + seg / 2;
          el.style.transform = `rotate(${a}deg) translateY(-92px) rotate(${-a}deg) rotate(${-w}deg)`;
        });
        const f = FOOD_WHEEL[i];
        resultEl.innerHTML = `<b>${escapeHtml(f.name)}</b><small>${escapeHtml(f.tip)}</small>`;
        resultEl.classList.remove('pop');
        void resultEl.offsetWidth;
        resultEl.classList.add('pop');
      }, 3900);
    };

    // 该不该翘课
    const fateOut = app.querySelector('#fateOut');
    app.querySelector('#fateBtn').onclick = () => {
      const v = SKIP_VERDICTS[Math.floor(Math.random() * SKIP_VERDICTS.length)];
      fateOut.className = 'fate-output show ' + v.k;
      fateOut.innerHTML = `<b>${escapeHtml(v.t)}</b><small>${escapeHtml(v.d)}</small>`;
    };

    // 期末成绩预测
    const gradeOut = app.querySelector('#gradeOut');
    app.querySelector('#gradeBtn').onclick = () => {
      const score = 40 + Math.floor(Math.random() * 60);
      let comment;
      if (score >= 95) comment = '这不是复习的功劳，是老师手抖。';
      else if (score >= 85) comment = '稳了。别在群里炫耀，容易招来阴阳。';
      else if (score >= 75) comment = '及格线上漂移，属于「能睡着但睡不踏实」。';
      else if (score >= 60) comment = '六十分万岁，多一分浪费。';
      else comment = '补考见。别忘带身份证，和一点尊严。';
      gradeOut.className = 'grade-output show ' + (score >= 60 ? 'ok' : 'bad');
      gradeOut.innerHTML = `<b>${score}</b><small>${escapeHtml(comment)}</small>`;
    };

    // 更多小玩意（每种 12 个结果，每轮随机顺序、不重复）
    const reveal = (el, html) => {
      el.innerHTML = html;
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    };
    const TOY_OUT = {
      early: '#earlyOut', reason: '#reasonOut', love: '#loveOut',
      mood: '#moodOut', wallet: '#walletOut', paper: '#paperOut'
    };
    app.querySelectorAll('[data-toy]').forEach(btn => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.toy;
        const v = nextToy(kind);
        if (!v) return;
        reveal(app.querySelector(TOY_OUT[kind]),
          `<b class="${v.text ? 'toy-text' : ''}">${escapeHtml(v.v)}</b><small>${escapeHtml(v.s)}</small>`);
      });
    });
  }

  // ---------- helpers ----------
  function answerDetail(q) {
    if (q.type === 'judge' && q.answer) return q.answer === 'T' ? '正确 ✓' : '错误 ✗';
    if (q.type === 'single' && q.answer) {
      const o = q.options.find(x => x.key === q.answer);
      return o ? `${q.answer}. ${o.text}` : q.answer;
    }
    if (q.type === 'multiple' && q.answer) {
      return q.answer.split('').map(k => {
        const o = q.options.find(x => x.key === k);
        return o ? `${k}. ${o.text}` : k;
      }).join('；');
    }
    return displayAnswer(q);
  }
  function displayAnswer(q) {
    if (q.type === 'judge' && q.answer) return q.answer === 'T' ? '正确 ✓' : '错误 ✗';
    if (q.type === 'discuss') return '无标准答案（讨论题，见知识点与参考方向）';
    if (!q.answer) return SUBJECTIVE.has(q.type) ? '参考要点见下方' : '原卷未提供标准答案';
    if (SUBJECTIVE.has(q.type)) return '参考要点见下方';
    return q.answer;
  }
  function displayGiven(q, given) {
    if (!given) return '（未作答）';
    if (q.type === 'judge') return given === 'T' ? '正确 ✓' : given === 'F' ? '错误 ✗' : given;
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
