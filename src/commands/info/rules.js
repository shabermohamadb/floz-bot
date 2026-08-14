/**
 * FLOZ // COMMAND: /rules
 * Displays official server rules in a futuristic embed
 */

const { SlashCommandBuilder } = require('discord.js');
const { createRulesEmbed } = require('../../utils/embedBuilder');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rules')
    .setDescription('Display the official FLOZ server guidelines & community protocols'),

  category: 'info',
  usage: '/rules',
  requiredPermissions: [],

  async execute(interaction) {
    const embed = createRulesEmbed();
    return interaction.reply({ embeds: [embed] });
  }
};
