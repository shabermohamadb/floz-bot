/**
 * FLOZ // PERSISTENT DATABASE ENGINE
 * Robust, persistent JSON/File-backed database engine with atomic writes,
 * indexes, and complete schema support for warnings, logs, preferences, configs,
 * and welcome DMs.
 */

const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

// Ensure data directory exists
const dbDir = path.resolve(__dirname, '../../data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = process.env.DB_PATH || path.join(dbDir, 'floz_database.json');

class FlozDatabase {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = {
      warnings: [],
      moderation_logs: [],
      user_preferences: {},
      server_configs: {},
      welcome_configs: {},
      welcomed_members: [],
      active_mutes: [],
      ai_conversations: []
    };
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        this.data = {
          warnings: parsed.warnings || [],
          moderation_logs: parsed.moderation_logs || [],
          user_preferences: parsed.user_preferences || {},
          server_configs: parsed.server_configs || {},
          welcome_configs: parsed.welcome_configs || {},
          welcomed_members: parsed.welcomed_members || [],
          active_mutes: parsed.active_mutes || [],
          ai_conversations: parsed.ai_conversations || []
        };
        logger.info(`Loaded persistent database (${this.data.warnings.length} warnings, ${this.data.moderation_logs.length} logs, ${this.data.welcomed_members.length} welcomed members)`);
      } else {
        this.save();
        logger.info(`Initialized fresh database at ${this.filePath}`);
      }
    } catch (err) {
      logger.error('Failed to load database file, initializing in-memory fallback:', err);
    }
  }

  save() {
    try {
      const tempPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tempPath, this.filePath);
    } catch (err) {
      logger.error('Failed to save database file:', err);
    }
  }
}

const db = new FlozDatabase(dbPath);

function generateId(prefix = 'WARN') {
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  const time = Date.now().toString(36).toUpperCase().slice(-4);
  return `${prefix}-${time}-${rand}`;
}

const warningsRepo = {
  add(guildId, userId, userTag, moderatorId, moderatorTag, reason) {
    const id = generateId('WARN');
    const createdAt = new Date().toISOString();

    const record = {
      id,
      guild_id: guildId,
      user_id: userId,
      user_tag: userTag || userId,
      moderator_id: moderatorId,
      moderator_tag: moderatorTag || moderatorId,
      reason,
      created_at: createdAt
    };

    db.data.warnings.push(record);
    db.save();

    return record;
  },

  getByUser(guildId, userId) {
    return db.data.warnings
      .filter(w => (guildId === 'all' || !guildId || w.guild_id === guildId) && w.user_id === userId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },

  getAll(guildId = null) {
    if (!guildId || guildId === 'all') {
      return [...db.data.warnings].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }
    return db.data.warnings
      .filter(w => w.guild_id === guildId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },

  delete(warningId) {
    const initLen = db.data.warnings.length;
    db.data.warnings = db.data.warnings.filter(w => w.id !== warningId);
    const deleted = db.data.warnings.length < initLen;
    if (deleted) db.save();
    return deleted;
  },

  clearUserWarnings(guildId, userId) {
    const initLen = db.data.warnings.length;
    db.data.warnings = db.data.warnings.filter(
      w => !(w.guild_id === guildId && w.user_id === userId)
    );
    const count = initLen - db.data.warnings.length;
    if (count > 0) db.save();
    return count;
  }
};

const logsRepo = {
  add(guildId, action, target, moderator, duration = null, reason = 'No reason specified', warningId = null) {
    const id = generateId('LOG');
    const createdAt = new Date().toISOString();

    const logEntry = {
      id,
      guild_id: guildId || 'global',
      action,
      target,
      moderator,
      duration,
      reason,
      warning_id: warningId,
      timestamp: createdAt
    };

    db.data.moderation_logs.push(logEntry);
    if (db.data.moderation_logs.length > 5000) {
      db.data.moderation_logs = db.data.moderation_logs.slice(-5000);
    }
    db.save();

    return logEntry;
  },

  getRecent(guildId = 'all', limit = 50, filters = {}) {
    let list = db.data.moderation_logs;

    if (guildId && guildId !== 'all') {
      list = list.filter(l => l.guild_id === guildId);
    }

    if (filters.action && filters.action !== 'all') {
      list = list.filter(l => l.action.toLowerCase() === filters.action.toLowerCase());
    }

    if (filters.target) {
      const q = filters.target.toLowerCase();
      list = list.filter(l => l.target && l.target.toLowerCase().includes(q));
    }

    if (filters.moderator) {
      const q = filters.moderator.toLowerCase();
      list = list.filter(l => l.moderator && l.moderator.toLowerCase().includes(q));
    }

    return list
      .slice()
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit);
  }
};

const userPrefRepo = {
  getLanguage(userId) {
    return db.data.user_preferences[userId]?.language || 'en';
  },

  setLanguage(userId, lang) {
    const valid = ['en', 'thanglish', 'ta'];
    const chosen = valid.includes(lang) ? lang : 'en';
    const updatedAt = new Date().toISOString();

    db.data.user_preferences[userId] = {
      language: chosen,
      updated_at: updatedAt
    };
    db.save();
    return chosen;
  }
};

const configRepo = {
  getConfig(guildId) {
    return db.data.server_configs[guildId] || {
      guild_id: guildId,
      log_channel_id: null,
      rules_channel_id: null,
      muted_role_id: null,
      default_lang: 'en'
    };
  },

  setConfig(guildId, key, value) {
    const validKeys = ['log_channel_id', 'rules_channel_id', 'muted_role_id', 'default_lang'];
    if (!validKeys.includes(key)) {
      throw new Error(`Invalid config key: ${key}`);
    }

    const updatedAt = new Date().toISOString();
    const current = this.getConfig(guildId);
    current[key] = value;
    current.updated_at = updatedAt;

    db.data.server_configs[guildId] = current;
    db.save();
    return current;
  }
};

const welcomeConfigRepo = {
  getDefaults(guildId) {
    return {
      guild_id: guildId,
      enabled: true,
      custom_message: null,
      website_url: 'https://floz-official.floz-tech-official.workers.dev/',
      linkedin_url: 'https://www.linkedin.com/company/143191164/admin/dashboard/',
      instagram_url: 'https://www.instagram.com/floz.official?igsh=MXVsaGdtZHFyem43Nw%3D%3D',
      github_url: 'https://github.com/floz-tech',
      discord_url: 'https://discord.com/invite/xDNYCTH6x',
      links_enabled: {
        website: true,
        linkedin: true,
        instagram: true,
        github: true,
        discord: true
      },
      updated_at: new Date().toISOString()
    };
  },

  getConfig(guildId) {
    const current = db.data.welcome_configs[guildId];
    if (!current) {
      return this.getDefaults(guildId);
    }
    // Merge with defaults in case of new fields
    return {
      ...this.getDefaults(guildId),
      ...current,
      links_enabled: {
        ...this.getDefaults(guildId).links_enabled,
        ...(current.links_enabled || {})
      }
    };
  },

  updateConfig(guildId, updates) {
    const current = this.getConfig(guildId);
    const merged = {
      ...current,
      ...updates,
      updated_at: new Date().toISOString()
    };
    db.data.welcome_configs[guildId] = merged;
    db.save();
    return merged;
  },

  toggle(guildId, enabled) {
    return this.updateConfig(guildId, { enabled: Boolean(enabled) });
  }
};

const welcomedMembersRepo = {
  hasWelcomed(guildId, userId) {
    return db.data.welcomed_members.some(
      entry => entry.guild_id === guildId && entry.user_id === userId
    );
  },

  recordDelivered(guildId, userId) {
    if (this.hasWelcomed(guildId, userId)) return;

    db.data.welcomed_members.push({
      guild_id: guildId,
      user_id: userId,
      delivered_at: new Date().toISOString()
    });

    if (db.data.welcomed_members.length > 10000) {
      db.data.welcomed_members = db.data.welcomed_members.slice(-10000);
    }

    db.save();
  }
};

const muteRepo = {
  addActiveMute(guildId, userId, unmuteAtMs, roleId = null) {
    const createdAt = new Date().toISOString();
    db.data.active_mutes.push({
      guild_id: guildId,
      user_id: userId,
      unmute_at: unmuteAtMs,
      role_id: roleId,
      created_at: createdAt
    });
    db.save();
  },

  removeActiveMute(guildId, userId) {
    db.data.active_mutes = db.data.active_mutes.filter(
      m => !(m.guild_id === guildId && m.user_id === userId)
    );
    db.save();
  },

  getExpiredMutes() {
    const now = Date.now();
    return db.data.active_mutes.filter(m => m.unmute_at <= now);
  }
};

const aiConversationRepo = {
  addMessage(sessionId, userId, role, content) {
    const createdAt = new Date().toISOString();
    db.data.ai_conversations.push({
      session_id: sessionId,
      user_id: userId,
      role,
      content,
      created_at: createdAt
    });
    if (db.data.ai_conversations.length > 200) {
      db.data.ai_conversations = db.data.ai_conversations.slice(-200);
    }
    db.save();
  },

  getRecentContext(sessionId, limit = 8) {
    return db.data.ai_conversations
      .filter(c => c.session_id === sessionId)
      .slice(-limit)
      .map(c => ({ role: c.role, content: c.content }));
  },

  clearSession(sessionId) {
    db.data.ai_conversations = db.data.ai_conversations.filter(
      c => c.session_id !== sessionId
    );
    db.save();
  }
};

module.exports = {
  db,
  warningsRepo,
  logsRepo,
  userPrefRepo,
  configRepo,
  welcomeConfigRepo,
  welcomedMembersRepo,
  muteRepo,
  aiConversationRepo
};
