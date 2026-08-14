# ⚡ FLOZ // ULTIMATE DISCORD BOT & DIGITAL COMMAND CENTER

```
  ███████╗██╗      ██████╗ ███████╗    ██╗██████╗ 
  ██╔════╝██║     ██╔═══██╗╚══███╔╝   ██╔╝██╔══██╗
  █████╗  ██║     ██║   ██║  ███╔╝   ██╔╝ ██████╔╝
  ██╔══╝  ██║     ██║   ██║ ███╔╝   ██╔╝  ██╔══██╗
  ██║     ███████╗╚██████╔╝███████╗██╔╝   ██████╔╝
  ╚═╝     ╚══════╝ ╚═════╝ ╚══════╝╚═╝    ╚═════╝ 
```

**FLOZ // CORE** is a digital command center and AI assistant engineered for modern technology startup and developer community Discord servers.

Combining **Server Management**, **Permission & Role Hierarchy Security**, **Persistent Moderation Vault**, **FLOZ AI Assistant (English & Thanglish modes)**, and a **Dark Futuristic SaaS Web Command Center**.

---

## 🚀 Key Subsystems

### 1. 🛡️ Server Control & Moderation
- **Channel Controls**: `/lock`, `/unlock`, `/slowmode <5s|10s|30s|1m|5m|10m|1h|off>`, `/clear <1-100>`.
- **Member Disciplinary Actions**: `/mute <user> <duration> [reason]`, `/unmute <user>`, `/kick <user> [reason]`, `/ban <user> [reason] [delete_days]`, `/unban <user_id> [reason]`, `/nick <user> [name]`.
- **Persistent Warning Vault**: `/warn <user> <reason>`, `/warnings <user>` (stores User, Moderator, Reason, Date, Time, and unique `WARN-XXXX` IDs).
- **Auto-Unmute Watchdog**: Background worker tracking timeout expiration and clearing active penalties.

### 2. 🔒 Multi-Layer Permission & Role Hierarchy Guard
- **Strict Hierarchy Check**: Prevents moderators from punishing members with equal or higher roles than themselves.
- **Bot Hierarchy Check**: Validates bot permission levels and hierarchy before attempting moderation actions.
- **Protected Accounts**: Prevents moderation actions against server owners or the bot itself.
- **Futuristic Error Embeds**: `FLOZ // ACCESS DENIED` responses with clear, friendly guidance instead of raw stack traces.

### 3. 🧠 FLOZ AI Community Teammate (Dual Language Modes)
- **Multi-Domain Intelligence**: Coding, debugging, Linux/sysadmin, system architecture, UI/UX, career guidance, and brainstorming.
- **🇬🇧 English Mode**: Fluent, friendly, developer-focused technical English.
- **🇮🇳 Thanglish Mode**: Natural colloquial Tamil + English mixed language (*"Linux-la Java install panna mudila"* -> step-by-step friendly tech guide).
- **Conversational Memory**: Remembers session context, previous messages, code snippets, and individual language preferences.
- **Smart Help**: Detects vague error queries (*"I have an error"*) and intelligently prompts for error traces, code, and environment details.

### 4. 🌐 Web Command Center & AI Chat UI
- **URL**: `http://localhost:3000`
- **Dark Futuristic SaaS Theme**: Deep obsidian, glassmorphism, glowing telemetry badges, and custom scrollbars.
- **Live AI Terminal**: Interactive chat with markdown formatting, syntax highlighting, copy-code button, typing indicator, and language switcher.
- **Interactive Mod Console**: Quick-action buttons for channel locks, slowmode, mutes, kicks, bans, warnings, and warning pardoning.
- **Audit Logs Explorer**: Searchable and filterable table by action, user, moderator, and date.
- **Discord Interaction Simulator**: Test slash commands and preview embeds directly in the browser.

---

## 📦 Quick Start & Installation

### Prerequisites
- Node.js `v18.0.0` or higher
- npm

### 1. Install Dependencies
```bash
cd /home/shaber/.gemini/antigravity/scratch/floz-bot
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Edit `.env`:
```ini
# Discord Bot Credentials (from https://discord.com/developers/applications)
DISCORD_TOKEN=your_bot_token_here
CLIENT_ID=your_client_id_here
GUILD_ID=optional_guild_id_for_instant_sync

# Google Gemini AI Key (from https://aistudio.google.com/)
GEMINI_API_KEY=your_gemini_api_key_here

# Web Console Port
PORT=3000
```

### 3. Run Test Suite
```bash
npm test
```

### 4. Launch FLOZ // CORE
```bash
npm start
```
Open **`http://localhost:3000`** in your browser to access the live Command Center!

---

## 📑 Complete Command Matrix

| Command | Category | Required Permission | Description |
| :--- | :--- | :--- | :--- |
| `/lock` | Moderation | Manage Channels | Lock channel for normal members |
| `/unlock` | Moderation | Manage Channels | Unlock channel |
| `/slowmode` | Moderation | Manage Channels | Set cooldown (`5s`, `10s`, `30s`, `1m`, `5m`, `10m`, `1h`, `off`) |
| `/clear` | Moderation | Manage Messages | Bulk delete 1-100 messages (<= 14 days) |
| `/mute` | Moderation | Moderate Members | Temporary timeout (`10s`, `10m`, `1h`, `1d`, `7d`) |
| `/unmute` | Moderation | Moderate Members | Remove timeout |
| `/kick` | Moderation | Kick Members | Kick member from server |
| `/ban` | Moderation | Ban Members | Permanently ban member |
| `/unban` | Moderation | Ban Members | Revoke ban by user ID |
| `/warn` | Moderation | Moderate Members | Issue formal warning with `WARN-XXXX` ID |
| `/warnings` | Moderation | Moderate Members | View member warning history |
| `/nick` | Member | Manage Nicknames | Change member nickname |
| `/rules` | Information | Everyone | Display official server guidelines |
| `/help` | Information | Everyone | Interactive command matrix & dropdown menu |
| `/status` | Information | Everyone | System telemetry, ping, uptime, memory |
| `/ai` | AI Assistant | Everyone | Ask FLOZ AI for technical help & coding |
| `/language` | AI Assistant | Everyone | Switch between 🇬🇧 English & 🇮🇳 Thanglish |
| `/config` | Config | Administrator | Set log channel, rules channel, and AI defaults |

---

## 🏗️ Architecture & Extensibility

```
floz-bot/
├── src/
│   ├── index.js                     # Main bot & web server entrypoint
│   ├── config/                      # Brand tokens and default rules
│   ├── database/                    # Persistent storage & repository layer
│   ├── utils/                       # Duration parser, permission checks, embed builder, logger
│   ├── services/                    # AI engine, moderation service, logging, config
│   ├── commands/                    # Modular slash commands (moderation, member, info, ai, config)
│   ├── events/                      # Discord gateway event handlers
│   └── web/                         # Express API, REST routes, and Dark Futuristic SaaS UI
├── tests/                           # Comprehensive automated test suite
├── data/                            # Persistent database storage
└── package.json
```

Designed with a modular service-oriented architecture, ready for plug-and-play expansions including Tickets, Auto-moderation, Server Analytics, and XP/Leveling systems.
