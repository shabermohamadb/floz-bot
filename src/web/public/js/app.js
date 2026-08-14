/**
 * FLOZ // COMMAND CENTER CLIENT ENGINE
 * Handles client-side reactivity, AI Chat pipeline, Moderation Console,
 * Audit Log filtering, and Discord Simulator.
 */

// Application State
const state = {
  activeTab: 'overview',
  activeLang: 'en',
  sessionId: 'web_session_' + Math.random().toString(36).substring(2, 8),
  userId: 'web_user_' + Math.random().toString(36).substring(2, 6),
  uptimeSeconds: 0,
  logs: [],
  warnings: []
};

// DOM Elements Cache
const elements = {
  // Tabs
  navItems: document.querySelectorAll('.nav-item'),
  tabPanes: document.querySelectorAll('.tab-pane'),

  // Header stats
  headerAiStatus: document.getElementById('header-ai-status'),
  headerPing: document.getElementById('header-ping'),
  headerUptime: document.getElementById('header-uptime'),
  botConnectionBadge: document.getElementById('bot-connection-badge'),

  // Language Toggles
  pillEn: document.getElementById('pill-lang-en'),
  pillThanglish: document.getElementById('pill-lang-thanglish'),
  chatLangEn: document.getElementById('chat-lang-en'),
  chatLangThanglish: document.getElementById('chat-lang-thanglish'),
  chatActiveLangBadge: document.getElementById('chat-active-lang-badge'),
  chatLangIndicator: document.getElementById('chat-lang-indicator'),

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

  // Server Config
  formServerConfig: document.getElementById('form-server-config'),
  configLogChannel: document.getElementById('config-log-channel'),
  configRulesChannel: document.getElementById('config-rules-channel'),
  configDefaultLang: document.getElementById('config-default-lang'),
  rulesPreviewContainer: document.getElementById('rules-preview-container'),

  // Simulator
  simCommandSelect: document.getElementById('sim-command-select'),
  simParamsContainer: document.getElementById('sim-params-container'),
  btnRunSim: document.getElementById('btn-run-sim'),
  simOutputViewport: document.getElementById('sim-output-viewport'),

  // Toast
  toastContainer: document.getElementById('toast-container')
};

// ==========================================
// 1. INITIALIZATION & ROUTING
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initLanguage();
  initAIChat();
  initModeration();
  initAuditLogs();
  initServerConfig();
  initSimulator();

  // Polling telemetry
  fetchStatus();
  fetchLogs();
  fetchWarnings();
  fetchConfig();

  setInterval(tickUptime, 1000);
  setInterval(fetchStatus, 15000);
});

// Toast System
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerText = message;
  elements.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Tab Switching
function initTabs() {
  elements.navItems.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab');
      switchTab(target);
    });
  });

  if (elements.btnViewAllLogs) {
    elements.btnViewAllLogs.addEventListener('click', () => switchTab('audit-logs'));
  }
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
}

// ==========================================
// 2. SYSTEM STATUS & TELEMETRY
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
// 3. LANGUAGE SWITCHING ENGINE
// ==========================================
function initLanguage() {
  const switchLang = async (lang) => {
    state.activeLang = lang;
    const isThanglish = lang === 'thanglish';

    // Update Pills
    elements.pillEn?.classList.toggle('active', !isThanglish);
    elements.pillThanglish?.classList.toggle('active', isThanglish);
    elements.chatLangEn?.classList.toggle('active', !isThanglish);
    elements.chatLangThanglish?.classList.toggle('active', isThanglish);

    if (elements.chatActiveLangBadge) {
      elements.chatActiveLangBadge.innerText = isThanglish ? '🇮🇳 THANGLISH MODE' : '🇬🇧 ENGLISH MODE';
    }
    if (elements.chatLangIndicator) {
      elements.chatLangIndicator.innerText = isThanglish ? 'Active: Thanglish (Tamil + English)' : 'Active: English Mode';
    }

    try {
      await fetch('/api/ai/language', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: state.userId, lang })
      });
      showToast(`Language switched to ${isThanglish ? '🇮🇳 Thanglish' : '🇬🇧 English'}`);
    } catch (_) {}
  };

  elements.pillEn?.addEventListener('click', () => switchLang('en'));
  elements.pillThanglish?.addEventListener('click', () => switchLang('thanglish'));
  elements.chatLangEn?.addEventListener('click', () => switchLang('en'));
  elements.chatLangThanglish?.addEventListener('click', () => switchLang('thanglish'));
}

// ==========================================
// 4. FLOZ AI ASSISTANT CHAT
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
    }).catch(() => null);

    elements.chatViewport.innerHTML = `
      <div class="chat-bubble ai-message">
        <div class="bubble-avatar">🧠</div>
        <div class="bubble-content">
          <div class="bubble-meta">
            <span class="bubble-author">FLOZ AI</span>
            <span class="bubble-time">Just now</span>
          </div>
          <div class="bubble-text">
            Chat history cleared! 🧹 What would you like to work on now?
          </div>
        </div>
      </div>
    `;
    showToast('Conversation history reset.');
  });
}

function showTyping(show) {
  if (elements.typingIndicator) {
    elements.typingIndicator.classList.toggle('hidden', !show);
    if (show) scrollChatToBottom();
  }
}

function scrollChatToBottom() {
  if (elements.chatViewport) {
    elements.chatViewport.scrollTop = elements.chatViewport.scrollHeight;
  }
}

function formatMarkdown(text) {
  if (!text) return '';

  // 1. Code blocks with copy button
  let formatted = text.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
    const language = lang || 'code';
    const cleanCode = code.trim();
    const encoded = encodeURIComponent(cleanCode);

    return `
      <div class="code-block-container">
        <div class="code-header">
          <span>${language.toUpperCase()}</span>
          <button class="btn-copy-code" data-code="${encoded}">Copy Code</button>
        </div>
        <pre><code class="lang-${language}">${escapeHtml(cleanCode)}</code></pre>
      </div>
    `;
  });

  // 2. Inline code
  formatted = formatted.replace(/`([^`]+)`/g, '<code style="background: rgba(255,255,255,0.08); padding: 2px 6px; border-radius: 4px; font-family: var(--font-mono); color: #38bdf8;">$1</code>');

  // 3. Bold & Italic
  formatted = formatted.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  formatted = formatted.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  // 4. Line breaks
  formatted = formatted.replace(/\n/g, '<br>');

  return formatted;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function appendMessageBubble(role, rawContent) {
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
    btn.addEventListener('click', (e) => {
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
// 5. MODERATION CONSOLE & CONTROLS
// ==========================================
function initModeration() {
  const executeAction = async (action, data = {}) => {
    try {
      const res = await fetch('/api/moderation/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      showToast('Network error executing moderation action.', 'error');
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
    const reason = elements.modReason.value.trim() || 'Kicked from server';
    executeAction('kick', { target, reason });
  });

  elements.btnModBan?.addEventListener('click', () => {
    const target = elements.modTargetUser.value.trim();
    if (!target) return showToast('Please enter a target member.', 'error');
    const reason = elements.modReason.value.trim() || 'Permanently banned';
    executeAction('ban', { target, reason });
  });

  elements.btnModUnban?.addEventListener('click', () => {
    const target = elements.modTargetUser.value.trim();
    if (!target) return showToast('Please enter a User ID to unban.', 'error');
    executeAction('unban', { target, reason: 'Unbanned via console' });
  });

  elements.btnModViewWarnings?.addEventListener('click', () => {
    fetchWarnings();
    document.getElementById('warning-inspector-card')?.scrollIntoView({ behavior: 'smooth' });
  });
}

// Fetch & Render Warnings
async function fetchWarnings() {
  try {
    const res = await fetch('/api/warnings');
    const data = await res.json();
    if (!data.success) return;

    state.warnings = data.warnings || [];
    if (elements.inspectorCountBadge) {
      elements.inspectorCountBadge.innerText = `${state.warnings.length} Records`;
    }

    if (!elements.warningsTableBody) return;

    if (state.warnings.length === 0) {
      elements.warningsTableBody.innerHTML = `
        <tr><td colspan="6" class="text-center text-muted" style="padding: 24px;">No active warnings in database.</td></tr>
      `;
      return;
    }

    elements.warningsTableBody.innerHTML = state.warnings.map(w => {
      const dateStr = new Date(w.created_at).toLocaleString();
      return `
        <tr>
          <td><code style="color: #f59e0b;">${w.id}</code></td>
          <td><strong>${escapeHtml(w.user_tag || w.user_id)}</strong></td>
          <td>${escapeHtml(w.reason)}</td>
          <td>${escapeHtml(w.moderator_tag || w.moderator_id)}</td>
          <td><small>${dateStr}</small></td>
          <td>
            <button class="btn btn-danger btn-sm" onclick="deleteWarningRecord('${w.id}')">Pardon / Delete</button>
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.error('Warnings fetch error:', err);
  }
}

window.deleteWarningRecord = async function(warningId) {
  try {
    const res = await fetch(`/api/warnings/${warningId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast(`Warning ${warningId} pardoned.`, 'success');
      fetchWarnings();
      fetchStatus();
    }
  } catch (err) {
    showToast('Failed to delete warning record.', 'error');
  }
};

// ==========================================
// 6. AUDIT & MODERATION LOGS
// ==========================================
function initAuditLogs() {
  elements.logFilterAction?.addEventListener('change', fetchLogs);
  elements.logSearchInput?.addEventListener('input', debounce(fetchLogs, 300));
  elements.btnRefreshLogs?.addEventListener('click', () => {
    fetchLogs();
    showToast('Audit logs refreshed.', 'success');
  });
}

function debounce(func, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

async function fetchLogs() {
  try {
    const action = elements.logFilterAction ? elements.logFilterAction.value : 'all';
    const query = elements.logSearchInput ? elements.logSearchInput.value.trim() : '';

    let url = `/api/logs?limit=100`;
    if (action && action !== 'all') url += `&action=${encodeURIComponent(action)}`;
    if (query) url += `&target=${encodeURIComponent(query)}`;

    const res = await fetch(url);
    const data = await res.json();
    if (!data.success) return;

    state.logs = data.logs || [];

    // Render Overview Mini-logs
    if (elements.overviewMiniLogs) {
      if (state.logs.length === 0) {
        elements.overviewMiniLogs.innerHTML = `<div class="empty-state">No recent moderation events logged.</div>`;
      } else {
        elements.overviewMiniLogs.innerHTML = state.logs.slice(0, 5).map(l => {
          const time = new Date(l.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          return `
            <div class="mini-log-item">
              <div>
                <strong style="color: #00f0ff;">[${l.action.toUpperCase()}]</strong>
                <span>${escapeHtml(l.target_tag || l.target_id || 'Channel')}</span>
              </div>
              <span class="text-muted" style="font-size: 11px;">${time}</span>
            </div>
          `;
        }).join('');
      }
    }

    // Render Full Table
    if (!elements.auditTableBody) return;

    if (state.logs.length === 0) {
      elements.auditTableBody.innerHTML = `
        <tr><td colspan="6" class="text-center text-muted" style="padding: 24px;">No matching log events found.</td></tr>
      `;
      return;
    }

    elements.auditTableBody.innerHTML = state.logs.map(l => {
      const timeStr = new Date(l.created_at).toLocaleString();
      const isPunish = ['Ban', 'Kick', 'Mute', 'Warn'].includes(l.action);
      const actionBadge = `<span class="badge ${isPunish ? 'badge-warning' : 'badge-cyan'}">${l.action.toUpperCase()}</span>`;

      return `
        <tr>
          <td><small>${timeStr}</small></td>
          <td>${actionBadge}</td>
          <td><strong>${escapeHtml(l.target_tag || l.target_id || 'N/A')}</strong></td>
          <td>${escapeHtml(l.moderator_tag || l.moderator_id || 'System')}</td>
          <td><code>${l.duration || '-'}</code></td>
          <td>${escapeHtml(l.reason || 'No details provided')}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.error('Audit logs fetch error:', err);
  }
}

// ==========================================
// 7. SERVER CONFIGURATION & RULES
// ==========================================
function initServerConfig() {
  elements.formServerConfig?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const logChannel = elements.configLogChannel.value.trim();
    const rulesChannel = elements.configRulesChannel.value.trim();
    const defaultLang = elements.configDefaultLang.value;

    try {
      if (logChannel) await saveConfigKey('log_channel_id', logChannel);
      if (rulesChannel) await saveConfigKey('rules_channel_id', rulesChannel);
      if (defaultLang) await saveConfigKey('default_lang', defaultLang);

      showToast('Server settings updated persistently.', 'success');
      fetchConfig();
    } catch (err) {
      showToast('Failed to update server configuration.', 'error');
    }
  });
}

async function saveConfigKey(key, value) {
  return fetch('/api/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value })
  });
}

async function fetchConfig() {
  try {
    const res = await fetch('/api/config');
    const data = await res.json();
    if (!data.success) return;

    if (elements.configLogChannel && data.config.log_channel_id) {
      elements.configLogChannel.value = data.config.log_channel_id;
    }
    if (elements.configRulesChannel && data.config.rules_channel_id) {
      elements.configRulesChannel.value = data.config.rules_channel_id;
    }
    if (elements.configDefaultLang && data.config.default_lang) {
      elements.configDefaultLang.value = data.config.default_lang;
    }

    // Render Rules Preview
    if (elements.rulesPreviewContainer && data.rules) {
      elements.rulesPreviewContainer.innerHTML = `
        <h4 style="color: #00f0ff; margin-bottom: 8px;">${data.rules.title}</h4>
        <p style="font-size: 12px; color: #94a3b8; margin-bottom: 14px;">${data.rules.description}</p>
        <div style="display: flex; flex-direction: column; gap: 10px;">
          ${data.rules.rules.map(r => `
            <div style="background: rgba(0,0,0,0.3); padding: 10px; border-radius: 6px; border-left: 3px solid #00f0ff;">
              <strong style="font-size: 12px; color: #fff;">${r.number} // ${r.title.toUpperCase()}</strong>
              <p style="font-size: 11px; color: #94a3b8; margin-top: 2px;">${r.description}</p>
            </div>
          `).join('')}
        </div>
      `;
    }
  } catch (err) {
    console.error('Config fetch error:', err);
  }
}

// ==========================================
// 8. DISCORD COMMAND SIMULATOR
// ==========================================
function initSimulator() {
  const updateParams = () => {
    const cmd = elements.simCommandSelect.value;
    let html = '';

    if (cmd === '/warn' || cmd === '/mute' || cmd === '/kick' || cmd === '/ban') {
      html += `
        <div class="form-group">
          <label class="form-label">USER</label>
          <input type="text" id="sim-param-user" class="form-control" value="@alex_developer">
        </div>
      `;
    }

    if (cmd === '/mute') {
      html += `
        <div class="form-group">
          <label class="form-label">DURATION</label>
          <select id="sim-param-duration" class="form-control">
            <option value="10s">10 Seconds</option>
            <option value="10m">10 Minutes</option>
            <option value="1h">1 Hour</option>
            <option value="1d">1 Day</option>
            <option value="7d">7 Days</option>
          </select>
        </div>
      `;
    }

    if (cmd === '/warn' || cmd === '/mute' || cmd === '/kick' || cmd === '/ban') {
      html += `
        <div class="form-group">
          <label class="form-label">REASON</label>
          <input type="text" id="sim-param-reason" class="form-control" value="Spamming duplicate links in #dev-lounge">
        </div>
      `;
    }

    if (cmd === '/slowmode') {
      html += `
        <div class="form-group">
          <label class="form-label">TIME</label>
          <select id="sim-param-slowmode" class="form-control">
            <option value="5s">5s</option>
            <option value="10s">10s</option>
            <option value="30s">30s</option>
            <option value="1m">1m</option>
            <option value="5m">5m</option>
            <option value="off">off</option>
          </select>
        </div>
      `;
    }

    if (cmd === '/clear') {
      html += `
        <div class="form-group">
          <label class="form-label">AMOUNT</label>
          <input type="number" id="sim-param-amount" class="form-control" value="20" min="1" max="100">
        </div>
      `;
    }

    if (cmd === '/ai') {
      html += `
        <div class="form-group">
          <label class="form-label">PROMPT</label>
          <input type="text" id="sim-param-prompt" class="form-control" value="Linux-la Java install panna mudila">
        </div>
      `;
    }

    if (cmd === '/language') {
      html += `
        <div class="form-group">
          <label class="form-label">MODE</label>
          <select id="sim-param-lang" class="form-control">
            <option value="en">🇬🇧 English</option>
            <option value="thanglish">🇮🇳 Thanglish</option>
          </select>
        </div>
      `;
    }

    elements.simParamsContainer.innerHTML = html;
  };

  elements.simCommandSelect?.addEventListener('change', updateParams);
  updateParams();

  elements.btnRunSim?.addEventListener('click', async () => {
    const cmd = elements.simCommandSelect.value;
    renderSimulatedOutput(cmd);
  });
}

async function renderSimulatedOutput(cmd) {
  const container = elements.simOutputViewport;
  if (!container) return;

  const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (cmd === '/help') {
    container.innerHTML = `
      <div class="discord-embed">
        <div class="discord-embed-title">FLOZ // COMMAND DASHBOARD</div>
        <div class="discord-embed-desc">> Welcome to **FLOZ // CORE**. Select a category below or explore the full command matrix.<br>> Prefix: <code>/</code> (Slash Commands) • System Status: <code>● ONLINE</code></div>
        <div class="discord-fields-grid">
          <div><div class="discord-field-name">🛡️ MODERATION</div><div class="discord-field-val"><code>/lock</code> <code>/unlock</code> <code>/slowmode</code> <code>/clear</code> <code>/mute</code> <code>/unmute</code> <code>/kick</code> <code>/ban</code> <code>/unban</code> <code>/warn</code> <code>/warnings</code></div></div>
          <div><div class="discord-field-name">👤 MEMBER</div><div class="discord-field-val"><code>/nick</code></div></div>
          <div><div class="discord-field-name">ℹ️ INFO</div><div class="discord-field-val"><code>/rules</code> <code>/help</code> <code>/status</code></div></div>
          <div><div class="discord-field-name">🧠 FLOZ AI</div><div class="discord-field-val"><code>/ai</code> <code>/language</code> <code>/config</code></div></div>
        </div>
        <div class="discord-embed-footer">FLOZ // CORE • DIGITAL COMMAND CENTER • Today at ${nowTime}</div>
      </div>
    `;
    return;
  }

  if (cmd === '/rules') {
    container.innerHTML = `
      <div class="discord-embed">
        <div class="discord-embed-title">FLOZ // SERVER GUIDELINES & PROTOCOLS</div>
        <div class="discord-embed-desc">> Welcome to the **FLOZ Digital Ecosystem**. All members are required to abide by these protocols.</div>
        <div style="margin-top: 8px; display: flex; flex-direction: column; gap: 6px;">
          <div><strong style="color: #00f0ff;">01 // MUTUAL RESPECT</strong><br><small style="color: #94a3b8;">Harassment, sexism, racism, or toxicity will result in instant disciplinary action.</small></div>
          <div><strong style="color: #00f0ff;">02 // HIGH-SIGNAL DISCUSSIONS</strong><br><small style="color: #94a3b8;">Keep conversations relevant to respective channels.</small></div>
          <div><strong style="color: #00f0ff;">03 // NO SPAMMING & PROMOTION</strong><br><small style="color: #94a3b8;">Unsolicited DMs, referral links, and spamming are strictly forbidden.</small></div>
        </div>
        <div class="discord-embed-footer">FLOZ // CORE SECURITY PROTOCOL • Today at ${nowTime}</div>
      </div>
    `;
    return;
  }

  if (cmd === '/status') {
    container.innerHTML = `
      <div class="discord-embed">
        <div class="discord-embed-title">FLOZ // SYSTEM TELEMETRY</div>
        <div class="discord-embed-desc">> **FLOZ // CORE** is operating at nominal performance. All background workers active.</div>
        <div class="discord-fields-grid">
          <div><div class="discord-field-name">SYSTEM STATUS</div><div class="discord-field-val">🟢 <code>● ONLINE</code></div></div>
          <div><div class="discord-field-name">FLOZ AI</div><div class="discord-field-val">🧠 <code>◉ ACTIVE</code></div></div>
          <div><div class="discord-field-name">LATENCY</div><div class="discord-field-val">⚡ <code>4ms</code></div></div>
          <div><div class="discord-field-name">MEMORY</div><div class="discord-field-val">💾 <code>42 MB</code></div></div>
          <div><div class="discord-field-name">UPTIME</div><div class="discord-field-val">⏱️ <code>14h 22m</code></div></div>
          <div><div class="discord-field-name">VERSION</div><div class="discord-field-val">🚀 <code>v2.4.0-CORE</code></div></div>
        </div>
        <div class="discord-embed-footer">FLOZ // CORE • DIGITAL COMMAND CENTER • Today at ${nowTime}</div>
      </div>
    `;
    return;
  }

  if (cmd === '/mute') {
    const user = document.getElementById('sim-param-user')?.value || '@user';
    const dur = document.getElementById('sim-param-duration')?.value || '10m';
    const reason = document.getElementById('sim-param-reason')?.value || 'Spamming';

    container.innerHTML = `
      <div class="discord-embed">
        <div class="discord-embed-title">FLOZ // MEMBER MUTED</div>
        <div class="discord-embed-desc">> User successfully muted.</div>
        <div class="discord-fields-grid">
          <div><div class="discord-field-name">USER</div><div class="discord-field-val">${user}</div></div>
          <div><div class="discord-field-name">DURATION</div><div class="discord-field-val"><code>${dur}</code></div></div>
          <div><div class="discord-field-name">MODERATOR</div><div class="discord-field-val">@Admin</div></div>
          <div><div class="discord-field-name">REASON</div><div class="discord-field-val">${reason}</div></div>
        </div>
        <div class="discord-embed-footer">FLOZ // CORE • DIGITAL COMMAND CENTER • Today at ${nowTime}</div>
      </div>
    `;
    return;
  }

  if (cmd === '/warn') {
    const user = document.getElementById('sim-param-user')?.value || '@user';
    const reason = document.getElementById('sim-param-reason')?.value || 'Rule violation';

    container.innerHTML = `
      <div class="discord-embed warn">
        <div class="discord-embed-title">FLOZ // WARNING ISSUED</div>
        <div class="discord-embed-desc">> Formal warning registered for ${user}.</div>
        <div class="discord-fields-grid">
          <div><div class="discord-field-name">USER</div><div class="discord-field-val">${user}</div></div>
          <div><div class="discord-field-name">WARNING ID</div><div class="discord-field-val"><code>WARN-9F2A-01</code></div></div>
          <div><div class="discord-field-name">TOTAL WARNINGS</div><div class="discord-field-val"><code>1</code></div></div>
          <div><div class="discord-field-name">MODERATOR</div><div class="discord-field-val">@Admin</div></div>
          <div><div class="discord-field-name">REASON</div><div class="discord-field-val">${reason}</div></div>
        </div>
        <div class="discord-embed-footer">FLOZ // CORE • DIGITAL COMMAND CENTER • Today at ${nowTime}</div>
      </div>
    `;
    return;
  }

  if (cmd === '/lock') {
    container.innerHTML = `
      <div class="discord-embed">
        <div class="discord-embed-title">FLOZ // CHANNEL LOCKED</div>
        <div class="discord-embed-desc">> **#general** has been locked. Normal members cannot send messages.</div>
        <div class="discord-fields-grid">
          <div><div class="discord-field-name">CHANNEL</div><div class="discord-field-val">#general</div></div>
          <div><div class="discord-field-name">STATUS</div><div class="discord-field-val">🔒 <code>LOCKED</code></div></div>
          <div><div class="discord-field-name">MODERATOR</div><div class="discord-field-val">@Admin</div></div>
        </div>
        <div class="discord-embed-footer">FLOZ // CORE • DIGITAL COMMAND CENTER • Today at ${nowTime}</div>
      </div>
    `;
    return;
  }

  if (cmd === '/ai') {
    const prompt = document.getElementById('sim-param-prompt')?.value || 'Linux-la Java install panna mudila';
    const isThanglish = prompt.toLowerCase().includes('la') || prompt.toLowerCase().includes('mudila') || prompt.toLowerCase().includes('panna');

    let reply = isThanglish
      ? `No worries 😄 First Java install aagirukka nu check pannalaam. Terminal-la \`java --version\` run pannunga. Output enna varudhu nu anuppunga, next step guide panren!`
      : `Let's troubleshoot this! First run \`java --version\` to check existing JDK runtimes, or install OpenJDK 17 via: \`sudo apt install -y openjdk-17-jdk\`.`;

    container.innerHTML = `
      <div class="discord-embed">
        <div class="discord-embed-title">● FLOZ AI — ONLINE [${isThanglish ? '🇮🇳 THANGLISH' : '🇬🇧 ENGLISH'}]</div>
        <div class="discord-embed-desc">${reply}</div>
        <div class="discord-embed-footer">FLOZ AI • ${isThanglish ? 'Conversational Tamil + English' : 'Intelligent Community Assistant'} • Today at ${nowTime}</div>
      </div>
    `;
    return;
  }

  // Generic simulated response
  container.innerHTML = `
    <div class="discord-embed">
      <div class="discord-embed-title">FLOZ // ${cmd.replace('/', '').toUpperCase()} EXECUTED</div>
      <div class="discord-embed-desc">> Command executed successfully with role hierarchy verification.</div>
      <div class="discord-embed-footer">FLOZ // CORE • DIGITAL COMMAND CENTER • Today at ${nowTime}</div>
    </div>
  `;
}
