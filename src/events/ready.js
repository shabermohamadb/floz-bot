/**
 * FLOZ // EVENT: ready
 * Bot initialization, silent presence heartbeat, and clean de-duplicated slash command sync
 */

const { ActivityType } = require('discord.js');
const brand = require('../config/brand');
const logger = require('../utils/logger');
const moderationService = require('../services/moderationService');
const { registerSlashCommands } = require('../commands');

module.exports = {
  name: 'ready',
  once: true,
  async execute(client) {
    logger.success(`Logged in as ${client.user.tag}!`);
    logger.info(`Serving ${client.guilds.cache.size} guild(s) and ${client.users.cache.size} cached user(s).`);

    // 1. Force Immediate Online Status and Custom Activity
    try {
      client.user.setStatus('online');
      client.user.setPresence({
        status: 'online',
        activities: [
          {
            name: 'FLOZ CORE',
            type: ActivityType.Custom,
            state: '⚡ FLOZ // CORE • ONLINE'
          }
        ]
      });
      logger.success('Bot status explicitly set to: ONLINE');
    } catch (err) {
      logger.error('Error setting initial presence:', err);
    }

    // Dynamic presence heartbeat every 20 seconds
    const statusPresets = [
      { state: '⚡ FLOZ // CORE • ONLINE', name: 'FLOZ CORE', type: ActivityType.Custom },
      { state: '🧠 FLOZ AI — ACTIVE', name: 'FLOZ AI', type: ActivityType.Custom },
      { state: '🛡️ FLOZ SECURITY ENFORCED', name: 'FLOZ MOD', type: ActivityType.Custom },
      { state: '🌐 Digital Command Center', name: 'FLOZ NETWORK', type: ActivityType.Custom }
    ];

    let presetIdx = 0;
    setInterval(() => {
      try {
        const p = statusPresets[presetIdx];
        client.user.setStatus('online');
        client.user.setPresence({
          status: 'online',
          activities: [{ name: p.name, type: p.type, state: p.state }]
        });
        presetIdx = (presetIdx + 1) % statusPresets.length;
      } catch (_) {}
    }, 20000);

    // 2. Start Mute Watchdog
    moderationService.startMuteWatchdog(client);
    logger.info('Auto-unmute watchdog worker initialized.');

    // 3. Register and De-duplicate Slash Commands
    const token = process.env.DISCORD_TOKEN;
    const clientId = process.env.CLIENT_ID || client.user.id;

    if (token && clientId) {
      await registerSlashCommands(client, token, clientId);
    }

    logger.success('FLOZ // CORE startup sequence completed silently.');
  }
};
