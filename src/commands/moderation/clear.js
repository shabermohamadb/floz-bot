/**
 * FLOZ // COMMAND: /clear
 * Bulk delete messages with validation and permission checks
 */

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { checkMemberPermissions } = require('../../utils/permissionChecker');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const moderationService = require('../../services/moderationService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Bulk delete messages from the current channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption(option =>
      option
        .setName('amount')
        .setDescription('Number of messages to purge (1 - 100)')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100)
    ),

  category: 'moderation',
  usage: '/clear <1-100>',
  requiredPermissions: [PermissionFlagsBits.ManageMessages],

  async execute(interaction) {
    const permCheck = checkMemberPermissions(interaction, PermissionFlagsBits.ManageMessages);
    if (!permCheck.allowed) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', "You don't have permission to manage messages.")],
        ephemeral: true
      });
    }

    const amount = interaction.options.getInteger('amount');
    const channel = interaction.channel;

    if (!channel || !channel.isTextBased()) {
      return interaction.reply({
        embeds: [createErrorEmbed('INVALID CHANNEL', 'This command can only be used in text channels.')],
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const deletedCount = await moderationService.clearMessages(channel, amount, interaction.user);

      const embed = createSuccessEmbed('MESSAGES PURGED', `Successfully cleared **${deletedCount}** message${deletedCount === 1 ? '' : 's'}.`, [
        { name: '`CHANNEL`', value: `<#${channel.id}>`, inline: true },
        { name: '`PURGED COUNT`', value: `\`${deletedCount}\``, inline: true },
        { name: '`MODERATOR`', value: `<@${interaction.user.id}>`, inline: true }
      ]);

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      return interaction.editReply({
        embeds: [createErrorEmbed('ACTION FAILED', `Failed to clear messages: ${err.message}`)]
      });
    }
  }
};
