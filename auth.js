/* Supabase Auth for the dependency-free JustDOIT browser app. */
(() => {
  'use strict';

  const SESSION_KEY = 'justdoit_supabase_session_v1';
  const config = window.JUSTDOIT_CONFIG || {};
  const url = String(config.supabaseUrl || '').replace(/\/+$/, '');
  const publishableKey = String(config.supabasePublishableKey || '');
  let session = null;
  let ready = false;
  let refreshTimer = null;
  let signupMode = false;

  const screen = document.getElementById('authScreen');
  const form = document.getElementById('authForm');
  const message = document.getElementById('authMessage');
  const submit = document.getElementById('authSubmit');
  const nameField = document.getElementById('authNameField');
  const nameInput = document.getElementById('authName');

  function configured() {
    return /^https:\/\/[a-zA-Z0-9-]+\.supabase\.co$/.test(url)
      && publishableKey.length > 20
      && !publishableKey.includes('YOUR_SUPABASE');
  }

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.dataset.error = isError ? 'true' : 'false';
  }

  function apiError(payload, fallback) {
    const raw = payload?.msg || payload?.message || payload?.error_description || payload?.error;
    if (!raw) return fallback;
    const known = {
      'Invalid login credentials': 'Email or password is incorrect.',
      'Email not confirmed': 'Confirm your email using the link Supabase sent, then sign in.',
      'User already registered': 'An account with this email already exists. Sign in instead.',
      'Password should be at least 6 characters': 'Use a password with at least 6 characters.',
    };
    return known[raw] || raw;
  }

  async function request(path, body, accessToken) {
    let response;
    try {
      response = await fetch(`${url}/auth/v1/${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: publishableKey,
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(body || {}),
      });
    } catch (_) {
      throw new Error('Could not reach Supabase. Check your connection and Project URL.');
    }
    let payload = {};
    try { payload = await response.json(); } catch (_) { /* empty response */ }
    if (!response.ok) throw new Error(apiError(payload, `Supabase request failed (${response.status}).`));
    return payload;
  }

  function saveSession(next) {
    session = next?.access_token && next?.user ? next : null;
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (_) { /* Session still works in memory if storage is unavailable. */ }
    scheduleRefresh();
    updateUI();
    window.dispatchEvent(new Event('justdoit-auth-changed'));
  }

  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    if (!session?.expires_at) return;
    const delay = Math.max(1000, session.expires_at * 1000 - Date.now() - 60_000);
    refreshTimer = setTimeout(refreshSession, Math.min(delay, 2_147_000_000));
  }

  async function refreshSession() {
    if (!session?.refresh_token) return false;
    try {
      const next = await request('token?grant_type=refresh_token', { refresh_token: session.refresh_token });
      saveSession({ ...next, expires_at: next.expires_at || Math.floor(Date.now() / 1000) + (next.expires_in || 3600) });
      return true;
    } catch (_) {
      saveSession(null);
      showMessage('Your session expired. Please sign in again.', true);
      return false;
    }
  }

  function setMode(signup) {
    signupMode = signup;
    document.getElementById('authLoginTab').classList.toggle('active', !signup);
    document.getElementById('authSignupTab').classList.toggle('active', signup);
    nameField.hidden = !signup;
    nameInput.required = signup;
    document.getElementById('authPassword').autocomplete = signup ? 'new-password' : 'current-password';
    document.getElementById('authTitle').innerHTML = signup ? 'Get <em>started.</em>' : 'Welcome <em>back.</em>';
    document.getElementById('authDescription').textContent = signup
      ? 'Create an account to continue to your training planner.'
      : 'Sign in to continue to your training planner.';
    submit.textContent = signup ? 'Create account' : 'Sign in';
    showMessage('');
  }

  function updateUI() {
    const signedIn = Boolean(session?.user);
    document.body.classList.toggle('auth-locked', !signedIn);
    screen.hidden = signedIn;
    document.getElementById('accountControls').hidden = !signedIn;
    document.getElementById('accountEmail').textContent = session?.user?.email || '';
    if (!signedIn && !configured()) {
      showMessage('Set your Supabase Project URL and publishable key in the ignored local config.js file.', true);
    }
  }

  async function initialize() {
    if (!configured()) {
      ready = true;
      updateUI();
      return;
    }
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) session = JSON.parse(raw);
    } catch (_) { session = null; }
    if (session?.expires_at && session.expires_at * 1000 <= Date.now() + 60_000) {
      await refreshSession();
    }
    ready = true;
    updateUI();
    window.dispatchEvent(new Event('justdoit-auth-ready'));
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!configured()) return updateUI();
    submit.disabled = true;
    showMessage(signupMode ? 'Creating your account…' : 'Signing in…');
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    try {
      if (signupMode) {
        const result = await request('signup', {
          email,
          password,
          data: { display_name: nameInput.value.trim() },
          options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` },
        });
        if (!result.access_token) {
          setMode(false);
          document.getElementById('authEmail').value = email;
          showMessage('Account created. Check your email to confirm it, then sign in.');
        } else {
          saveSession({ ...result, expires_at: result.expires_at || Math.floor(Date.now() / 1000) + (result.expires_in || 3600) });
          showMessage('Account created.');
        }
      } else {
        const result = await request('token?grant_type=password', { email, password });
        saveSession({ ...result, expires_at: result.expires_at || Math.floor(Date.now() / 1000) + (result.expires_in || 3600) });
      }
    } catch (error) {
      showMessage(error.message || 'Authentication failed. Please try again.', true);
    } finally {
      submit.disabled = false;
    }
  });

  document.getElementById('authLoginTab').addEventListener('click', () => setMode(false));
  document.getElementById('authSignupTab').addEventListener('click', () => setMode(true));
  document.getElementById('signOutBtn').addEventListener('click', async () => {
    const token = session?.access_token;
    saveSession(null);
    showMessage('You have signed out.');
    if (token && configured()) {
      try { await request('logout', {}, token); } catch (_) { /* Local sign-out remains complete. */ }
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && session?.expires_at * 1000 < Date.now() + 60_000) refreshSession();
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== SESSION_KEY) return;
    try { session = event.newValue ? JSON.parse(event.newValue) : null; } catch (_) { session = null; }
    scheduleRefresh();
    updateUI();
    window.dispatchEvent(new Event('justdoit-auth-changed'));
  });

  window.JustDoItAuth = {
    getUser: () => session?.user || null,
    getAccessToken: () => session?.access_token || null,
    whenReady(callback) {
      if (ready) callback();
      else window.addEventListener('justdoit-auth-ready', callback, { once: true });
    },
  };

  initialize();
})();
