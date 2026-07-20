/* ==========================================================================
   AUTH — register / login / logout, and gating the app behind a session.
   Talks to Supabase Auth directly; hands off to script.js's startApp()/
   stopApp() once the session state is known. Nothing here touches
   PROBLEMS_DATA or the app's own state — it only decides *whether* the
   app is visible and *which* user it's running as.
   ========================================================================== */
'use strict';

const authLoading = document.getElementById('authLoading');
const authScreen  = document.getElementById('authScreen');
const appShell    = document.getElementById('appShell');

const loginForm    = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const loginError   = document.getElementById('loginError');
const registerError = document.getElementById('registerError');

function switchTab(tab){
  document.getElementById('tabLogin').classList.toggle('active', tab === 'login');
  document.getElementById('tabRegister').classList.toggle('active', tab === 'register');
  loginForm.style.display    = tab === 'login'    ? 'flex' : 'none';
  registerForm.style.display = tab === 'register' ? 'flex' : 'none';
  loginError.textContent = '';
  loginError.style.color = '';
  registerError.textContent = '';
  registerError.style.color = '';
}

document.getElementById('tabLogin').addEventListener('click', () => switchTab('login'));
document.getElementById('tabRegister').addEventListener('click', () => switchTab('register'));

function showAuthScreen(){
  authLoading.classList.add('hidden');
  appShell.classList.add('hidden');
  authScreen.classList.remove('hidden');
}

function showApp(user){
  authLoading.classList.add('hidden');
  authScreen.classList.add('hidden');
  appShell.classList.remove('hidden');
  document.getElementById('userEmail').textContent = user.email || '';
  document.getElementById('userAvatar').textContent = (user.email || 'U').charAt(0).toUpperCase();
}

/* --------------------------------------------------------------------------
   Best-effort extraction of a human-readable message from whatever Supabase
   or the network layer throws. Always also logs the raw error to console —
   check DevTools → Console for the full picture if a message here still
   isn't clear enough.
   -------------------------------------------------------------------------- */
function describeError(err){
  console.error('Auth error (full object):', err);
  if(!err) return 'Something went wrong. Check the browser console for details.';
  if(typeof err === 'string') return err;
  if(err.message) return err.message;
  if(err.error_description) return err.error_description;
  if(err.error) return typeof err.error === 'string' ? err.error : JSON.stringify(err.error);
  if(err.name === 'TypeError') return 'Could not reach Supabase — check SUPABASE_URL in supabase-client.js and your internet connection.';
  try{ return JSON.stringify(err); }catch(_){ return 'Unknown error — check the browser console.'; }
}

/* --------------------------------------------------------------------------
   LOGIN
   -------------------------------------------------------------------------- */
loginForm.addEventListener('submit', async e => {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const btn = document.getElementById('loginSubmit');

  loginError.textContent = '';
  btn.disabled = true;
  btn.textContent = 'Logging in...';

  try{
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if(error) throw error;
    // onAuthStateChange (below) picks up the new session from here.
  }catch(err){
    loginError.textContent = describeError(err);
  }finally{
    btn.disabled = false;
    btn.textContent = 'Log In';
  }
});

/* --------------------------------------------------------------------------
   REGISTER
   -------------------------------------------------------------------------- */
registerForm.addEventListener('submit', async e => {
  e.preventDefault();
  const email = document.getElementById('registerEmail').value.trim();
  const password = document.getElementById('registerPassword').value;
  const password2 = document.getElementById('registerPassword2').value;
  const btn = document.getElementById('registerSubmit');

  registerError.textContent = '';
  registerError.style.color = '';

  if(password !== password2){
    registerError.textContent = 'Passwords do not match.';
    return;
  }
  if(password.length < 6){
    registerError.textContent = 'Password must be at least 6 characters.';
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Creating account...';

  try{
    const { data, error } = await sb.auth.signUp({ email, password });
    if(error) throw error;

    if(data.session){
      // Email confirmation is off — onAuthStateChange handles sign-in.
    } else {
      registerError.style.color = 'var(--easy)';
      registerError.textContent = 'Account created! Check your email to confirm, then log in.';
      registerForm.reset();
      switchTab('login');
    }
  }catch(err){
    registerError.textContent = describeError(err);
  }finally{
    btn.disabled = false;
    btn.textContent = 'Create Account';
  }
});

/* --------------------------------------------------------------------------
   LOGOUT
   -------------------------------------------------------------------------- */
document.getElementById('logoutBtn').addEventListener('click', async () => {
  const btn = document.getElementById('logoutBtn');
  btn.disabled = true;
  try{
    await sb.auth.signOut();
    // onAuthStateChange handles the rest.
  }catch(err){
    console.warn('Logout failed', err);
    btn.disabled = false;
  }
});

/* --------------------------------------------------------------------------
   SESSION WIRING
   Supabase fires onAuthStateChange once immediately with the current
   session (or null) as soon as the client is ready, and again on every
   sign-in / sign-out / token refresh after that.
   -------------------------------------------------------------------------- */
sb.auth.onAuthStateChange((event, session) => {
  if(session && session.user){
    showApp(session.user);
    startApp(session.user); // defined in script.js
  } else {
    stopApp(); // defined in script.js
    showAuthScreen();
    switchTab('login');
  }
});

/* --------------------------------------------------------------------------
   CONFIG CHECK
   If SUPABASE_URL / SUPABASE_ANON_KEY in supabase-client.js are still the
   placeholder strings, every auth call will fail. Surface that clearly in
   the UI instead of a confusing empty error.
   -------------------------------------------------------------------------- */
(function checkConfig(){
  const urlLooksPlaceholder = typeof SUPABASE_URL === 'undefined' || SUPABASE_URL.includes('YOUR_SUPABASE');
  const keyLooksPlaceholder = typeof SUPABASE_ANON_KEY === 'undefined' || SUPABASE_ANON_KEY.includes('YOUR_SUPABASE');
  if(urlLooksPlaceholder || keyLooksPlaceholder){
    loginError.textContent = 'Supabase is not configured yet — open supabase-client.js and set your project URL and anon key.';
    registerError.textContent = 'Supabase is not configured yet — open supabase-client.js and set your project URL and anon key.';
  }
})();