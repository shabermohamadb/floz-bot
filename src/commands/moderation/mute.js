/**
 * FLOZ // COMMAND: /mute
 * Temporarily timeouts/mutes a member with auto-expiration
 */

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { checkMemberPermissions, checkRoleHierarchy } = require('../../utils/permissionChecker');
const { parseMuteDuration } = require('../../utils/durationParser');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const moderationService = require('../../services/moderationService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Temporarily mute/timeout a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(option =>
      option.setName('user').setDescription('Member to mute').setRequired(true)
    )
    .addStringOption(option =>
      option
        .setName('duration')
        .setDescription('Duration of mute (10s, 10m, 1h, 1d, 7d)')
        .setRequired(true)
        .addChoices(
          { name: '10 Seconds', value: '10s' },
          { name: '10 Minutes', value: '10m' },
          { name: '1 Hour', value: '1h' },
          { name: '1 Day', value: '1d' },
          { name: '7 Days', value: '7d' }
        )
    )
    .addStringOption(option =>
      option.setName('reason').setDescription('Reason for the mute').setRequired(false)
    ),

  category: 'moderation',
  usage: '/mute <user> <10s|10m|1h|1d|7d> [reason]',
  requiredPermissions: [PermissionFlagsBits.ModerateMembers],

  async execute(interaction) {
    const permCheck = checkMemberPermissions(interaction, PermissionFlagsBits.ModerateMembers);
    if (!permCheck.allowed) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', "You don't have permission to moderate members.")],
        ephemeral: true
      });
    }

    const targetUser = interaction.options.getUser('user');
    const durationInput = interaction.options.getString('duration');
    const reason = interaction.options.getString('reason') || 'No reason provided';

    const parsed = parseMuteDuration(durationInput);
    if (!parsed.valid) {
      return interaction.reply({
        embeds: [createErrorEmbed('INVALID DURATION', parsed.error || 'Please provide a valid duration (e.g. 10s, 10m, 1h, 1d, 7d).')],
        ephemeral: true
      });
    }

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({
        embeds: [createErrorEmbed('USER NOT FOUND', "I couldn't find that member in this server.")],
        ephemeral: true
      });
    }

    const botMember = interaction.guild.members.me;
    const hierarchy = checkRoleHierarchy(interaction.member, targetMember, botMember);
    if (!hierarchy.canModerate) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', hierarchy.reason || 'This action cannot be performed on that user.')],
        ephemeral: true
      });
    }

    try {
      await moderationService.muteMember(
        interaction.guild,
        targetMember,
        parsed.ms,
        parsed.text,
        interaction.user,
        reason
      );

      const embed = createSuccessEmbed('MEMBER MUTED', 'User successfully muted.', [
        { name: '`USER`', value: `<@${targetUser.id}>`, inline: true },
        { name: '`DURATION`', value: `\`${parsed.text}\``, inline: true },
        { name: '`MODERATOR`', value: `<@${interaction.user.id}>`, inline: true },
        { name: '`REASON`', value: reason, inline: false }
      ]);

      return interaction.reply({ embeds: [embed] });
    } catch (err) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACTION FAILED', `Failed to mute member: ${err.message}`)],
        ephemeral: true
      });
    }
  }
};
