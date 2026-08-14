/**
 * FLOZ // EVENT: messageCreate
 * Listens for messages in dedicated AI channels (e.g. 1537689943319519314, #◉・ai-talk, #floz-ai, #ai-chat)
 * or direct bot mentions to trigger conversational FLOZ AI responses naturally.
 */

const { askAI } = require('../services/aiService');
const logger = require('../utils/logger');

// Dedicated AI channel IDs
const DEDICATED_AI_CHANNELS = new Set(['1537689943319519314', '1537673967689666580']);

module.exports = {
  name: 'messageCreate',
  once: false,
  async execute(message) {
    // Ignore bot messages
    if (message.author.bot) return;

    const clientUser = message.client.user;
    if (!clientUser) return;

    const channelId = message.channel.id;
    const channelName = message.channel.name ? message.channel.name.toLowerCase() : '';

    // Check if channel is dedicated AI channel
    const isDedicatedChannel = 
      DEDICATED_AI_CHANNELS.has(channelId) ||
      channelName.includes('ai-talk') ||
      channelName.includes('floz-ai') ||
      channelName.includes('ai-chat') ||
      channelName.includes('ask-floz');

    // Check if bot was mentioned
    const mentionPrefix = `<@${clientUser.id}>`;
    const mentionNickPrefix = `<@!${clientUser.id}>`;
    const isMentioned = message.content.includes(mentionPrefix) || message.content.includes(mentionNickPrefix);

    // If neither a dedicated channel nor a mention, ignore
    if (!isDedicatedChannel && !isMentioned) return;

    // Strip mention tags to get clean prompt
    let prompt = message.content
      .replace(new RegExp(`<@!?${clientUser.id}>`, 'g'), '')
      .trim();

    if (!prompt) {
      if (isMentioned) {
        return message.reply('Heyy 👋 what’s up?').catch(() => null);
      }
      return;
    }

    try {
      if (message.channel && message.channel.sendTyping) {
        await message.channel.sendTyping();
      }

      const sessionId = message.channel.id;
      const result = await askAI(prompt, message.author.id, sessionId);

      // Discord character limit safety (2000 chars per text message)
      if (result.text.length <= 2000) {
        await message.reply({ content: result.text });
      } else {
        // Chunk long response cleanly
        const chunks = result.text.match(/[\s\S]{1,1900}/g) || [result.text];
        for (const chunk of chunks) {
          await message.reply({ content: chunk });
        }
      }

      logger.ai(`Responded to ${message.author.tag} in #${message.channel.name || channelId}`);
    } catch (err) {
      logger.error('Error handling message AI trigger:', err);
    }
  }
};
