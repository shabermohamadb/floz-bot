/**
 * FLOZ // COMMAND: /unban
 * Unbans a user by their user ID
 */

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { checkMemberPermissions } = require('../../utils/permissionChecker');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const moderationService = require('../../services/moderationService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unban a user from the server using their user ID')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addStringOption(option =>
      option.setName('user_id').setDescription('The Discord User ID to unban').setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason').setDescription('Reason for unbanning').setRequired(false)
    ),

  category: 'moderation',
  usage: '/unban <user_id> [reason]',
  requiredPermissions: [PermissionFlagsBits.BanMembers],

  async execute(interaction) {
    const permCheck = checkMemberPermissions(interaction, PermissionFlagsBits.BanMembers);
    if (!permCheck.allowed) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', "You don't have permission to unban members.")],
        ephemeral: true
      });
    }

    const userId = interaction.options.getString('user_id').trim();
    const reason = interaction.options.getString('reason') || 'Unbanned by moderator';

    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.reply({
        embeds: [createErrorEmbed('INVALID USER ID', 'Please provide a valid 17-20 digit Discord User ID.')],
        ephemeral: true
      });
    }

    try {
      const unbannedUser = await moderationService.unbanMember(interaction.guild, userId, interaction.user, reason);

      const embed = createSuccessEmbed('USER UNBANNED', 'User ban has been revoked successfully.', [
        { name: '`USER`', value: unbannedUser?.tag ? `${unbannedUser.tag} (\`${userId}\`)` : `\`${userId}\``, inline: true },
        { name: '`STATUS`', value: '🟢 `UNBANNED`', inline: true },
        { name: '`MODERATOR`', value: `<@${interaction.user.id}>`, inline: true },
        { name: '`REASON`', value: reason, inline: false }
      ]);

      return interaction.reply({ embeds: [embed] });
    } catch (err) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACTION FAILED', `Could not unban user: ${err.message}. Ensure the user is currently banned.`)],
        ephemeral: true
      });
    }
  }
};
