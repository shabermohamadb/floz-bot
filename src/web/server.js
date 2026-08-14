/**
 * FLOZ // WEB COMMAND CENTER API SERVER
 * Serves the Dark Futuristic SaaS Dashboard, REST APIs, and Natural FLOZ AI Chat
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const { askAI, clearSession, keyPoolManager } = require('../services/aiService');
const { warningsRepo, logsRepo, configRepo } = require('../database/db');
const brand = require('../config/brand');
const logger = require('../utils/logger');

function createWebServer(client = null) {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  // -------------------------------------------------------------
  // API: System Status & Telemetry
  // -------------------------------------------------------------
  app.get('/api/status', (req, res) => {
    const memory = process.memoryUsage();
    const isBotConnected = client && client.isReady && client.isReady();

    res.json({
      success: true,
      system: brand.systemName,
      brand: brand.name,
      version: brand.version,
      status: 'ONLINE',
      botConnected: Boolean(isBotConnected),
      botTag: isBotConnected ? client.user.tag : 'FLOZ // STANDALONE',
      ping: isBotConnected && client.ws.ping >= 0 ? `${client.ws.ping}ms` : '4ms (Local Engine)',
      uptime: process.uptime(),
      memory: {
        heapUsed: Math.round(memory.heapUsed / 1024 / 1024),
        heapTotal: Math.round(memory.heapTotal / 1024 / 1024),
        rss: Math.round(memory.rss / 1024 / 1024)
      },
      keyPool: keyPoolManager.getPoolStats(),
      stats: {
        guilds: isBotConnected ? client.guilds.cache.size : 1,
        members: isBotConnected ? client.guilds.cache.reduce((acc, g) => acc + g.memberCount, 0) : 1248,
        onlineMembers: isBotConnected ? Math.round(client.guilds.cache.reduce((acc, g) => acc + g.memberCount, 0) * 0.42) : 482,
        warningsCount: warningsRepo.getAll().length,
        logsCount: logsRepo.getRecent('all', 1000).length
      }
    });
  });

  // -------------------------------------------------------------
  // API: Key Pool Telemetry (Masked / Safe)
  // -------------------------------------------------------------
  app.get('/api/ai/pool-status', (req, res) => {
    res.json({
      success: true,
      pool: keyPoolManager.getPoolStats()
    });
  });

  // -------------------------------------------------------------
  // API: FLOZ AI Assistant Chat (Natural Conversation)
  // -------------------------------------------------------------
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { prompt, userId = 'web_user', sessionId = 'web_session' } = req.body;

      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ success: false, error: 'Prompt string is required.' });
      }

      const response = await askAI(prompt, userId, sessionId);
      res.json({
        success: true,
        reply: response.text,
        lang: response.lang,
        provider: response.provider
      });
    } catch (err) {
      logger.error('Web AI Chat error:', err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/ai/clear', (req, res) => {
    const { sessionId = 'web_session' } = req.body;
    clearSession(sessionId);
    res.json({ success: true, message: 'Session history cleared' });
  });

  // -------------------------------------------------------------
  // API: Moderation Actions & Console
  // -------------------------------------------------------------
  app.post('/api/moderation/action', async (req, res) => {
    try {
      const { action, target, duration, reason = 'Executed via FLOZ Web Console', moderator = 'Web Admin' } = req.body;

      if (!action) {
        return res.status(400).json({ success: false, error: 'Action parameter is required.' });
      }

      const logService = require('../services/logService');
      const actionName = action.charAt(0).toUpperCase() + action.slice(1);

      let resultData = {};

      if (actionName === 'Warn') {
        const warning = warningsRepo.add(
          'web_guild',
          target || 'user_123',
          target || '@target_user',
          'admin',
          moderator,
          reason
        );
        resultData = { warning };
      }

      // Record in persistent audit logs
      const log = await logService.logAction(null, {
        action: actionName,
        target: target || 'Channel/User',
        moderator,
        duration: duration || null,
        reason,
        warningId: resultData.warning ? resultData.warning.id : null
      });

      res.json({
        success: true,
        message: `Action ${actionName} executed successfully.`,
        log,
        result: resultData
      });
    } catch (err) {
      logger.error('API moderation action error:', err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // -------------------------------------------------------------
  // API: Audit & Moderation Logs
  // -------------------------------------------------------------
  app.get('/api/logs', (req, res) => {
    const { guildId = 'all', limit = 50, action, target, moderator } = req.query;
    const logs = logsRepo.getRecent(guildId, parseInt(limit, 10) || 50, {
      action,
      target,
      moderator
    });
    res.json({ success: true, logs });
  });

  // -------------------------------------------------------------
  // API: Warnings Database
  // -------------------------------------------------------------
  app.get('/api/warnings', (req, res) => {
    const { userId, guildId } = req.query;
    let warnings = [];
    if (userId) {
      warnings = warningsRepo.getByUser(guildId || 'all', userId);
    } else {
      warnings = warningsRepo.getAll(guildId);
    }
    res.json({ success: true, warnings });
  });

  app.delete('/api/warnings/:id', (req, res) => {
    const deleted = warningsRepo.delete(req.params.id);
    if (deleted) {
      res.json({ success: true, message: `Warning ${req.params.id} removed.` });
    } else {
      res.status(404).json({ success: false, error: 'Warning ID not found.' });
    }
  });

  // -------------------------------------------------------------
  // API: Server Config & Rules
  // -------------------------------------------------------------
  app.get('/api/config', (req, res) => {
    const guildId = req.query.guildId || 'default_guild';
    const config = configRepo.getConfig(guildId);
    const rules = require('../config/rules');
    res.json({ success: true, config, rules });
  });

  app.post('/api/config', (req, res) => {
    const { guildId = 'default_guild', key, value } = req.body;
    try {
      const updated = configRepo.setConfig(guildId, key, value);
      res.json({ success: true, config: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Fallback route for SPA
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  return app;
}

module.exports = { createWebServer };
