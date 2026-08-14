/**
 * FLOZ // CONFIGURATION SERVICE
 * Manages per-guild settings (log channels, rules channels, default language, muted roles)
 */

const { configRepo } = require('../database/db');

const configService = {
  getGuildConfig(guildId) {
    return configRepo.getConfig(guildId);
  },

  setLogChannel(guildId, channelId) {
    return configRepo.setConfig(guildId, 'log_channel_id', channelId);
  },

  setRulesChannel(guildId, channelId) {
    return configRepo.setConfig(guildId, 'rules_channel_id', channelId);
  },

  setMutedRole(guildId, roleId) {
    return configRepo.setConfig(guildId, 'muted_role_id', roleId);
  },

  setDefaultLanguage(guildId, lang) {
    return configRepo.setConfig(guildId, 'default_lang', lang);
  }
};

module.exports = configService;
