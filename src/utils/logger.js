/**
 * FLOZ // SYSTEM LOGGER
 * Structured terminal logger with brand timestamps and levels
 */

const brand = require('../config/brand');

const colors = {
  reset: '\x1b[0m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  gray: '\x1b[90m',
  bold: '\x1b[1m'
};

function timestamp() {
  return new Date().toISOString().replace('T', ' ').substring(0, 19);
}

const logger = {
  info(msg, meta = '') {
    console.log(`${colors.gray}[${timestamp()}]${colors.reset} ${colors.cyan}${brand.systemName}${colors.reset} ${colors.green}[INFO]${colors.reset} ${msg}`, meta);
  },

  success(msg, meta = '') {
    console.log(`${colors.gray}[${timestamp()}]${colors.reset} ${colors.cyan}${brand.systemName}${colors.reset} ${colors.green}[OK]${colors.reset} ${msg}`, meta);
  },

  warn(msg, meta = '') {
    console.log(`${colors.gray}[${timestamp()}]${colors.reset} ${colors.cyan}${brand.systemName}${colors.reset} ${colors.yellow}[WARN]${colors.reset} ${msg}`, meta);
  },

  error(msg, err = '') {
    console.error(`${colors.gray}[${timestamp()}]${colors.reset} ${colors.cyan}${brand.systemName}${colors.reset} ${colors.red}[ERROR]${colors.reset} ${msg}`, err);
  },

  ai(msg, meta = '') {
    console.log(`${colors.gray}[${timestamp()}]${colors.reset} ${colors.magenta}FLOZ // AI${colors.reset} ${colors.cyan}[INFERENCE]${colors.reset} ${msg}`, meta);
  },

  mod(msg, meta = '') {
    console.log(`${colors.gray}[${timestamp()}]${colors.reset} ${colors.yellow}FLOZ // MOD${colors.reset} ${colors.yellow}[ACTION]${colors.reset} ${msg}`, meta);
  }
};

module.exports = logger;
