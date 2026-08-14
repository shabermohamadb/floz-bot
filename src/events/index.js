/**
 * FLOZ // EVENT LOADER
 * Automatically attaches all event listeners to Discord Client
 */

const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

function loadEvents(client) {
  const eventsPath = __dirname;
  const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js') && file !== 'index.js');

  for (const file of eventFiles) {
    const filePath = path.join(eventsPath, file);
    try {
      const event = require(filePath);
      if (event.name && event.execute) {
        if (event.once) {
          client.once(event.name, (...args) => event.execute(...args, client));
        } else {
          client.on(event.name, (...args) => event.execute(...args, client));
        }
      }
    } catch (err) {
      logger.error(`Failed to load event ${file}:`, err);
    }
  }

  logger.info(`Loaded ${eventFiles.length} Discord gateway event handlers.`);
}

module.exports = { loadEvents };
