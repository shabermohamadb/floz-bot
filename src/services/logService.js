/**
 * FLOZ // MODERATION LOG SERVICE
 * Dispatches structured moderation logs to persistent DB and configured Discord channels
 */

const { logsRepo } = require('../database/db');
const { createModLogEmbed } = require('../utils/embedBuilder');
const configService = require('./configService');
const logger = require('../utils/logger');

const logService = {
  /**
   * Log a moderation event to the database and guild log channel
   * @param {import('discord.js').Guild | null} guild
   * @param {Object} data
   */
  async logAction(guild, data) {
    const {
      action,
      target,
      moderator,
      reason,
      duration,
      warningId
    } = data;

    const guildId = guild ? guild.id : 'system';
    const targetId = target?.id || target?.toString() || 'unknown';
    const targetTag = target?.tag || target?.user?.tag || target?.username || targetId;
    const moderatorId = moderator?.id || moderator?.toString() || 'system';
    const moderatorTag = moderator?.tag || moderator?.user?.tag || moderator?.username || moderatorId;

    // 1. Record persistently in database
    const savedLog = logsRepo.add({
      guildId,
      action,
      targetId,
      targetTag,
      moderatorId,
      moderatorTag,
      duration,
      reason,
      warningId
    });

    logger.mod(`${action.toUpperCase()} on ${targetTag} by ${moderatorTag} (${reason || 'No reason'})`);

    // 2. Dispatch to Discord guild log channel if guild is provided
    if (guild) {
      try {
        const config = configService.getGuildConfig(guild.id);
        if (config && config.log_channel_id) {
          const channel = guild.channels.cache.get(config.log_channel_id) ||
                          await guild.channels.fetch(config.log_channel_id).catch(() => null);

          if (channel && channel.isTextBased()) {
            const embed = createModLogEmbed({
              action,
              target: targetTag,
              moderator: moderatorTag,
              reason,
              duration,
              warningId,
              timestamp: new Date()
            });

            await channel.send({ embeds: [embed] }).catch(err => {
              logger.warn(`Failed to send mod log to channel ${config.log_channel_id}:`, err.message);
            });
          }
        }
      } catch (err) {
        logger.error('Error in logService channel dispatch:', err);
      }
    }

    return savedLog;
  }
};

module.exports = logService;
