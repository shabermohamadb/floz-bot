/**
 * FLOZ // COMMAND: /language
 * Configures user AI language preference (🇬🇧 English | 🇮🇳 Thanglish)
 */

const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} = require('discord.js');
const { setLanguagePreference, getLanguagePreference } = require('../../services/aiService');
const { createSuccessEmbed } = require('../../utils/embedBuilder');
const brand = require('../../config/brand');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('language')
    .setDescription('Set your preferred FLOZ AI language (🇬🇧 English | 🇮🇳 Thanglish)')
    .addStringOption(option =>
      option
        .setName('mode')
        .setDescription('Select language preference')
        .setRequired(false)
        .addChoices(
          { name: '🇬🇧 English (Standard Developer English)', value: 'en' },
          { name: '🇮🇳 Thanglish (Conversational Tamil + English)', value: 'thanglish' }
        )
    ),

  category: 'ai',
  usage: '/language [mode]',
  requiredPermissions: [],

  async execute(interaction) {
    const selectedMode = interaction.options.getString('mode');

    if (selectedMode) {
      const updated = setLanguagePreference(interaction.user.id, selectedMode);
      const isThanglish = updated === 'thanglish';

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

      return interaction.reply({ embeds: [embed] });
    }

    // If no option passed, show interactive toggle buttons
    const currentLang = getLanguagePreference(interaction.user.id);
    const isThanglish = currentLang === 'thanglish';

    const embed = new EmbedBuilder()
      .setColor(brand.colors.ai)
      .setTitle('FLOZ AI // LANGUAGE CONFIGURATION')
      .setDescription(`> Select your personal language mode for **FLOZ AI**.\n> Current Setting: **${isThanglish ? '🇮🇳 THANGLISH' : '🇬🇧 ENGLISH'}**`)
      .addFields(
        {
          name: '🇬🇧 `ENGLISH MODE`',
          value: '• Professional, clear, friendly developer English.\n• Ideal for technical documentation and international teams.',
          inline: false
        },
        {
          name: '🇮🇳 `THANGLISH MODE`',
          value: '• Natural colloquial Tamil + English mix (*"Linux-la Java install panna mudila"*).\n• Friendly, peer-to-peer tech teammate tone.',
          inline: false
        }
      )
      .setFooter({
        text: brand.footer.text,
        iconURL: brand.footer.iconURL
      });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_lang_en')
        .setLabel('🇬🇧 English')
        .setStyle(isThanglish ? ButtonStyle.Secondary : ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('btn_lang_thanglish')
        .setLabel('🇮🇳 Thanglish')
        .setStyle(isThanglish ? ButtonStyle.Primary : ButtonStyle.Secondary)
    );

    return interaction.reply({
      embeds: [embed],
      components: [row]
    });
  }
};
