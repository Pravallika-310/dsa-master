/* ==========================================================================
   DSA Master Roadmap — Application Logic
   Vanilla JS. All progress is persisted to Supabase, scoped to the signed-in
   user (see the PERSISTENCE LAYER section below and supabase/schema.sql).
   ========================================================================== */

'use strict';

/* --------------------------------------------------------------------------
   STAGE / ROADMAP CONFIG
   -------------------------------------------------------------------------- */
const STAGES = [
  { n: 1,  topic: 'Arrays' },
  { n: 2,  topic: 'Strings' },
  { n: 3,  topic: 'HashMap' },
  { n: 4,  topic: 'Sliding Window' },
  { n: 5,  topic: 'Two Pointers' },
  { n: 6,  topic: 'Binary Search' },
  { n: 7,  topic: 'Stack' },
  { n: 8,  topic: 'Queue' },
  { n: 9,  topic: 'Linked List' },
  { n: 10, topic: 'Trees' },
  { n: 11, topic: 'Heap' },
  { n: 12, topic: 'Backtracking' },
  { n: 13, topic: 'Graphs' },
  { n: 14, topic: 'Dynamic Programming' },
  { n: 15, topic: 'Greedy' },
  { n: 16, topic: 'Trie' },
  { n: 17, topic: 'Bit Manipulation' },
  { n: 18, topic: 'Math' },
];

const QUOTES = [
  "Success is the sum of small efforts repeated day in and day out.",
  "The expert in anything was once a beginner who refused to give up.",
  "Consistency beats intensity. Show up today.",
  "Every problem you solve is a rep. Reps build strength.",
  "Discipline is choosing between what you want now and what you want most.",
  "Slow progress is still progress. Don't stop.",
  "You don't need to be perfect, you need to be persistent.",
  "The pain of discipline weighs ounces; the pain of regret weighs tons.",
  "Great engineers are built one solved problem at a time.",
  "Your only competition is who you were yesterday."
];

const BADGES = [
  { id:'first',   name:'First Blood', desc:'Solve 1 problem', icon:'🎯', check: s => s.solvedCount >= 1 },
  { id:'ten',      name:'Getting Going', desc:'Solve 10 problems', icon:'🔥', check: s => s.solvedCount >= 10 },
  { id:'twentyfive', name:'Quarter Century', desc:'Solve 25 problems', icon:'⚡', check: s => s.solvedCount >= 25 },
  { id:'fifty',    name:'Half Century', desc:'Solve 50 problems', icon:'🚀', check: s => s.solvedCount >= 50 },
  { id:'hundred',  name:'Centurion', desc:'Solve 100 problems', icon:'💯', check: s => s.solvedCount >= 100 },
  { id:'two_hundred', name:'Double Century', desc:'Solve 200 problems', icon:'🏅', check: s => s.solvedCount >= 200 },
  { id:'three_hundred', name:'Elite Solver', desc:'Solve 300 problems', icon:'🏆', check: s => s.solvedCount >= 300 },
  { id:'all', name:'DSA Master', desc:'Solve all 399 problems', icon:'👑', check: s => s.solvedCount >= PROBLEMS_DATA.length },
  { id:'streak7',  name:'Week Warrior', desc:'7 day streak', icon:'📅', check: s => s.currentStreak >= 7 },
  { id:'streak30', name:'Monthly Machine', desc:'30 day streak', icon:'🌙', check: s => s.currentStreak >= 30 },
  { id:'streak100',name:'Unstoppable', desc:'100 day streak', icon:'☄️', check: s => s.currentStreak >= 100 },
];

/* --------------------------------------------------------------------------
   PERSISTENCE LAYER
   All progress lives in Supabase (see supabase/schema.sql), scoped to the
   signed-in user via Row Level Security. `state` below is just an in-memory
   cache used for fast, synchronous rendering — every mutation that touches
   it is mirrored to the database in the background by the persist* helpers
   further down this file. Nothing here uses localStorage.
   -------------------------------------------------------------------------- */
const DEFAULT_STATE = {
  solved: {},      // { problemId: true }
  favorites: {},   // { problemId: true }
  revisions: {},   // { problemId: true }
  notes: {},       // { problemId: 'text' }
  activity: {},    // { 'YYYY-MM-DD': count }
  dailyGoal: 3,
  weeklyGoal: 15,
  darkMode: true,
};

function structuredCloneSafe(obj){
  return JSON.parse(JSON.stringify(obj));
}

// currentUser is set by startApp()/stopApp(), called from auth.js once a
// Supabase auth session is known.
let currentUser = null;
let state = structuredCloneSafe(DEFAULT_STATE);

/* ---- remote load: pull everything for this user out of Supabase -------- */
async function loadFullStateFromDB(userId){
  const next = structuredCloneSafe(DEFAULT_STATE);

  const [progressRes, activityRes, settingsRes] = await Promise.all([
    sb.from('problem_progress').select('*').eq('user_id', userId),
    sb.from('user_activity').select('*').eq('user_id', userId),
    sb.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  if(progressRes.error) throw progressRes.error;
  if(activityRes.error) throw activityRes.error;
  if(settingsRes.error) throw settingsRes.error;

  (progressRes.data || []).forEach(row => {
    if(row.solved)   next.solved[row.problem_id]   = true;
    if(row.favorite) next.favorites[row.problem_id] = true;
    if(row.revision) next.revisions[row.problem_id] = true;
    if(row.note)      next.notes[row.problem_id]     = row.note;
  });

  (activityRes.data || []).forEach(row => {
    next.activity[row.activity_date] = row.count;
  });

  if(settingsRes.data){
    next.dailyGoal  = settingsRes.data.daily_goal;
    next.weeklyGoal = settingsRes.data.weekly_goal;
    next.darkMode   = settingsRes.data.dark_mode;
  } else {
    // Should normally be created by the on_auth_user_created trigger, but
    // create it defensively in case the row is missing.
    await sb.from('user_settings').upsert({ user_id: userId });
  }

  return next;
}

/* ---- remote writes: one small, targeted call per user action ----------- */
async function persistProblemField(problemId, field, value){
  if(!currentUser) return;
  try{
    const { error } = await sb.from('problem_progress')
      .upsert({ user_id: currentUser.id, problem_id: problemId, [field]: value }, { onConflict: 'user_id,problem_id' });
    if(error) throw error;
  }catch(e){
    console.warn('Could not sync problem update', e);
    showToast('⚠️ Could not save — check your connection', false);
  }
}

async function persistActivity(dateKey){
  if(!currentUser) return;
  try{
    const { error } = await sb.from('user_activity')
      .upsert({ user_id: currentUser.id, activity_date: dateKey, count: state.activity[dateKey] || 0 }, { onConflict: 'user_id,activity_date' });
    if(error) throw error;
  }catch(e){
    console.warn('Could not sync activity', e);
  }
}

async function persistSettings(){
  if(!currentUser) return;
  try{
    const { error } = await sb.from('user_settings').upsert({
      user_id: currentUser.id,
      daily_goal: state.dailyGoal,
      weekly_goal: state.weeklyGoal,
      dark_mode: state.darkMode,
    }, { onConflict: 'user_id' });
    if(error) throw error;
  }catch(e){
    console.warn('Could not sync settings', e);
  }
}

async function persistBulkImport(newState){
  if(!currentUser) return;
  try{
    const ids = new Set([
      ...Object.keys(newState.solved || {}),
      ...Object.keys(newState.favorites || {}),
      ...Object.keys(newState.revisions || {}),
      ...Object.keys(newState.notes || {}),
    ].map(Number));

    const rows = [...ids].map(id => ({
      user_id: currentUser.id,
      problem_id: id,
      solved: !!newState.solved[id],
      favorite: !!newState.favorites[id],
      revision: !!newState.revisions[id],
      note: newState.notes[id] || '',
    }));
    if(rows.length){
      const { error } = await sb.from('problem_progress').upsert(rows, { onConflict: 'user_id,problem_id' });
      if(error) throw error;
    }

    const activityRows = Object.entries(newState.activity || {}).map(([date, count]) => ({
      user_id: currentUser.id, activity_date: date, count,
    }));
    if(activityRows.length){
      const { error } = await sb.from('user_activity').upsert(activityRows, { onConflict: 'user_id,activity_date' });
      if(error) throw error;
    }

    const { error: settingsError } = await sb.from('user_settings').upsert({
      user_id: currentUser.id,
      daily_goal: newState.dailyGoal,
      weekly_goal: newState.weeklyGoal,
      dark_mode: newState.darkMode,
    }, { onConflict: 'user_id' });
    if(settingsError) throw settingsError;
  }catch(e){
    console.warn('Could not sync imported progress', e);
    showToast('⚠️ Import saved locally but failed to sync — try again', false);
  }
}

async function resetRemoteState(){
  if(!currentUser) return;
  try{
    await sb.from('problem_progress').delete().eq('user_id', currentUser.id);
    await sb.from('user_activity').delete().eq('user_id', currentUser.id);
    await sb.from('user_settings').upsert({ user_id: currentUser.id, daily_goal: 3, weekly_goal: 15, dark_mode: true }, { onConflict: 'user_id' });
  }catch(e){
    console.warn('Could not reset remote progress', e);
    showToast('⚠️ Reset locally but failed to sync — try again', false);
  }
}

/* ---- lifecycle hooks, called from auth.js ------------------------------ */
async function startApp(user){
  currentUser = user;
  try{
    state = await loadFullStateFromDB(user.id);
  }catch(e){
    console.error('Failed to load progress from Supabase', e);
    showToast('⚠️ Could not load your saved progress', false);
    state = structuredCloneSafe(DEFAULT_STATE);
  }
  init();
}

function stopApp(){
  currentUser = null;
  state = structuredCloneSafe(DEFAULT_STATE);
}

window.startApp = startApp;
window.stopApp = stopApp;

/* --------------------------------------------------------------------------
   DERIVED DATA HELPERS
   -------------------------------------------------------------------------- */
function todayKey(d = new Date()){
  return d.toISOString().slice(0,10);
}

function isSolved(id){ return !!state.solved[id]; }
function isFavorite(id){ return !!state.favorites[id]; }
function isRevision(id){ return !!state.revisions[id]; }

function solvedProblems(){ return PROBLEMS_DATA.filter(p => isSolved(p.id)); }

function computeStreaks(){
  const dates = Object.keys(state.activity).filter(d => state.activity[d] > 0).sort();
  if(dates.length === 0) return { current: 0, longest: 0 };

  const dateSet = new Set(dates);
  let longest = 0, run = 0, prev = null;
  for(const d of dates){
    const cur = new Date(d + 'T00:00:00');
    if(prev){
      const diffDays = Math.round((cur - prev) / 86400000);
      run = diffDays === 1 ? run + 1 : 1;
    } else {
      run = 1;
    }
    longest = Math.max(longest, run);
    prev = cur;
  }

  // current streak: walk backward from today (or yesterday if today has no activity yet)
  let current = 0;
  let cursor = new Date();
  if(!dateSet.has(todayKey(cursor))){
    cursor.setDate(cursor.getDate() - 1);
  }
  while(dateSet.has(todayKey(cursor))){
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { current, longest };
}

function computeStats(){
  const solved = solvedProblems();
  const { current, longest } = computeStreaks();
  const easy = solved.filter(p => p.difficulty === 'Easy').length;
  const medium = solved.filter(p => p.difficulty === 'Medium').length;
  const hard = solved.filter(p => p.difficulty === 'Hard').length;
  return {
    solvedCount: solved.length,
    total: PROBLEMS_DATA.length,
    remaining: PROBLEMS_DATA.length - solved.length,
    pct: Math.round((solved.length / PROBLEMS_DATA.length) * 100),
    easy, medium, hard,
    currentStreak: current,
    longestStreak: longest,
  };
}

function topicStats(topic){
  const all = PROBLEMS_DATA.filter(p => p.topic === topic);
  const solved = all.filter(p => isSolved(p.id));
  return { total: all.length, solved: solved.length, pct: all.length ? Math.round(solved.length/all.length*100) : 0 };
}

function companyStats(company){
  const all = PROBLEMS_DATA.filter(p => p.company.includes(company));
  const solved = all.filter(p => isSolved(p.id));
  return { total: all.length, solved: solved.length, pct: all.length ? Math.round(solved.length/all.length*100) : 0 };
}

/* --------------------------------------------------------------------------
   ACTIONS (mutate state + persist + re-render affected views)
   -------------------------------------------------------------------------- */
function toggleSolved(id){
  const wasSolved = isSolved(id);
  if(wasSolved){
    delete state.solved[id];
  } else {
    state.solved[id] = true;
    const key = todayKey();
    state.activity[key] = (state.activity[key] || 0) + 1;
  }
  persistProblemField(id, 'solved', !wasSolved);
  if(!wasSolved) persistActivity(todayKey());
  renderAll();
  if(!wasSolved){
    showToast('✓ Marked as solved — nice work!');
    checkNewBadges();
  }
}

function toggleFavorite(id){
  const next = !isFavorite(id);
  if(next) state.favorites[id] = true; else delete state.favorites[id];
  persistProblemField(id, 'favorite', next);
  renderAll();
}

function toggleRevision(id){
  const next = !isRevision(id);
  if(next) state.revisions[id] = true; else delete state.revisions[id];
  persistProblemField(id, 'revision', next);
  renderAll();
}

function saveNote(id, text){
  const trimmed = text && text.trim();
  if(trimmed){ state.notes[id] = text; } else { delete state.notes[id]; }
  persistProblemField(id, 'note', trimmed ? text : '');
  renderProblemsView();
  renderHome();
}

let unlockedBadgeCache = new Set();
function checkNewBadges(){
  const s = computeStats();
  s.solvedCount = s.solvedCount; s.currentStreak = s.currentStreak;
  BADGES.forEach(b => {
    if(b.check(s) && !unlockedBadgeCache.has(b.id)){
      unlockedBadgeCache.add(b.id);
    }
  });
}

/* --------------------------------------------------------------------------
   TOAST
   -------------------------------------------------------------------------- */
let toastTimer = null;
function showToast(msg, success = true){
  const toast = document.getElementById('toast');
  const text = document.getElementById('toastText');
  text.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

/* --------------------------------------------------------------------------
   NAVIGATION
   -------------------------------------------------------------------------- */
const PAGE_META = {
  home: { title: 'Welcome back 👋', sub: "Let's crush today's goal." },
  roadmap: { title: 'Roadmap', sub: '18 stages from beginner to advanced' },
  problems: { title: 'Problems', sub: `${PROBLEMS_DATA.length} curated interview questions` },
  statistics: { title: 'Statistics', sub: 'Your preparation, quantified' },
  revision: { title: 'Revision Hub', sub: 'Favorites, flagged problems & weak spots' },
  calendar: { title: 'Calendar', sub: 'Your solving activity over time' },
  achievements: { title: 'Achievements', sub: 'Badges & data export' },
};

function goToView(view){
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === view));
  document.querySelectorAll('.view').forEach(el => el.classList.toggle('active', el.id === `view-${view}`));
  document.getElementById('pageTitle').textContent = PAGE_META[view].title;
  document.getElementById('pageSub').textContent = PAGE_META[view].sub;
  document.getElementById('sidebar').classList.remove('open');
  window.scrollTo({top:0, behavior:'smooth'});
  if(view === 'statistics') renderCharts();
  if(view === 'calendar') renderCalendar();
}

document.querySelectorAll('.nav-item').forEach(el => {
  el.addEventListener('click', e => { e.preventDefault(); goToView(el.dataset.view); });
});
document.querySelectorAll('[data-goto]').forEach(el => {
  el.addEventListener('click', () => goToView(el.dataset.goto));
});
document.getElementById('menuToggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

/* --------------------------------------------------------------------------
   DARK / LIGHT MODE
   -------------------------------------------------------------------------- */
function applyTheme(){
  document.body.classList.toggle('light-mode', !state.darkMode);
}
function toggleTheme(){
  state.darkMode = !state.darkMode;
  applyTheme();
  persistSettings();
}
document.getElementById('themeToggle').addEventListener('click', toggleTheme);
document.getElementById('sidebarThemeBtn').addEventListener('click', toggleTheme);

/* --------------------------------------------------------------------------
   RENDER: PROBLEM CARD (shared builder used across views)
   -------------------------------------------------------------------------- */
const DIFF_CLASS = { Easy: 'diff-easy', Medium: 'diff-medium', Hard: 'diff-hard' };
const PRIORITY_CLASS = { 'Must Do': 'priority-must', 'Important': 'priority-important', 'Optional': 'priority-optional' };

function buildProblemCard(p){
  const solved = isSolved(p.id);
  const fav = isFavorite(p.id);
  const rev = isRevision(p.id);
  const hasNote = !!(state.notes[p.id] && state.notes[p.id].trim());

  const card = document.createElement('div');
  card.className = 'problem-card card' + (solved ? ' solved' : '');

  card.innerHTML = `
    <div class="checkbox ${solved ? 'checked' : ''}" data-action="toggle-solved" data-id="${p.id}" title="Mark solved">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M20 6 9 17l-5-5"/></svg>
    </div>
    <div class="problem-main">
      <div class="problem-title-row">
        <span class="lc-num">#${p.leetcodeNumber || '—'}</span>
        <span class="problem-title"><a href="${p.leetcodeLink}" target="_blank" rel="noopener">${p.title}</a></span>
        <span class="tag ${DIFF_CLASS[p.difficulty]}">${p.difficulty}</span>
      </div>
      <div class="problem-tags">
        <span class="tag topic-tag">${p.topic}</span>
        <span class="tag">${p.pattern}</span>
        <span class="tag ${PRIORITY_CLASS[p.priority]}">${p.priority}</span>
        <span class="tag">⏱ ${p.estimatedTime}m</span>
        ${p.company.map(c => `<span class="tag company-tag">${c}</span>`).join('')}
      </div>
    </div>
    <div class="problem-actions">
      <button class="action-btn fav ${fav ? 'active':''}" data-action="toggle-fav" data-id="${p.id}" title="Favorite">
        <svg viewBox="0 0 24 24" fill="${fav?'currentColor':'none'}" stroke="currentColor" stroke-width="2"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z"/></svg>
      </button>
      <button class="action-btn rev ${rev ? 'active':''}" data-action="toggle-rev" data-id="${p.id}" title="Mark for revision">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>
      </button>
      <button class="action-btn notes ${hasNote ? 'has-note':''}" data-action="open-notes" data-id="${p.id}" title="Notes">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h13l3 3v13H4z"/><path d="M8 9h9M8 13h6"/></svg>
      </button>
      <a class="action-btn" href="${p.leetcodeLink}" target="_blank" rel="noopener" title="Open on LeetCode">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3h7v7"/><path d="M10 14 21 3"/><path d="M21 14v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h6"/></svg>
      </a>
    </div>
  `;
  return card;
}

// Event delegation for all problem-card actions
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if(!btn) return;
  const id = Number(btn.dataset.id);
  const action = btn.dataset.action;
  if(action === 'toggle-solved') toggleSolved(id);
  else if(action === 'toggle-fav') toggleFavorite(id);
  else if(action === 'toggle-rev') toggleRevision(id);
  else if(action === 'open-notes') openNotesModal(id);
});

/* --------------------------------------------------------------------------
   RENDER: HOME
   -------------------------------------------------------------------------- */
function renderHome(){
  const s = computeStats();

  document.getElementById('statSolved').textContent = s.solvedCount;
  document.getElementById('statRemaining').textContent = s.remaining;
  document.getElementById('statStreak').textContent = s.currentStreak;
  document.getElementById('statLongest').textContent = s.longestStreak;

  document.getElementById('homeEasyCount').textContent = s.easy;
  document.getElementById('homeMediumCount').textContent = s.medium;
  document.getElementById('homeHardCount').textContent = s.hard;
  document.getElementById('homeSolvedTotal').textContent = s.solvedCount;

  document.getElementById('ringPercentText').textContent = s.pct + '%';
  const ring = document.getElementById('homeRing');
  const circumference = 2 * Math.PI * 68;
  ring.setAttribute('stroke-dasharray', circumference.toFixed(1));
  ring.setAttribute('stroke-dashoffset', (circumference * (1 - s.pct/100)).toFixed(1));

  document.getElementById('sidebarPct').textContent = s.pct + '%';
  document.getElementById('sidebarBarFill').style.width = s.pct + '%';
  document.getElementById('overallGoalText').textContent = s.pct + '%';
  document.getElementById('overallGoalBar').style.width = s.pct + '%';

  // today / weekly goals
  const todaySolved = state.activity[todayKey()] || 0;
  const todayPct = Math.min(100, Math.round((todaySolved/state.dailyGoal)*100));
  document.getElementById('todayGoalText').textContent = `${todaySolved}/${state.dailyGoal}`;
  document.getElementById('todayGoalBar').style.width = todayPct + '%';

  const weekSolved = last7DaysCount();
  const weekPct = Math.min(100, Math.round((weekSolved/state.weeklyGoal)*100));
  document.getElementById('weekGoalText').textContent = `${weekSolved}/${state.weeklyGoal}`;
  document.getElementById('weekGoalBar').style.width = weekPct + '%';

  document.getElementById('motivQuote').textContent = '"' + QUOTES[new Date().getDate() % QUOTES.length] + '"';

  // recent / next-up list: prioritize unsolved Must Do problems in stage order
  const list = document.getElementById('homeRecentList');
  list.innerHTML = '';
  const upNext = PROBLEMS_DATA.filter(p => !isSolved(p.id))
    .sort((a,b) => (a.priority==='Must Do'?0:1) - (b.priority==='Must Do'?0:1))
    .slice(0, 5);
  if(upNext.length === 0){
    list.appendChild(emptyState('All caught up! You solved every problem. 🎉'));
  } else {
    upNext.forEach(p => list.appendChild(buildProblemCard(p)));
  }
}

function last7DaysCount(){
  let sum = 0;
  const d = new Date();
  for(let i=0;i<7;i++){
    sum += state.activity[todayKey(d)] || 0;
    d.setDate(d.getDate()-1);
  }
  return sum;
}

function emptyState(msg){
  const div = document.createElement('div');
  div.className = 'empty-state card';
  div.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8 15c1 1 2.5 1.5 4 1.5s3-.5 4-1.5"/></svg><div>${msg}</div>`;
  return div;
}

/* --------------------------------------------------------------------------
   RENDER: ROADMAP
   -------------------------------------------------------------------------- */
function renderRoadmap(){
  const track = document.getElementById('stageTrack');
  track.innerHTML = '';
  let previousComplete = true;

  STAGES.forEach(stage => {
    const ts = topicStats(stage.topic);
    const locked = !previousComplete;
    const complete = ts.pct === 100 && ts.total > 0;

    const topicProblems = PROBLEMS_DATA.filter(p => p.topic === stage.topic);
    const easy = topicProblems.filter(p=>p.difficulty==='Easy').length;
    const medium = topicProblems.filter(p=>p.difficulty==='Medium').length;
    const hard = topicProblems.filter(p=>p.difficulty==='Hard').length;

    const card = document.createElement('div');
    card.className = 'stage-card card' + (locked ? ' locked' : '') + (complete ? ' complete' : '');
    card.innerHTML = `
      <div class="stage-num">${complete ? '✓' : (locked ? '🔒' : stage.n)}</div>
      <div class="stage-body">
        <h4>Stage ${stage.n} · ${stage.topic}</h4>
        <div class="stage-meta">
          <span>${ts.total} problems</span>
          <span class="diff-pill diff-easy">${easy}E</span>
          <span class="diff-pill diff-medium">${medium}M</span>
          <span class="diff-pill diff-hard">${hard}H</span>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:${ts.pct}%"></div></div>
      </div>
      <div class="stage-right">
        <div class="stage-pct">${ts.pct}%</div>
        <div class="stage-count">${ts.solved}/${ts.total} solved</div>
      </div>
    `;
    if(!locked){
      card.addEventListener('click', () => {
        goToView('problems');
        document.getElementById('filterTopic').value = stage.topic;
        applyFilters();
      });
    }
    track.appendChild(card);
    previousComplete = complete; // strictly sequential unlocking
  });
}

/* --------------------------------------------------------------------------
   RENDER: PROBLEMS (search + filters)
   -------------------------------------------------------------------------- */
let activeStatusFilter = 'all';

function populateFilterOptions(){
  const topicSel = document.getElementById('filterTopic');
  const companySel = document.getElementById('filterCompany');
  const topics = [...new Set(PROBLEMS_DATA.map(p=>p.topic))];
  const companies = [...new Set(PROBLEMS_DATA.flatMap(p=>p.company))].sort();
  topics.forEach(t => { const o = document.createElement('option'); o.value=t; o.textContent=t; topicSel.appendChild(o); });
  companies.forEach(c => { const o = document.createElement('option'); o.value=c; o.textContent=c; companySel.appendChild(o); });
}

function getFilteredProblems(){
  const q = document.getElementById('globalSearch').value.trim().toLowerCase();
  const topic = document.getElementById('filterTopic').value;
  const diff = document.getElementById('filterDifficulty').value;
  const priority = document.getElementById('filterPriority').value;
  const company = document.getElementById('filterCompany').value;

  return PROBLEMS_DATA.filter(p => {
    if(topic && p.topic !== topic) return false;
    if(diff && p.difficulty !== diff) return false;
    if(priority && p.priority !== priority) return false;
    if(company && !p.company.includes(company)) return false;
    if(activeStatusFilter === 'solved' && !isSolved(p.id)) return false;
    if(activeStatusFilter === 'unsolved' && isSolved(p.id)) return false;
    if(activeStatusFilter === 'favorite' && !isFavorite(p.id)) return false;
    if(activeStatusFilter === 'revision' && !isRevision(p.id)) return false;
    if(q){
      const hay = `${p.leetcodeNumber} ${p.title} ${p.topic} ${p.pattern} ${p.difficulty} ${p.company.join(' ')}`.toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });
}

function applyFilters(){ renderProblemsView(); }

function renderProblemsView(){
  const list = document.getElementById('problemList');
  const filtered = getFilteredProblems();
  document.getElementById('resultsCount').textContent = `${filtered.length} problem${filtered.length===1?'':'s'}`;
  list.innerHTML = '';
  if(filtered.length === 0){
    list.appendChild(emptyState('No problems match your filters. Try adjusting them.'));
    return;
  }
  const frag = document.createDocumentFragment();
  filtered.forEach(p => frag.appendChild(buildProblemCard(p)));
  list.appendChild(frag);
}

['globalSearch'].forEach(id => document.getElementById(id).addEventListener('input', () => { applyFilters(); if(document.getElementById('view-home').classList.contains('active')){} }));
['filterTopic','filterDifficulty','filterPriority','filterCompany'].forEach(id => document.getElementById(id).addEventListener('change', applyFilters));
document.querySelectorAll('.filter-toggle').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-toggle').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    activeStatusFilter = btn.dataset.status;
    applyFilters();
  });
});
document.querySelector('.filter-toggle[data-status="all"]').classList.add('active');

// global search should jump to Problems view for context
document.getElementById('globalSearch').addEventListener('focus', () => {
  if(!document.getElementById('view-problems').classList.contains('active')) goToView('problems');
});

/* --------------------------------------------------------------------------
   RENDER: STATISTICS (canvas charts)
   -------------------------------------------------------------------------- */
function renderCharts(){
  renderPieChart();
  renderWeeklyBarChart();
  renderTopicBars();
  renderCompanyBars();
  renderStatSummary();
}

function renderPieChart(){
  const canvas = document.getElementById('pieDifficulty');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 320, H = 220;
  canvas.width = W*dpr; canvas.height = H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,W,H);

  const s = computeStats();
  const data = [
    { label:'Easy', value:s.easy, color:'#34d399' },
    { label:'Medium', value:s.medium, color:'#fbbf24' },
    { label:'Hard', value:s.hard, color:'#fb7185' },
  ];
  const total = data.reduce((a,b)=>a+b.value,0);
  const cx = W/2, cy = H/2, r = Math.min(W,H)/2 - 20;

  if(total === 0){
    ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2);
    ctx.strokeStyle='rgba(255,255,255,0.12)'; ctx.lineWidth=2; ctx.stroke();
    ctx.fillStyle='rgba(255,255,255,0.35)'; ctx.font='13px Plus Jakarta Sans'; ctx.textAlign='center';
    ctx.fillText('No problems solved yet', cx, cy);
  } else {
    let start = -Math.PI/2;
    data.forEach(d => {
      if(d.value===0) return;
      const angle = (d.value/total) * Math.PI*2;
      ctx.beginPath();
      ctx.moveTo(cx,cy);
      ctx.arc(cx,cy,r,start,start+angle);
      ctx.closePath();
      ctx.fillStyle = d.color;
      ctx.fill();
      start += angle;
    });
    ctx.beginPath(); ctx.arc(cx,cy,r*0.55,0,Math.PI*2);
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--bg-deep') || '#0a0e1c';
    ctx.fillStyle = document.body.classList.contains('light-mode') ? '#eef0fb' : '#0a0e1c';
    ctx.fill();
    ctx.fillStyle='#fff'; ctx.font='700 20px Sora'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillStyle = document.body.classList.contains('light-mode') ? '#171a2b' : '#f4f6fb';
    ctx.fillText(total, cx, cy-6);
    ctx.font='600 10px Plus Jakarta Sans';
    ctx.fillStyle='#8892b0';
    ctx.fillText('solved', cx, cy+12);
  }

  const legend = document.getElementById('pieLegend');
  legend.innerHTML = data.map(d => `<span class="legend-item"><span class="dot" style="background:${d.color}"></span>${d.label}: ${d.value}</span>`).join('');
}

function renderWeeklyBarChart(){
  const canvas = document.getElementById('barWeekly');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 320, H = 220;
  canvas.width = W*dpr; canvas.height = H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,W,H);

  // last 8 weeks totals
  const weeks = [];
  const d = new Date();
  d.setHours(0,0,0,0);
  // align to most recent Sunday
  for(let w=7; w>=0; w--){
    let sum = 0;
    for(let i=0;i<7;i++){
      const day = new Date(d);
      day.setDate(d.getDate() - (w*7) - i);
      sum += state.activity[todayKey(day)] || 0;
    }
    weeks.push(sum);
  }

  const max = Math.max(...weeks, 1);
  const padL = 26, padB = 22, padT = 10;
  const chartW = W - padL - 10, chartH = H - padB - padT;
  const barW = chartW / weeks.length * 0.55;
  const gap = chartW / weeks.length;

  ctx.strokeStyle='rgba(255,255,255,0.08)'; ctx.lineWidth=1;
  for(let i=0;i<=4;i++){
    const y = padT + chartH - (chartH*i/4);
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W-6, y); ctx.stroke();
  }

  const grad = ctx.createLinearGradient(0,padT,0,padT+chartH);
  grad.addColorStop(0,'#a855f7'); grad.addColorStop(1,'#4f7cff');

  weeks.forEach((v,i) => {
    const h = (v/max) * chartH;
    const x = padL + gap*i + (gap-barW)/2;
    const y = padT + chartH - h;
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, barW, h, 5);
    ctx.fill();
    ctx.fillStyle = '#8892b0'; ctx.font='10px Plus Jakarta Sans'; ctx.textAlign='center';
    ctx.fillText(i===7?'This wk':`-${7-i}w`, x+barW/2, H-6);
  });
}

function roundRect(ctx,x,y,w,h,r){
  if(h<=0) h=0.01;
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}

function renderTopicBars(){
  const wrap = document.getElementById('topicBars');
  wrap.innerHTML = '';
  STAGES.forEach(stage => {
    const ts = topicStats(stage.topic);
    const row = document.createElement('div');
    row.className = 'topic-bar-row';
    row.innerHTML = `
      <div class="topic-bar-label">${stage.topic}</div>
      <div class="topic-bar-track"><div class="topic-bar-fill" style="width:${ts.pct}%"></div></div>
      <div class="topic-bar-pct">${ts.pct}%</div>
    `;
    wrap.appendChild(row);
  });
}

function renderCompanyBars(){
  const wrap = document.getElementById('companyBars');
  wrap.innerHTML = '';
  const companies = [...new Set(PROBLEMS_DATA.flatMap(p=>p.company))];
  const sorted = companies.map(c => ({ c, ...companyStats(c) })).sort((a,b) => b.total - a.total).slice(0,10);
  sorted.forEach(item => {
    const row = document.createElement('div');
    row.className = 'topic-bar-row';
    row.innerHTML = `
      <div class="topic-bar-label">${item.c}</div>
      <div class="topic-bar-track"><div class="topic-bar-fill" style="width:${item.pct}%"></div></div>
      <div class="topic-bar-pct">${item.pct}%</div>
    `;
    wrap.appendChild(row);
  });
}

function renderStatSummary(){
  const activeDays = Object.keys(state.activity).filter(d => state.activity[d] > 0).length;
  const totalSolved = solvedProblems().length;
  document.getElementById('statAvgSpeed').textContent = activeDays ? (totalSolved/activeDays).toFixed(1) : '0';

  const now = new Date();
  const monthPrefix = now.toISOString().slice(0,7);
  const monthCount = Object.entries(state.activity).filter(([d,v]) => d.startsWith(monthPrefix)).reduce((a,[,v])=>a+v,0);
  document.getElementById('statMonthCount').textContent = monthCount;

  const totalMinutes = solvedProblems().reduce((a,p)=>a+p.estimatedTime,0);
  document.getElementById('statTimeInvested').textContent = (totalMinutes/60).toFixed(1) + 'h';
}

window.addEventListener('resize', debounce(() => {
  if(document.getElementById('view-statistics').classList.contains('active')) renderCharts();
}, 250));

function debounce(fn, ms){
  let t; return (...args) => { clearTimeout(t); t = setTimeout(()=>fn(...args), ms); };
}

/* --------------------------------------------------------------------------
   RENDER: REVISION
   -------------------------------------------------------------------------- */
function renderRevision(){
  const favList = document.getElementById('favList');
  const revList = document.getElementById('revList');
  const recentList = document.getElementById('recentSolvedList');
  const weakList = document.getElementById('weakTopicsList');

  favList.innerHTML = ''; revList.innerHTML = ''; recentList.innerHTML = ''; weakList.innerHTML = '';

  const favs = PROBLEMS_DATA.filter(p => isFavorite(p.id));
  const revs = PROBLEMS_DATA.filter(p => isRevision(p.id));

  favs.length ? favs.forEach(p=>favList.appendChild(buildProblemCard(p))) : favList.appendChild(emptyState('No favorites yet. Star a problem to save it here.'));
  revs.length ? revs.forEach(p=>revList.appendChild(buildProblemCard(p))) : revList.appendChild(emptyState('Nothing flagged for revision yet.'));

  const recentIds = Object.entries(state.activity).sort((a,b)=>b[0].localeCompare(a[0]));
  const solved = solvedProblems().slice(-8).reverse();
  solved.length ? solved.forEach(p=>recentList.appendChild(buildProblemCard(p))) : recentList.appendChild(emptyState('Solve a problem to see it appear here.'));

  const weak = STAGES.map(s => ({ topic: s.topic, ...topicStats(s.topic) }))
    .filter(t => t.total > 0 && t.pct < 40)
    .sort((a,b) => a.pct - b.pct);

  if(weak.length === 0){
    weakList.appendChild(emptyState("No weak topics right now — you're doing great across the board!"));
  } else {
    weak.forEach(t => {
      const div = document.createElement('div');
      div.className = 'weak-topic-card card';
      div.innerHTML = `<span class="name">${t.topic} <span style="color:var(--text-low);font-weight:500;font-size:12px;">(${t.solved}/${t.total})</span></span><span class="pct">${t.pct}%</span>`;
      div.style.cursor = 'pointer';
      div.addEventListener('click', () => { goToView('problems'); document.getElementById('filterTopic').value = t.topic; applyFilters(); });
      weakList.appendChild(div);
    });
  }
}

/* --------------------------------------------------------------------------
   RENDER: CALENDAR (GitHub-style contribution graph)
   -------------------------------------------------------------------------- */
function renderCalendar(){
  const { current, longest } = computeStreaks();
  document.getElementById('calStreak').textContent = current;
  document.getElementById('calLongest').textContent = longest;

  const grid = document.getElementById('calendarGrid');
  grid.innerHTML = '';
  const days = 371; // ~53 weeks
  const today = new Date(); today.setHours(0,0,0,0);
  const start = new Date(today); start.setDate(today.getDate() - days + 1);
  // align start to a Sunday
  const offset = start.getDay();
  start.setDate(start.getDate() - offset);

  const cellsTotal = days + offset;
  for(let i=0;i<cellsTotal;i++){
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = todayKey(d);
    const count = state.activity[key] || 0;
    let level = 0;
    if(count >= 1) level = 1;
    if(count >= 3) level = 2;
    if(count >= 5) level = 3;
    if(count >= 8) level = 4;
    const cell = document.createElement('div');
    cell.className = 'cal-cell';
    if(d <= today) cell.setAttribute('data-level', level);
    cell.title = `${key}: ${count} solved`;
    grid.appendChild(cell);
  }
}

/* --------------------------------------------------------------------------
   RENDER: ACHIEVEMENTS
   -------------------------------------------------------------------------- */
function renderAchievements(){
  const s = computeStats();
  const grid = document.getElementById('badgeGrid');
  grid.innerHTML = '';
  let unlockedCount = 0;
  BADGES.forEach(b => {
    const unlocked = b.check(s);
    if(unlocked) unlockedCount++;
    const div = document.createElement('div');
    div.className = 'badge-card card ' + (unlocked ? 'unlocked' : 'locked');
    div.innerHTML = `<div class="badge-icon">${b.icon}</div><div class="badge-name">${b.name}</div><div class="badge-desc">${b.desc}</div>`;
    grid.appendChild(div);
  });
  document.getElementById('badgeCount').textContent = `${unlockedCount}/${BADGES.length} unlocked`;
}

/* --------------------------------------------------------------------------
   NOTES MODAL
   -------------------------------------------------------------------------- */
let currentNoteId = null;
function openNotesModal(id){
  const p = PROBLEMS_DATA.find(x => x.id === id);
  if(!p) return;
  currentNoteId = id;
  document.getElementById('modalProblemTitle').textContent = p.title;
  document.getElementById('modalProblemMeta').textContent = `#${p.leetcodeNumber || '—'} · ${p.topic} · ${p.difficulty}`;
  document.getElementById('noteTextarea').value = state.notes[id] || '';
  document.getElementById('notesModal').classList.add('open');
  document.getElementById('noteTextarea').focus();
}
function closeNotesModal(){
  document.getElementById('notesModal').classList.remove('open');
  currentNoteId = null;
}
document.getElementById('closeModal').addEventListener('click', closeNotesModal);
document.getElementById('cancelNote').addEventListener('click', closeNotesModal);
document.getElementById('notesModal').addEventListener('click', e => { if(e.target.id === 'notesModal') closeNotesModal(); });
document.getElementById('saveNote').addEventListener('click', () => {
  if(currentNoteId == null) return;
  saveNote(currentNoteId, document.getElementById('noteTextarea').value);
  showToast('📝 Notes saved');
  closeNotesModal();
});
document.addEventListener('keydown', e => { if(e.key === 'Escape') closeNotesModal(); });

/* --------------------------------------------------------------------------
   EXPORT / IMPORT
   -------------------------------------------------------------------------- */
document.getElementById('exportJson').addEventListener('click', () => {
  downloadFile('dsa-progress.json', JSON.stringify(state, null, 2), 'application/json');
  showToast('⬇️ Progress exported as JSON');
});

document.getElementById('exportCsv').addEventListener('click', () => {
  const header = ['ID','LeetCode#','Title','Difficulty','Topic','Pattern','Priority','Companies','Solved','Favorite','Revision','EstMinutes','Notes'];
  const rows = PROBLEMS_DATA.map(p => [
    p.id, p.leetcodeNumber || '', `"${p.title.replace(/"/g,'""')}"`, p.difficulty, p.topic, `"${p.pattern}"`,
    p.priority, `"${p.company.join('; ')}"`, isSolved(p.id) ? 'Yes':'No', isFavorite(p.id)?'Yes':'No',
    isRevision(p.id)?'Yes':'No', p.estimatedTime, `"${(state.notes[p.id]||'').replace(/"/g,'""').replace(/\n/g,' ')}"`
  ].join(','));
  downloadFile('dsa-progress.csv', [header.join(','), ...rows].join('\n'), 'text/csv');
  showToast('⬇️ Progress exported as CSV');
});

document.getElementById('exportPdf').addEventListener('click', () => {
  const s = computeStats();
  const w = window.open('', '_blank');
  const rows = PROBLEMS_DATA.filter(p=>isSolved(p.id)).map(p => `<tr><td>${p.leetcodeNumber||''}</td><td>${p.title}</td><td>${p.difficulty}</td><td>${p.topic}</td></tr>`).join('');
  w.document.write(`
    <html><head><title>DSA Master Roadmap Report</title>
    <style>
      body{font-family:Arial,sans-serif;padding:30px;color:#111}
      h1{margin-bottom:4px} p{color:#555}
      table{width:100%;border-collapse:collapse;margin-top:20px}
      th,td{border:1px solid #ccc;padding:6px 10px;text-align:left;font-size:12px}
      th{background:#f2f2f2}
    </style></head><body>
    <h1>DSA Master Roadmap — Progress Report</h1>
    <p>Generated ${new Date().toLocaleString()}</p>
    <p><b>${s.solvedCount}/${s.total}</b> problems solved (${s.pct}%) · Current streak: ${s.currentStreak} days · Longest streak: ${s.longestStreak} days</p>
    <table><thead><tr><th>#</th><th>Title</th><th>Difficulty</th><th>Topic</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No problems solved yet.</td></tr>'}</tbody></table>
    </body></html>
  `);
  w.document.close();
  setTimeout(() => w.print(), 400);
});

function downloadFile(filename, content, mime){
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
document.getElementById('importFile').addEventListener('change', e => {
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try{
      const imported = JSON.parse(reader.result);
      state = Object.assign(structuredCloneSafe(DEFAULT_STATE), imported);
      applyTheme();
      renderAll();
      showToast('✅ Progress imported — syncing to your account...');
      await persistBulkImport(state);
      showToast('✅ Progress imported and synced');
    }catch(err){
      showToast('⚠️ Invalid file — could not import', false);
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

document.getElementById('resetBtn').addEventListener('click', async () => {
  if(!confirm('This will permanently erase all solved problems, notes, favorites and streaks. Continue?')) return;
  state = structuredCloneSafe(DEFAULT_STATE);
  renderAll();
  showToast('🗑️ All progress reset');
  await resetRemoteState();
});

/* --------------------------------------------------------------------------
   INIT
   -------------------------------------------------------------------------- */
function renderAll(){
  renderHome();
  renderRoadmap();
  renderProblemsView();
  renderRevision();
  renderAchievements();
  if(document.getElementById('view-statistics').classList.contains('active')) renderCharts();
  if(document.getElementById('view-calendar').classList.contains('active')) renderCalendar();
}

function init(){
  applyTheme();
  populateFilterOptions();
  document.getElementById('navProblemCount').textContent = PROBLEMS_DATA.length;
  document.getElementById('pageSub').textContent = PAGE_META.home.sub;
  renderAll();
}

// Note: init() is no longer called here. The app is started by startApp(user),
// invoked from auth.js once Supabase confirms a signed-in session — see
// window.startApp / window.stopApp above.
