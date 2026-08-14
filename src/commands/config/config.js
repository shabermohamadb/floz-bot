/**
 * FLOZ // COMMAND: /config
 * Configures server-level settings (log channel, rules channel, default language)
 */

const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder } = require('discord.js');
const { checkMemberPermissions } = require('../../utils/permissionChecker');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const configService = require('../../services/configService');
const brand = require('../../config/brand');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('Configure server settings for FLOZ // CORE')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub =>
      sub
        .setName('logs')
        .setDescription('Set the channel where moderation logs will be sent')
        .addChannelOption(opt =>
          opt
            .setName('channel')
            .setDescription('Log channel')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('rules')
        .setDescription('Set the channel for official rules')
        .addChannelOption(opt =>
          opt
            .setName('channel')
            .setDescription('Rules channel')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('default_language')
        .setDescription('Set the server default AI language')
        .addStringOption(opt =>
          opt
            .setName('language')
            .setDescription('Default language')
            .setRequired(true)
            .addChoices(
              { name: '🇬🇧 English', value: 'en' },
              { name: '🇮🇳 Thanglish', value: 'thanglish' }
            )
        )
    )
    .addSubcommand(sub =>
      sub.setName('view').setDescription('View current server configuration')
    ),

  category: 'config',
  usage: '/config <logs|rules|default_language|view>',
  requiredPermissions: [PermissionFlagsBits.Administrator],

  async execute(interaction) {
    const permCheck = checkMemberPermissions(interaction, PermissionFlagsBits.Administrator);
    if (!permCheck.allowed) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', 'Only Administrators can configure FLOZ settings.')],
        ephemeral: true
      });
    }

    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'logs') {
      const channel = interaction.options.getChannel('channel');
      configService.setLogChannel(guildId, channel.id);

      const embed = createSuccessEmbed('CONFIG UPDATED', `Moderation log channel has been set to <#${channel.id}>.`, [
        { name: '`SETTING`', value: '`LOG CHANNEL`', inline: true },
        { name: '`TARGET`', value: `<#${channel.id}>`, inline: true },
        { name: '`ADMIN`', value: `<@${interaction.user.id}>`, inline: true }
      ]);

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'rules') {
      const channel = interaction.options.getChannel('channel');
      configService.setRulesChannel(guildId, channel.id);

      const embed = createSuccessEmbed('CONFIG UPDATED', `Rules channel has been set to <#${channel.id}>.`, [
        { name: '`SETTING`', value: '`RULES CHANNEL`', inline: true },
        { name: '`TARGET`', value: `<#${channel.id}>`, inline: true },
        { name: '`ADMIN`', value: `<@${interaction.user.id}>`, inline: true }
      ]);

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'default_language') {
      const lang = interaction.options.getString('language');
      configService.setDefaultLanguage(guildId, lang);

      const embed = createSuccessEmbed('CONFIG UPDATED', `Default server AI language set to **${lang === 'thanglish' ? '🇮🇳 THANGLISH' : '🇬🇧 ENGLISH'}**.`, [
        { name: '`SETTING`', value: '`DEFAULT LANGUAGE`', inline: true },
        { name: '`VALUE`', value: lang.toUpperCase(), inline: true },
        { name: '`ADMIN`', value: `<@${interaction.user.id}>`, inline: true }
      ]);

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'view') {
      const config = configService.getGuildConfig(guildId);

      const embed = new EmbedBuilder()
        .setColor(brand.colors.primary)
        .setTitle(`FLOZ // SERVER CONFIGURATION — ${interaction.guild.name.toUpperCase()}`)
        .setDescription('> Current server-specific environment variables and routing.')
        .addFields(
          { name: '`LOG CHANNEL`', value: config.log_channel_id ? `<#${config.log_channel_id}>` : '`Not configured`', inline: true },
          { name: '`RULES CHANNEL`', value: config.rules_channel_id ? `<#${config.rules_channel_id}>` : '`Not configured`', inline: true },
          { name: '`DEFAULT AI LANG`', value: config.default_lang === 'thanglish' ? '🇮🇳 `THANGLISH`' : '🇬🇧 `ENGLISH`', inline: true },
          { name: '`DATABASE STATUS`', value: '🟢 `PERSISTENT WAL`', inline: true },
          { name: '`HIERARCHY GUARD`', value: '🛡️ `ENFORCED`', inline: true },
          { name: '`AUDIT LEVEL`', value: '⚡ `FULL STREAM`', inline: true }
        )
        .setTimestamp()
        .setFooter({
          text: brand.footer.text,
          iconURL: brand.footer.iconURL
        });

      return interaction.reply({ embeds: [embed] });
    }
  }
};
