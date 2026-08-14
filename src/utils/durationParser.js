/**
 * FLOZ // DURATION PARSER & FORMATTER
 * Parses human-readable durations (e.g., '10s', '10m', '1h', '1d', '7d', 'off') into milliseconds/seconds.
 */

const DURATION_REGEX = /^(\d+)\s*(s|sec|seconds?|m|min|minutes?|h|hrs?|hours?|d|days?|w|weeks?)$/i;

/**
 * Parses duration string to milliseconds and seconds
 * @param {string} input - e.g. "10m", "1h", "off", "0s"
 * @returns {{ valid: boolean, ms: number, seconds: number, text: string, error?: string }}
 */
function parseDuration(input) {
  if (!input) {
    return { valid: false, ms: 0, seconds: 0, text: 'Invalid', error: 'Please provide a duration.' };
  }

  const clean = input.trim().toLowerCase();

  if (clean === 'off' || clean === '0' || clean === '0s' || clean === 'none' || clean === 'disable') {
    return { valid: true, ms: 0, seconds: 0, text: 'Off', isOff: true };
  }

  const match = clean.match(DURATION_REGEX);
  if (!match) {
    return {
      valid: false,
      ms: 0,
      seconds: 0,
      text: input,
      error: 'Invalid format. Use formats like: `10s`, `10m`, `1h`, `1d`, `7d` or `off`.'
    };
  }

  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();

  let ms = 0;

  if (unit.startsWith('s')) {
    ms = value * 1000;
  } else if (unit.startsWith('m')) {
    ms = value * 60 * 1000;
  } else if (unit.startsWith('h')) {
    ms = value * 60 * 60 * 1000;
  } else if (unit.startsWith('d')) {
    ms = value * 24 * 60 * 60 * 1000;
  } else if (unit.startsWith('w')) {
    ms = value * 7 * 24 * 60 * 60 * 1000;
  }

  const seconds = Math.floor(ms / 1000);

  // Format readable text
  let text = `${value}${unit[0]}`;
  if (unit.startsWith('s')) text = `${value} second${value === 1 ? '' : 's'}`;
  else if (unit.startsWith('m')) text = `${value} minute${value === 1 ? '' : 's'}`;
  else if (unit.startsWith('h')) text = `${value} hour${value === 1 ? '' : 's'}`;
  else if (unit.startsWith('d')) text = `${value} day${value === 1 ? '' : 's'}`;
  else if (unit.startsWith('w')) text = `${value} week${value === 1 ? '' : 's'}`;

  return {
    valid: true,
    ms,
    seconds,
    text,
    value,
    unit: unit[0]
  };
}

/**
 * Validates slowmode durations according to Discord API limits (0 to 21600 seconds)
 * Supported: 5s, 10s, 30s, 1m, 5m, 10m, 1h, off
 */
function parseSlowmode(input) {
  const result = parseDuration(input);
  if (!result.valid) return result;

  if (result.isOff) {
    return { valid: true, seconds: 0, text: 'Disabled' };
  }

  const maxSlowmode = 21600; // 6 hours
  if (result.seconds > maxSlowmode) {
    return {
      valid: false,
      seconds: 0,
      text: input,
      error: 'Slowmode cannot exceed 6 hours (21600s).'
    };
  }

  return {
    valid: true,
    seconds: result.seconds,
    text: result.text
  };
}

/**
 * Validates mute/timeout duration according to Discord API limits (max 28 days)
 */
function parseMuteDuration(input) {
  const result = parseDuration(input);
  if (!result.valid) return result;

  if (result.isOff || result.ms <= 0) {
    return {
      valid: false,
      ms: 0,
      seconds: 0,
      text: input,
      error: 'Mute duration must be greater than 0.'
    };
  }

  const maxMuteMs = 28 * 24 * 60 * 60 * 1000; // 28 days max in Discord
  if (result.ms > maxMuteMs) {
    return {
      valid: false,
      ms: 0,
      seconds: 0,
      text: input,
      error: 'Mute duration cannot exceed 28 days.'
    };
  }

  return result;
}

module.exports = {
  parseDuration,
  parseSlowmode,
  parseMuteDuration
};
