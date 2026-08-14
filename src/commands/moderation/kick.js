/**
 * FLOZ // COMMAND: /kick
 * Kicks a member from the server
 */

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { checkMemberPermissions, checkRoleHierarchy } = require('../../utils/permissionChecker');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const moderationService = require('../../services/moderationService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a member from the server')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption(option =>
      option.setName('user').setDescription('Member to kick').setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason').setDescription('Reason for kicking').setRequired(false)
    ),

  category: 'moderation',
  usage: '/kick <user> [reason]',
  requiredPermissions: [PermissionFlagsBits.KickMembers],

  async execute(interaction) {
    const permCheck = checkMemberPermissions(interaction, PermissionFlagsBits.KickMembers);
    if (!permCheck.allowed) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', "You don't have permission to kick members.")],
        ephemeral: true
      });
    }

    const targetUser = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') || 'No reason provided';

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
      await moderationService.kickMember(interaction.guild, targetMember, interaction.user, reason);

      const embed = createSuccessEmbed('MEMBER KICKED', 'User has been removed from the server.', [
        { name: '`USER`', value: `${targetUser.tag} (\`${targetUser.id}\`)`, inline: true },
        { name: '`ACTION`', value: '👢 `KICK`', inline: true },
        { name: '`MODERATOR`', value: `<@${interaction.user.id}>`, inline: true },
        { name: '`REASON`', value: reason, inline: false }
      ]);

      return interaction.reply({ embeds: [embed] });
    } catch (err) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACTION FAILED', `Failed to kick member: ${err.message}`)],
        ephemeral: true
      });
    }
  }
};
