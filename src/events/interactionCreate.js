/**
 * FLOZ // EVENT: interactionCreate
 * Handles slash commands, interactive selects, and language buttons
 */

const { createErrorEmbed, createHelpEmbed, createSuccessEmbed } = require('../utils/embedBuilder');
const { setLanguagePreference } = require('../services/aiService');
const logger = require('../utils/logger');

module.exports = {
  name: 'interactionCreate',
  once: false,
  async execute(interaction) {
    // 1. Handle Slash Commands
    if (interaction.isChatInputCommand()) {
      const command = interaction.client.commands.get(interaction.commandName);

      if (!command) {
        logger.warn(`Unknown command executed: /${interaction.commandName}`);
        return interaction.reply({
          embeds: [createErrorEmbed('UNKNOWN COMMAND', 'This command is no longer registered.')],
          ephemeral: true
        });
      }

      try {
        await command.execute(interaction);
      } catch (error) {
        logger.error(`Error executing /${interaction.commandName}:`, error);

        const errorEmbed = createErrorEmbed(
          'EXECUTION ERROR',
          'Something went wrong while processing this command. Please try again.'
        );

        if (interaction.deferred || interaction.replied) {
          await interaction.followUp({ embeds: [errorEmbed], ephemeral: true }).catch(() => null);
        } else {
          await interaction.reply({ embeds: [errorEmbed], ephemeral: true }).catch(() => null);
        }
      }
      return;
    }

    // 2. Handle Help Category Select Dropdown
    if (interaction.isStringSelectMenu() && interaction.customId === 'help_category_select') {
      const selectedCategory = interaction.values[0];
      const updatedEmbed = createHelpEmbed(selectedCategory);

      await interaction.update({
        embeds: [updatedEmbed]
      }).catch(err => logger.error('Help select error:', err));
      return;
    }

    // 3. Handle Language Selection Buttons
    if (interaction.isButton() && (interaction.customId === 'btn_lang_en' || interaction.customId === 'btn_lang_thanglish')) {
      const isThanglish = interaction.customId === 'btn_lang_thanglish';
      const targetLang = isThanglish ? 'thanglish' : 'en';

      setLanguagePreference(interaction.user.id, targetLang);

      const previewText = isThanglish
        ? '`No worries bro! Ennala Tamil + English-la natural-ah tech help panna mudiyum. Enna doubt irukku nu kelunga!`'
        : '`Ready to assist with full-stack coding, Linux configurations, debugging, and architecture!`';

      const embed = createSuccessEmbed(
        'LANGUAGE PREFERENCE SAVED',
        `Your FLOZ AI language preference has been set to **${isThanglish ? '🇮🇳 THANGLISH' : '🇬🇧 ENGLISH'}**.\n\n**Preview Response:**\n${previewText}`,
        [
          { name: '`USER`', value: `<@${interaction.user.id}>`, inline: true },
          { name: '`ACTIVE MODE`', value: isThanglish ? '🇮🇳 `THANGLISH`' : '🇬🇧 `ENGLISH`', inline: true },
          { name: '`PERSISTENCE`', value: '💾 `SAVED TO PROFILE`', inline: true }
        ]
      );

      await interaction.reply({
        embeds: [embed],
        ephemeral: true
      }).catch(() => null);
      return;
    }
  }
};
