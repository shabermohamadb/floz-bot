/**
 * FLOZ // COMMAND: /warnings
 * Retrieves and formats warning history for a user
 */

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { checkMemberPermissions } = require('../../utils/permissionChecker');
const { createErrorEmbed } = require('../../utils/embedBuilder');
const moderationService = require('../../services/moderationService');
const brand = require('../../config/brand');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warnings')
    .setDescription("View a member's warning history")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(option =>
      option.setName('user').setDescription('Target member').setRequired(true)
    ),

  category: 'moderation',
  usage: '/warnings <user>',
  requiredPermissions: [PermissionFlagsBits.ModerateMembers],

  async execute(interaction) {
    const permCheck = checkMemberPermissions(interaction, PermissionFlagsBits.ModerateMembers);
    if (!permCheck.allowed) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', "You don't have permission to view warnings.")],
        ephemeral: true
      });
    }

    const targetUser = interaction.options.getUser('user');
    const warnings = moderationService.getWarnings(interaction.guild.id, targetUser.id);

    const embed = new EmbedBuilder()
      .setColor(warnings.length > 0 ? brand.colors.warning : brand.colors.success)
      .setTitle(`FLOZ // WARNING HISTORY — ${targetUser.username.toUpperCase()}`)
      .setDescription(
        warnings.length === 0
          ? `> <@${targetUser.id}> has a completely clean record. No active warnings found.`
          : `> Total Active Warnings: **${warnings.length}**`
      )
      .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
      .setTimestamp()
      .setFooter({
        text: brand.footer.text,
        iconURL: brand.footer.iconURL
      });

    if (warnings.length > 0) {
      warnings.slice(0, 10).forEach((w, index) => {
        const dateObj = new Date(w.created_at);
        const dateStr = dateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        const timeStr = dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

        embed.addFields({
          name: `\`#${index + 1}\` • \`${w.id}\``,
          value: `• **Reason:** ${w.reason}\n• **Moderator:** <@${w.moderator_id}>\n• **Date & Time:** \`${dateStr} • ${timeStr}\``,
          inline: false
        });
      });

      if (warnings.length > 10) {
        embed.setFooter({
          text: `Showing 10 of ${warnings.length} total warnings • ${brand.footer.text}`,
          iconURL: brand.footer.iconURL
        });
      }
    }

    return interaction.reply({ embeds: [embed] });
  }
};
