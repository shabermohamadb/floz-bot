/**
 * FLOZ // EVENT: guildMemberAdd
 * Listens for new members joining the server and triggers Auto Welcome DM
 */

const { Events } = require('discord.js');
const { handleMemberJoin } = require('../services/welcomeDmService');
const logger = require('../utils/logger');

module.exports = {
  name: Events.GuildMemberAdd,
  once: false,
  async execute(member) {
    logger.info(`New member joined: ${member.user.tag} (${member.id}) in ${member.guild.name}`);
    await handleMemberJoin(member);
  }
};
