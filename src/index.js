/**
 * FLOZ // MAIN BOT & COMMAND CENTER ENTRYPOINT
 * Coordinates Discord Gateway connection, slash command router, and Express web console
 */

require('dotenv').config();

const { Client, GatewayIntentBits, Partials, ActivityType } = require('discord.js');
const { loadCommands } = require('./commands');
const { loadEvents } = require('./events');
const { createWebServer } = require('./web/server');
const brand = require('./config/brand');
const logger = require('./utils/logger');

// Display Brand Banner in Terminal
console.log(`
\x1b[36m============================================================
\x1b[1m  ███████╗██╗      ██████╗ ███████╗    ██╗██████╗ 
  ██╔════╝██║     ██╔═══██╗╚══███╔╝   ██╔╝██╔══██╗
  █████╗  ██║     ██║   ██║  ███╔╝   ██╔╝ ██████╔╝
  ██╔══╝  ██║     ██║   ██║ ███╔╝   ██╔╝  ██╔══██╗
  ██║     ███████╗╚██████╔╝███████╗██╔╝   ██████╔╝
  ╚═╝     ╚══════╝ ╚═════╝ ╚══════╝╚═╝    ╚═════╝ 
\x1b[0m\x1b[35m  ${brand.systemName} • DIGITAL COMMAND CENTER • v${brand.version}\x1b[0m
\x1b[36m============================================================\x1b[0m
`);

// 1. Initialize Discord Client with explicit online presence
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildPresences
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.User,
    Partials.GuildMember
  ],
  presence: {
    status: 'online',
    activities: [{
      name: '● FLOZ // ONLINE',
      type: ActivityType.Playing
    }]
  }
});

// 2. Attach Commands and Events
client.commands = loadCommands();
loadEvents(client);

// 3. Start Web Command Center & REST API
const app = createWebServer(client);
const requestedPort = parseInt(process.env.PORT, 10) || 3001;

function startServer(port, maxAttempts = 5) {
  const server = app.listen(port)
    .on('listening', () => {
      logger.success(`Web Command Center active on http://localhost:${port}`);
    })
    .on('error', (err) => {
      if (err.code === 'EADDRINUSE' && maxAttempts > 0) {
        logger.warn(`Port ${port} in use, attempting port ${port + 1}...`);
        startServer(port + 1, maxAttempts - 1);
      } else {
        logger.error('Web server error:', err.message);
      }
    });

  return server;
}

const server = startServer(requestedPort);

// 4. Connect to Discord Gateway
const token = process.env.DISCORD_TOKEN;

if (token && token !== 'your_discord_bot_token_here' && token.length > 20) {
  logger.info('Connecting to Discord Gateway with DISCORD_TOKEN...');
  
  client.login(token).catch(err => {
    logger.error('Login error with full intents:', err.message);
    if (err.message.includes('disallowed intents') || err.message.includes('Privileged')) {
      logger.warn('Privileged intents disabled on Developer Portal, falling back to standard intents...');
      const fallbackClient = new Client({
        intents: [
          GatewayIntentBits.Guilds,
          GatewayIntentBits.GuildMessages,
          GatewayIntentBits.GuildModeration
        ],
        presence: {
          status: 'online',
          activities: [{ name: '● FLOZ // ONLINE', type: ActivityType.Playing }]
        }
      });
      fallbackClient.commands = client.commands;
      loadEvents(fallbackClient);
      fallbackClient.login(token).catch(e => logger.error('Fallback login error:', e.message));
    }
  });
}

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
});

module.exports = { client, app, server };
