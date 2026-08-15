/**
 * FLOZ // COMMAND CENTER CLIENT ENGINE
 * Handles client-side reactivity, Admin Authentication, Welcome DM configuration,
 * AI Chat pipeline, Moderation Console, Audit Log filtering, and Discord Simulator.
 */

// Application State
const state = {
  activeTab: 'overview',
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
  headerAiStatus: document.getElementById('header-ai-status'),
  headerPing: document.getElementById('header-ping'),
  headerUptime: document.getElementById('header-uptime'),
  botConnectionBadge: document.getElementById('bot-connection-badge'),
  adminAuthWidget: document.getElementById('admin-auth-widget'),
  btnOpenLogin: document.getElementById('btn-open-login'),
  configLockBadge: document.getElementById('config-lock-badge'),

  // Auth Modal
  loginModal: document.getElementById('login-modal'),
  adminLoginForm: document.getElementById('admin-login-form'),
  adminPasswordInput: document.getElementById('admin-password-input'),
  btnTogglePwd: document.getElementById('btn-toggle-pwd'),
  loginErrorMsg: document.getElementById('login-error-msg'),
  btnCloseLogin: document.getElementById('btn-close-login'),

  // Overview Stats
  statMembers: document.getElementById('stat-members'),
  statOnlineMembers: document.getElementById('stat-online-members'),
  statLogsCount: document.getElementById('stat-logs-count'),
  statWarningsCount: document.getElementById('stat-warnings-count'),
  sidebarLogsCount: document.getElementById('sidebar-logs-count'),
  overviewMiniLogs: document.getElementById('overview-mini-logs'),
  btnRefreshStats: document.getElementById('btn-refresh-stats'),
  btnViewAllLogs: document.getElementById('btn-view-all-logs'),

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
  btnModViewWarnings: document.getElementById('btn-mod-view-warnings'),
  warningsTableBody: document.getElementById('warnings-table-body'),
  inspectorCountBadge: document.getElementById('inspector-count-badge'),

  // Audit Logs
  auditTableBody: document.getElementById('audit-table-body'),
  logFilterAction: document.getElementById('log-filter-action'),
  logSearchInput: document.getElementById('log-search-input'),
  btnRefreshLogs: document.getElementById('btn-refresh-logs'),

  // Server Config & Welcome DM
  adminBadgeIndicator: document.getElementById('admin-badge-indicator'),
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

  // Simulator
  simCommandSelect: document.getElementById('sim-command-select'),
  simParamsContainer: document.getElementById('sim-params-container'),
  btnRunSim: document.getElementById('btn-run-sim'),
  simOutputViewport: document.getElementById('sim-output-viewport'),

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
  // Check existing token
  verifyCurrentSession();

  // Open modal button
  elements.btnOpenLogin?.addEventListener('click', () => openLoginModal());

  // Close modal button
  elements.btnCloseLogin?.addEventListener('click', () => closeLoginModal());

  // Click outside to close
  elements.loginModal?.addEventListener('click', (e) => {
    if (e.target === elements.loginModal) closeLoginModal();
  });

  // Toggle show/hide password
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
        fetchConfig();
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

  if (elements.configLockBadge) {
    elements.configLockBadge.innerText = state.isAuthenticated ? 'UNLOCKED' : '🔒 AUTH';
    elements.configLockBadge.className = `nav-badge ${state.isAuthenticated ? 'neon' : ''}`;
  }

  if (elements.adminBadgeIndicator) {
    elements.adminBadgeIndicator.innerText = state.isAuthenticated ? '👑 ADMIN AUTHENTICATED' : '🔒 GUEST (READ ONLY)';
    elements.adminBadgeIndicator.className = `badge ${state.isAuthenticated ? 'badge-success' : 'badge-warning'}`;
  }
}

// ==========================================
// 3. TAB NAVIGATION MATRIX
// ==========================================
function initNavigation() {
  elements.navItems.forEach(item => {
    item.addEventListener('click', () => {
      const tabId = item.getAttribute('data-tab');
      switchTab(tabId);
    });
  });

  elements.btnViewAllLogs?.addEventListener('click', () => switchTab('audit-logs'));
}

function switchTab(tabId) {
  state.activeTab = tabId;

  elements.navItems.forEach(item => {
    item.classList.toggle('active', item.getAttribute('data-tab') === tabId);
  });

  elements.tabPanes.forEach(pane => {
    pane.classList.toggle('active', pane.id === `tab-${tabId}`);
  });

  if (tabId === 'audit-logs') fetchLogs();
  if (tabId === 'moderation') fetchWarnings();
  if (tabId === 'server-config') fetchConfig();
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
    if (elements.statMembers) elements.statMembers.innerText = data.stats.members.toLocaleString();
    if (elements.statOnlineMembers) elements.statOnlineMembers.innerText = data.stats.onlineMembers.toLocaleString();
    if (elements.statLogsCount) elements.statLogsCount.innerText = data.stats.logsCount;
    if (elements.statWarningsCount) elements.statWarningsCount.innerText = data.stats.warningsCount;
    if (elements.sidebarLogsCount) elements.sidebarLogsCount.innerText = data.stats.logsCount;

    if (elements.botConnectionBadge) {
      if (data.botConnected) {
        elements.botConnectionBadge.innerHTML = `<span class="sync-icon">⚡</span> <span class="sync-text">${data.botTag}</span>`;
      } else {
        elements.botConnectionBadge.innerHTML = `<span class="sync-icon">💻</span> <span class="sync-text">STANDALONE ENGINE</span>`;
      }
    }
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

if (elements.btnRefreshStats) {
  elements.btnRefreshStats.addEventListener('click', () => {
    fetchStatus();
    showToast('System telemetry refreshed.', 'success');
  });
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

    // Append User message bubble
    appendMessageBubble('user', prompt);
    elements.chatInput.value = '';
    elements.chatInput.style.height = 'auto';

    // Show Typing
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

  // Attach copy listeners to new code blocks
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
// 6. PROTECTED MODERATION CONSOLE & CONTROLS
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

  elements.btnModViewWarnings?.addEventListener('click', () => {
    fetchWarnings();
    document.getElementById('warning-inspector-card')?.scrollIntoView({ behavior: 'smooth' });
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
    renderOverviewMiniLogs(state.logs);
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

function renderOverviewMiniLogs(logs) {
  if (!elements.overviewMiniLogs) return;

  const recent = logs.slice(0, 5);
  if (recent.length === 0) {
    elements.overviewMiniLogs.innerHTML = `<div class="empty-state">No recent moderation events logged.</div>`;
    return;
  }

  elements.overviewMiniLogs.innerHTML = recent.map(l => `
    <div class="mini-log-item">
      <span class="badge ${getActionBadgeClass(l.action)}">${escapeHtml(l.action)}</span>
      <span class="mini-log-target">${escapeHtml(l.target)}</span>
      <span class="mini-log-time text-muted">${new Date(l.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
    </div>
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
      if (elements.welcomeUrlWebsite) elements.welcomeUrlWebsite.value = wc.website_url || '';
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
// 10. DISCORD SIMULATOR
// ==========================================
function initSimulator() {
  const updateParams = () => {
    const cmd = elements.simCommandSelect.value;
    let html = '';

    if (cmd === '/warn') {
      html = `
        <div class="form-group"><label class="form-label">USER</label><input type="text" id="sim-param-user" class="form-control" value="@alex_dev"></div>
        <div class="form-group"><label class="form-label">REASON</label><input type="text" id="sim-param-reason" class="form-control" value="Rule 02 (Self-promotion in general)"></div>
      `;
    } else if (cmd === '/mute') {
      html = `
        <div class="form-group"><label class="form-label">USER</label><input type="text" id="sim-param-user" class="form-control" value="@toxic_member"></div>
        <div class="form-group"><label class="form-label">DURATION</label><input type="text" id="sim-param-duration" class="form-control" value="10m"></div>
        <div class="form-group"><label class="form-label">REASON</label><input type="text" id="sim-param-reason" class="form-control" value="Repeated spamming"></div>
      `;
    } else if (cmd === '/slowmode') {
      html = `
        <div class="form-group"><label class="form-label">TIME</label><input type="text" id="sim-param-time" class="form-control" value="10s"></div>
      `;
    } else if (cmd === '/clear') {
      html = `
        <div class="form-group"><label class="form-label">AMOUNT</label><input type="number" id="sim-param-amount" class="form-control" value="20"></div>
      `;
    } else if (cmd === '/ai') {
      html = `
        <div class="form-group"><label class="form-label">PROMPT</label><input type="text" id="sim-param-prompt" class="form-control" value="Linux-la Java install panna mudila"></div>
      `;
    }

    elements.simParamsContainer.innerHTML = html;
  };

  elements.simCommandSelect?.addEventListener('change', updateParams);
  updateParams();

  elements.btnRunSim?.addEventListener('click', async () => {
    const cmd = elements.simCommandSelect.value;
    let embedHtml = '';

    if (cmd === '/help') {
      embedHtml = `
        <div class="sim-discord-embed" style="border-left:4px solid #00f0ff;">
          <div class="embed-title">⚡ FLOZ // COMMAND DASHBOARD</div>
          <div class="embed-desc">Modern digital command center & AI teammate for tech communities.</div>
          <div class="embed-fields">
            <div class="embed-field"><strong>🛡️ Server Control</strong><br><code>/lock</code>, <code>/unlock</code>, <code>/slowmode</code>, <code>/clear</code></div>
            <div class="embed-field"><strong>⚖️ Moderation</strong><br><code>/mute</code>, <code>/unmute</code>, <code>/warn</code>, <code>/warnings</code>, <code>/kick</code>, <code>/ban</code>, <code>/unban</code></div>
            <div class="embed-field"><strong>🧠 AI & Utility</strong><br><code>/ai &lt;prompt&gt;</code>, <code>/welcome-dm</code>, <code>/rules</code>, <code>/status</code></div>
          </div>
        </div>
      `;
    } else if (cmd === '/welcome-dm') {
      embedHtml = `
        <div class="sim-discord-embed" style="border-left:4px solid #00f0ff;">
          <div class="embed-title">⚡ WELCOME TO FLOZ</div>
          <div class="embed-desc">
            Hey @alex_dev! 👋 Welcome to the <strong>FLOZ community</strong>.<br><br>
            We're building, learning, creating and experimenting with technology together. 🚀<br><br>
            Stay connected with FLOZ below. Glad to have you here! 🔥<br><br>
            <strong>— FLOZ Team</strong>
          </div>
          <div style="display:flex;gap:6px;margin-top:14px;flex-wrap:wrap;">
            <span class="badge badge-cyan">🌐 Website</span>
            <span class="badge badge-cyan">💼 LinkedIn</span>
            <span class="badge badge-cyan">📸 Instagram</span>
            <span class="badge badge-cyan">💻 GitHub</span>
            <span class="badge badge-cyan">💬 Discord</span>
          </div>
        </div>
      `;
    } else if (cmd === '/rules') {
      embedHtml = `
        <div class="sim-discord-embed" style="border-left:4px solid #00f0ff;">
          <div class="embed-title">📜 FLOZ // SERVER GUIDELINES</div>
          <div class="embed-desc">
            <strong>01. Respect & Professionalism:</strong> Zero tolerance for hate speech or harassment.<br>
            <strong>02. No Spam or Promotion:</strong> Keep self-promotion in designated channels.<br>
            <strong>03. Code & Tech Discussions:</strong> Use code blocks with language syntax.
          </div>
        </div>
      `;
    } else if (cmd === '/status') {
      embedHtml = `
        <div class="sim-discord-embed" style="border-left:4px solid #10b981;">
          <div class="embed-title">⚡ FLOZ // SYSTEM TELEMETRY</div>
          <div class="embed-fields">
            <div class="embed-field"><strong>STATUS</strong><br>🟢 ● ONLINE</div>
            <div class="embed-field"><strong>AI ENGINE</strong><br>🧠 5-Key Pool Active</div>
            <div class="embed-field"><strong>WELCOME DM</strong><br>👋 Enabled</div>
          </div>
        </div>
      `;
    } else if (cmd === '/warn') {
      const user = document.getElementById('sim-param-user')?.value || '@user';
      const reason = document.getElementById('sim-param-reason')?.value || 'Violation';
      embedHtml = `
        <div class="sim-discord-embed" style="border-left:4px solid #f59e0b;">
          <div class="embed-title">⚠️ FLOZ // FORMAL WARNING ISSUED</div>
          <div class="embed-desc">Member <strong>${escapeHtml(user)}</strong> received a formal warning.</div>
          <div class="embed-fields">
            <div class="embed-field"><strong>WARNING ID</strong><br><code>WARN-SIM-001</code></div>
            <div class="embed-field"><strong>REASON</strong><br>${escapeHtml(reason)}</div>
          </div>
        </div>
      `;
    } else if (cmd === '/ai') {
      const prompt = document.getElementById('sim-param-prompt')?.value || 'Hi';
      embedHtml = `
        <div class="sim-discord-embed" style="border-left:4px solid #38bdf8;">
          <div class="embed-title">🧠 FLOZ AI</div>
          <div class="embed-desc">Package manager update pannitu install pannalaam bro:<br><code>sudo apt update && sudo apt install -y default-jdk</code><br><br>Output enna varudhu nu sollu, fix pannidalaam! 😄</div>
        </div>
      `;
    } else {
      embedHtml = `
        <div class="sim-discord-embed" style="border-left:4px solid #10b981;">
          <div class="embed-title">✓ FLOZ // COMMAND EXECUTED</div>
          <div class="embed-desc">Action completed successfully by administrator.</div>
        </div>
      `;
    }

    elements.simOutputViewport.innerHTML = `
      <div class="sim-msg-row">
        <div class="sim-user-avatar">🤖</div>
        <div class="sim-msg-body">
          <div class="sim-user-tag">FloZ X <span class="badge badge-cyan" style="font-size:9px;">BOT</span> <span class="text-muted" style="font-size:11px;">Today at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
          ${embedHtml}
        </div>
      </div>
    `;
  });
}

// ==========================================
// 11. UTILITIES & TOASTS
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

  // Fenced Code Blocks with copy button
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

  // Inline Code
  parsed = parsed.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');

  // Bold & Italics
  parsed = parsed.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  parsed = parsed.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Blockquotes
  parsed = parsed.replace(/^>\s*(.+)$/gm, '<blockquote class="chat-quote">$1</blockquote>');

  // Line breaks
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
// 12. INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  initNavigation();
  initAIChat();
  initModeration();
  initConfigForms();
  initSimulator();

  fetchStatus();
  fetchLogs();
  fetchWarnings();
  fetchConfig();

  setInterval(fetchStatus, 15000);
  setInterval(tickUptime, 1000);
});
