/**
 * FLOZ // COMMAND: /help
 * Interactive command dashboard with category navigation
 */

const {
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  ButtonBuilder,
  ButtonStyle
} = require('discord.js');
const { createHelpEmbed } = require('../../utils/embedBuilder');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Open the interactive FLOZ command dashboard')
    .addStringOption(option =>
      option
        .setName('category')
        .setDescription('Command category to explore')
        .setRequired(false)
        .addChoices(
          { name: '🛡️ Moderation & Security', value: 'moderation' },
          { name: '👤 Member Management', value: 'member' },
          { name: 'ℹ️ Information & Utility', value: 'info' },
          { name: '🧠 FLOZ AI & Assistant', value: 'ai' }
        )
    ),

  category: 'info',
  usage: '/help [category]',
  requiredPermissions: [],

  async execute(interaction) {
    const selectedCategory = interaction.options.getString('category') || 'all';
    const embed = createHelpEmbed(selectedCategory);

    // Interactive category select dropdown
    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('help_category_select')
      .setPlaceholder('⚡ Select a Command Category...')
      .addOptions(
        new StringSelectMenuOptionBuilder()
          .setLabel('Overview & All Commands')
          .setValue('all')
          .setDescription('View the entire FLOZ system command matrix')
          .setEmoji('🌐'),
        new StringSelectMenuOptionBuilder()
          .setLabel('Moderation & Security')
          .setValue('moderation')
          .setDescription('Lock, slowmode, mute, kick, ban, warnings, clear')
          .setEmoji('🛡️'),
        new StringSelectMenuOptionBuilder()
          .setLabel('Member Management')
          .setValue('member')
          .setDescription('Nicknames and user profiles')
          .setEmoji('👤'),
        new StringSelectMenuOptionBuilder()
          .setLabel('Information & Utility')
          .setValue('info')
          .setDescription('Rules, help, and system telemetry')
          .setEmoji('ℹ️'),
        new StringSelectMenuOptionBuilder()
          .setLabel('FLOZ AI & Assistant')
          .setValue('ai')
          .setDescription('AI reasoning, English/Thanglish, configuration')
          .setEmoji('🧠')
      );

    const row = new ActionRowBuilder().addComponents(selectMenu);

    return interaction.reply({
      embeds: [embed],
      components: [row]
    });
  }
};
