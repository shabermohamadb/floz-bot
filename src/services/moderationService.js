/**
 * FLOZ // MODERATION SERVICE
 * Central coordinator for all moderation actions, warnings, channel controls, and watchdog
 */

const { warningsRepo, muteRepo } = require('../database/db');
const logService = require('./logService');
const logger = require('../utils/logger');
const { PermissionFlagsBits } = require('discord.js');

const moderationService = {
  /**
   * Warn a member
   */
  async warnMember(guild, targetUser, moderator, reason) {
    const warning = warningsRepo.add(
      guild.id,
      targetUser.id,
      targetUser.tag || targetUser.username,
      moderator.id,
      moderator.tag || moderator.username,
      reason
    );

    // Try sending DM to user
    try {
      if (targetUser.send) {
        await targetUser.send({
          content: `⚠️ **FLOZ // WARNING NOTICE**\nYou have received a formal warning in **${guild.name}**.\n• **Warning ID:** \`${warning.id}\`\n• **Reason:** ${reason}`
        }).catch(() => null);
      }
    } catch (_) {}

    // Dispatch moderation log
    await logService.logAction(guild, {
      action: 'Warn',
      target: targetUser,
      moderator,
      reason,
      warningId: warning.id
    });

    return warning;
  },

  /**
   * Get warnings for a member
   */
  getWarnings(guildId, userId) {
    return warningsRepo.getByUser(guildId, userId);
  },

  /**
   * Delete a warning by ID
   */
  deleteWarning(warningId) {
    return warningsRepo.delete(warningId);
  },

  /**
   * Temporarily mute / timeout a member
   */
  async muteMember(guild, targetMember, durationMs, durationText, moderator, reason = 'No reason provided') {
    const unmuteAt = Date.now() + durationMs;

    // Apply native Discord timeout if member is in guild
    if (targetMember && targetMember.timeout) {
      await targetMember.timeout(durationMs, `${moderator.tag || moderator.id}: ${reason}`);
    }

    // Record in active mutes DB
    muteRepo.addActiveMute(guild.id, targetMember.id, unmuteAt);

    // Log action
    await logService.logAction(guild, {
      action: 'Mute',
      target: targetMember.user || targetMember,
      moderator,
      reason,
      duration: durationText
    });

    return { unmuteAt, durationText };
  },

  /**
   * Unmute / remove timeout from member
   */
  async unmuteMember(guild, targetMember, moderator, reason = 'Mute lifted') {
    if (targetMember && targetMember.timeout) {
      await targetMember.timeout(null, `${moderator.tag || moderator.id}: ${reason}`);
    }

    muteRepo.removeActiveMute(guild.id, targetMember.id);

    await logService.logAction(guild, {
      action: 'Unmute',
      target: targetMember.user || targetMember,
      moderator,
      reason
    });

    return true;
  },

  /**
   * Kick a member
   */
  async kickMember(guild, targetMember, moderator, reason = 'No reason provided') {
    // Attempt DM before kicking
    try {
      await targetMember.send(`👢 You have been kicked from **${guild.name}** for: ${reason}`).catch(() => null);
    } catch (_) {}

    await targetMember.kick(`${moderator.tag || moderator.id}: ${reason}`);

    await logService.logAction(guild, {
      action: 'Kick',
      target: targetMember.user || targetMember,
      moderator,
      reason
    });

    return true;
  },

  /**
   * Ban a member
   */
  async banMember(guild, targetUser, moderator, reason = 'No reason provided', deleteMessageDays = 0) {
    // Attempt DM
    try {
      if (targetUser.send) {
        await targetUser.send(`🔨 You have been permanently banned from **${guild.name}** for: ${reason}`).catch(() => null);
      }
    } catch (_) {}

    await guild.members.ban(targetUser.id, {
      reason: `${moderator.tag || moderator.id}: ${reason}`,
      deleteMessageSeconds: deleteMessageDays * 24 * 60 * 60
    });

    await logService.logAction(guild, {
      action: 'Ban',
      target: targetUser,
      moderator,
      reason
    });

    return true;
  },

  /**
   * Unban a user
   */
  async unbanMember(guild, userId, moderator, reason = 'Unbanned') {
    const unbannedUser = await guild.members.unban(userId, `${moderator.tag || moderator.id}: ${reason}`);

    await logService.logAction(guild, {
      action: 'Unban',
      target: unbannedUser || userId,
      moderator,
      reason
    });

    return unbannedUser;
  },

  /**
   * Set channel slowmode
   */
  async setSlowmode(channel, seconds, moderator) {
    await channel.setRateLimitPerUser(seconds, `Slowmode set by ${moderator.tag || moderator.id}`);

    await logService.logAction(channel.guild, {
      action: 'Slowmode',
      target: channel.name,
      moderator,
      reason: seconds === 0 ? 'Disabled' : `${seconds}s cooldown`,
      duration: seconds === 0 ? 'Off' : `${seconds}s`
    });

    return seconds;
  },

  /**
   * Lock channel
   */
  async lockChannel(channel, moderator, reason = 'Channel lockdown initiated') {
    const everyoneRole = channel.guild.roles.everyone;
    await channel.permissionOverwrites.edit(everyoneRole, {
      SendMessages: false,
      SendMessagesInThreads: false,
      CreatePublicThreads: false,
      CreatePrivateThreads: false,
      AddReactions: false
    }, { reason: `Locked by ${moderator.tag || moderator.id}` });

    await logService.logAction(channel.guild, {
      action: 'Lock',
      target: `#${channel.name}`,
      moderator,
      reason
    });

    return true;
  },

  /**
   * Unlock channel
   */
  async unlockChannel(channel, moderator, reason = 'Channel lockdown lifted') {
    const everyoneRole = channel.guild.roles.everyone;
    await channel.permissionOverwrites.edit(everyoneRole, {
      SendMessages: null,
      SendMessagesInThreads: null,
      CreatePublicThreads: null,
      CreatePrivateThreads: null,
      AddReactions: null
    }, { reason: `Unlocked by ${moderator.tag || moderator.id}` });

    await logService.logAction(channel.guild, {
      action: 'Unlock',
      target: `#${channel.name}`,
      moderator,
      reason
    });

    return true;
  },

  /**
   * Bulk purge messages
   */
  async clearMessages(channel, amount, moderator) {
    if (amount < 1 || amount > 100) {
      throw new Error('Clear amount must be between 1 and 100.');
    }

    const messages = await channel.messages.fetch({ limit: amount });
    const now = Date.now();
    const twoWeeksAgo = now - 14 * 24 * 60 * 60 * 1000;
    
    // Filter messages older than 14 days due to Discord API restriction
    const validMessages = messages.filter(m => m.createdTimestamp > twoWeeksAgo);

    if (validMessages.size === 0) {
      throw new Error('No messages under 14 days old could be found to delete.');
    }

    const deleted = await channel.bulkDelete(validMessages, true);

    await logService.logAction(channel.guild, {
      action: 'Clear',
      target: `#${channel.name}`,
      moderator,
      reason: `Purged ${deleted.size} messages`,
      duration: `${deleted.size} messages`
    });

    return deleted.size;
  },

  /**
   * Change member nickname
   */
  async changeNickname(member, newNick, moderator, reason = 'Nickname update') {
    const oldNick = member.nickname || member.user.username;
    await member.setNickname(newNick, `${moderator.tag || moderator.id}: ${reason}`);

    await logService.logAction(member.guild, {
      action: 'Nick',
      target: member.user,
      moderator,
      reason: `Changed from "${oldNick}" to "${newNick || member.user.username}"`
    });

    return newNick;
  },

  /**
   * Background watchdog for active mutes
   */
  startMuteWatchdog(client) {
    if (!client) return;

    setInterval(async () => {
      try {
        const expired = muteRepo.getExpiredMutes();
        for (const mute of expired) {
          const guild = client.guilds.cache.get(mute.guild_id);
          if (guild) {
            const member = await guild.members.fetch(mute.user_id).catch(() => null);
            if (member && member.isCommunicationDisabled()) {
              await member.timeout(null, 'FLOZ Auto-Unmute Timer Expired').catch(() => null);
            }
          }
          muteRepo.removeActiveMute(mute.guild_id, mute.user_id);
        }
      } catch (err) {
        logger.error('Error in mute watchdog:', err);
      }
    }, 15000); // check every 15 seconds
  }
};

module.exports = moderationService;
