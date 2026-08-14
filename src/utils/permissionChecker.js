/**
 * FLOZ // PERMISSION & ROLE HIERARCHY ENGINE
 * Enforces Discord permissions and strict role hierarchy protection
 */

const { PermissionsBitField } = require('discord.js');
const { createErrorEmbed } = require('./embedBuilder');

/**
 * Checks if an interaction member has required Discord permissions
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {bigint | bigint[]} requiredPermissions
 * @returns {{ allowed: boolean, missing?: string[] }}
 */
function checkMemberPermissions(interaction, requiredPermissions) {
  if (!interaction.guild || !interaction.member) {
    return { allowed: false, error: 'Command must be used within a server.' };
  }

  // Guild owners and administrators always bypass
  if (interaction.guild.ownerId === interaction.user.id) {
    return { allowed: true };
  }

  const memberPermissions = interaction.member.permissions;
  if (memberPermissions.has(PermissionsBitField.Flags.Administrator)) {
    return { allowed: true };
  }

  const perms = Array.isArray(requiredPermissions) ? requiredPermissions : [requiredPermissions];
  const missing = perms.filter(p => !memberPermissions.has(p));

  if (missing.length > 0) {
    const missingNames = missing.map(p => {
      const entry = Object.entries(PermissionsBitField.Flags).find(([k, v]) => v === p);
      return entry ? entry[0] : 'Unknown Permission';
    });
    return { allowed: false, missing: missingNames };
  }

  return { allowed: true };
}

/**
 * Validates role hierarchy and target eligibility
 * Ensures moderators cannot moderate members with equal/higher roles,
 * and ensures the bot itself has the necessary hierarchy.
 * @param {import('discord.js').GuildMember} moderatorMember
 * @param {import('discord.js').GuildMember} targetMember
 * @param {import('discord.js').GuildMember} botMember
 * @returns {{ canModerate: boolean, reason?: string }}
 */
function checkRoleHierarchy(moderatorMember, targetMember, botMember) {
  // If target is not in the guild (e.g., raw user ID for unban)
  if (!targetMember) {
    return { canModerate: true };
  }

  // Cannot target bot itself
  if (targetMember.id === botMember.id) {
    return {
      canModerate: false,
      reason: 'I cannot perform moderation actions on myself.'
    };
  }

  // Cannot target server owner
  if (targetMember.guild.ownerId === targetMember.id) {
    return {
      canModerate: false,
      reason: 'You cannot perform moderation actions on the server owner.'
    };
  }

  // Cannot target yourself
  if (targetMember.id === moderatorMember.id) {
    return {
      canModerate: false,
      reason: 'You cannot perform moderation actions on yourself.'
    };
  }

  // Check moderator vs target hierarchy (unless moderator is owner)
  if (moderatorMember.guild.ownerId !== moderatorMember.id) {
    const modHighest = moderatorMember.roles.highest.position;
    const targetHighest = targetMember.roles.highest.position;

    if (modHighest <= targetHighest) {
      return {
        canModerate: false,
        reason: 'This action cannot be performed on that user due to role hierarchy.'
      };
    }
  }

  // Check bot vs target hierarchy
  const botHighest = botMember.roles.highest.position;
  const targetHighest = targetMember.roles.highest.position;

  if (botHighest <= targetHighest) {
    return {
      canModerate: false,
      reason: 'My role is not high enough in the server role hierarchy to manage this member.'
    };
  }

  return { canModerate: true };
}

module.exports = {
  checkMemberPermissions,
  checkRoleHierarchy
};
