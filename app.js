/* =========================================================
   JustDoIt — Personal Gym Plan & Weekly Timetable App
   ========================================================= */
(() => {
  'use strict';

  const LEGACY_STORAGE_KEY = 'cadence_gym_state_v1';
  let STORAGE_KEY = '';
  const JS_DAY_TO_KEY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const TODAY_KEY = JS_DAY_TO_KEY[new Date().getDay()];

  const SPLIT_BADGE = {
    ppl: 'PPL',
    upperLower: 'U / L',
    fourDay: '4-DAY',
    custom: 'CUSTOM',
  };

  const VIEW_LABELS = {
    dashboard: 'Dashboard',
    timetable: 'Weekly Timetable',
    builder: 'Plan Builder',
  };

  const ICONS = {
    check: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
    plus: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    copy: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    timer: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M9 2h6"/></svg>`,
    swap: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`,
    edit: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    trash: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>`,
    up: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>`,
    down: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
    target: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>`,
    layers: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
    activity: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
    moon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  };

  function uid(prefix = 'id') {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.splits && parsed.activeSplitId && parsed.splits[parsed.activeSplitId]) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not load saved state:', e);
    }
    return {
      theme: 'light',
      activeSplitId: 'ppl',
      splits: getDefaultSplits(),
    };
  }

  let state = null;
  let currentView = 'dashboard'; // 'dashboard' | 'timetable' | 'builder'
  let chartMode = 'volume'; // 'volume' | 'sets'
  let mobileActiveDay = TODAY_KEY;
  let filters = { type: 'all', muscle: 'all', status: 'all' };
  let activeDrawer = null;
  let timerState = { total: 90, remaining: 90, running: false, exerciseName: '', intervalId: null };
  let exerciseReferencePromise = null;
  let libraryMuscles = [];
  let injuryProfilePromise = null;
  let injuryConditions = [];
  let userInjuries = [];
  let profileExperience = 'beginner';
  let profileExperienceIsSaved = false;
  let injuryProfileAnswer = null;
  let exerciseDifficultyByName = new Map();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not save state:', e);
    }
  }

  function plannerExperienceNotice(item) {
    const key = String(item?.name || '').trim().toLowerCase();
    const difficulty = String(item?.difficulty || exerciseDifficultyByName.get(key) || '').toLowerCase();
    const rank = { beginner: 1, intermediate: 2, advanced: 3 };
    if (!rank[difficulty] || rank[difficulty] <= rank[profileExperience]) return '';
    return `${difficulty[0].toUpperCase()}${difficulty.slice(1)} exercise · above your ${profileExperience} training level. Existing plan entry has been kept.`;
  }

  function getActiveSplit() {
    return state.splits[state.activeSplitId];
  }

  function findSession(day, sessionId) {
    const list = getActiveSplit().days[day] || [];
    return list.find((s) => s.id === sessionId) || null;
  }

  const el = {
    html: document.documentElement,
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    sidebarToggleBtn: document.getElementById('sidebarToggleBtn'),
    sidebarSplitBadge: document.getElementById('sidebarSplitBadge'),
    headerBreadcrumb: document.getElementById('headerBreadcrumb'),
    brandHomeBtn: document.getElementById('brandHomeBtn'),
    splitSelector: document.getElementById('splitSelector'),
    themeToggle: document.getElementById('themeToggle'),
    themeLabel: document.getElementById('themeLabel'),
    importFileInput: document.getElementById('importFileInput'),
    dashboardView: document.getElementById('dashboardView'),
    timetableView: document.getElementById('timetableView'),
    builderView: document.getElementById('builderView'),
    heroDateTitle: document.getElementById('heroDateTitle'),
    heroSubtitle: document.getElementById('heroSubtitle'),
    summaryStrip: document.getElementById('summaryStrip'),
    dotMatrixChart: document.getElementById('dotMatrixChart'),
    chartTotalValue: document.getElementById('chartTotalValue'),
    chartLegendNote: document.getElementById('chartLegendNote'),
    todayCard: document.getElementById('todayCard'),
    dashboardSessionRows: document.getElementById('dashboardSessionRows'),
    dashOpenTimetableBtn: document.getElementById('dashOpenTimetableBtn'),
    dashAddSessionBtn: document.getElementById('dashAddSessionBtn'),
    dashViewAllLink: document.getElementById('dashViewAllLink'),
    muscleFilter: document.getElementById('muscleFilter'),
    statusFilter: document.getElementById('statusFilter'),
    addSessionQuickBtn: document.getElementById('addSessionQuickBtn'),
    mobileDayTabs: document.getElementById('mobileDayTabs'),
    timetableGrid: document.getElementById('timetableGrid'),
    builderDays: document.getElementById('builderDays'),
    builderAddSessionBtn: document.getElementById('builderAddSessionBtn'),
    builderDuplicateDayBtn: document.getElementById('builderDuplicateDayBtn'),
    drawerBackdrop: document.getElementById('drawerBackdrop'),
    detailDrawer: document.getElementById('detailDrawer'),
    drawerEyebrow: document.getElementById('drawerEyebrow'),
    drawerTitle: document.getElementById('drawerTitle'),
    drawerBody: document.getElementById('drawerBody'),
    drawerCloseBtn: document.getElementById('drawerCloseBtn'),
    modalBackdrop: document.getElementById('modalBackdrop'),
    modalTitle: document.getElementById('modalTitle'),
    modalBody: document.getElementById('modalBody'),
    modalCloseBtn: document.getElementById('modalCloseBtn'),
    restTimer: document.getElementById('restTimer'),
    restTimerBar: document.getElementById('restTimerBar'),
    restTimerExercise: document.getElementById('restTimerExercise'),
    restTimerDisplay: document.getElementById('restTimerDisplay'),
    timerSubBtn: document.getElementById('timerSubBtn'),
    timerAddBtn: document.getElementById('timerAddBtn'),
    timerToggleBtn: document.getElementById('timerToggleBtn'),
    timerCloseBtn: document.getElementById('timerCloseBtn'),
    toastContainer: document.getElementById('toastContainer'),
    printSubtitle: document.getElementById('printSubtitle'),
    printDate: document.getElementById('printDate'),
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 220ms ease';
      setTimeout(() => toast.remove(), 240);
    }, 2400);
  }

  function formatRest(seconds) {
    const s = Math.max(0, Math.round(seconds || 0));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function parseNumericWeight(weightStr) {
    if (!weightStr) return 0;
    const str = String(weightStr).toLowerCase();
    if (str.includes('hr') || str.includes('mod') || str.includes('high')) return 0;
    const plusMatch = str.match(/\+\s*(\d+(\.\d+)?)/);
    if (str.startsWith('bw') && plusMatch) return parseFloat(plusMatch[1]);
    if (str.startsWith('bw')) return 0;
    const numMatch = str.match(/(\d+(\.\d+)?)/);
    return numMatch ? parseFloat(numMatch[1]) : 0;
  }

  function parseAvgReps(repsStr) {
    if (!repsStr) return 0;
    const str = String(repsStr).toLowerCase();
    if (str.includes('min') || str.includes('s') || str.includes('m')) return 0;
    const rangeMatch = str.match(/(\d+)\s*[–-]\s*(\d+)/);
    if (rangeMatch) return (parseFloat(rangeMatch[1]) + parseFloat(rangeMatch[2])) / 2;
    const numMatch = str.match(/(\d+)/);
    return numMatch ? parseFloat(numMatch[1]) : 0;
  }

  function calculateSessionStats(session) {
    let sets = 0;
    let volume = 0;
    (session.exercises || []).forEach((item) => {
      const s = Number(item.sets) || 0;
      sets += s;
      const w = parseNumericWeight(item.weight);
      const r = parseAvgReps(item.reps);
      if (w > 0 && r > 0) volume += s * r * w;
    });
    return { sets, volume: Math.round(volume) };
  }

  function calculateWeeklyStats() {
    const split = getActiveSplit();
    let totalWorkouts = 0;
    let completedWorkouts = 0;
    let restDays = 0;
    let totalSets = 0;
    let totalVolume = 0;
    let totalMinutes = 0;
    const perDay = {};

    DAYS.forEach((day) => {
      const sessions = split.days[day] || [];
      let daySets = 0;
      let dayVol = 0;
      let dayDone = false;

      if (sessions.length === 0 || sessions.every((s) => s.type === 'Rest')) {
        restDays += 1;
      }

      sessions.forEach((s) => {
        if (s.type !== 'Rest') {
          totalWorkouts += 1;
          totalMinutes += Number(s.duration) || 0;
          if (s.completed) {
            completedWorkouts += 1;
            dayDone = true;
          }
        }
        const st = calculateSessionStats(s);
        daySets += st.sets;
        dayVol += st.volume;
        totalSets += st.sets;
        totalVolume += st.volume;
      });

      perDay[day] = { sets: daySets, volume: dayVol, done: dayDone };
    });

    return { totalWorkouts, completedWorkouts, restDays, totalSets, totalVolume, totalMinutes, perDay };
  }

  function matchesFilters(session) {
    if (filters.type !== 'all' && session.type !== filters.type) return false;
    if (filters.muscle !== 'all') {
      const inSession = (session.muscles || []).includes(filters.muscle);
      const inEx = (session.exercises || []).some((e) => e.muscle === filters.muscle);
      if (!inSession && !inEx) return false;
    }
    if (filters.status === 'completed' && !session.completed) return false;
    if (filters.status === 'upcoming' && session.completed) return false;
    return true;
  }

  // =========================================================
  // Theme, Sidebar & View Switching
  // =========================================================
  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    el.html.setAttribute('data-theme', state.theme);
    el.themeLabel.textContent = state.theme === 'dark' ? 'Dark' : 'Light';
    saveState();
  }

  function closeMobileSidebar() {
    el.sidebar.classList.remove('open');
    el.sidebarBackdrop.hidden = true;
  }

  function setView(view) {
    currentView = view;
    el.dashboardView.hidden = view !== 'dashboard';
    el.timetableView.hidden = view !== 'timetable';
    el.builderView.hidden = view !== 'builder';
    el.headerBreadcrumb.textContent = VIEW_LABELS[view] || 'Dashboard';

    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });

    closeMobileSidebar();
    render();
  }

  function populateMuscleFilter() {
    const current = filters.muscle;
    const planMuscles = Object.values(state.splits).flatMap((split) =>
      Object.values(split.days || {}).flatMap((sessions) => sessions.flatMap((session) => session.muscles || [])));
    const muscleOptions = [...new Set([...MUSCLE_GROUPS, ...libraryMuscles.map((m) => m.name), ...planMuscles])].sort();
    el.muscleFilter.innerHTML = `<option value="all">All muscles</option>` +
      muscleOptions.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
    el.muscleFilter.value = muscleOptions.includes(current) ? current : 'all';
  }

  // =========================================================
  // Master Render
  // =========================================================
  function render() {
    const split = getActiveSplit();
    el.splitSelector.value = state.activeSplitId;
    el.sidebarSplitBadge.textContent = SPLIT_BADGE[state.activeSplitId] || 'PLAN';
    el.printSubtitle.textContent = `${split.name} — ${split.description || ''}`;
    el.printDate.textContent = new Date().toLocaleDateString(undefined, {
      weekday: 'long', year: 'numeric', month: 'short', day: 'numeric',
    });

    if (currentView === 'dashboard') {
      const todayLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
      el.heroDateTitle.innerHTML = `Your week, <em>in one calm view.</em>`;
      el.heroSubtitle.textContent = `${todayLabel} · ${split.name} — ${split.description}`;
      renderSummaryStrip();
      renderDotMatrixChart();
      renderTodayCard();
      renderDashboardSessionRows();
    } else if (currentView === 'timetable') {
      renderMobileDayTabs();
      renderTimetableGrid();
    } else {
      renderBuilderView();
    }

    if (activeDrawer) {
      renderDrawerContent(activeDrawer.day, activeDrawer.sessionId);
    }
  }

  function renderSparkBars(values, colorClass = 'accent') {
    const max = Math.max(...values, 1);
    return `
      <div class="kpi-spark" aria-hidden="true">
        ${values.map((v, i) => {
      const h = Math.max(5, Math.round((v / max) * 32));
      const active = i === values.length - 1 || v === max;
      return `<span class="spark-bar ${active ? colorClass : ''}" style="height:${h}px"></span>`;
    }).join('')}
      </div>
    `;
  }

  function renderSummaryStrip() {
    const stats = calculateWeeklyStats();
    const volLabel = stats.totalVolume >= 1000
      ? `${(stats.totalVolume / 1000).toFixed(1)}t`
      : `${stats.totalVolume} kg`;
    const daySets = DAYS.map((d) => stats.perDay[d].sets);
    const dayVols = DAYS.map((d) => stats.perDay[d].volume);
    const completionArr = DAYS.map((d) => (stats.perDay[d].done ? 10 : 3));

    el.summaryStrip.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-left">
          <div class="kpi-icon">${ICONS.target}</div>
          <div>
            <div class="kpi-label">Workouts Done</div>
            <div class="kpi-value">${stats.completedWorkouts}/${stats.totalWorkouts}</div>
            <div class="kpi-sub">${stats.totalMinutes} min scheduled</div>
          </div>
        </div>
        ${renderSparkBars(completionArr, 'accent')}
      </div>

      <div class="kpi-card">
        <div class="kpi-left">
          <div class="kpi-icon neutral">${ICONS.layers}</div>
          <div>
            <div class="kpi-label">Total Sets</div>
            <div class="kpi-value">${stats.totalSets}</div>
            <div class="kpi-sub">Across 7 days</div>
          </div>
        </div>
        ${renderSparkBars(daySets, 'ink')}
      </div>

      <div class="kpi-card">
        <div class="kpi-left">
          <div class="kpi-icon">${ICONS.activity}</div>
          <div>
            <div class="kpi-label">Est. Volume</div>
            <div class="kpi-value">${volLabel}</div>
            <div class="kpi-sub mono">${stats.totalVolume.toLocaleString()} kg</div>
          </div>
        </div>
        ${renderSparkBars(dayVols, 'accent')}
      </div>

      <div class="kpi-card">
        <div class="kpi-left">
          <div class="kpi-icon neutral">${ICONS.moon}</div>
          <div>
            <div class="kpi-label">Rest Days</div>
            <div class="kpi-value">${stats.restDays}</div>
            <div class="kpi-sub">Recovery balance</div>
          </div>
        </div>
        ${renderSparkBars([3, 4, 8, 5, 3, 6, 10], 'ink')}
      </div>
    `;
  }

  function renderDotMatrixChart() {
    const stats = calculateWeeklyStats();
    const isVol = chartMode === 'volume';
    const values = DAYS.map((d) => (isVol ? stats.perDay[d].volume : stats.perDay[d].sets));
    const maxVal = Math.max(...values, 1);
    const maxRows = 7;

    el.chartTotalValue.textContent = isVol
      ? `${stats.totalVolume.toLocaleString()} kg`
      : `${stats.totalSets} sets`;
    el.chartLegendNote.textContent = isVol
      ? 'Estimated load across 7 days (click any day to open)'
      : 'Planned working sets per day';

    el.dotMatrixChart.innerHTML = DAYS.map((day, idx) => {
      const val = values[idx];
      const filledRows = val > 0 ? Math.max(1, Math.round((val / maxVal) * maxRows)) : 0;
      const isToday = day === TODAY_KEY;
      const isDone = stats.perDay[day].done;
      const accent = isToday || isDone;

      let rowsHtml = '';
      for (let r = 0; r < maxRows; r++) {
        const isFilled = r < filledRows;
        let cells = '';
        for (let c = 0; c < 4; c++) {
          cells += `<span class="dot-cell ${isFilled ? 'filled' : ''} ${isFilled && accent ? 'accent' : ''}"></span>`;
        }
        rowsHtml += `<div class="dot-row">${cells}</div>`;
      }

      const shortVal = isVol
        ? (val >= 1000 ? `${(val / 1000).toFixed(1)}k` : `${val}`)
        : `${val}`;

      return `
        <div class="dot-col ${isToday ? 'is-today' : ''}" data-chart-day="${day}" title="${DAY_FULL[day]}: ${isVol ? val.toLocaleString() + ' kg' : val + ' sets'}">
          <span class="dot-val">${shortVal}</span>
          <div class="dot-stack">${rowsHtml}</div>
          <span class="dot-day-label">${day}</span>
        </div>
      `;
    }).join('');

    el.dotMatrixChart.querySelectorAll('[data-chart-day]').forEach((col) => {
      col.addEventListener('click', () => {
        const day = col.dataset.chartDay;
        const sessions = getActiveSplit().days[day] || [];
        if (sessions.length > 0) {
          openDrawer(day, sessions[0].id);
        } else {
          mobileActiveDay = day;
          setView('timetable');
        }
      });
    });
  }

  function renderTodayCard() {
    const split = getActiveSplit();
    const todaySessions = split.days[TODAY_KEY] || [];
    const primary = todaySessions.find((s) => s.type !== 'Rest') || todaySessions[0] || null;

    if (!primary) {
      el.todayCard.innerHTML = `
        <div>
          <div class="today-kicker"><span class="today-dot"></span> Today · ${escapeHtml(DAY_FULL[TODAY_KEY])}</div>
          <h2 class="today-title">Open Day — Unscheduled</h2>
          <p class="today-meta">Use today for recovery or schedule a focused session.</p>
        </div>
        <div class="today-actions">
          <button type="button" class="btn-primary btn-sm" id="todayAddBtn">${ICONS.plus} Add Session</button>
        </div>
      `;
      document.getElementById('todayAddBtn')?.addEventListener('click', () => openSessionModal(TODAY_KEY));
      return;
    }

    const exercises = primary.exercises || [];
    const doneCount = exercises.filter((e) => e.done).length;
    const pct = exercises.length > 0
      ? Math.round((doneCount / exercises.length) * 100)
      : (primary.completed ? 100 : 0);

    const chipsHtml = exercises.length > 0
      ? `<div class="today-quick-exercises">
          ${exercises.slice(0, 6).map((item) => `
            <button type="button" class="quick-ex-chip ${item.done ? 'done' : ''}" data-quick-ex="${escapeHtml(item.id)}" data-day="${TODAY_KEY}" data-session="${escapeHtml(primary.id)}">
              <span class="chip-check">${item.done ? ICONS.check : ''}</span>
              <span>${escapeHtml(item.name)}</span>
            </button>
          `).join('')}
        </div>`
      : '';

    el.todayCard.innerHTML = `
      <div>
        <div class="today-kicker"><span class="today-dot"></span> Today · ${escapeHtml(DAY_FULL[TODAY_KEY])}</div>
        <h2 class="today-title">${escapeHtml(primary.title)}</h2>
        <p class="today-meta">
          <span class="type-badge" data-type="${escapeHtml(primary.type)}">${escapeHtml(primary.type)}</span>
          <span class="mono">${escapeHtml(primary.time)}</span>
          ${primary.duration ? `<span>· <span class="mono">${primary.duration} min</span></span>` : ''}
          ${exercises.length ? `<span>· <span class="mono">${doneCount}/${exercises.length} done</span></span>` : ''}
        </p>
      </div>

      ${exercises.length > 0 ? `
        <div class="today-progress-wrap">
          <div class="today-progress-track">
            <div class="today-progress-fill" style="width:${pct}%"></div>
          </div>
          ${chipsHtml}
        </div>
      ` : `<p class="panel-desc">${escapeHtml(primary.notes || 'Active recovery and mobility.')}</p>`}

      <div class="today-actions">
        <button type="button" class="btn-outline btn-sm" id="todayOpenBtn">Open Session</button>
        <button type="button" class="btn-primary btn-sm ${primary.completed ? 'completed-state' : ''}" id="todayCompleteBtn">
          ${primary.completed ? `${ICONS.check} Completed` : 'Mark Complete'}
        </button>
      </div>
    `;

    document.getElementById('todayOpenBtn')?.addEventListener('click', () => openDrawer(TODAY_KEY, primary.id));
    document.getElementById('todayCompleteBtn')?.addEventListener('click', () => toggleSessionComplete(TODAY_KEY, primary.id));
    el.todayCard.querySelectorAll('[data-quick-ex]').forEach((btn) => {
      btn.addEventListener('click', () => toggleExerciseDone(btn.dataset.day, btn.dataset.session, btn.dataset.quickEx));
    });
  }

  function renderDashboardSessionRows() {
    const split = getActiveSplit();
    const rows = [];
    DAYS.forEach((day) => {
      (split.days[day] || []).forEach((s) => rows.push({ day, s }));
    });

    el.dashboardSessionRows.innerHTML = rows.map(({ day, s }) => {
      const st = calculateSessionStats(s);
      const pillClass = s.type === 'Rest' ? 'rest' : (s.completed ? 'done' : '');
      const pillLabel = s.type === 'Rest' ? 'Rest' : (s.completed ? 'Completed' : 'Scheduled');
      return `
        <div class="session-row ${s.completed ? 'is-completed' : ''}" data-row-day="${day}" data-row-id="${escapeHtml(s.id)}" role="button" tabindex="0">
          <div class="session-row-left">
            <span class="row-monogram">${day.toUpperCase()}</span>
            <div>
              <div class="row-title">${escapeHtml(s.title)}</div>
              <div class="row-sub">
                <span class="mono">${escapeHtml(s.time)}</span>
                ${s.duration ? `<span>· <span class="mono">${s.duration} min</span></span>` : ''}
                ${st.sets ? `<span>· <span class="mono">${st.sets} sets</span></span>` : ''}
                ${(s.muscles || []).length ? `<span>· ${escapeHtml(s.muscles.slice(0, 3).join(', '))}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="session-row-right">
            <span class="status-pill ${pillClass}">${pillLabel}</span>
          </div>
        </div>
      `;
    }).join('');

    el.dashboardSessionRows.querySelectorAll('[data-row-id]').forEach((row) => {
      const open = () => openDrawer(row.dataset.rowDay, row.dataset.rowId);
      row.addEventListener('click', open);
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });
  }

  function renderMobileDayTabs() {
    const split = getActiveSplit();
    el.mobileDayTabs.innerHTML = DAYS.map((day) => {
      const sessions = split.days[day] || [];
      const hasDone = sessions.some((s) => s.completed && s.type !== 'Rest');
      const classes = ['day-tab', day === mobileActiveDay ? 'active' : '', day === TODAY_KEY ? 'is-today' : '', hasDone ? 'has-done' : ''].filter(Boolean).join(' ');
      return `<button type="button" role="tab" class="${classes}" aria-selected="${day === mobileActiveDay}" data-mobile-day="${day}"><span>${day}</span><span class="tab-dot"></span></button>`;
    }).join('');

    el.mobileDayTabs.querySelectorAll('[data-mobile-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mobileActiveDay = btn.dataset.mobileDay;
        renderMobileDayTabs();
        renderTimetableGrid();
      });
    });
  }

  function renderTimetableGrid() {
    const split = getActiveSplit();
    const hasFilter = filters.type !== 'all' || filters.muscle !== 'all' || filters.status !== 'all';

    el.timetableGrid.innerHTML = DAYS.map((day) => {
      const sessions = split.days[day] || [];
      const isToday = day === TODAY_KEY;
      const isMobileActive = day === mobileActiveDay;

      const cardsHtml = sessions.length > 0
        ? sessions.map((session) => {
          const matched = matchesFilters(session);
          const st = calculateSessionStats(session);
          const exCount = (session.exercises || []).length;
          const classes = ['session-card', session.completed ? 'is-completed' : '', session.type === 'Rest' ? 'is-rest' : '', hasFilter && !matched ? 'is-dimmed' : ''].filter(Boolean).join(' ');

          return `
              <article class="${classes}" data-open-session="${escapeHtml(session.id)}" data-day="${day}" tabindex="0" role="button" aria-label="${escapeHtml(session.title)} on ${DAY_FULL[day]}">
                <div class="session-card-top">
                  <span class="session-time">${escapeHtml(session.time)}</span>
                  <button type="button" class="check-btn ${session.completed ? 'checked' : ''}" data-toggle-complete="${escapeHtml(session.id)}" data-day="${day}" aria-label="Mark ${escapeHtml(session.title)} ${session.completed ? 'incomplete' : 'complete'}" aria-pressed="${session.completed}">
                    ${session.completed ? ICONS.check : ''}
                  </button>
                </div>
                <h3 class="session-title">${escapeHtml(session.title)}</h3>
                <div class="session-type-row">
                  <span class="type-badge" data-type="${escapeHtml(session.type)}">${escapeHtml(session.type)}</span>
                  ${session.duration ? `<span class="session-duration">${session.duration} min</span>` : ''}
                </div>
                ${(session.muscles || []).length > 0 ? `<div class="muscle-tags">${session.muscles.slice(0, 3).map((m) => `<span class="muscle-tag">${escapeHtml(m)}</span>`).join('')}</div>` : ''}
                ${exCount > 0 ? `<div class="session-card-footer"><span>${exCount} exercises</span><span>${st.sets} sets</span></div>` : ''}
              </article>
            `;
        }).join('')
        : `<div class="empty-day-slot"><span>No sessions</span><button type="button" class="btn-ghost btn-sm" data-add-day="${day}">${ICONS.plus} Add</button></div>`;

      return `
        <div class="day-column ${isToday ? 'is-today' : ''} ${isMobileActive ? 'mobile-active' : ''}" data-day-col="${day}">
          <div class="day-header">
            <div class="day-title-group">
              <span class="day-name">${day}</span>
              ${isToday ? '<span class="today-badge">Today</span>' : ''}
            </div>
            <div class="day-actions">
              <button type="button" class="day-mini-btn" data-dup-day="${day}" title="Duplicate ${DAY_FULL[day]}">${ICONS.copy}</button>
              <button type="button" class="day-mini-btn" data-add-day="${day}" title="Add session to ${DAY_FULL[day]}">${ICONS.plus}</button>
            </div>
          </div>
          <div class="day-sessions">${cardsHtml}</div>
        </div>
      `;
    }).join('');

    el.timetableGrid.querySelectorAll('[data-toggle-complete]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSessionComplete(btn.dataset.day, btn.dataset.toggleComplete);
      });
    });

    el.timetableGrid.querySelectorAll('[data-open-session]').forEach((card) => {
      const open = () => openDrawer(card.dataset.day, card.dataset.openSession);
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });

    el.timetableGrid.querySelectorAll('[data-add-day]').forEach((btn) =>
      btn.addEventListener('click', () => openSessionModal(btn.dataset.addDay))
    );
    el.timetableGrid.querySelectorAll('[data-dup-day]').forEach((btn) =>
      btn.addEventListener('click', () => openDuplicateDayModal(btn.dataset.dupDay))
    );
  }

  function renderBuilderView() {
    const split = getActiveSplit();
    el.builderDays.innerHTML = DAYS.map((day) => {
      const sessions = split.days[day] || [];
      const sessionsHtml = sessions.length > 0
        ? sessions.map((session) => {
          const exRows = (session.exercises || []).map((item, idx) => `
              <tr>
                <td>
                  <strong>${escapeHtml(item.name)}</strong>
                  ${plannerExperienceNotice(item) ? `<small class="exercise-level-notice">${escapeHtml(plannerExperienceNotice(item))}</small>` : ''}
                  <div class="exercise-muscle">${escapeHtml(item.muscle)}${item.note ? ` · ${escapeHtml(item.note)}` : ''}</div>
                </td>
                <td class="mono">${item.sets} × ${escapeHtml(item.reps)}</td>
                <td class="mono">${escapeHtml(item.weight || '—')}</td>
                <td class="mono">RPE ${escapeHtml(item.rpe || '—')}</td>
                <td class="mono">${item.rest ? formatRest(item.rest) : '—'}</td>
                <td>
                  <div class="builder-ex-actions">
                    <button type="button" class="day-mini-btn" data-move-ex="up" data-day="${day}" data-session="${escapeHtml(session.id)}" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>${ICONS.up}</button>
                    <button type="button" class="day-mini-btn" data-move-ex="down" data-day="${day}" data-session="${escapeHtml(session.id)}" data-idx="${idx}" ${idx === session.exercises.length - 1 ? 'disabled' : ''}>${ICONS.down}</button>
                    <button type="button" class="btn-ghost btn-sm" data-swap-ex="${escapeHtml(item.id)}" data-day="${day}" data-session="${escapeHtml(session.id)}">${ICONS.swap} Swap</button>
                    <button type="button" class="btn-ghost btn-sm" data-edit-ex="${escapeHtml(item.id)}" data-day="${day}" data-session="${escapeHtml(session.id)}">${ICONS.edit}</button>
                    <button type="button" class="btn-ghost btn-sm danger" data-del-ex="${escapeHtml(item.id)}" data-day="${day}" data-session="${escapeHtml(session.id)}">${ICONS.trash}</button>
                  </div>
                </td>
              </tr>
            `).join('');

          return `
              <div class="builder-session-block">
                <div class="builder-session-top">
                  <div class="builder-session-info">
                    <span class="builder-session-name">${escapeHtml(session.title)}</span>
                    <span class="type-badge" data-type="${escapeHtml(session.type)}">${escapeHtml(session.type)}</span>
                    <span class="session-time">${escapeHtml(session.time)}${session.duration ? ` · ${session.duration} min` : ''}</span>
                  </div>
                  <div class="builder-day-actions">
                    <button type="button" class="btn-outline btn-sm" data-add-ex="${escapeHtml(session.id)}" data-day="${day}">${ICONS.plus} Exercise</button>
                    <button type="button" class="btn-ghost btn-sm" data-edit-session="${escapeHtml(session.id)}" data-day="${day}">${ICONS.edit} Edit</button>
                    <button type="button" class="btn-ghost btn-sm danger" data-del-session="${escapeHtml(session.id)}" data-day="${day}">${ICONS.trash}</button>
                  </div>
                </div>
                ${(session.exercises || []).length > 0 ? `
                  <table class="builder-ex-table">
                    <thead><tr><th>Exercise</th><th>Sets × Reps</th><th>Target</th><th>Intensity</th><th>Rest</th><th style="text-align:right">Actions</th></tr></thead>
                    <tbody>${exRows}</tbody>
                  </table>
                ` : `<p class="panel-desc">No exercises added yet (ideal for rest days or open notes).</p>`}
              </div>
            `;
        }).join('')
        : `<div class="builder-session-block"><p class="panel-desc">No sessions scheduled for ${DAY_FULL[day]}.</p></div>`;

      return `
        <section class="builder-day-card">
          <div class="builder-day-header">
            <div class="builder-day-title">
              <span>${DAY_FULL[day]}</span>
              ${day === TODAY_KEY ? '<span class="today-badge">Today</span>' : ''}
              <span class="builder-day-count">${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}</span>
            </div>
            <div class="builder-day-actions">
              <button type="button" class="btn-ghost btn-sm" data-dup-day="${day}">${ICONS.copy} Duplicate</button>
              <button type="button" class="btn-outline btn-sm" data-add-day="${day}">${ICONS.plus} Add Session</button>
            </div>
          </div>
          <div class="builder-sessions-list">${sessionsHtml}</div>
        </section>
      `;
    }).join('');

    el.builderDays.querySelectorAll('[data-add-day]').forEach((b) => b.addEventListener('click', () => openSessionModal(b.dataset.addDay)));
    el.builderDays.querySelectorAll('[data-dup-day]').forEach((b) => b.addEventListener('click', () => openDuplicateDayModal(b.dataset.dupDay)));
    el.builderDays.querySelectorAll('[data-edit-session]').forEach((b) => b.addEventListener('click', () => openSessionModal(b.dataset.day, b.dataset.editSession)));
    el.builderDays.querySelectorAll('[data-del-session]').forEach((b) => b.addEventListener('click', () => deleteSession(b.dataset.day, b.dataset.delSession)));
    el.builderDays.querySelectorAll('[data-add-ex]').forEach((b) => b.addEventListener('click', () => openExerciseModal(b.dataset.day, b.dataset.addEx)));
    el.builderDays.querySelectorAll('[data-edit-ex]').forEach((b) => b.addEventListener('click', () => openExerciseModal(b.dataset.day, b.dataset.session, b.dataset.editEx)));
    el.builderDays.querySelectorAll('[data-swap-ex]').forEach((b) => b.addEventListener('click', () => openSwapModal(b.dataset.day, b.dataset.session, b.dataset.swapEx)));
    el.builderDays.querySelectorAll('[data-del-ex]').forEach((b) => b.addEventListener('click', () => deleteExercise(b.dataset.day, b.dataset.session, b.dataset.delEx)));
    el.builderDays.querySelectorAll('[data-move-ex]').forEach((b) => b.addEventListener('click', () => moveExercise(b.dataset.day, b.dataset.session, Number(b.dataset.idx), b.dataset.moveEx)));
  }

  // =========================================================
  // Session Detail Drawer
  // =========================================================
  function openDrawer(day, sessionId) {
    if (!findSession(day, sessionId)) return;
    activeDrawer = { day, sessionId };
    el.drawerBackdrop.hidden = false;
    el.detailDrawer.hidden = false;
    document.body.style.overflow = 'hidden';
    renderDrawerContent(day, sessionId);
  }

  function closeDrawer() {
    activeDrawer = null;
    el.drawerBackdrop.hidden = true;
    el.detailDrawer.hidden = true;
    document.body.style.overflow = '';
  }

  function renderDrawerContent(day, sessionId) {
    const session = findSession(day, sessionId);
    if (!session) { closeDrawer(); return; }

    el.drawerEyebrow.textContent = `${DAY_FULL[day].toUpperCase()} · ${session.time}`;
    el.drawerTitle.textContent = session.title;
    const st = calculateSessionStats(session);
    const exercises = session.exercises || [];

    const exListHtml = exercises.length > 0
      ? `<div class="exercise-list">${exercises.map((item) => `
          <div class="exercise-item ${item.done ? 'done' : ''}">
            <div class="exercise-top">
              <div class="exercise-left">
                <button type="button" class="check-btn ${item.done ? 'checked' : ''}" data-dr-toggle-ex="${escapeHtml(item.id)}">${item.done ? ICONS.check : ''}</button>
                <div>
                  <div class="exercise-name">${escapeHtml(item.name)}</div>
                  ${plannerExperienceNotice(item) ? `<small class="exercise-level-notice">${escapeHtml(plannerExperienceNotice(item))}</small>` : ''}
                  <div class="exercise-muscle">${escapeHtml(item.muscle)}</div>
                </div>
              </div>
              <button type="button" class="timer-trigger" data-start-timer="${item.rest || 90}" data-timer-name="${escapeHtml(item.name)}">${ICONS.timer} ${formatRest(item.rest || 90)}</button>
            </div>
            <div class="exercise-metrics">
              <div class="metric-box"><div class="metric-label">Sets</div><div class="metric-value">${item.sets}</div></div>
              <div class="metric-box"><div class="metric-label">Reps</div><div class="metric-value">${escapeHtml(item.reps)}</div></div>
              <div class="metric-box"><div class="metric-label">Target</div><div class="metric-value">${escapeHtml(item.weight || '—')}</div></div>
              <div class="metric-box"><div class="metric-label">RPE</div><div class="metric-value">${escapeHtml(item.rpe || '—')}</div></div>
            </div>
            <input type="text" class="exercise-note-input" data-ex-note="${escapeHtml(item.id)}" value="${escapeHtml(item.note || '')}" placeholder="Quick note (e.g. felt strong, bump +2.5 kg next week)..." />
            <div class="exercise-footer">
              <span class="exercise-muscle mono">Rest ${item.rest ? formatRest(item.rest) : '—'}</span>
              <div class="exercise-item-actions">
                <button type="button" class="btn-ghost btn-sm" data-dr-swap="${escapeHtml(item.id)}">${ICONS.swap} Swap</button>
                <button type="button" class="btn-ghost btn-sm" data-dr-edit-ex="${escapeHtml(item.id)}">${ICONS.edit} Edit</button>
                <button type="button" class="btn-ghost btn-sm danger" data-dr-del-ex="${escapeHtml(item.id)}">${ICONS.trash}</button>
              </div>
            </div>
          </div>
        `).join('')}</div>`
      : `<div class="empty-day-slot" style="padding:1.5rem;"><span>No exercises in this session yet.</span><button type="button" class="btn-outline btn-sm" id="drEmptyAddEx">${ICONS.plus} Add First Exercise</button></div>`;

    el.drawerBody.innerHTML = `
      <div class="drawer-meta-bar">
        <div class="drawer-pills">
          <span class="type-badge" data-type="${escapeHtml(session.type)}">${escapeHtml(session.type)}</span>
          ${session.duration ? `<span class="muscle-tag mono">${session.duration} min</span>` : ''}
          ${st.sets ? `<span class="muscle-tag mono">${st.sets} sets</span>` : ''}
          ${st.volume ? `<span class="muscle-tag mono">${st.volume.toLocaleString()} kg</span>` : ''}
        </div>
        <button type="button" class="btn-primary btn-sm ${session.completed ? 'completed-state' : ''}" id="drToggleComplete">${session.completed ? `${ICONS.check} Completed` : 'Mark Session Done'}</button>
      </div>
      <div>
        <div class="drawer-section-label"><span>Exercises (${exercises.length})</span><button type="button" class="btn-ghost btn-sm" id="drAddExBtn">${ICONS.plus} Add Exercise</button></div>
        ${exListHtml}
      </div>
      <div>
        <div class="drawer-section-label"><span>Session Notes</span></div>
        <textarea class="drawer-notes-area" id="drSessionNotes" placeholder="Warm-up cues, energy level, or post-workout reflection...">${escapeHtml(session.notes || '')}</textarea>
      </div>
      <div class="drawer-footer-actions">
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          <button type="button" class="btn-outline btn-sm" id="drEditSessionBtn">${ICONS.edit} Edit Session</button>
          <button type="button" class="btn-outline btn-sm" id="drDupDayBtn">${ICONS.copy} Duplicate Day</button>
        </div>
        <button type="button" class="btn-ghost btn-sm danger" id="drDeleteSessionBtn">${ICONS.trash} Delete</button>
      </div>
    `;

    document.getElementById('drToggleComplete')?.addEventListener('click', () => toggleSessionComplete(day, sessionId));
    document.getElementById('drAddExBtn')?.addEventListener('click', () => openExerciseModal(day, sessionId));
    document.getElementById('drEmptyAddEx')?.addEventListener('click', () => openExerciseModal(day, sessionId));
    document.getElementById('drEditSessionBtn')?.addEventListener('click', () => openSessionModal(day, sessionId));
    document.getElementById('drDupDayBtn')?.addEventListener('click', () => openDuplicateDayModal(day));
    document.getElementById('drDeleteSessionBtn')?.addEventListener('click', () => deleteSession(day, sessionId));
    document.getElementById('drSessionNotes')?.addEventListener('input', (e) => { session.notes = e.target.value; saveState(); });

    el.drawerBody.querySelectorAll('[data-dr-toggle-ex]').forEach((b) => b.addEventListener('click', () => toggleExerciseDone(day, sessionId, b.dataset.drToggleEx)));
    el.drawerBody.querySelectorAll('[data-ex-note]').forEach((input) => input.addEventListener('input', (e) => {
      const target = session.exercises.find((x) => x.id === input.dataset.exNote);
      if (target) { target.note = e.target.value; saveState(); }
    }));
    el.drawerBody.querySelectorAll('[data-start-timer]').forEach((b) => b.addEventListener('click', () => startRestTimer(Number(b.dataset.startTimer), b.dataset.timerName)));
    el.drawerBody.querySelectorAll('[data-dr-swap]').forEach((b) => b.addEventListener('click', () => openSwapModal(day, sessionId, b.dataset.drSwap)));
    el.drawerBody.querySelectorAll('[data-dr-edit-ex]').forEach((b) => b.addEventListener('click', () => openExerciseModal(day, sessionId, b.dataset.drEditEx)));
    el.drawerBody.querySelectorAll('[data-dr-del-ex]').forEach((b) => b.addEventListener('click', () => deleteExercise(day, sessionId, b.dataset.drDelEx)));
  }

  // =========================================================
  // Data Mutations
  // =========================================================
  function toggleSessionComplete(day, sessionId) {
    const session = findSession(day, sessionId);
    if (!session) return;
    session.completed = !session.completed;
    if (session.exercises?.length) {
      session.exercises.forEach((e) => { e.done = session.completed; });
    }
    saveState();
    render();
    showToast(session.completed ? `Marked "${session.title}" complete` : `Marked "${session.title}" incomplete`);
  }

  function toggleExerciseDone(day, sessionId, exId) {
    const session = findSession(day, sessionId);
    if (!session) return;
    const item = session.exercises.find((e) => e.id === exId);
    if (!item) return;
    item.done = !item.done;
    if (session.exercises.length > 0 && session.exercises.every((e) => e.done)) session.completed = true;
    else if (!item.done && session.completed) session.completed = false;
    saveState();
    render();
  }

  function deleteSession(day, sessionId) {
    const list = getActiveSplit().days[day];
    if (!list) return;
    const idx = list.findIndex((s) => s.id === sessionId);
    if (idx === -1) return;
    const removed = list[idx];
    list.splice(idx, 1);
    if (activeDrawer && activeDrawer.day === day && activeDrawer.sessionId === sessionId) closeDrawer();
    saveState();
    render();
    showToast(`Deleted "${removed.title}"`);
  }

  function deleteExercise(day, sessionId, exId) {
    const session = findSession(day, sessionId);
    if (!session) return;
    session.exercises = session.exercises.filter((e) => e.id !== exId);
    saveState();
    render();
    showToast('Exercise removed');
  }

  function moveExercise(day, sessionId, idx, dir) {
    const session = findSession(day, sessionId);
    if (!session) return;
    const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= session.exercises.length) return;
    [session.exercises[idx], session.exercises[targetIdx]] = [session.exercises[targetIdx], session.exercises[idx]];
    saveState();
    render();
  }

  // =========================================================
  // Modals
  // =========================================================
  function openModal(title, htmlContent) {
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = htmlContent;
    el.modalBackdrop.hidden = false;
  }

  function closeModal() {
    el.modalBackdrop.hidden = true;
    el.modalBody.innerHTML = '';
  }

  function openSessionModal(defaultDay = TODAY_KEY, sessionId = null) {
    const existing = sessionId ? findSession(defaultDay, sessionId) : null;
    const isEdit = Boolean(existing);
    const muscleChecks = MUSCLE_GROUPS.map((m) => `
      <label style="display:inline-flex;align-items:center;gap:0.35rem;font-size:0.8rem;font-weight:500;text-transform:none;letter-spacing:0;cursor:pointer;">
        <input type="checkbox" name="muscles" value="${escapeHtml(m)}" ${existing?.muscles?.includes(m) ? 'checked' : ''} style="accent-color:var(--accent);" />
        ${escapeHtml(m)}
      </label>`).join('');

    openModal(isEdit ? 'Edit Session' : 'Add New Session', `
      <form id="sessionForm" class="form-grid">
        <div class="form-field full"><label for="sTitle">Session Title</label><input id="sTitle" type="text" required value="${escapeHtml(existing?.title || '')}" placeholder="e.g. Upper Body Strength" /></div>
        <div class="form-field"><label for="sDay">Day</label><select id="sDay">${DAYS.map((d) => `<option value="${d}" ${d === defaultDay ? 'selected' : ''}>${DAY_FULL[d]}</option>`).join('')}</select></div>
        <div class="form-field"><label for="sTime">Time Slot</label><input id="sTime" type="text" value="${escapeHtml(existing?.time || '06:30 AM')}" /></div>
        <div class="form-field"><label for="sType">Session Type</label><select id="sType">${SESSION_TYPES.map((t) => `<option value="${t}" ${(existing?.type || 'Strength') === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="form-field"><label for="sDuration">Est. Duration (min)</label><input id="sDuration" type="number" min="0" max="240" value="${existing?.duration ?? 55}" /></div>
        <div class="form-field full"><label>Focus / Muscle Groups</label><div style="display:flex;flex-wrap:wrap;gap:0.65rem;padding:0.45rem 0;">${muscleChecks}</div></div>
        <div class="form-field full"><label for="sNotes">Notes</label><textarea id="sNotes" rows="2">${escapeHtml(existing?.notes || '')}</textarea></div>
        <div class="form-field full modal-actions">
          <button type="button" class="btn-outline" id="modalCancelBtn">Cancel</button>
          <button type="submit" class="btn-primary">${isEdit ? 'Save Changes' : 'Add Session'}</button>
        </div>
      </form>
    `);

    document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
    document.getElementById('sessionForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('sTitle').value.trim();
      const newDay = document.getElementById('sDay').value;
      const time = document.getElementById('sTime').value.trim() || '06:30 AM';
      const type = document.getElementById('sType').value;
      const duration = Number(document.getElementById('sDuration').value) || 0;
      const notes = document.getElementById('sNotes').value.trim();
      const muscles = Array.from(el.modalBody.querySelectorAll('input[name="muscles"]:checked')).map((c) => c.value);
      if (!title) return;
      const split = getActiveSplit();

      if (isEdit && existing) {
        Object.assign(existing, { title, time, type, duration, notes, muscles });
        if (newDay !== defaultDay) {
          split.days[defaultDay] = split.days[defaultDay].filter((s) => s.id !== existing.id);
          split.days[newDay].push(existing);
          if (activeDrawer) activeDrawer.day = newDay;
        }
        showToast('Session updated');
      } else {
        split.days[newDay].push({ id: uid('sess'), title, time, type, duration, muscles, completed: false, notes, exercises: [] });
        mobileActiveDay = newDay;
        showToast(`Added "${title}" to ${DAY_FULL[newDay]}`);
      }
      saveState();
      closeModal();
      render();
    });
  }

  function exerciseApiUrl(path) {
    const config = window.JUSTDOIT_CONFIG || {};
    const base = String(config.supabaseUrl || '').replace(/\/+$/, '');
    if (!base || !config.supabasePublishableKey) throw new Error('Supabase configuration is missing. Set the local config.js file.');
    return `${base}${path}`;
  }

  async function exerciseApi(path, options = {}) {
    const token = window.JustDoItAuth.getAccessToken();
    if (!token) throw new Error('Your session has expired. Sign in again to browse exercises.');
    let response;
    try {
      response = await fetch(exerciseApiUrl(path), {
        ...options,
        headers: {
          apikey: window.JUSTDOIT_CONFIG.supabasePublishableKey,
          Authorization: `Bearer ${token}`,
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(options.headers || {}),
        },
      });
    } catch (_) {
      if (options.signal?.aborted) throw new DOMException('Request aborted', 'AbortError');
      throw new Error('Could not connect to Supabase. Check your connection and project URL.');
    }
    let payload;
    try { payload = await response.json(); } catch (_) { payload = null; }
    if (!response.ok) {
      const message = payload?.message || payload?.details || payload?.hint || `Supabase request failed (${response.status}).`;
      throw new Error(message);
    }
    return payload;
  }

  function loadInjuryProfile(force = false) {
    if (force) injuryProfilePromise = null;
    if (!injuryProfilePromise) {
      injuryProfilePromise = Promise.all([
        exerciseApi('/rest/v1/injury_conditions?select=id,slug,name,body_region,description&order=body_region.asc,name.asc'),
        exerciseApi('/rest/v1/user_injuries?select=id,condition_id,severity,notes,clinician_notes,clinician_blocked_exercise_ids,created_at&order=created_at.asc'),
        exerciseApi(`/rest/v1/profiles?select=id,experience,preferences&id=eq.${encodeURIComponent(window.JustDoItAuth.getUser()?.id || '')}`),
      ]).then(([conditions, injuries, profiles]) => {
        if (!Array.isArray(conditions) || !Array.isArray(injuries) || !Array.isArray(profiles)) {
          throw new Error('Supabase returned an invalid injury profile response. Screening is unavailable until the profile can be loaded.');
        }
        const conditionIds = new Set(conditions.map((condition) => Number(condition.id)));
        if (conditions.some((condition) => !Number.isFinite(Number(condition.id)) || !condition.slug || !condition.name)
          || injuries.some((injury) => !Number.isFinite(Number(injury.id)) || !conditionIds.has(Number(injury.condition_id)))) {
          throw new Error('Your saved injury profile contains an unknown condition. Screening is unavailable until the reference data is corrected.');
        }
        const savedExperience = profiles[0]?.experience;
        if (savedExperience && !['beginner', 'intermediate', 'advanced'].includes(savedExperience)) {
          throw new Error('The saved training level is invalid. Exercise recommendations are unavailable until it is corrected.');
        }
        injuryConditions = conditions;
        userInjuries = injuries;
        profileExperienceIsSaved = Boolean(savedExperience);
        profileExperience = savedExperience || 'beginner';
        injuryProfileAnswer = profiles[0]?.preferences?.justdoit_onboarding?.injury_answer || null;
        return { conditions: injuryConditions, injuries: userInjuries, experience: profileExperience };
      }).catch((error) => {
        injuryProfilePromise = null;
        throw error;
      });
    }
    return injuryProfilePromise;
  }

  async function loadExerciseDifficultyCatalog() {
    const rows = await exerciseApi('/rest/v1/exercises?select=name,difficulty&order=name.asc');
    exerciseDifficultyByName = new Map((Array.isArray(rows) ? rows : []).map((exercise) => [String(exercise.name || '').trim().toLowerCase(), exercise.difficulty]));
    return exerciseDifficultyByName;
  }

  function activeInjurySlugs() {
    const byId = new Map(injuryConditions.map((condition) => [Number(condition.id), condition.slug]));
    return [...new Set(userInjuries.map((injury) => byId.get(Number(injury.condition_id))).filter(Boolean))];
  }

  function conditionGroupName(region) {
    return String(region || 'other').replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function renderInjuryProfileModal(message = 'Loading your injury profile…', error = false) {
    const selected = new Set(userInjuries.map((injury) => Number(injury.condition_id)));
    const grouped = injuryConditions.reduce((groups, condition) => {
      (groups[condition.body_region || 'other'] ||= []).push(condition);
      return groups;
    }, {});
    const groupsMarkup = Object.entries(grouped).map(([region, conditions]) => `
      <fieldset class="injury-condition-group">
        <legend>${escapeHtml(conditionGroupName(region))}</legend>
        ${conditions.map((condition) => `
          <label class="injury-condition-option">
            <input type="checkbox" name="injuryCondition" value="${Number(condition.id)}" ${selected.has(Number(condition.id)) ? 'checked' : ''} />
            <span><strong>${escapeHtml(condition.name)}</strong>${condition.description ? `<small>${escapeHtml(condition.description)}</small>` : ''}</span>
          </label>`).join('')}
      </fieldset>`).join('');
    const activeNames = userInjuries.map((injury) => injuryConditions.find((condition) => Number(condition.id) === Number(injury.condition_id))?.name).filter(Boolean);
    el.modalBody.innerHTML = `
      <div class="injury-profile-content">
        <p class="injury-profile-intro">Choose conditions already recorded for you. Options and identifiers come directly from this Supabase project. Existing notes, severity details, or clinician restrictions are preserved; rows containing them cannot be removed here.</p>
        <label class="form-field injury-experience-field" for="trainingExperience"><span>Training experience</span><select id="trainingExperience" name="trainingExperience">
          <option value="beginner" ${profileExperience === 'beginner' ? 'selected' : ''}>Beginner</option>
          <option value="intermediate" ${profileExperience === 'intermediate' ? 'selected' : ''}>Intermediate</option>
          <option value="advanced" ${profileExperience === 'advanced' ? 'selected' : ''}>Advanced</option>
        </select><small>${profileExperienceIsSaved ? `Saved level: ${escapeHtml(profileExperience)}.` : 'No level is saved yet. Beginner is used as the conservative default until you choose and save your level.'}</small></label>
        <p class="injury-profile-active"><strong>Currently active:</strong> ${activeNames.length ? activeNames.map(escapeHtml).join(', ') : 'None recorded'}</p>
        <p class="injury-profile-disclaimer">Exercise screening is informational and does not replace advice from a qualified healthcare professional.</p>
        <p class="injury-profile-status" id="injuryProfileStatus" role="status" aria-live="polite" data-error="${error ? 'true' : 'false'}">${escapeHtml(message)}</p>
        ${injuryConditions.length ? `<form id="injuryProfileForm"><div class="injury-condition-groups">${groupsMarkup}</div>
          <div class="modal-actions"><button type="button" class="btn-outline" id="modalCancelBtn">Cancel</button><button type="submit" class="btn-primary" id="saveInjuryProfileBtn">Save profile</button></div></form>` : ''}
      </div>`;
    document.getElementById('modalCancelBtn')?.addEventListener('click', closeModal);
    document.getElementById('injuryProfileForm')?.addEventListener('submit', saveInjuryProfile);
  }

  async function openInjuryProfileModal() {
    openModal('Injury Profile', '<p class="injury-profile-status" role="status">Loading injury conditions…</p>');
    try {
      await loadInjuryProfile(true);
      renderInjuryProfileModal();
    } catch (error) {
      el.modalBody.innerHTML = `<p class="injury-profile-status" data-error="true" role="alert">Could not load your injury profile: ${escapeHtml(error.message)}</p><p class="injury-profile-disclaimer">Exercise screening is informational and does not replace advice from a qualified healthcare professional.</p><div class="modal-actions"><button type="button" class="btn-outline" id="modalCancelBtn">Close</button></div>`;
      document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
    }
  }

  async function saveInjuryProfile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = document.getElementById('saveInjuryProfileBtn');
    const status = document.getElementById('injuryProfileStatus');
    const wanted = new Set([...form.querySelectorAll('input[name="injuryCondition"]:checked')].map((input) => Number(input.value)));
    const current = new Map(userInjuries.map((injury) => [Number(injury.condition_id), injury]));
    const userId = window.JustDoItAuth.getUser()?.id;
    if (!userId) {
      status.textContent = 'Your session expired. Sign in again before saving.';
      status.dataset.error = 'true';
      return;
    }
    const protectedRemovals = [...current.entries()].filter(([conditionId, row]) => !wanted.has(conditionId) && (
      Boolean(row.notes) || Boolean(row.clinician_notes) || (row.severity && row.severity !== 'unknown')
      || (Array.isArray(row.clinician_blocked_exercise_ids) && row.clinician_blocked_exercise_ids.length > 0)
    ));
    if (protectedRemovals.length) {
      const names = protectedRemovals.map(([conditionId]) => injuryConditions.find((condition) => Number(condition.id) === conditionId)?.name).filter(Boolean);
      status.textContent = `Cannot remove ${names.join(', ')} because the existing database row contains saved notes, severity, or clinician restrictions. No changes were made.`;
      status.dataset.error = 'true';
      return;
    }
    button.disabled = true;
    status.textContent = 'Saving profile…';
    status.dataset.error = 'false';
    try {
      const nextExperience = document.getElementById('trainingExperience')?.value || 'beginner';
      const userProfileId = window.JustDoItAuth.getUser()?.id;
      await exerciseApi('/rest/v1/profiles?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ id: userProfileId, experience: nextExperience }),
      });
      profileExperience = nextExperience;
      profileExperienceIsSaved = true;
      // Apply only explicit differences. Existing rows (including clinician notes/blocks) are never replaced.
      for (const [conditionId, row] of current) {
        if (!wanted.has(conditionId)) {
          await exerciseApi(`/rest/v1/user_injuries?id=eq.${encodeURIComponent(row.id)}`, {
            method: 'DELETE', headers: { Prefer: 'return=minimal' },
          });
        }
      }
      for (const conditionId of wanted) {
        if (!current.has(conditionId)) {
          await exerciseApi('/rest/v1/user_injuries', {
            method: 'POST',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ user_id: userId, condition_id: conditionId }),
          });
        }
      }
      await loadInjuryProfile(true);
      renderInjuryProfileModal('Injury profile saved. Exercise screening now uses the saved conditions.');
      showToast('Injury profile saved');
    } catch (error) {
      let refreshed = false;
      try { await loadInjuryProfile(true); refreshed = true; } catch (_) { /* Preserve the failure and avoid presenting stale state as current. */ }
      renderInjuryProfileModal(`Could not fully save the profile: ${error.message}.${refreshed ? ' The displayed selection has been refreshed from Supabase.' : ' Supabase could not be reloaded, so the saved state is unknown; reopen the profile when the connection is available.'}`, true);
    }
  }

  function loadExerciseReference() {
    if (!exerciseReferencePromise) {
      exerciseReferencePromise = Promise.all([
        exerciseApi('/rest/v1/muscle_groups?select=slug,name,ui_group&order=name.asc'),
        exerciseApi('/rest/v1/equipment?select=slug,name,category&order=name.asc'),
      ]).then(([muscles, equipment]) => {
        libraryMuscles = muscles || [];
        if (state) populateMuscleFilter();
        return { muscles: libraryMuscles, equipment };
      }).catch((error) => {
        exerciseReferencePromise = null;
        throw error;
      });
    }
    return exerciseReferencePromise;
  }

  async function searchLibraryExercises(filters, signal) {
    return exerciseApi('/rest/v1/rpc/search_exercises', {
      method: 'POST',
      body: JSON.stringify({ p: filters }),
      signal,
    });
  }

  function exerciseBrowserMarkup(prefix, actionLabel) {
    return `
      <section class="exercise-browser" aria-label="Exercise library search">
        <div class="exercise-browser-search form-field">
          <label for="${prefix}Query">Search exercise name</label>
          <input id="${prefix}Query" type="search" placeholder="e.g. chest-supported row" autocomplete="off" />
        </div>
        <details class="exercise-filter-panel">
          <summary>Filters <span class="filter-hint">Muscle, difficulty, location, equipment</span></summary>
          <div class="exercise-browser-filters">
            <label class="form-field"><span>Muscle group</span><select id="${prefix}Muscle"><option value="all">All muscles</option></select></label>
            <label class="form-field"><span>Difficulty</span><select id="${prefix}Difficulty"><option value="all">All levels</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
            <label class="form-field"><span>Location</span><select id="${prefix}Location"><option value="all">Home and gym</option><option value="home">Home</option><option value="gym">Gym</option></select></label>
          </div>
          <div class="equipment-filter">
            <div class="equipment-options" id="${prefix}Equipment"></div>
            <button type="button" class="btn-ghost btn-sm equipment-clear" id="${prefix}ClearEquipment">Clear equipment filters</button>
          </div>
        </details>
        <p class="exercise-browser-status" id="${prefix}Status" role="status" aria-live="polite">Loading exercise filters…</p>
        <div class="library-results" id="${prefix}Results"></div>
        <button type="button" class="btn-outline btn-sm exercise-load-more" id="${prefix}More" hidden>Load more exercises</button>
      </section>`;
  }

  function muscleDisplayName(slug) {
    return libraryMuscles.find((muscle) => muscle.slug === slug)?.name || slug.replace(/_/g, ' ');
  }

  function escapeExerciseQuery(value) {
    // search_exercises uses ILIKE. Escape its pattern wildcards so user input is literal.
    return value.replace(/[\\%_]/g, '\\$&');
  }

  function safetyText(exercise) {
    const safety = exercise.safety || {};
    if (!activeInjurySlugs().length) {
      if (injuryProfileAnswer === 'skipped') return 'Injury profile skipped; no conditions were screened.';
      if (injuryProfileAnswer === 'conditions') return 'Limitations noted, but no database condition is active; screening is incomplete.';
      return 'No injury profile screening applied';
    }
    if (!safety.screened) return 'Screening unavailable for the active injury profile';
    if (safety.level === 'restricted') return 'Restricted by database screening rules';
    if (safety.level === 'caution') return 'Needs caution according to database screening rules';
    return 'No restriction rule matched; screening coverage is incomplete';
  }

  function experienceWarning(exercise) {
    const rank = { beginner: 1, intermediate: 2, advanced: 3 };
    const level = String(exercise.difficulty || '').toLowerCase();
    if (!rank[level] || rank[level] <= rank[profileExperience]) return '';
    return `${level[0].toUpperCase()}${level.slice(1)} level · above your ${profileExperience} profile; shown for library browsing, not recommendations.`;
  }

  function safetyCoverageText(exercise) {
    const safety = exercise.safety || {};
    if (!activeInjurySlugs().length) {
      if (injuryProfileAnswer === 'skipped') return 'No injury rules were applied. Add a profile in Injury Profile to screen against recorded conditions.';
      if (injuryProfileAnswer === 'conditions') return 'The saved limitation notes are informational and are not interpreted by the screening rules.';
      return '';
    }
    if (!safety.screened) return 'The database did not confirm screening for this active profile.';
    const flagged = new Set((safety.flags || []).map((flag) => flag.condition));
    const unmatched = userInjuries.map((injury) => injuryConditions.find((condition) => Number(condition.id) === Number(injury.condition_id))?.name)
      .filter((name) => name && !flagged.has(name));
    if (unmatched.length) return `No restriction rule was returned for: ${unmatched.join(', ')}. Screening coverage is incomplete; this is not a clearance.`;
    return 'A restriction flag was returned for each recorded condition; this is informational and not medical clearance.';
  }

  function safetyMarkup(exercise) {
    const safety = exercise.safety || {};
    const flags = safety.flags || [];
    return `<div class="exercise-screening" data-level="${escapeHtml(safety.level || 'unavailable')}">
      <strong>${escapeHtml(safetyText(exercise))}</strong>
      ${safetyCoverageText(exercise) ? `<p>${escapeHtml(safetyCoverageText(exercise))}</p>` : ''}
      ${flags.map((flag) => `<p class="safety-flag"><strong>${escapeHtml(flag.condition)} · ${escapeHtml(flag.level)}:</strong> ${escapeHtml(flag.reason)}</p>`).join('')}
    </div>`;
  }

  function alternativeMarkup(exercise) {
    const safety = exercise.safety || {};
    const flags = safety.flags || [];
    return `<article class="library-alternative">
      <div><strong>${escapeHtml(exercise.name || 'Exercise alternative')}</strong><span>${escapeHtml(safetyText(exercise))}</span></div>
      ${exercise.why ? `<p>${escapeHtml(exercise.why)}</p>` : ''}
      ${safetyCoverageText(exercise) ? `<p>${escapeHtml(safetyCoverageText(exercise))}</p>` : ''}
      ${flags.map((flag) => `<p class="safety-flag"><strong>${escapeHtml(flag.condition)} · ${escapeHtml(flag.level)}:</strong> ${escapeHtml(flag.reason)}</p>`).join('')}
    </article>`;
  }

  async function loadExerciseAlternatives(exercise, target, button) {
    button.disabled = true;
    target.innerHTML = '<p class="injury-profile-status" role="status">Finding and screening suggestions…</p>';
    try {
      await loadInjuryProfile();
      const rows = await exerciseApi('/rest/v1/rpc/suggest_alternatives', {
        method: 'POST',
        body: JSON.stringify({ p_exercise_id: Number(exercise.id), p: { injuries: activeInjurySlugs(), experience: profileExperience }, p_limit: 3 }),
      });
      if (!Array.isArray(rows) || !rows.length) {
        target.innerHTML = '<p class="exercise-browser-empty">No alternatives were returned by the database for these filters. No exercise is being marked medically safe.</p>';
        return;
      }
      target.innerHTML = `<div class="library-alternatives-list">${rows.map(alternativeMarkup).join('')}</div><p class="injury-profile-disclaimer">Alternatives are database suggestions, not medical clearance. Review them with a qualified healthcare professional.</p>`;
    } catch (error) {
      button.textContent = 'Retry suggestions';
      button.hidden = false;
      target.innerHTML = `<p class="exercise-browser-empty">Could not load screened alternatives: ${escapeHtml(error.message)}</p>`;
    } finally {
      button.disabled = false;
    }
  }

  function mountExerciseBrowser(prefix, actionLabel, onSelect, options = {}) {
    const status = document.getElementById(`${prefix}Status`);
    const resultsEl = document.getElementById(`${prefix}Results`);
    const queryInput = document.getElementById(`${prefix}Query`);
    const muscleSelect = document.getElementById(`${prefix}Muscle`);
    const difficultySelect = document.getElementById(`${prefix}Difficulty`);
    const locationSelect = document.getElementById(`${prefix}Location`);
    const equipmentEl = document.getElementById(`${prefix}Equipment`);
    const clearEquipmentButton = document.getElementById(`${prefix}ClearEquipment`);
    const moreButton = document.getElementById(`${prefix}More`);
    let latestItems = [];
    let requestId = 0;
    let debounceTimer = null;
    let searchController = null;
    let pageOffset = 0;
    let totalCount = 0;

    function readFilters() {
      const muscle = muscleSelect.value;
      const difficulty = difficultySelect.value;
      const location = locationSelect.value;
      const equipment = [...equipmentEl.querySelectorAll('input:checked')].map((input) => input.value);
      const muscleSlugs = muscle.startsWith('group:')
        ? libraryMuscles.filter((item) => item.ui_group === muscle.slice(6)).map((item) => item.slug)
        : muscle === 'all' ? [] : [muscle];
      return {
        q: escapeExerciseQuery(queryInput.value.trim()), limit: 50, offset: pageOffset, include_secondary: true,
        include_restricted: true,
        ...(difficulty === 'all' ? { experience: profileExperience } : {}),
        ...(muscleSlugs.length ? { muscles: muscleSlugs } : {}),
        ...(difficulty !== 'all' ? { difficulty: [difficulty] } : {}),
        ...(location !== 'all' ? { location } : {}),
        ...(equipment.length ? { equipment } : {}),
      };
    }

    function drawResults(items) {
      latestItems = items;
      if (!items.length) {
        resultsEl.innerHTML = '<p class="exercise-browser-empty">No exercises match these filters. Try changing or clearing a filter.</p>';
        return;
      }
      resultsEl.innerHTML = items.map((exercise, index) => {
        const primary = exercise.muscles?.primary || [];
        const secondary = exercise.muscles?.secondary || [];
        const muscles = [...primary, ...secondary].map(muscleDisplayName).join(', ') || exercise.category;
        const equipmentNames = (exercise.equipment || []).map((item) => item.name).join(', ') || 'No equipment listed';
        const safetyLevel = exercise.safety?.level;
        const hasAlternatives = activeInjurySlugs().length > 0 && ['caution', 'restricted'].includes(safetyLevel);
        return `
          <article class="library-result" data-screening="${escapeHtml(safetyLevel || 'unavailable')}">
            <div class="library-result-heading">
              <div><h4>${escapeHtml(exercise.name)}</h4><p>${escapeHtml(muscles)} · ${escapeHtml(exercise.type)} · ${escapeHtml(exercise.difficulty)}</p>${experienceWarning(exercise) ? `<small class="exercise-level-notice">${escapeHtml(experienceWarning(exercise))}</small>` : ''}</div>
              <button type="button" class="btn-outline btn-sm" data-library-select="${index}">${actionLabel}</button>
            </div>
            ${safetyMarkup(exercise)}
            ${hasAlternatives ? `<button type="button" class="btn-ghost btn-sm library-alternatives-toggle" data-library-alternatives="${index}">View database suggestions</button><div class="library-alternatives" id="libraryAlternatives${index}" hidden></div>` : ''}
            <div class="library-result-meta"><span>${exercise.rec_sets || '—'} sets</span><span>${escapeHtml(exercise.rec_reps || (exercise.duration_sec ? `${exercise.duration_sec}s` : '—'))}</span><span>${exercise.est_minutes || '—'} min est.</span></div>
            <details class="library-result-details">
              <summary>Instructions and details</summary>
              <p>${escapeHtml(exercise.instructions || 'No instructions provided.')}</p>
              <p><strong>Equipment:</strong> ${escapeHtml(equipmentNames)}</p>
              ${exercise.precautions ? `<p><strong>Precautions:</strong> ${escapeHtml(exercise.precautions)}</p>` : ''}
            </details>
          </article>`;
      }).join('');
      resultsEl.querySelectorAll('[data-library-select]').forEach((button) => {
        button.addEventListener('click', () => onSelect(latestItems[Number(button.dataset.librarySelect)]));
      });
      resultsEl.querySelectorAll('[data-library-alternatives]').forEach((button) => {
        button.addEventListener('click', () => {
          const index = Number(button.dataset.libraryAlternatives);
          const target = document.getElementById(`libraryAlternatives${index}`);
          target.hidden = false;
          button.hidden = true;
          loadExerciseAlternatives(latestItems[index], target, button);
        });
      });
    }

    async function runSearch(loadMore = false) {
      if (loadMore && searchController) return;
      if (!loadMore) {
        pageOffset = 0;
        latestItems = [];
        totalCount = 0;
        moreButton.hidden = true;
      }
      searchController?.abort();
      searchController = new AbortController();
      const controller = searchController;
      const thisRequest = ++requestId;
      status.textContent = loadMore ? 'Loading more exercises…' : 'Searching the exercise library…';
      if (!loadMore) resultsEl.innerHTML = '';
      moreButton.disabled = true;
      try {
        await loadInjuryProfile();
        const response = await searchLibraryExercises(readFilters(), controller.signal);
        if (thisRequest !== requestId || !resultsEl.isConnected) return;
        if (!Array.isArray(response?.items) || !Number.isFinite(Number(response?.total))) {
          throw new Error('Supabase returned an invalid exercise search response.');
        }
        const items = response.items;
        const knownIds = new Set((loadMore ? latestItems : []).map((item) => String(item.id)));
        const uniquePage = items.filter((item) => {
          const id = String(item.id);
          if (knownIds.has(id)) return false;
          knownIds.add(id);
          return true;
        });
        latestItems = loadMore ? [...latestItems, ...uniquePage] : uniquePage;
        totalCount = Number(response.total);
        // Offset advances by rows returned, even if an overlapping page contains a duplicate.
        pageOffset += items.length;
        if (latestItems.length > totalCount) {
          console.error('Exercise search total is lower than its unique result rows.', { totalCount, resultCount: latestItems.length });
          status.textContent = 'The exercise search returned inconsistent results. Change the filters and try again.';
          resultsEl.innerHTML = '<p class="exercise-browser-empty">The result count did not match the exercise rows returned by Supabase. No mismatched list is shown.</p>';
          moreButton.hidden = true;
          return;
        }
        drawResults(latestItems);
        status.textContent = totalCount > latestItems.length
          ? `Showing ${latestItems.length} of ${totalCount} exercises.`
          : `${totalCount} ${totalCount === 1 ? 'exercise' : 'exercises'} found.`;
        moreButton.hidden = pageOffset >= totalCount || items.length === 0;
      } catch (error) {
        if (error.name === 'AbortError') return;
        if (thisRequest !== requestId || !resultsEl.isConnected) return;
        status.textContent = `Could not load exercises: ${error.message}`;
        resultsEl.innerHTML = '<p class="exercise-browser-empty">Check your Supabase connection and exercise search permissions, then try again.</p>';
      } finally {
        if (thisRequest === requestId) {
          searchController = null;
          moreButton.disabled = false;
        }
      }
    }

    function scheduleSearch() {
      clearTimeout(debounceTimer);
      if (searchController) {
        searchController.abort();
        searchController = null;
        requestId += 1;
      }
      latestItems = [];
      pageOffset = 0;
      totalCount = 0;
      moreButton.hidden = true;
      resultsEl.innerHTML = '';
      status.textContent = 'Updating exercise filters…';
      debounceTimer = setTimeout(runSearch, 240);
    }

    queryInput.addEventListener('input', scheduleSearch);
    queryInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') event.preventDefault();
    });
    muscleSelect.addEventListener('change', scheduleSearch);
    difficultySelect.addEventListener('change', scheduleSearch);
    locationSelect.addEventListener('change', scheduleSearch);
    equipmentEl.addEventListener('change', scheduleSearch);
    clearEquipmentButton.addEventListener('click', () => {
      equipmentEl.querySelectorAll('input:checked').forEach((input) => { input.checked = false; });
      scheduleSearch();
    });
    moreButton.addEventListener('click', () => runSearch(true));

    loadExerciseReference().then(({ muscles, equipment }) => {
      if (!resultsEl.isConnected) return;
      const groupedOptions = [...new Set(muscles.map((muscle) => muscle.ui_group).filter((group) => group && !muscles.some((item) => item.name === group)))];
      muscleSelect.innerHTML += groupedOptions.map((group) => `<option value="group:${escapeHtml(group)}">${escapeHtml(group)} (all)</option>`).join('')
        + muscles.map((muscle) => `<option value="${escapeHtml(muscle.slug)}">${escapeHtml(muscle.name)}</option>`).join('');
      equipmentEl.innerHTML = equipment.map((item) => `
        <label><input type="checkbox" value="${escapeHtml(item.slug)}" /><span>${escapeHtml(item.name)}</span></label>`).join('');
      if (options.defaultMuscle) {
        const value = options.defaultMuscle.toLowerCase();
        const match = muscles.find((muscle) => muscle.name.toLowerCase() === value || muscle.slug === value);
        const group = muscles.find((muscle) => muscle.ui_group?.toLowerCase() === value)?.ui_group;
        if (match) muscleSelect.value = match.slug;
        else if (group && groupedOptions.includes(group)) muscleSelect.value = `group:${group}`;
      }
      if (options.onReady) options.onReady(muscles);
      runSearch();
    }).catch((error) => {
      status.textContent = `Could not load exercise filters: ${error.message}`;
      resultsEl.innerHTML = '<p class="exercise-browser-empty">Confirm the signed-in user can read the exercise reference tables in Supabase.</p>';
    });
    return { queryInput };
  }

  function openExerciseModal(day, sessionId, exId = null) {
    const session = findSession(day, sessionId);
    if (!session) return;
    const existing = exId ? session.exercises.find((x) => x.id === exId) : null;
    const isEdit = Boolean(existing);

    openModal(isEdit ? 'Edit Exercise' : 'Add Exercise', `
      <form id="exerciseForm" class="form-grid">
        ${!isEdit ? `<div class="form-field full">${exerciseBrowserMarkup('addExercise', 'Select')}</div>` : ''}
        <div class="form-field full">
          <label for="exName">Exercise Name</label>
          <input id="exName" type="text" required value="${escapeHtml(existing?.name || '')}" placeholder="Select a database exercise or enter a custom movement" />
        </div>
        <div class="form-field"><label for="exMuscle">Muscle Group</label><select id="exMuscle">${MUSCLE_GROUPS.map((m) => `<option value="${m}" ${(existing?.muscle || 'Chest') === m ? 'selected' : ''}>${m}</option>`).join('')}${existing && !MUSCLE_GROUPS.includes(existing.muscle) ? `<option value="${escapeHtml(existing.muscle)}" selected>${escapeHtml(existing.muscle)}</option>` : ''}</select></div>
        <div class="form-field"><label for="exSets">Sets</label><input id="exSets" type="number" min="1" max="20" required value="${existing?.sets ?? 3}" /></div>
        <div class="form-field"><label for="exReps">Reps / Duration</label><input id="exReps" type="text" required value="${escapeHtml(existing?.reps || '8–10')}" /></div>
        <div class="form-field"><label for="exWeight">Target Weight</label><input id="exWeight" type="text" value="${escapeHtml(existing?.weight || '')}" placeholder="e.g. 60 kg or BW" /></div>
        <div class="form-field"><label for="exRpe">Target RPE</label><input id="exRpe" type="text" value="${escapeHtml(existing?.rpe || '8')}" /></div>
        <div class="form-field"><label for="exRest">Rest (seconds)</label><input id="exRest" type="number" min="0" max="600" value="${existing?.rest ?? 90}" /></div>
        <div class="form-field full"><label for="exNote">Quick Note</label><input id="exNote" type="text" value="${escapeHtml(existing?.note || '')}" /></div>
        <div class="form-field full modal-actions">
          <button type="button" class="btn-outline" id="modalCancelBtn">Cancel</button>
          <button type="submit" class="btn-primary">${isEdit ? 'Save Exercise' : 'Add Exercise'}</button>
        </div>
      </form>
    `);

    const nameInput = document.getElementById('exName');
    if (!isEdit) {
      mountExerciseBrowser('addExercise', 'Select', (exercise) => {
        nameInput.value = exercise.name;
        const primarySlug = exercise.muscles?.primary?.[0];
        const primaryName = primarySlug ? muscleDisplayName(primarySlug) : 'Full Body';
        const muscleSelect = document.getElementById('exMuscle');
        if (![...muscleSelect.options].some((option) => option.value === primaryName)) {
          muscleSelect.add(new Option(primaryName, primaryName));
        }
        muscleSelect.value = primaryName;
        document.getElementById('exSets').value = exercise.rec_sets || 3;
        document.getElementById('exReps').value = exercise.rec_reps || (exercise.duration_sec ? `${exercise.duration_sec}s` : '8–10');
        document.getElementById('exWeight').value = '';
        document.getElementById('exRest').value = 90;
      });
    }

    document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
    document.getElementById('exerciseForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('exName').value.trim(),
        muscle: document.getElementById('exMuscle').value,
        sets: Number(document.getElementById('exSets').value) || 3,
        reps: document.getElementById('exReps').value.trim() || '10',
        weight: document.getElementById('exWeight').value.trim(),
        rpe: document.getElementById('exRpe').value.trim(),
        rest: Number(document.getElementById('exRest').value) || 0,
        note: document.getElementById('exNote').value.trim(),
      };
      if (!payload.name) return;
      if (isEdit && existing) { Object.assign(existing, payload); showToast('Exercise updated'); }
      else {
        session.exercises.push({ id: uid('ex'), ...payload, done: false });
        if (!session.muscles.includes(payload.muscle)) session.muscles.push(payload.muscle);
        showToast(`Added "${payload.name}"`);
      }
      saveState();
      closeModal();
      render();
    });
  }

  function openSwapModal(day, sessionId, exId) {
    const session = findSession(day, sessionId);
    if (!session) return;
    const current = session.exercises.find((x) => x.id === exId);
    if (!current) return;
    openModal(`Swap "${current.name}"`, `
      ${exerciseBrowserMarkup('swapExercise', 'Swap to')}
      <div id="swapCustom" class="swap-custom"></div>
      <div class="modal-actions"><button type="button" class="btn-outline" id="modalCancelBtn">Cancel</button></div>
    `);

    const useExercise = (exercise) => {
      current.name = exercise.name;
      current.muscle = exercise.muscles?.primary?.[0] ? muscleDisplayName(exercise.muscles.primary[0]) : current.muscle;
      if (exercise.rec_sets) current.sets = exercise.rec_sets;
      if (exercise.rec_reps) current.reps = exercise.rec_reps;
      saveState();
      closeModal();
      render();
      showToast(`Swapped to "${current.name}"`);
    };
    const browser = mountExerciseBrowser('swapExercise', 'Swap to', useExercise, { defaultMuscle: current.muscle });
    const customEl = document.getElementById('swapCustom');
    browser.queryInput.addEventListener('input', () => {
      const value = browser.queryInput.value.trim();
      if (!value || value.toLowerCase() === current.name.toLowerCase()) {
        customEl.innerHTML = '';
        return;
      }
      customEl.innerHTML = `<button type="button" class="swap-option"><span><strong>Use custom movement:</strong> ${escapeHtml(value)}</span><span class="type-badge">Custom</span></button>`;
      customEl.querySelector('button').addEventListener('click', () => useExercise({ name: value, muscles: { primary: [] } }));
    });
    document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
    browser.queryInput.focus();
  }

  function openDuplicateDayModal(sourceDay = TODAY_KEY) {
    openModal('Duplicate Day', `
      <form id="dupDayForm" class="form-grid">
        <div class="form-field"><label for="dupFrom">Copy From</label><select id="dupFrom">${DAYS.map((d) => `<option value="${d}" ${d === sourceDay ? 'selected' : ''}>${DAY_FULL[d]}</option>`).join('')}</select></div>
        <div class="form-field"><label for="dupTo">Copy To</label><select id="dupTo">${DAYS.map((d) => `<option value="${d}" ${d === DAYS[(DAYS.indexOf(sourceDay) + 1) % 7] ? 'selected' : ''}>${DAY_FULL[d]}</option>`).join('')}</select></div>
        <div class="form-field full"><label style="display:inline-flex;align-items:center;gap:0.45rem;font-size:0.84rem;text-transform:none;letter-spacing:0;cursor:pointer;"><input type="checkbox" id="dupReplace" checked style="accent-color:var(--accent);" />Replace existing sessions on target day</label></div>
        <div class="form-field full modal-actions"><button type="button" class="btn-outline" id="modalCancelBtn">Cancel</button><button type="submit" class="btn-primary">Duplicate Day</button></div>
      </form>
    `);
    document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
    document.getElementById('dupDayForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const from = document.getElementById('dupFrom').value;
      const to = document.getElementById('dupTo').value;
      const replace = document.getElementById('dupReplace').checked;
      if (from === to) { showToast('Choose two different days'); return; }
      const split = getActiveSplit();
      const clones = (split.days[from] || []).map((s) => ({
        ...JSON.parse(JSON.stringify(s)),
        id: uid('sess'),
        completed: false,
        exercises: (s.exercises || []).map((x) => ({ ...JSON.parse(JSON.stringify(x)), id: uid('ex'), done: false })),
      }));
      split.days[to] = replace ? clones : [...split.days[to], ...clones];
      saveState();
      closeModal();
      render();
      showToast(`Copied ${DAY_FULL[from]} to ${DAY_FULL[to]}`);
    });
  }

  // =========================================================
  // Rest Timer
  // =========================================================
  function playChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.46);
    } catch { }
  }

  function updateTimerUI() {
    el.restTimerDisplay.textContent = formatRest(timerState.remaining);
    el.restTimerExercise.textContent = timerState.exerciseName || 'Rest Interval';
    const pct = timerState.total > 0 ? Math.min(100, (timerState.remaining / timerState.total) * 100) : 0;
    el.restTimerBar.style.width = `${pct}%`;
    el.timerToggleBtn.textContent = timerState.running ? 'Pause' : (timerState.remaining === 0 ? 'Restart' : 'Resume');
  }

  function stopTimerInterval() {
    if (timerState.intervalId) { clearInterval(timerState.intervalId); timerState.intervalId = null; }
  }

  function startRestTimer(seconds = 90, exerciseName = 'Rest Interval') {
    stopTimerInterval();
    const dur = Math.max(15, Number(seconds) || 90);
    Object.assign(timerState, { total: dur, remaining: dur, exerciseName, running: true });
    el.restTimer.hidden = false;
    updateTimerUI();
    timerState.intervalId = setInterval(() => {
      if (!timerState.running) return;
      timerState.remaining -= 1;
      if (timerState.remaining <= 0) {
        timerState.remaining = 0;
        timerState.running = false;
        stopTimerInterval();
        playChime();
        showToast('Rest complete — next set!');
      }
      updateTimerUI();
    }, 1000);
  }

  function toggleTimerRun() {
    if (timerState.remaining <= 0) { startRestTimer(timerState.total, timerState.exerciseName); return; }
    timerState.running = !timerState.running;
    updateTimerUI();
  }

  function closeRestTimer() {
    stopTimerInterval();
    timerState.running = false;
    el.restTimer.hidden = true;
  }

  // =========================================================
  // Export / Import / Reset
  // =========================================================
  function exportJson() {
    const data = JSON.stringify({ app: 'JustDoIt Gym Plan', exportedAt: new Date().toISOString(), activeSplitId: state.activeSplitId, splits: state.splits }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `justdoit-plan-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Exported plan JSON');
  }

  function importJsonFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed.splits && typeof parsed.splits === 'object') {
          state.splits = parsed.splits;
          state.activeSplitId = (parsed.activeSplitId && state.splits[parsed.activeSplitId]) ? parsed.activeSplitId : Object.keys(state.splits)[0];
          saveState();
          render();
          showToast('Imported plan successfully');
        } else showToast('Invalid plan JSON format');
      } catch { showToast('Could not parse JSON file'); }
    };
    reader.readAsText(file);
  }

  function resetWeeklyCheckmarks() {
    const split = getActiveSplit();
    DAYS.forEach((day) => (split.days[day] || []).forEach((s) => { s.completed = false; (s.exercises || []).forEach((e) => { e.done = false; }); }));
    saveState();
    render();
    showToast('Weekly checkmarks reset');
  }

  function restoreDefaultSplit() {
    const defaults = getDefaultSplits();
    const id = state.activeSplitId;
    if (!defaults[id]) return;
    if (!confirm(`Restore "${defaults[id].name}" to its default template?`)) return;
    state.splits[id] = defaults[id];
    saveState();
    closeDrawer();
    render();
    showToast(`Restored "${defaults[id].name}"`);
  }

  // =========================================================
  // Wire Events
  // =========================================================
  function initEvents() {
    el.themeToggle.addEventListener('click', () => applyTheme(state.theme === 'light' ? 'dark' : 'light'));
    el.splitSelector.addEventListener('change', (e) => {
      state.activeSplitId = e.target.value;
      closeDrawer();
      saveState();
      render();
      showToast(`Switched to ${getActiveSplit().name}`);
    });

    // Sidebar navigation
    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });
    el.brandHomeBtn.addEventListener('click', () => setView('dashboard'));
    el.dashOpenTimetableBtn.addEventListener('click', () => setView('timetable'));
    el.dashViewAllLink.addEventListener('click', () => setView('timetable'));
    el.dashAddSessionBtn.addEventListener('click', () => openSessionModal(TODAY_KEY));

    document.getElementById('navTodayQuick').addEventListener('click', () => {
      closeMobileSidebar();
      const todaySessions = getActiveSplit().days[TODAY_KEY] || [];
      if (todaySessions.length > 0) openDrawer(TODAY_KEY, todaySessions[0].id);
      else openSessionModal(TODAY_KEY);
    });
    document.getElementById('navInjuryProfile').addEventListener('click', () => {
      closeMobileSidebar();
      openInjuryProfileModal();
    });

    // Sidebar utilities
    document.getElementById('sideExportJson').addEventListener('click', () => { closeMobileSidebar(); exportJson(); });
    document.getElementById('sideImportJson').addEventListener('click', () => { closeMobileSidebar(); el.importFileInput.click(); });
    document.getElementById('sidePrint').addEventListener('click', () => { closeMobileSidebar(); setView('timetable'); setTimeout(() => window.print(), 80); });
    document.getElementById('sideResetChecks').addEventListener('click', () => { closeMobileSidebar(); resetWeeklyCheckmarks(); });
    document.getElementById('sideResetSplit').addEventListener('click', () => { closeMobileSidebar(); restoreDefaultSplit(); });
    el.importFileInput.addEventListener('change', (e) => { importJsonFile(e.target.files?.[0]); e.target.value = ''; });

    // Mobile sidebar toggle
    el.sidebarToggleBtn.addEventListener('click', () => {
      const open = el.sidebar.classList.toggle('open');
      el.sidebarBackdrop.hidden = !open;
    });
    el.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

    // Dot-matrix chart mode toggle
    document.querySelectorAll('[data-chart-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chartMode = btn.dataset.chartMode;
        document.querySelectorAll('[data-chart-mode]').forEach((b) => b.classList.toggle('active', b === btn));
        renderDotMatrixChart();
      });
    });

    // Filters
    document.querySelectorAll('[data-type-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filters.type = btn.dataset.typeFilter;
        document.querySelectorAll('[data-type-filter]').forEach((p) => p.classList.toggle('active', p === btn));
        renderTimetableGrid();
      });
    });
    el.muscleFilter.addEventListener('change', (e) => { filters.muscle = e.target.value; renderTimetableGrid(); });
    el.statusFilter.addEventListener('change', (e) => { filters.status = e.target.value; renderTimetableGrid(); });

    el.addSessionQuickBtn.addEventListener('click', () => openSessionModal(TODAY_KEY));
    el.builderAddSessionBtn.addEventListener('click', () => openSessionModal(TODAY_KEY));
    el.builderDuplicateDayBtn.addEventListener('click', () => openDuplicateDayModal(TODAY_KEY));

    // Drawer / Modal / Timer
    el.drawerCloseBtn.addEventListener('click', closeDrawer);
    el.drawerBackdrop.addEventListener('click', closeDrawer);
    el.modalCloseBtn.addEventListener('click', closeModal);
    el.modalBackdrop.addEventListener('click', (e) => { if (e.target === el.modalBackdrop) closeModal(); });
    el.timerSubBtn.addEventListener('click', () => { timerState.remaining = Math.max(0, timerState.remaining - 15); updateTimerUI(); });
    el.timerAddBtn.addEventListener('click', () => { timerState.remaining += 15; timerState.total = Math.max(timerState.total, timerState.remaining); updateTimerUI(); });
    el.timerToggleBtn.addEventListener('click', toggleTimerRun);
    el.timerCloseBtn.addEventListener('click', closeRestTimer);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!el.modalBackdrop.hidden) closeModal();
        else if (activeDrawer) closeDrawer();
        else closeMobileSidebar();
      }
    });
  }

  let plannerStarted = false;
  let activeUserId = null;
  function startPlannerForSignedInUser() {
    const user = window.JustDoItAuth.getUser();
    if (!user) return;
    if (plannerStarted) {
      if (activeUserId !== user.id) window.location.reload();
      return;
    }
    plannerStarted = true;
    activeUserId = user.id;
    STORAGE_KEY = `${LEGACY_STORAGE_KEY}:${user.id}`;
    try {
      // Preserve the old planner by copying it once to the first signed-in user's key.
      // The original shared key is intentionally retained as a backup.
      if (!localStorage.getItem(STORAGE_KEY)) {
        const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacy) {
          const parsed = JSON.parse(legacy);
          if (parsed?.splits && parsed?.activeSplitId && parsed.splits[parsed.activeSplitId]) {
            localStorage.setItem(STORAGE_KEY, legacy);
          }
        }
      }
    } catch (e) {
      console.warn('Could not copy the existing planner into this account:', e);
    }
    state = loadState();
    populateMuscleFilter();
    applyTheme(state.theme || 'light');
    initEvents();
    render();
    Promise.all([loadInjuryProfile(), loadExerciseDifficultyCatalog()]).then(() => {
      if (plannerStarted && activeUserId === user.id) render();
    }).catch((error) => console.warn('Training-level notices could not be loaded:', error));
  }
  window.JustDoItAuth.whenReady(startPlannerForSignedInUser);
  window.addEventListener('justdoit-auth-changed', startPlannerForSignedInUser);
  window.addEventListener('justdoit-onboarding-completed', () => {
    loadInjuryProfile(true).then(() => {
      if (plannerStarted) render();
    }).catch((error) => console.warn('The saved onboarding profile could not be refreshed in the planner:', error));
  });
})();
