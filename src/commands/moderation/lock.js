/**
 * FLOZ // COMMAND: /lock
 * Locks the current channel for normal members
 */

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { checkMemberPermissions } = require('../../utils/permissionChecker');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const moderationService = require('../../services/moderationService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Lock the current channel to prevent normal members from sending messages')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  category: 'moderation',
  usage: '/lock',
  requiredPermissions: [PermissionFlagsBits.ManageChannels],

  async execute(interaction) {
    const permCheck = checkMemberPermissions(interaction, PermissionFlagsBits.ManageChannels);
    if (!permCheck.allowed) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', "You don't have permission to manage channels.")],
        ephemeral: true
      });
    }

    const channel = interaction.channel;
    if (!channel || !channel.isTextBased()) {
      return interaction.reply({
        embeds: [createErrorEmbed('INVALID CHANNEL', 'This command can only be used in text channels.')],
        ephemeral: true
      });
    }

    try {
      await moderationService.lockChannel(channel, interaction.user);

      const embed = createSuccessEmbed('CHANNEL LOCKED', `**#${channel.name}** has been locked. Normal members cannot send messages.`, [
        { name: '`CHANNEL`', value: `<#${channel.id}>`, inline: true },
        { name: '`STATUS`', value: '🔒 `LOCKED`', inline: true },
        { name: '`MODERATOR`', value: `<@${interaction.user.id}>`, inline: true }
      ]);

      return interaction.reply({ embeds: [embed] });
    } catch (err) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACTION FAILED', `Failed to lock channel: ${err.message}`)],
        ephemeral: true
      });
    }
  }
};
