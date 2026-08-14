/**
 * FLOZ // COMMAND: /welcome-dm
 * Admin configuration for automatic welcome direct messages and social link buttons
 */

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { buildWelcomePayload, welcomeConfigRepo } = require('../../services/welcomeDmService');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const brand = require('../../config/brand');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('welcome-dm')
    .setDescription('Configure automatic welcome DMs sent to new server members')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(sub =>
      sub.setName('on')
        .setDescription('Enable automatic welcome DMs for new members')
    )
    .addSubcommand(sub =>
      sub.setName('off')
        .setDescription('Disable automatic welcome DMs')
    )
    .addSubcommand(sub =>
      sub.setName('preview')
        .setDescription('Preview the welcome DM and interactive link buttons')
    )
    .addSubcommand(sub =>
      sub.setName('message')
        .setDescription('Customize the welcome DM message text')
        .addStringOption(opt =>
          opt.setName('text')
            .setDescription('Custom welcome message (leave empty to reset to default)')
            .setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub.setName('links')
        .setDescription('Configure social links and toggle buttons')
        .addStringOption(opt => opt.setName('website').setDescription('Website URL').setRequired(false))
        .addStringOption(opt => opt.setName('linkedin').setDescription('LinkedIn URL').setRequired(false))
        .addStringOption(opt => opt.setName('instagram').setDescription('Instagram URL').setRequired(false))
        .addStringOption(opt => opt.setName('github').setDescription('GitHub URL').setRequired(false))
        .addStringOption(opt => opt.setName('discord').setDescription('Discord Invite URL').setRequired(false))
        .addBooleanOption(opt => opt.setName('enable_website').setDescription('Enable Website Button').setRequired(false))
        .addBooleanOption(opt => opt.setName('enable_linkedin').setDescription('Enable LinkedIn Button').setRequired(false))
        .addBooleanOption(opt => opt.setName('enable_instagram').setDescription('Enable Instagram Button').setRequired(false))
        .addBooleanOption(opt => opt.setName('enable_github').setDescription('Enable GitHub Button').setRequired(false))
        .addBooleanOption(opt => opt.setName('enable_discord').setDescription('Enable Discord Button').setRequired(false))
    ),

  category: 'config',
  usage: '/welcome-dm <on|off|preview|message|links>',
  requiredPermissions: ['ManageGuild'],

  async execute(interaction) {
    const guildId = interaction.guildId;
    if (!guildId) {
      return interaction.reply({
        embeds: [createErrorEmbed('COMMAND ERROR', 'This command can only be used inside a server.')],
        ephemeral: true
      });
    }

    const sub = interaction.options.getSubcommand();

    // 1. Enable Auto Welcome DM
    if (sub === 'on') {
      const updated = welcomeConfigRepo.toggle(guildId, true);
      const embed = createSuccessEmbed(
        'WELCOME DM // ACTIVATED',
        '> **Automatic Welcome DMs are now ENABLED.**\n> Newly joined members will automatically receive a private welcome DM with social buttons upon joining.'
      );
      return interaction.reply({ embeds: [embed] });
    }

    // 2. Disable Auto Welcome DM
    if (sub === 'off') {
      const updated = welcomeConfigRepo.toggle(guildId, false);
      const embed = createSuccessEmbed(
        'WELCOME DM // DEACTIVATED',
        '> **Automatic Welcome DMs are now DISABLED.**\n> No private DMs will be sent when new members join.'
      );
      return interaction.reply({ embeds: [embed] });
    }

    // 3. Preview Welcome DM
    if (sub === 'preview') {
      const payload = buildWelcomePayload(guildId, interaction.member);
      await interaction.reply({
        content: '🔍 **FLOZ // WELCOME DM PREVIEW** *(This is how it looks to new members)*:',
        embeds: payload.embeds,
        components: payload.components,
        ephemeral: true
      });
      return;
    }

    // 4. Set Custom Message
    if (sub === 'message') {
      const text = interaction.options.getString('text');
      const updated = welcomeConfigRepo.updateConfig(guildId, {
        custom_message: text ? text.trim() : null
      });

      const embed = createSuccessEmbed(
        'WELCOME MESSAGE // UPDATED',
        text
          ? `> **Custom Welcome Message set:**\n\n${text}`
          : '> **Welcome Message reset to default brand text.**'
      );
      return interaction.reply({ embeds: [embed] });
    }

    // 5. Configure Links & Toggles
    if (sub === 'links') {
      const updates = {};
      const linksEnabledUpdates = {};

      const website = interaction.options.getString('website');
      const linkedin = interaction.options.getString('linkedin');
      const instagram = interaction.options.getString('instagram');
      const github = interaction.options.getString('github');
      const discord = interaction.options.getString('discord');

      if (website) updates.website_url = website.trim();
      if (linkedin) updates.linkedin_url = linkedin.trim();
      if (instagram) updates.instagram_url = instagram.trim();
      if (github) updates.github_url = github.trim();
      if (discord) updates.discord_url = discord.trim();

      const enWeb = interaction.options.getBoolean('enable_website');
      const enLin = interaction.options.getBoolean('enable_linkedin');
      const enInst = interaction.options.getBoolean('enable_instagram');
      const enGit = interaction.options.getBoolean('enable_github');
      const enDisc = interaction.options.getBoolean('enable_discord');

      if (enWeb !== null) linksEnabledUpdates.website = enWeb;
      if (enLin !== null) linksEnabledUpdates.linkedin = enLin;
      if (enInst !== null) linksEnabledUpdates.instagram = enInst;
      if (enGit !== null) linksEnabledUpdates.github = enGit;
      if (enDisc !== null) linksEnabledUpdates.discord = enDisc;

      if (Object.keys(linksEnabledUpdates).length > 0) {
        const current = welcomeConfigRepo.getConfig(guildId);
        updates.links_enabled = {
          ...current.links_enabled,
          ...linksEnabledUpdates
        };
      }

      const updated = welcomeConfigRepo.updateConfig(guildId, updates);

      const embed = createSuccessEmbed(
        'WELCOME LINKS // UPDATED',
        `> **Social Links & Button Toggles Saved:**\n` +
        `• 🌐 **Website:** \`${updated.website_url}\` (${updated.links_enabled.website ? '✅ Enabled' : '❌ Disabled'})\n` +
        `• 💼 **LinkedIn:** \`${updated.linkedin_url}\` (${updated.links_enabled.linkedin ? '✅ Enabled' : '❌ Disabled'})\n` +
        `• 📸 **Instagram:** \`${updated.instagram_url}\` (${updated.links_enabled.instagram ? '✅ Enabled' : '❌ Disabled'})\n` +
        `• 💻 **GitHub:** \`${updated.github_url}\` (${updated.links_enabled.github ? '✅ Enabled' : '❌ Disabled'})\n` +
        `• 💬 **Discord:** \`${updated.discord_url}\` (${updated.links_enabled.discord ? '✅ Enabled' : '❌ Disabled'})`
      );

      return interaction.reply({ embeds: [embed] });
    }
  }
};
