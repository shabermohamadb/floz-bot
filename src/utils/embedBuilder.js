/**
 * FLOZ // PREMIUM EMBED BUILDER
 * Standardized futuristic design system for Discord embeds
 */

const { EmbedBuilder } = require('discord.js');
const brand = require('../config/brand');

/**
 * Formats a key-value field into clean high-tech inline formatting
 */
function field(label, value, inline = true) {
  return {
    name: `\`${label.toUpperCase()}\``,
    value: value ? String(value) : '`N/A`',
    inline
  };
}

/**
 * Creates a standard FLOZ Success Embed
 */
function createSuccessEmbed(title, description, fields = []) {
  const embed = new EmbedBuilder()
    .setColor(brand.colors.primary)
    .setTitle(`FLOZ // ${title.toUpperCase()}`)
    .setDescription(description ? `> ${description}` : null)
    .setTimestamp()
    .setFooter({
      text: brand.footer.text,
      iconURL: brand.footer.iconURL
    });

  if (fields && fields.length > 0) {
    embed.addFields(fields);
  }

  return embed;
}

/**
 * Creates a standard FLOZ Error/Access Denied Embed
 */
function createErrorEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(brand.colors.danger)
    .setTitle(`FLOZ // ${title.toUpperCase()}`)
    .setDescription(`> ${description || 'An unexpected error occurred. Please try again.'}`)
    .setTimestamp()
    .setFooter({
      text: brand.footer.text,
      iconURL: brand.footer.iconURL
    });
}

/**
 * Creates a standard FLOZ Moderation Log Embed
 */
function createModLogEmbed(data) {
  const {
    action,
    target,
    moderator,
    reason,
    duration,
    warningId,
    timestamp = new Date()
  } = data;

  const embed = new EmbedBuilder()
    .setColor(action.toLowerCase().includes('ban') || action.toLowerCase().includes('kick') ? brand.colors.danger : brand.colors.warning)
    .setTitle(`FLOZ // MODERATION — ${action.toUpperCase()}`)
    .setTimestamp(timestamp)
    .setFooter({
      text: brand.footer.text,
      iconURL: brand.footer.iconURL
    });

  const fields = [
    field('USER', target?.tag ? `${target} (\`${target.id}\`)` : `${target}`),
    field('ACTION', action),
    field('MODERATOR', moderator ? `${moderator}` : '`System / Console`')
  ];

  if (duration) {
    fields.push(field('DURATION', duration));
  }

  if (warningId) {
    fields.push(field('WARNING ID', `\`${warningId}\``));
  }

  fields.push(field('REASON', reason || 'No reason provided', false));

  embed.addFields(fields);
  return embed;
}

/**
 * Creates FLOZ AI Chat Response Embed
 */
function createAIResponseEmbed(query, response, lang = 'en', meta = {}) {
  const isThanglish = lang === 'thanglish' || lang === 'ta';
  const langBadge = isThanglish ? '🇮🇳 THANGLISH' : '🇬🇧 ENGLISH';

  return new EmbedBuilder()
    .setColor(brand.colors.ai)
    .setAuthor({
      name: `● FLOZ AI — ONLINE [${langBadge}]`,
      iconURL: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80'
    })
    .setDescription(response)
    .setTimestamp()
    .setFooter({
      text: `FLOZ AI • ${isThanglish ? 'Conversational Tamil + English' : 'Intelligent Community Assistant'}`,
      iconURL: brand.footer.iconURL
    });
}

/**
 * Creates FLOZ Rules Embed
 */
function createRulesEmbed(customRules = null) {
  const defaultRules = require('../config/rules');
  const config = customRules || defaultRules;

  const embed = new EmbedBuilder()
    .setColor(brand.colors.primary)
    .setTitle(config.title)
    .setDescription(config.description)
    .setTimestamp()
    .setFooter({
      text: config.footer,
      iconURL: brand.footer.iconURL
    });

  config.rules.forEach(rule => {
    embed.addFields({
      name: `\`${rule.number}\` // ${rule.title.toUpperCase()}`,
      value: rule.description,
      inline: false
    });
  });

  return embed;
}

/**
 * Creates Help Interactive Embed
 */
function createHelpEmbed(category = 'all') {
  const embed = new EmbedBuilder()
    .setColor(brand.colors.primary)
    .setTitle('FLOZ // COMMAND DASHBOARD')
    .setDescription(`> Welcome to **FLOZ // CORE**. Select a category below or explore the full command matrix.\n> Prefix: \`/\` (Slash Commands) • System Status: \`● ONLINE\``)
    .setTimestamp()
    .setFooter({
      text: brand.footer.text,
      iconURL: brand.footer.iconURL
    });

  const categories = {
    moderation: {
      title: '🛡️ MODERATION & SECURITY',
      commands: [
        { name: '/lock', desc: 'Lock the current channel for @everyone', usage: '`/lock`', perm: 'Manage Channels' },
        { name: '/unlock', desc: 'Unlock the current channel', usage: '`/unlock`', perm: 'Manage Channels' },
        { name: '/slowmode', desc: 'Set channel slowmode cooldown', usage: '`/slowmode <5s|10s|30s|1m|5m|10m|1h|off>`', perm: 'Manage Channels' },
        { name: '/clear', desc: 'Bulk purge messages from channel', usage: '`/clear <1-100>`', perm: 'Manage Messages' },
        { name: '/mute', desc: 'Temporarily timeout a member', usage: '`/mute <user> <10s|10m|1h|1d|7d> [reason]`', perm: 'Moderate Members' },
        { name: '/unmute', desc: 'Remove timeout from member', usage: '`/unmute <user> [reason]`', perm: 'Moderate Members' },
        { name: '/kick', desc: 'Kick a member from server', usage: '`/kick <user> [reason]`', perm: 'Kick Members' },
        { name: '/ban', desc: 'Ban a member permanently', usage: '`/ban <user> [reason]`', perm: 'Ban Members' },
        { name: '/unban', desc: 'Unban a user by ID', usage: '`/unban <user_id> [reason]`', perm: 'Ban Members' },
        { name: '/warn', desc: 'Issue a formal warning to user', usage: '`/warn <user> <reason>`', perm: 'Moderate Members' },
        { name: '/warnings', desc: 'Display user warning history', usage: '`/warnings <user>`', perm: 'Moderate Members' }
      ]
    },
    member: {
      title: '👤 MEMBER MANAGEMENT',
      commands: [
        { name: '/nick', desc: "Change a member's server nickname", usage: '`/nick <user> <new_name>`', perm: 'Manage Nicknames' }
      ]
    },
    info: {
      title: 'ℹ️ INFORMATION & UTILITY',
      commands: [
        { name: '/rules', desc: 'Display official server rules in futuristic embed', usage: '`/rules`', perm: 'Everyone' },
        { name: '/help', desc: 'Open interactive command dashboard', usage: '`/help [category]`', perm: 'Everyone' },
        { name: '/status', desc: 'Display bot status, latency, memory, uptime', usage: '`/status`', perm: 'Everyone' }
      ]
    },
    ai: {
      title: '🧠 FLOZ AI & ASSISTANT',
      commands: [
        { name: '/ai', desc: 'Ask FLOZ AI for coding, debugging, Linux, or ideas', usage: '`/ai <prompt>`', perm: 'Everyone' },
        { name: '/language', desc: 'Switch AI language between 🇬🇧 English & 🇮🇳 Thanglish', usage: '`/language [mode]`', perm: 'Everyone' },
        { name: '/config', desc: 'Configure log channel, rules channel, and settings', usage: '`/config <setting> <value>`', perm: 'Administrator' }
      ]
    }
  };

  if (category !== 'all' && categories[category]) {
    const cat = categories[category];
    embed.setTitle(`FLOZ // ${cat.title}`);
    cat.commands.forEach(cmd => {
      embed.addFields({
        name: `\`${cmd.name}\``,
        value: `> ${cmd.desc}\n• **Usage:** \`${cmd.usage}\`\n• **Perm:** \`${cmd.perm}\``,
        inline: false
      });
    });
  } else {
    Object.values(categories).forEach(cat => {
      const cmdList = cat.commands.map(c => `\`${c.name}\``).join('  ');
      embed.addFields({
        name: cat.title,
        value: cmdList,
        inline: false
      });
    });
    embed.addFields({
      name: '`NAVIGATION`',
      value: 'Use the dropdown menu below to view detailed usages and permissions for each category.',
      inline: false
    });
  }

  return embed;
}

module.exports = {
  field,
  createSuccessEmbed,
  createErrorEmbed,
  createModLogEmbed,
  createAIResponseEmbed,
  createRulesEmbed,
  createHelpEmbed
};
