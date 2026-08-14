/**
 * FLOZ // COMMAND: /slowmode
 * Sets channel message rate limit (slowmode)
 */

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { checkMemberPermissions } = require('../../utils/permissionChecker');
const { parseSlowmode } = require('../../utils/durationParser');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const moderationService = require('../../services/moderationService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Set slowmode cooldown for the current channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addStringOption(option =>
      option
        .setName('time')
        .setDescription('Cooldown duration (5s, 10s, 30s, 1m, 5m, 10m, 1h, or off)')
        .setRequired(true)
        .addChoices(
          { name: 'Off / Disable', value: 'off' },
          { name: '5 Seconds', value: '5s' },
          { name: '10 Seconds', value: '10s' },
          { name: '30 Seconds', value: '30s' },
          { name: '1 Minute', value: '1m' },
          { name: '5 Minutes', value: '5m' },
          { name: '10 Minutes', value: '10m' },
          { name: '1 Hour', value: '1h' }
        )
    ),

  category: 'moderation',
  usage: '/slowmode <5s|10s|30s|1m|5m|10m|1h|off>',
  requiredPermissions: [PermissionFlagsBits.ManageChannels],

  async execute(interaction) {
    const permCheck = checkMemberPermissions(interaction, PermissionFlagsBits.ManageChannels);
    if (!permCheck.allowed) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', "You don't have permission to manage channels.")],
        ephemeral: true
      });
    }

    const timeInput = interaction.options.getString('time');
    const parsed = parseSlowmode(timeInput);

    if (!parsed.valid) {
      return interaction.reply({
        embeds: [createErrorEmbed('INVALID DURATION', parsed.error || 'Please provide a valid slowmode duration.')],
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
      await moderationService.setSlowmode(channel, parsed.seconds, interaction.user);

      const description = parsed.seconds === 0
        ? `Slowmode has been **disabled** in <#${channel.id}>.`
        : `Slowmode in <#${channel.id}> set to **${parsed.text}** per member.`;

      const embed = createSuccessEmbed('SLOWMODE UPDATED', description, [
        { name: '`CHANNEL`', value: `<#${channel.id}>`, inline: true },
        { name: '`RATE LIMIT`', value: parsed.seconds === 0 ? '`OFF`' : `\`${parsed.seconds}s\``, inline: true },
        { name: '`MODERATOR`', value: `<@${interaction.user.id}>`, inline: true }
      ]);

      return interaction.reply({ embeds: [embed] });
    } catch (err) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACTION FAILED', `Failed to update slowmode: ${err.message}`)],
        ephemeral: true
      });
    }
  }
};
