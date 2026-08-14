/**
 * FLOZ // COMMAND: /ai
 * Interacts directly with FLOZ AI in natural conversation mode
 */

const { SlashCommandBuilder } = require('discord.js');
const { askAI } = require('../../services/aiService');
const { createErrorEmbed } = require('../../utils/embedBuilder');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ai')
    .setDescription('Ask FLOZ AI anything (coding, debugging, Linux, ideas, or casual conversation)')
    .addStringOption(option =>
      option.setName('prompt').setDescription('Your message, question, or error').setRequired(true)
    ),

  category: 'ai',
  usage: '/ai <prompt>',
  requiredPermissions: [],

  async execute(interaction) {
    const prompt = interaction.options.getString('prompt');
    await interaction.deferReply();

    try {
      const sessionId = interaction.channelId || interaction.user.id;
      const result = await askAI(prompt, interaction.user.id, sessionId);

      if (result.text.length <= 2000) {
        return interaction.editReply({ content: result.text });
      } else {
        return interaction.editReply({ content: result.text.substring(0, 1990) + '...' });
      }
    } catch (err) {
      return interaction.editReply({
        embeds: [createErrorEmbed('AI INFERENCE ERROR', 'Could not generate a response. Please try again.')]
      });
    }
  }
};
