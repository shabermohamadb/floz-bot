/**
 * FLOZ // PERSISTENT DATABASE ENGINE
 * Robust, persistent JSON/File-backed database engine with atomic writes,
 * indexes, and complete schema support for warnings, logs, preferences, and configs.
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
          active_mutes: parsed.active_mutes || [],
          ai_conversations: parsed.ai_conversations || []
        };
        logger.info(`Loaded persistent database (${this.data.warnings.length} warnings, ${this.data.moderation_logs.length} logs)`);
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

  getAll(guildId) {
    return db.data.warnings
      .filter(w => !guildId || guildId === 'all' || w.guild_id === guildId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },

  delete(id) {
    const idx = db.data.warnings.findIndex(w => w.id === id);
    if (idx !== -1) {
      const removed = db.data.warnings.splice(idx, 1)[0];
      db.save();
      return removed;
    }
    return null;
  }
};

const logsRepo = {
  add(data) {
    const {
      guildId,
      action,
      targetId,
      targetTag,
      moderatorId,
      moderatorTag,
      duration,
      reason,
      warningId
    } = data;
    const createdAt = new Date().toISOString();

    const log = {
      id: db.data.moderation_logs.length + 1,
      guild_id: guildId || 'system',
      action: action || 'MOD_ACTION',
      target_id: targetId || null,
      target_tag: targetTag || null,
      moderator_id: moderatorId || null,
      moderator_tag: moderatorTag || null,
      duration: duration || null,
      reason: reason || null,
      warning_id: warningId || null,
      created_at: createdAt
    };

    db.data.moderation_logs.push(log);
    // Keep last 1000 logs
    if (db.data.moderation_logs.length > 1000) {
      db.data.moderation_logs = db.data.moderation_logs.slice(-1000);
    }
    db.save();

    return log;
  },

  getRecent(guildId, limit = 50, filters = {}) {
    return db.data.moderation_logs
      .filter(l => {
        if (guildId && guildId !== 'all' && l.guild_id !== guildId) return false;
        if (filters.action && filters.action !== 'all' && !l.action.toLowerCase().includes(filters.action.toLowerCase())) return false;
        if (filters.target && !(l.target_tag?.toLowerCase().includes(filters.target.toLowerCase()) || l.target_id === filters.target)) return false;
        if (filters.moderator && !(l.moderator_tag?.toLowerCase().includes(filters.moderator.toLowerCase()) || l.moderator_id === filters.moderator)) return false;
        return true;
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, limit);
  }
};

const userPrefRepo = {
  getLanguage(userId) {
    if (!userId) return 'en';
    return db.data.user_preferences[userId]?.language || 'en';
  },

  setLanguage(userId, language) {
    const lang = (language === 'thanglish' || language === 'ta') ? 'thanglish' : 'en';
    const updatedAt = new Date().toISOString();
    db.data.user_preferences[userId] = { language: lang, updated_at: updatedAt };
    db.save();
    return lang;
  }
};

const configRepo = {
  getConfig(guildId) {
    if (!guildId) return { default_lang: 'en' };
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
  muteRepo,
  aiConversationRepo
};
