/**
 * FLOZ // AUTO WELCOME DM SERVICE
 * Delivers sleek, dark futuristic Welcome DMs with interactive link buttons
 * to newly joined server members with anti-spam duplicate protection.
 */

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { welcomeConfigRepo, welcomedMembersRepo } = require('../database/db');
const brand = require('../config/brand');
const logger = require('../utils/logger');

/**
 * Builds the Welcome DM Embed and Interactive Link Buttons
 * @param {string} guildId
 * @param {import('discord.js').GuildMember|import('discord.js').User} member
 */
function buildWelcomePayload(guildId, member = null) {
  const config = welcomeConfigRepo.getConfig(guildId);

  // 1. Construct Message Content
  const username = member?.user?.username || member?.username || 'there';
  const defaultBody = 
`Hey ${username}! 👋 Welcome to the **FLOZ community**.

We're building, learning, creating and experimenting with technology together. 🚀

Stay connected with FLOZ below. Glad to have you here! 🔥

**— FLOZ Team**`;

  const description = config.custom_message || defaultBody;

  // 2. Build Dark Premium Embed
  const embed = new EmbedBuilder()
    .setColor(brand.colors.primary)
    .setTitle('⚡ WELCOME TO FLOZ')
    .setDescription(description)
    .setTimestamp()
    .setFooter({
      text: brand.footer.text,
      iconURL: brand.footer.iconURL
    });

  if (member?.guild?.iconURL()) {
    embed.setThumbnail(member.guild.iconURL({ dynamic: true, size: 256 }));
  }

  // 3. Construct Button Row
  const buttons = [];

  if (config.links_enabled.website && config.website_url) {
    buttons.push(
      new ButtonBuilder()
        .setLabel('Website')
        .setEmoji('🌐')
        .setStyle(ButtonStyle.Link)
        .setURL(config.website_url)
    );
  }

  if (config.links_enabled.linkedin && config.linkedin_url) {
    buttons.push(
      new ButtonBuilder()
        .setLabel('LinkedIn')
        .setEmoji('💼')
        .setStyle(ButtonStyle.Link)
        .setURL(config.linkedin_url)
    );
  }

  if (config.links_enabled.instagram && config.instagram_url) {
    buttons.push(
      new ButtonBuilder()
        .setLabel('Instagram')
        .setEmoji('📸')
        .setStyle(ButtonStyle.Link)
        .setURL(config.instagram_url)
    );
  }

  if (config.links_enabled.github && config.github_url) {
    buttons.push(
      new ButtonBuilder()
        .setLabel('GitHub')
        .setEmoji('💻')
        .setStyle(ButtonStyle.Link)
        .setURL(config.github_url)
    );
  }

  if (config.links_enabled.discord && config.discord_url) {
    buttons.push(
      new ButtonBuilder()
        .setLabel('Discord')
        .setEmoji('💬')
        .setStyle(ButtonStyle.Link)
        .setURL(config.discord_url)
    );
  }

  const components = [];
  if (buttons.length > 0) {
    // Discord allows up to 5 buttons per ActionRow
    const row = new ActionRowBuilder().addComponents(buttons.slice(0, 5));
    components.push(row);
  }

  return {
    embeds: [embed],
    components
  };
}

/**
 * Handles incoming new member join event with single-delivery guarantee
 * @param {import('discord.js').GuildMember} member
 */
async function handleMemberJoin(member) {
  if (!member || member.user?.bot) return { sent: false, reason: 'bot_ignored' };

  const guildId = member.guild?.id;
  const userId = member.id;

  if (!guildId || !userId) return { sent: false, reason: 'invalid_member' };

  // Check if Auto Welcome DM is enabled for this server
  const config = welcomeConfigRepo.getConfig(guildId);
  if (!config.enabled) {
    return { sent: false, reason: 'disabled' };
  }

  // Check if member was already welcomed (Anti-spam protection)
  if (welcomedMembersRepo.hasWelcomed(guildId, userId)) {
    return { sent: false, reason: 'already_welcomed' };
  }

  // Wait a short jitter (1200ms) for member gateway synchronization
  await new Promise(resolve => setTimeout(resolve, 1200));

  try {
    const payload = buildWelcomePayload(guildId, member);
    await member.send(payload);

    // Record successful delivery
    welcomedMembersRepo.recordDelivered(guildId, userId);
    logger.success(`Auto Welcome DM delivered to ${member.user.tag} (${userId}) in ${member.guild.name}`);
    return { sent: true };
  } catch (err) {
    // Graceful error handling if member has closed DMs (Discord 50007)
    if (err.code === 50007 || err.message?.includes('Cannot send messages to this user')) {
      logger.info(`Could not send Welcome DM to ${member.user?.tag || userId}: Member DMs are closed.`);
    } else {
      logger.warn(`Failed to deliver Welcome DM to ${member.user?.tag || userId}:`, err.message);
    }
    // Mark recorded to avoid spam retrying users with closed DMs
    welcomedMembersRepo.recordDelivered(guildId, userId);
    return { sent: false, reason: 'dms_closed_or_error', error: err.message };
  }
}

module.exports = {
  buildWelcomePayload,
  handleMemberJoin,
  welcomeConfigRepo,
  welcomedMembersRepo
};
