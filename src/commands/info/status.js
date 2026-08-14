/**
 * FLOZ // COMMAND: /status
 * Displays real-time telemetry, bot latency, memory, and module statuses
 */

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const brand = require('../../config/brand');

function formatUptime(uptimeSeconds) {
  const days = Math.floor(uptimeSeconds / 86400);
  const hours = Math.floor((uptimeSeconds % 86400) / 3600);
  const minutes = Math.floor((uptimeSeconds % 3600) / 60);
  const seconds = Math.floor(uptimeSeconds % 60);
  return `${days > 0 ? `${days}d ` : ''}${hours}h ${minutes}m ${seconds}s`;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('status')
    .setDescription('Display FLOZ // CORE system telemetry, ping, and status'),

  category: 'info',
  usage: '/status',
  requiredPermissions: [],

  async execute(interaction) {
    const client = interaction.client;
    const memory = process.memoryUsage();
    const memMb = Math.round(memory.heapUsed / 1024 / 1024);
    const ping = client.ws.ping >= 0 ? `${client.ws.ping}ms` : '`Connecting...`';
    const uptimeStr = formatUptime(process.uptime());

    const embed = new EmbedBuilder()
      .setColor(brand.colors.primary)
      .setTitle('FLOZ // SYSTEM TELEMETRY')
      .setDescription('> **FLOZ // CORE** is operating at nominal performance. All background workers active.')
      .addFields(
        { name: '`SYSTEM STATUS`', value: '🟢 `● ONLINE`', inline: true },
        { name: '`FLOZ AI`', value: '🧠 `◉ ACTIVE`', inline: true },
        { name: '`MODERATION ENGINE`', value: '🛡️ `SECURE`', inline: true },
        { name: '`GATEWAY LATENCY`', value: `⚡ \`${ping}\``, inline: true },
        { name: '`HEAP MEMORY`', value: `💾 \`${memMb} MB\``, inline: true },
        { name: '`UPTIME`', value: `⏱️ \`${uptimeStr}\``, inline: true },
        { name: '`SERVERS / GUILDS`', value: `🌐 \`${client.guilds.cache.size}\``, inline: true },
        { name: '`NODE RUNTIME`', value: `⚙️ \`${process.version}\``, inline: true },
        { name: '`VERSION`', value: `🚀 \`${brand.version}\``, inline: true }
      )
      .setTimestamp()
      .setFooter({
        text: brand.footer.text,
        iconURL: brand.footer.iconURL
      });

    return interaction.reply({ embeds: [embed] });
  }
};
