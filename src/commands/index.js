/**
 * FLOZ // COMMAND REGISTRY & LOADER
 * Automatically loads all command modules and handles clean, de-duplicated Discord REST slash command deployment
 */

const fs = require('fs');
const path = require('path');
const { Collection, REST, Routes } = require('discord.js');
const logger = require('../utils/logger');

function loadCommands() {
  const commands = new Collection();
  const baseDir = __dirname;
  const categories = ['moderation', 'member', 'info', 'ai', 'config'];

  for (const category of categories) {
    const catPath = path.join(baseDir, category);
    if (!fs.existsSync(catPath)) continue;

    const files = fs.readdirSync(catPath).filter(f => f.endsWith('.js'));
    for (const file of files) {
      try {
        const command = require(path.join(catPath, file));
        if (command && command.data && command.execute) {
          commands.set(command.data.name, command);
        } else {
          logger.warn(`Command at ${category}/${file} is missing data or execute.`);
        }
      } catch (err) {
        logger.error(`Error loading command ${category}/${file}:`, err);
      }
    }
  }

  logger.info(`Loaded ${commands.size} slash commands across ${categories.length} categories.`);
  return commands;
}

async function registerSlashCommands(client, token, clientId) {
  if (!token || !clientId) {
    logger.warn('DISCORD_TOKEN or CLIENT_ID not provided. Skipping Discord API command registration.');
    return;
  }

  const commands = client.commands || loadCommands();
  const commandData = commands.map(cmd => cmd.data.toJSON());
  const rest = new REST({ version: '10' }).setToken(token);

  try {
    // 1. Clear any duplicate guild-scoped command overrides from all guilds
    for (const [guildId, guild] of client.guilds.cache) {
      try {
        await rest.put(
          Routes.applicationGuildCommands(clientId, guildId),
          { body: [] }
        );
      } catch (e) {
        logger.warn(`Could not clear guild commands in ${guild.name}:`, e.message);
      }
    }

    // 2. Set clean single-instance Global Commands
    await rest.put(
      Routes.applicationCommands(clientId),
      { body: commandData }
    );
    logger.success(`Cleanly synced ${commandData.length} unique global application commands (duplicates purged).`);
  } catch (error) {
    logger.error('Failed to register application commands with Discord REST API:', error);
  }
}

module.exports = {
  loadCommands,
  registerSlashCommands
};
