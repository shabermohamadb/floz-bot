/**
 * FLOZ // COMMAND: /ban
 * Permanently bans a member from the server
 */

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { checkMemberPermissions, checkRoleHierarchy } = require('../../utils/permissionChecker');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const moderationService = require('../../services/moderationService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a user permanently from the server')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption(option =>
      option.setName('user').setDescription('User to ban').setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason').setDescription('Reason for the ban').setRequired(false)
    )
    .addIntegerOption(option =>
      option
        .setName('delete_messages')
        .setDescription('Delete message history (days)')
        .setRequired(false)
        .addChoices(
          { name: "Don't delete any", value: 0 },
          { name: 'Previous 24 Hours', value: 1 },
          { name: 'Previous 7 Days', value: 7 }
        )
    ),

  category: 'moderation',
  usage: '/ban <user> [reason] [delete_messages]',
  requiredPermissions: [PermissionFlagsBits.BanMembers],

  async execute(interaction) {
    const permCheck = checkMemberPermissions(interaction, PermissionFlagsBits.BanMembers);
    if (!permCheck.allowed) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', "You don't have permission to ban members.")],
        ephemeral: true
      });
    }

    const targetUser = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') || 'No reason provided';
    const deleteDays = interaction.options.getInteger('delete_messages') || 0;

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (targetMember) {
      const botMember = interaction.guild.members.me;
      const hierarchy = checkRoleHierarchy(interaction.member, targetMember, botMember);
      if (!hierarchy.canModerate) {
        return interaction.reply({
          embeds: [createErrorEmbed('ACCESS DENIED', hierarchy.reason || 'This action cannot be performed on that user.')],
          ephemeral: true
        });
      }
    }

    try {
      await moderationService.banMember(interaction.guild, targetUser, interaction.user, reason, deleteDays);

      const embed = createSuccessEmbed('MEMBER BANNED', 'User has been permanently banned from the server.', [
        { name: '`USER`', value: `${targetUser.tag} (\`${targetUser.id}\`)`, inline: true },
        { name: '`ACTION`', value: '🔨 `BAN`', inline: true },
        { name: '`MODERATOR`', value: `<@${interaction.user.id}>`, inline: true },
        { name: '`REASON`', value: reason, inline: false }
      ]);

      return interaction.reply({ embeds: [embed] });
    } catch (err) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACTION FAILED', `Failed to ban user: ${err.message}`)],
        ephemeral: true
      });
    }
  }
};
