/**
 * FLOZ // COMMAND: /unmute
 * Removes timeout/mute from a member
 */

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { checkMemberPermissions, checkRoleHierarchy } = require('../../utils/permissionChecker');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const moderationService = require('../../services/moderationService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('Remove timeout/mute from a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(option =>
      option.setName('user').setDescription('Member to unmute').setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason').setDescription('Reason for unmuting').setRequired(false)
    ),

  category: 'moderation',
  usage: '/unmute <user> [reason]',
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
    const reason = interaction.options.getString('reason') || 'Mute lifted by moderator';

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
      await moderationService.unmuteMember(interaction.guild, targetMember, interaction.user, reason);

      const embed = createSuccessEmbed('MEMBER UNMUTED', 'User timeout has been successfully removed.', [
        { name: '`USER`', value: `<@${targetUser.id}>`, inline: true },
        { name: '`STATUS`', value: '🟢 `ACTIVE`', inline: true },
        { name: '`MODERATOR`', value: `<@${interaction.user.id}>`, inline: true },
        { name: '`REASON`', value: reason, inline: false }
      ]);

      return interaction.reply({ embeds: [embed] });
    } catch (err) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACTION FAILED', `Failed to unmute member: ${err.message}`)],
        ephemeral: true
      });
    }
  }
};
