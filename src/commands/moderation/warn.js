/**
 * FLOZ // COMMAND: /warn
 * Issues a formal persistent warning to a member
 */

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { checkMemberPermissions, checkRoleHierarchy } = require('../../utils/permissionChecker');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const moderationService = require('../../services/moderationService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Issue a formal warning to a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(option =>
      option.setName('user').setDescription('Target member to warn').setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason').setDescription('Reason for the warning').setRequired(true)
    ),

  category: 'moderation',
  usage: '/warn <user> <reason>',
  requiredPermissions: [PermissionFlagsBits.ModerateMembers],

  async execute(interaction) {
    const permCheck = checkMemberPermissions(interaction, PermissionFlagsBits.ModerateMembers);
    if (!permCheck.allowed) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', "You don't have permission to warn members.")],
        ephemeral: true
      });
    }

    const targetUser = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason');

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (targetMember) {
      const botMember = interaction.guild.members.me;
      const hierarchy = checkRoleHierarchy(interaction.member, targetMember, botMember);
      if (!hierarchy.canModerate) {
        return interaction.reply({
          embeds: [createErrorEmbed('ACCESS DENIED', hierarchy.reason || 'This action cannot be performed on that user.')],
          ephemeral: true
        });
      }
    }

    try {
      const warning = await moderationService.warnMember(
        interaction.guild,
        targetUser,
        interaction.user,
        reason
      );

      const totalWarnings = moderationService.getWarnings(interaction.guild.id, targetUser.id).length;

      const embed = createSuccessEmbed('WARNING ISSUED', `Formal warning registered for <@${targetUser.id}>.`, [
        { name: '`USER`', value: `<@${targetUser.id}>`, inline: true },
        { name: '`WARNING ID`', value: `\`${warning.id}\``, inline: true },
        { name: '`TOTAL WARNINGS`', value: `\`${totalWarnings}\``, inline: true },
        { name: '`MODERATOR`', value: `<@${interaction.user.id}>`, inline: true },
        { name: '`REASON`', value: reason, inline: false }
      ]);

      return interaction.reply({ embeds: [embed] });
    } catch (err) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACTION FAILED', `Failed to issue warning: ${err.message}`)],
        ephemeral: true
      });
    }
  }
};
