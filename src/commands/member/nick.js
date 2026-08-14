/**
 * FLOZ // COMMAND: /nick
 * Changes a member's server nickname with hierarchy checks
 */

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { checkMemberPermissions, checkRoleHierarchy } = require('../../utils/permissionChecker');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embedBuilder');
const moderationService = require('../../services/moderationService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nick')
    .setDescription("Modify a member's server nickname")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
    .addUserOption(option =>
      option.setName('user').setDescription('Target member').setRequired(true)
    )
    .addStringOption(option =>
      option.setName('name').setDescription('New nickname (leave empty to reset)').setRequired(false)
    ),

  category: 'member',
  usage: '/nick <user> [new_name]',
  requiredPermissions: [PermissionFlagsBits.ManageNicknames],

  async execute(interaction) {
    const permCheck = checkMemberPermissions(interaction, PermissionFlagsBits.ManageNicknames);
    if (!permCheck.allowed) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', "You don't have permission to manage nicknames.")],
        ephemeral: true
      });
    }

    const targetUser = interaction.options.getUser('user');
    const newName = interaction.options.getString('name') || null;

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({
        embeds: [createErrorEmbed('USER NOT FOUND', "I couldn't find that member in this server.")],
        ephemeral: true
      });
    }

    const botMember = interaction.guild.members.me;
    const hierarchy = checkRoleHierarchy(interaction.member, targetMember, botMember);
    if (!hierarchy.canModerate) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACCESS DENIED', hierarchy.reason || 'This action cannot be performed on that user.')],
        ephemeral: true
      });
    }

    try {
      await moderationService.changeNickname(targetMember, newName, interaction.user);

      const embed = createSuccessEmbed('NICKNAME UPDATED', `Nickname for <@${targetUser.id}> has been successfully modified.`, [
        { name: '`MEMBER`', value: `<@${targetUser.id}>`, inline: true },
        { name: '`NEW NICKNAME`', value: newName ? `\`${newName}\`` : '`[Reset to Default]`', inline: true },
        { name: '`MODERATOR`', value: `<@${interaction.user.id}>`, inline: true }
      ]);

      return interaction.reply({ embeds: [embed] });
    } catch (err) {
      return interaction.reply({
        embeds: [createErrorEmbed('ACTION FAILED', `Failed to update nickname: ${err.message}`)],
        ephemeral: true
      });
    }
  }
};
