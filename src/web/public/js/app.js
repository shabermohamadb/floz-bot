/**
 * FLOZ // COMMAND CENTER CLIENT ENGINE
 * Handles client-side reactivity, Admin Authentication, Public Home & About Us,
 * Welcome DM configuration, AI Chat pipeline, Moderation Console, and Audit Logs.
 */

// Application State
const state = {
  activeTab: 'home',
  activeAdminSubtab: 'subtab-welcome',
  activeLang: 'en',
  sessionId: 'web_session_' + Math.random().toString(36).substring(2, 8),
  userId: 'web_user_' + Math.random().toString(36).substring(2, 6),
  uptimeSeconds: 0,
  logs: [],
  warnings: [],
  authToken: localStorage.getItem('floz_admin_token') || null,
  isAuthenticated: false
};

// DOM Elements Cache
const elements = {
  // Tabs
  navItems: document.querySelectorAll('.nav-item'),
  tabPanes: document.querySelectorAll('.tab-pane'),

  // Header stats & Auth
  headerBotTag: document.getElementById('header-bot-tag'),
  headerPing: document.getElementById('header-ping'),
  headerUptime: document.getElementById('header-uptime'),
  adminAuthWidget: document.getElementById('admin-auth-widget'),
  btnOpenLogin: document.getElementById('btn-open-login'),
  adminNavLockBadge: document.getElementById('admin-nav-lock-badge'),

  // Auth Modal
  loginModal: document.getElementById('login-modal'),
  adminLoginForm: document.getElementById('admin-login-form'),
  adminPasswordInput: document.getElementById('admin-password-input'),
  btnTogglePwd: document.getElementById('btn-toggle-pwd'),
  loginErrorMsg: document.getElementById('login-error-msg'),
  btnCloseLogin: document.getElementById('btn-close-login'),

  // Home Tab
  btnHeroAdminPortal: document.getElementById('btn-hero-admin-portal'),
  statBotName: document.getElementById('stat-bot-name'),
  statMembers: document.getElementById('stat-members'),
  statOnlineMembers: document.getElementById('stat-online-members'),

  // Admin Dashboard Lock & Unlocked Panes
  adminLockedView: document.getElementById('admin-locked-view'),
  adminUnlockedView: document.getElementById('admin-unlocked-view'),
  btnLockscreenLogin: document.getElementById('btn-lockscreen-login'),
  adminBadgeIndicator: document.getElementById('admin-badge-indicator'),
  adminSubtabs: document.querySelectorAll('.admin-subtab'),
  adminSubtabPanes: document.querySelectorAll('.admin-subtab-pane'),
  adminLogsCount: document.getElementById('admin-logs-count'),
  adminWarnCount: document.getElementById('admin-warn-count'),

  // AI Chat
  chatViewport: document.getElementById('chat-viewport'),
  chatForm: document.getElementById('chat-form'),
  chatInput: document.getElementById('chat-input'),
  typingIndicator: document.getElementById('typing-indicator'),
  btnClearChat: document.getElementById('btn-clear-chat'),
  promptChips: document.querySelectorAll('.prompt-chip'),

  // Moderation
  modChannelName: document.getElementById('mod-channel-name'),
  modSlowmodeSelect: document.getElementById('mod-slowmode-select'),
  modClearAmount: document.getElementById('mod-clear-amount'),
  modTargetUser: document.getElementById('mod-target-user'),
  modReason: document.getElementById('mod-reason'),
  modMuteDuration: document.getElementById('mod-mute-duration'),
  btnModLock: document.getElementById('btn-mod-lock'),
  btnModUnlock: document.getElementById('btn-mod-unlock'),
  btnModSlowmode: document.getElementById('btn-mod-slowmode'),
  btnModClear: document.getElementById('btn-mod-clear'),
  btnModMute: document.getElementById('btn-mod-mute'),
  btnModUnmute: document.getElementById('btn-mod-unmute'),
  btnModWarn: document.getElementById('btn-mod-warn'),
  btnModKick: document.getElementById('btn-mod-kick'),
  btnModBan: document.getElementById('btn-mod-ban'),
  btnModUnban: document.getElementById('btn-mod-unban'),
  warningsTableBody: document.getElementById('warnings-table-body'),
  inspectorCountBadge: document.getElementById('inspector-count-badge'),

  // Audit Logs
  auditTableBody: document.getElementById('audit-table-body'),
  logFilterAction: document.getElementById('log-filter-action'),
  logSearchInput: document.getElementById('log-search-input'),
  btnRefreshLogs: document.getElementById('btn-refresh-logs'),

  // Server Config & Welcome DM
  formWelcomeConfig: document.getElementById('form-welcome-config'),
  welcomeDmStatusBadge: document.getElementById('welcome-dm-status-badge'),
  welcomeEnabledToggle: document.getElementById('welcome-enabled-toggle'),
  welcomeCustomMessage: document.getElementById('welcome-custom-message'),
  welcomeUrlWebsite: document.getElementById('welcome-url-website'),
  welcomeUrlLinkedin: document.getElementById('welcome-url-linkedin'),
  welcomeUrlInstagram: document.getElementById('welcome-url-instagram'),
  welcomeUrlGithub: document.getElementById('welcome-url-github'),
  welcomeUrlDiscord: document.getElementById('welcome-url-discord'),
  enableBtnWebsite: document.getElementById('enable-btn-website'),
  enableBtnLinkedin: document.getElementById('enable-btn-linkedin'),
  enableBtnInstagram: document.getElementById('enable-btn-instagram'),
  enableBtnGithub: document.getElementById('enable-btn-github'),
  enableBtnDiscord: document.getElementById('enable-btn-discord'),

  formServerConfig: document.getElementById('form-server-config'),
  configLogChannel: document.getElementById('config-log-channel'),
  configRulesChannel: document.getElementById('config-rules-channel'),
  formChangePassword: document.getElementById('form-change-password'),
  inputCurrPwd: document.getElementById('input-curr-pwd'),
  inputNewPwd: document.getElementById('input-new-pwd'),

  // Toast
  toastContainer: document.getElementById('toast-container')
};

// ==========================================
// 1. AUTHENTICATED FETCH HELPER
// ==========================================
async function authFetch(url, options = {}) {
  const headers = options.headers || {};
  if (state.authToken) {
    headers['Authorization'] = `Bearer ${state.authToken}`;
  }
  if (!headers['Content-Type'] && options.body) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, { ...options, headers });

  if (res.status === 401) {
    state.isAuthenticated = false;
    updateAuthUI();
    openLoginModal('Admin authentication required for this action.');
    throw new Error('Unauthorized');
  }

  return res;
}

// ==========================================
// 2. ADMIN AUTHENTICATION ENGINE
// ==========================================
function initAuth() {
  verifyCurrentSession();

  elements.btnOpenLogin?.addEventListener('click', () => openLoginModal());
  elements.btnHeroAdminPortal?.addEventListener('click', () => {
    if (state.isAuthenticated) {
      switchTab('admin-dashboard');
    } else {
      openLoginModal();
    }
  });
  elements.btnLockscreenLogin?.addEventListener('click', () => openLoginModal());
  elements.btnCloseLogin?.addEventListener('click', () => closeLoginModal());

  // Click outside to close modal
  elements.loginModal?.addEventListener('click', (e) => {
    if (e.target === elements.loginModal) closeLoginModal();
  });

  // Toggle password show/hide
  elements.btnTogglePwd?.addEventListener('click', () => {
    const input = elements.adminPasswordInput;
    if (input.type === 'password') {
      input.type = 'text';
      elements.btnTogglePwd.innerText = '🔒';
    } else {
      input.type = 'password';
      elements.btnTogglePwd.innerText = '👁️';
    }
  });

  // Handle Login Submit
  elements.adminLoginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = elements.adminPasswordInput.value.trim();
    if (!password) return;

    elements.loginErrorMsg.classList.add('hidden');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });

      const data = await res.json();

      if (data.success && data.token) {
        state.authToken = data.token;
        state.isAuthenticated = true;
        localStorage.setItem('floz_admin_token', data.token);

        closeLoginModal();
        updateAuthUI();
        showToast('👑 Admin Authentication Successful! Full controls unlocked.', 'success');
        switchTab('admin-dashboard');
        fetchConfig();
        fetchLogs();
        fetchWarnings();
      } else {
        elements.loginErrorMsg.innerText = data.error || 'Invalid administrator password.';
        elements.loginErrorMsg.classList.remove('hidden');
      }
    } catch (err) {
      elements.loginErrorMsg.innerText = 'Connection error during authentication.';
      elements.loginErrorMsg.classList.remove('hidden');
    }
  });

  // Handle Password Change
  elements.formChangePassword?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const currentPassword = elements.inputCurrPwd.value.trim();
    const newPassword = elements.inputNewPwd.value.trim();

    if (!currentPassword || !newPassword) return;

    try {
      const res = await authFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });

      const data = await res.json();
      if (data.success) {
        showToast('Admin password updated successfully! Please re-login with your new passcode.', 'success');
        elements.inputCurrPwd.value = '';
        elements.inputNewPwd.value = '';
        logout();
      } else {
        showToast(data.error || 'Failed to change password.', 'error');
      }
    } catch (err) {
      if (err.message !== 'Unauthorized') {
        showToast('Error changing admin password.', 'error');
      }
    }
  });
}

async function verifyCurrentSession() {
  if (!state.authToken) {
    state.isAuthenticated = false;
    updateAuthUI();
    return;
  }

  try {
    const res = await fetch('/api/auth/verify', {
      headers: { 'Authorization': `Bearer ${state.authToken}` }
    });
    const data = await res.json();

    state.isAuthenticated = Boolean(data.authenticated);
    if (!state.isAuthenticated) {
      state.authToken = null;
      localStorage.removeItem('floz_admin_token');
    }
    updateAuthUI();
  } catch (_) {
    state.isAuthenticated = false;
    updateAuthUI();
  }
}

function openLoginModal(customMessage = null) {
  if (elements.loginModal) {
    if (customMessage) {
      elements.loginErrorMsg.innerText = customMessage;
      elements.loginErrorMsg.classList.remove('hidden');
    } else {
      elements.loginErrorMsg.classList.add('hidden');
    }
    elements.adminPasswordInput.value = '';
    elements.loginModal.classList.remove('hidden');
    elements.adminPasswordInput.focus();
  }
}

function closeLoginModal() {
  if (elements.loginModal) {
    elements.loginModal.classList.add('hidden');
  }
}

function logout() {
  if (state.authToken) {
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${state.authToken}` }
    }).catch(() => null);
  }
  state.authToken = null;
  state.isAuthenticated = false;
  localStorage.removeItem('floz_admin_token');
  updateAuthUI();
  showToast('Logged out of Admin Session.', 'info');
  switchTab('home');
}

function updateAuthUI() {
  if (elements.adminAuthWidget) {
    if (state.isAuthenticated) {
      elements.adminAuthWidget.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="badge badge-cyan" style="font-size:11px;">👑 ADMIN</span>
          <button class="btn btn-secondary btn-sm" id="btn-logout" title="Logout from admin session">Logout</button>
        </div>
      `;
      document.getElementById('btn-logout')?.addEventListener('click', logout);
    } else {
      elements.adminAuthWidget.innerHTML = `
        <button class="btn btn-outline-cyan btn-sm" id="btn-open-login">
          <span>🔐</span> Admin Login
        </button>
      `;
      document.getElementById('btn-open-login')?.addEventListener('click', () => openLoginModal());
    }
  }

  if (elements.adminNavLockBadge) {
    elements.adminNavLockBadge.innerText = state.isAuthenticated ? 'UNLOCKED' : '🔒 LOCKED';
    elements.adminNavLockBadge.className = `nav-badge ${state.isAuthenticated ? 'neon' : ''}`;
  }

  if (elements.adminBadgeIndicator) {
    elements.adminBadgeIndicator.innerText = state.isAuthenticated ? '👑 ADMIN AUTHENTICATED' : '🔒 LOCKED';
    elements.adminBadgeIndicator.className = `badge ${state.isAuthenticated ? 'badge-success' : 'badge-warning'}`;
  }

  // Toggle locked screen inside Admin tab
  if (elements.adminLockedView && elements.adminUnlockedView) {
    if (state.isAuthenticated) {
      elements.adminLockedView.classList.add('hidden');
      elements.adminUnlockedView.classList.remove('hidden');
    } else {
      elements.adminLockedView.classList.remove('hidden');
      elements.adminUnlockedView.classList.add('hidden');
    }
  }
}

// ==========================================
// 3. TAB NAVIGATION MATRIX
// ==========================================
function initNavigation() {
  elements.navItems.forEach(item => {
    item.addEventListener('click', () => {
      const tabId = item.getAttribute('data-tab');
      if (tabId === 'admin-dashboard' && !state.isAuthenticated) {
        openLoginModal('Please authenticate with administrator passcode.');
        return;
      }
      switchTab(tabId);
    });
  });

  // Admin Subtabs navigation
  elements.adminSubtabs.forEach(subtab => {
    subtab.addEventListener('click', () => {
      const targetSubtab = subtab.getAttribute('data-subtab');
      switchAdminSubtab(targetSubtab);
    });
  });
}

function switchTab(tabId) {
  state.activeTab = tabId;

  elements.navItems.forEach(item => {
    item.classList.toggle('active', item.getAttribute('data-tab') === tabId);
  });

  elements.tabPanes.forEach(pane => {
    pane.classList.toggle('active', pane.id === `tab-${tabId}`);
  });

  if (tabId === 'admin-dashboard') {
    if (state.isAuthenticated) {
      fetchConfig();
      fetchLogs();
      fetchWarnings();
    }
  }
}

function switchAdminSubtab(subtabId) {
  state.activeAdminSubtab = subtabId;

  elements.adminSubtabs.forEach(s => {
    s.classList.toggle('active', s.getAttribute('data-subtab') === subtabId);
  });

  elements.adminSubtabPanes.forEach(p => {
    p.classList.toggle('active', p.id === subtabId);
  });

  if (subtabId === 'subtab-audit') fetchLogs();
  if (subtabId === 'subtab-warnings') fetchWarnings();
  if (subtabId === 'subtab-welcome' || subtabId === 'subtab-security') fetchConfig();
}

// ==========================================
// 4. SYSTEM STATUS & TELEMETRY
// ==========================================
async function fetchStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    if (!data.success) return;

    state.uptimeSeconds = Math.floor(data.uptime);
    if (elements.headerPing) elements.headerPing.innerText = data.ping;
    if (elements.headerBotTag && data.botTag) elements.headerBotTag.innerText = data.botTag;
    if (elements.statBotName && data.botTag) elements.statBotName.innerText = data.botTag;
    if (elements.statMembers) elements.statMembers.innerText = data.stats.members.toLocaleString();
    if (elements.statOnlineMembers) elements.statOnlineMembers.innerText = data.stats.onlineMembers.toLocaleString();

    if (elements.adminLogsCount) elements.adminLogsCount.innerText = data.stats.logsCount;
    if (elements.adminWarnCount) elements.adminWarnCount.innerText = data.stats.warningsCount;
  } catch (err) {
    console.error('Status fetch error:', err);
  }
}

function tickUptime() {
  state.uptimeSeconds++;
  const hrs = String(Math.floor(state.uptimeSeconds / 3600)).padStart(2, '0');
  const mins = String(Math.floor((state.uptimeSeconds % 3600) / 60)).padStart(2, '0');
  const secs = String(state.uptimeSeconds % 60).padStart(2, '0');
  if (elements.headerUptime) {
    elements.headerUptime.innerText = `${hrs}:${mins}:${secs}`;
  }
}

// ==========================================
// 5. FLOZ AI ASSISTANT CHAT
// ==========================================
function initAIChat() {
  // Quick Prompt Chips
  elements.promptChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const prompt = chip.getAttribute('data-prompt');
      if (prompt) {
        elements.chatInput.value = prompt;
        elements.chatInput.focus();
      }
    });
  });

  // Auto-resize textarea
  elements.chatInput.addEventListener('input', () => {
    elements.chatInput.style.height = 'auto';
    elements.chatInput.style.height = Math.min(elements.chatInput.scrollHeight, 120) + 'px';
  });

  // Enter to submit (Shift+Enter for newline)
  elements.chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      elements.chatForm.requestSubmit();
    }
  });

  // Submit Handler
  elements.chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const prompt = elements.chatInput.value.trim();
    if (!prompt) return;

    appendMessageBubble('user', prompt);
    elements.chatInput.value = '';
    elements.chatInput.style.height = 'auto';

    showTyping(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          userId: state.userId,
          sessionId: state.sessionId
        })
      });

      const data = await res.json();
      showTyping(false);

      if (data.success) {
        appendMessageBubble('ai', data.reply);
      } else {
        appendMessageBubble('ai', `⚠️ **Error:** ${data.error || 'Failed to generate response.'}`);
      }
    } catch (err) {
      showTyping(false);
      appendMessageBubble('ai', `⚠️ **Connection Error:** Could not reach FLOZ AI engine.`);
    }
  });

  // Clear Chat
  elements.btnClearChat?.addEventListener('click', async () => {
    await fetch('/api/ai/clear', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: state.sessionId })
    });
    elements.chatViewport.innerHTML = `
      <div class="chat-bubble ai-message">
        <div class="bubble-avatar">🧠</div>
        <div class="bubble-content">
          <div class="bubble-meta">
            <span class="bubble-author">FLOZ AI</span>
            <span class="bubble-time">Just now</span>
          </div>
          <div class="bubble-text">
            Chat cleared! How can I help you next? 🔥
          </div>
        </div>
      </div>
    `;
    showToast('AI conversation memory reset.');
  });
}

function showTyping(isTyping) {
  if (!elements.typingIndicator) return;
  if (isTyping) {
    elements.typingIndicator.classList.remove('hidden');
    scrollChatToBottom();
  } else {
    elements.typingIndicator.classList.add('hidden');
  }
}

function scrollChatToBottom() {
  if (elements.chatViewport) {
    elements.chatViewport.scrollTop = elements.chatViewport.scrollHeight;
  }
}

function appendMessageBubble(role, rawContent) {
  if (!elements.chatViewport) return;

  const isUser = role === 'user';
  const bubble = document.createElement('div');
  bubble.className = `chat-bubble ${isUser ? 'user-message' : 'ai-message'}`;

  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  bubble.innerHTML = `
    <div class="bubble-avatar">${isUser ? '👤' : '🧠'}</div>
    <div class="bubble-content">
      <div class="bubble-meta">
        <span class="bubble-author">${isUser ? 'You' : 'FLOZ AI'}</span>
        <span class="bubble-time">${timeStr}</span>
      </div>
      <div class="bubble-text">${isUser ? escapeHtml(rawContent) : formatMarkdown(rawContent)}</div>
    </div>
  `;

  bubble.querySelectorAll('.btn-copy-code').forEach(btn => {
    btn.addEventListener('click', () => {
      const code = decodeURIComponent(btn.getAttribute('data-code'));
      navigator.clipboard.writeText(code).then(() => {
        btn.innerText = 'Copied! ✓';
        setTimeout(() => { btn.innerText = 'Copy Code'; }, 2000);
      });
    });
  });

  elements.chatViewport.appendChild(bubble);
  scrollChatToBottom();
}

// ==========================================
// 6. PROTECTED MODERATION CONSOLE
// ==========================================
function initModeration() {
  const executeAction = async (action, data = {}) => {
    try {
      const res = await authFetch('/api/moderation/action', {
        method: 'POST',
        body: JSON.stringify({ action, ...data })
      });
      const result = await res.json();
      if (result.success) {
        showToast(result.message, 'success');
        fetchLogs();
        fetchWarnings();
        fetchStatus();
      } else {
        showToast(result.error || 'Action failed.', 'error');
      }
    } catch (err) {
      if (err.message !== 'Unauthorized') {
        showToast('Error executing moderation action.', 'error');
      }
    }
  };

  // Channel Lock & Unlock
  elements.btnModLock?.addEventListener('click', () => {
    const channel = elements.modChannelName.value.trim() || '#general';
    executeAction('lock', { target: channel, reason: 'Channel lockdown initiated via console' });
  });

  elements.btnModUnlock?.addEventListener('click', () => {
    const channel = elements.modChannelName.value.trim() || '#general';
    executeAction('unlock', { target: channel, reason: 'Channel unlocked via console' });
  });

  // Slowmode
  elements.btnModSlowmode?.addEventListener('click', () => {
    const channel = elements.modChannelName.value.trim() || '#general';
    const time = elements.modSlowmodeSelect.value;
    executeAction('slowmode', { target: channel, duration: time, reason: `Slowmode set to ${time}` });
  });

  // Bulk Clear
  elements.btnModClear?.addEventListener('click', () => {
    const channel = elements.modChannelName.value.trim() || '#general';
    const amount = parseInt(elements.modClearAmount.value, 10) || 25;
    executeAction('clear', { target: channel, duration: `${amount} messages`, reason: `Purged ${amount} messages` });
  });

  // Member Mute & Unmute
  elements.btnModMute?.addEventListener('click', () => {
    const target = elements.modTargetUser.value.trim();
    if (!target) return showToast('Please enter a target member.', 'error');
    const duration = elements.modMuteDuration.value;
    const reason = elements.modReason.value.trim() || 'Temporary timeout';
    executeAction('mute', { target, duration, reason });
  });

  elements.btnModUnmute?.addEventListener('click', () => {
    const target = elements.modTargetUser.value.trim();
    if (!target) return showToast('Please enter a target member.', 'error');
    executeAction('unmute', { target, reason: 'Timeout lifted by administrator' });
  });

  // Warn
  elements.btnModWarn?.addEventListener('click', () => {
    const target = elements.modTargetUser.value.trim();
    if (!target) return showToast('Please enter a target member.', 'error');
    const reason = elements.modReason.value.trim() || 'Warning for policy violation';
    executeAction('warn', { target, reason });
  });

  // Kick & Ban & Unban
  elements.btnModKick?.addEventListener('click', () => {
    const target = elements.modTargetUser.value.trim();
    if (!target) return showToast('Please enter a target member.', 'error');
    const reason = elements.modReason.value.trim() || 'Server member kick';
    executeAction('kick', { target, reason });
  });

  elements.btnModBan?.addEventListener('click', () => {
    const target = elements.modTargetUser.value.trim();
    if (!target) return showToast('Please enter a target member.', 'error');
    const reason = elements.modReason.value.trim() || 'Server ban applied';
    executeAction('ban', { target, reason });
  });

  elements.btnModUnban?.addEventListener('click', () => {
    const target = elements.modTargetUser.value.trim();
    if (!target) return showToast('Please enter a target User ID to unban.', 'error');
    executeAction('unban', { target, reason: 'Pardon granted by administrator' });
  });
}

// ==========================================
// 7. WARNING VAULT
// ==========================================
async function fetchWarnings() {
  try {
    const res = await fetch('/api/warnings');
    const data = await res.json();
    if (!data.success) return;

    state.warnings = data.warnings || [];
    renderWarningsTable(state.warnings);
    if (elements.inspectorCountBadge) {
      elements.inspectorCountBadge.innerText = `${state.warnings.length} Records`;
    }
    if (elements.adminWarnCount) {
      elements.adminWarnCount.innerText = state.warnings.length;
    }
  } catch (err) {
    console.error('Warnings fetch error:', err);
  }
}

function renderWarningsTable(warnings) {
  if (!elements.warningsTableBody) return;

  if (warnings.length === 0) {
    elements.warningsTableBody.innerHTML = `
      <tr><td colspan="6" class="text-center text-muted">No active warnings in database.</td></tr>
    `;
    return;
  }

  elements.warningsTableBody.innerHTML = warnings.map(w => `
    <tr>
      <td><span class="badge badge-warning">${escapeHtml(w.id)}</span></td>
      <td><strong>${escapeHtml(w.user_tag || w.user_id)}</strong></td>
      <td>${escapeHtml(w.reason)}</td>
      <td>${escapeHtml(w.moderator_tag || w.moderator_id)}</td>
      <td class="text-muted">${new Date(w.created_at).toLocaleString()}</td>
      <td>
        <button class="btn btn-danger btn-sm" onclick="deleteWarning('${w.id}')">Revoke</button>
      </td>
    </tr>
  `).join('');
}

window.deleteWarning = async function(id) {
  if (!confirm(`Are you sure you want to revoke warning ${id}?`)) return;

  try {
    const res = await authFetch(`/api/warnings/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      fetchWarnings();
      fetchStatus();
    } else {
      showToast(data.error || 'Failed to remove warning.', 'error');
    }
  } catch (err) {
    if (err.message !== 'Unauthorized') {
      showToast('Error removing warning.', 'error');
    }
  }
};

// ==========================================
// 8. AUDIT LOG EXPLORER
// ==========================================
async function fetchLogs() {
  try {
    const action = elements.logFilterAction ? elements.logFilterAction.value : 'all';
    const search = elements.logSearchInput ? elements.logSearchInput.value.trim() : '';

    const params = new URLSearchParams({ limit: '100' });
    if (action !== 'all') params.append('action', action);
    if (search) params.append('target', search);

    const res = await fetch(`/api/logs?${params.toString()}`);
    const data = await res.json();
    if (!data.success) return;

    state.logs = data.logs || [];
    renderAuditTable(state.logs);
    if (elements.adminLogsCount) {
      elements.adminLogsCount.innerText = state.logs.length;
    }
  } catch (err) {
    console.error('Logs fetch error:', err);
  }
}

function renderAuditTable(logs) {
  if (!elements.auditTableBody) return;

  if (logs.length === 0) {
    elements.auditTableBody.innerHTML = `
      <tr><td colspan="6" class="text-center text-muted">No audit logs matching criteria.</td></tr>
    `;
    return;
  }

  elements.auditTableBody.innerHTML = logs.map(l => `
    <tr>
      <td class="text-muted" style="white-space:nowrap;">${new Date(l.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
      <td><span class="badge ${getActionBadgeClass(l.action)}">${escapeHtml(l.action)}</span></td>
      <td><strong>${escapeHtml(l.target)}</strong></td>
      <td>${escapeHtml(l.moderator)}</td>
      <td>${l.duration ? `<span class="badge badge-cyan">${escapeHtml(l.duration)}</span>` : '<span class="text-muted">—</span>'}</td>
      <td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(l.reason)}</td>
    </tr>
  `).join('');
}

function getActionBadgeClass(action) {
  const act = (action || '').toLowerCase();
  if (act === 'ban' || act === 'kick' || act === 'lock') return 'badge-danger';
  if (act === 'warn' || act === 'mute' || act === 'slowmode') return 'badge-warning';
  if (act === 'unban' || act === 'unmute' || act === 'unlock') return 'badge-cyan';
  return 'badge-cyan';
}

if (elements.logFilterAction) {
  elements.logFilterAction.addEventListener('change', fetchLogs);
}
if (elements.logSearchInput) {
  elements.logSearchInput.addEventListener('input', debounce(fetchLogs, 300));
}
if (elements.btnRefreshLogs) {
  elements.btnRefreshLogs.addEventListener('click', () => {
    fetchLogs();
    showToast('Audit log stream refreshed.');
  });
}

// ==========================================
// 9. SERVER CONFIGURATION & AUTO WELCOME DM
// ==========================================
async function fetchConfig() {
  try {
    const res = await fetch('/api/config');
    const data = await res.json();
    if (!data.success) return;

    // Populate Server Routing
    if (data.config) {
      if (elements.configLogChannel) elements.configLogChannel.value = data.config.log_channel_id || '';
      if (elements.configRulesChannel) elements.configRulesChannel.value = data.config.rules_channel_id || '';
    }

    // Populate Welcome DM Config
    if (data.welcomeConfig) {
      const wc = data.welcomeConfig;
      if (elements.welcomeEnabledToggle) elements.welcomeEnabledToggle.checked = Boolean(wc.enabled);
      if (elements.welcomeDmStatusBadge) {
        elements.welcomeDmStatusBadge.innerText = wc.enabled ? 'ENABLED' : 'DISABLED';
        elements.welcomeDmStatusBadge.className = `badge ${wc.enabled ? 'badge-cyan' : 'badge-warning'}`;
      }
      if (elements.welcomeCustomMessage) elements.welcomeCustomMessage.value = wc.custom_message || '';
      if (elements.welcomeUrlWebsite) elements.welcomeUrlWebsite.value = wc.website_url || 'https://flo-z-ten.vercel.app/';
      if (elements.welcomeUrlLinkedin) elements.welcomeUrlLinkedin.value = wc.linkedin_url || '';
      if (elements.welcomeUrlInstagram) elements.welcomeUrlInstagram.value = wc.instagram_url || '';
      if (elements.welcomeUrlGithub) elements.welcomeUrlGithub.value = wc.github_url || '';
      if (elements.welcomeUrlDiscord) elements.welcomeUrlDiscord.value = wc.discord_url || '';

      const le = wc.links_enabled || {};
      if (elements.enableBtnWebsite) elements.enableBtnWebsite.checked = Boolean(le.website ?? true);
      if (elements.enableBtnLinkedin) elements.enableBtnLinkedin.checked = Boolean(le.linkedin ?? true);
      if (elements.enableBtnInstagram) elements.enableBtnInstagram.checked = Boolean(le.instagram ?? true);
      if (elements.enableBtnGithub) elements.enableBtnGithub.checked = Boolean(le.github ?? true);
      if (elements.enableBtnDiscord) elements.enableBtnDiscord.checked = Boolean(le.discord ?? true);
    }
  } catch (err) {
    console.error('Config fetch error:', err);
  }
}

function initConfigForms() {
  // Save Welcome DM Form
  elements.formWelcomeConfig?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const updates = {
      enabled: elements.welcomeEnabledToggle.checked,
      custom_message: elements.welcomeCustomMessage.value.trim() || null,
      website_url: elements.welcomeUrlWebsite.value.trim(),
      linkedin_url: elements.welcomeUrlLinkedin.value.trim(),
      instagram_url: elements.welcomeUrlInstagram.value.trim(),
      github_url: elements.welcomeUrlGithub.value.trim(),
      discord_url: elements.welcomeUrlDiscord.value.trim(),
      links_enabled: {
        website: elements.enableBtnWebsite.checked,
        linkedin: elements.enableBtnLinkedin.checked,
        instagram: elements.enableBtnInstagram.checked,
        github: elements.enableBtnGithub.checked,
        discord: elements.enableBtnDiscord.checked
      }
    };

    try {
      const res = await authFetch('/api/welcome-config', {
        method: 'POST',
        body: JSON.stringify({ updates })
      });
      const data = await res.json();
      if (data.success) {
        showToast('Auto Welcome DM settings saved successfully!', 'success');
        fetchConfig();
      } else {
        showToast(data.error || 'Failed to save welcome settings.', 'error');
      }
    } catch (err) {
      if (err.message !== 'Unauthorized') {
        showToast('Error saving welcome configuration.', 'error');
      }
    }
  });

  // Save Server Routing Form
  elements.formServerConfig?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const logChannel = elements.configLogChannel.value.trim();
    const rulesChannel = elements.configRulesChannel.value.trim();

    try {
      if (logChannel) {
        await authFetch('/api/config', {
          method: 'POST',
          body: JSON.stringify({ key: 'log_channel_id', value: logChannel })
        });
      }
      if (rulesChannel) {
        await authFetch('/api/config', {
          method: 'POST',
          body: JSON.stringify({ key: 'rules_channel_id', value: rulesChannel })
        });
      }
      showToast('Channel routing saved successfully!', 'success');
    } catch (err) {
      if (err.message !== 'Unauthorized') {
        showToast('Error saving server configuration.', 'error');
      }
    }
  });
}

// ==========================================
// 10. UTILITIES & TOASTS
// ==========================================
function showToast(message, type = 'info') {
  if (!elements.toastContainer) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerText = message;

  elements.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatMarkdown(text) {
  if (!text) return '';
  let parsed = escapeHtml(text);

  parsed = parsed.replace(/```([a-z0-9_-]*)\n([\s\S]*?)```/gi, (match, lang, code) => {
    const rawCode = code.trim();
    const encoded = encodeURIComponent(rawCode);
    return `
      <div class="code-block-wrapper">
        <div class="code-header">
          <span>${lang ? lang.toUpperCase() : 'CODE'}</span>
          <button class="btn-copy-code" data-code="${encoded}">Copy Code</button>
        </div>
        <pre><code class="language-${lang}">${rawCode}</code></pre>
      </div>
    `;
  });

  parsed = parsed.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
  parsed = parsed.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  parsed = parsed.replace(/\*(.+?)\*/g, '<em>$1</em>');
  parsed = parsed.replace(/^>\s*(.+)$/gm, '<blockquote class="chat-quote">$1</blockquote>');
  parsed = parsed.replace(/\n/g, '<br>');

  return parsed;
}

function debounce(fn, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn.apply(this, args), wait);
  };
}

// ==========================================
// 11. INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  initNavigation();
  initAIChat();
  initModeration();
  initConfigForms();

  fetchStatus();
  setInterval(fetchStatus, 15000);
  setInterval(tickUptime, 1000);
});
