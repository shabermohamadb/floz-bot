/**
 * FLOZ // BRAND IDENTITY & DESIGN SYSTEM
 * Futuristic, Premium, Minimal, Developer-focused digital command center tokens
 */

module.exports = {
  name: 'FLOZ',
  systemName: 'FLOZ // CORE',
  aiName: 'FLOZ AI',
  tagline: "FLOZ's own digital command center",
  version: '2.4.0-CORE',

  // Futuristic Palette
  colors: {
    primary: 0x00F0FF,     // Neon Cyber Cyan
    accent: 0x6366F1,      // Deep Indigo / Electric Violet
    success: 0x10B981,     // Emerald Matrix
    warning: 0xF59E0B,     // Solar Amber
    danger: 0xEF4444,      // Crimson Core
    muted: 0x64748B,       // Slate Steel
    dark: 0x0F172A,        // Deep Void Obsidian
    ai: 0x38BDF8,          // Sky Pulse
    purple: 0x8B5CF6       // Neon Pulse
  },

  // Color Hex Strings for Web UI & Embed Formatting
  hex: {
    primary: '#00F0FF',
    accent: '#6366F1',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
    background: '#0B0F19',
    surface: '#111827',
    border: 'rgba(255, 255, 255, 0.08)'
  },

  // System Badges & Icons
  icons: {
    online: '●',
    lightning: '⚡',
    ai: '🧠',
    shield: '🛡️',
    terminal: '💻',
    lock: '🔒',
    unlock: '🔓',
    gear: '⚙️',
    sparkles: '✨',
    check: '✓',
    cross: '✕',
    info: 'ℹ️'
  },

  // Dynamic Status Rotation
  statusRotation: [
    { name: '● FLOZ // ONLINE', type: 0 },         // Playing
    { name: '⚡ FLOZ CORE // ACTIVE', type: 3 },     // Watching
    { name: '◉ FLOZ AI — ONLINE', type: 0 },         // Playing
    { name: '🛡️ FLOZ NETWORK SECURE', type: 3 },   // Watching
    { name: '🌐 Digital Command Center', type: 0 }  // Playing
  ],

  // Footer Branding
  footer: {
    text: 'FLOZ // CORE • DIGITAL COMMAND CENTER',
    iconURL: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80'
  }
};
