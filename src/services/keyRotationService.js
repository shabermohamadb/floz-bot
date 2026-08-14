/**
 * FLOZ // OPENROUTER MULTI-KEY ROTATION SYSTEM
 * Secure, server-side managed API key pool with automatic failover,
 * cooldown tracking, and rate-limit mitigation.
 */

const logger = require('../utils/logger');

class KeyPoolManager {
  constructor() {
    this.keys = [];
    this.currentIndex = 0;
    this.defaultCooldownMs = 3 * 60 * 1000; // 3 minutes cooldown
    this.initPool();
  }

  /**
   * Masks sensitive API keys for safe telemetry logging
   * e.g. "sk-or-v1-d44a62...e04f"
   */
  static maskKey(rawKey) {
    if (!rawKey || typeof rawKey !== 'string') return 'invalid_key';
    const clean = rawKey.trim();
    if (clean.length <= 12) return '***';
    const prefix = clean.substring(0, 8);
    const suffix = clean.substring(clean.length - 4);
    return `${prefix}...${suffix}`;
  }

  /**
   * Initializes or refreshes keys from environment variables
   */
  initPool() {
    const rawList = [];

    // 1. Check comma-separated OPENROUTER_API_KEYS
    if (process.env.OPENROUTER_API_KEYS) {
      const parts = process.env.OPENROUTER_API_KEYS.split(',').map(k => k.trim()).filter(Boolean);
      rawList.push(...parts);
    }

    // 2. Check numbered keys (OPENROUTER_API_KEY_1, OPENROUTER_API_KEY_2, etc.)
    for (let i = 1; i <= 20; i++) {
      const k = process.env[`OPENROUTER_API_KEY_${i}`];
      if (k && typeof k === 'string' && k.trim()) {
        rawList.push(k.trim());
      }
    }

    // 3. Check legacy single OPENROUTER_API_KEY
    if (process.env.OPENROUTER_API_KEY) {
      rawList.push(process.env.OPENROUTER_API_KEY.trim());
    }

    // De-duplicate valid sk-or keys
    const uniqueKeys = [...new Set(rawList)].filter(k => k.startsWith('sk-or-'));

    this.keys = uniqueKeys.map((key, index) => ({
      id: `key_${index + 1}`,
      rawKey: key,
      masked: KeyPoolManager.maskKey(key),
      label: `Key #${index + 1} (${KeyPoolManager.maskKey(key)})`,
      status: 'AVAILABLE', // AVAILABLE | ACTIVE | COOLDOWN | EXHAUSTED
      cooldownUntil: 0,
      requestCount: 0,
      successCount: 0,
      failureCount: 0,
      rateLimitCount: 0,
      lastUsedAt: null,
      lastError: null
    }));

    if (this.keys.length > 0) {
      logger.success(`Key Rotation Pool initialized with ${this.keys.length} secure OpenRouter keys.`);
    } else {
      logger.warn('Key Rotation Pool initialized with 0 OpenRouter keys.');
    }
  }

  /**
   * Gets the next usable key, automatically restoring cooled down keys
   */
  getNextAvailableKey() {
    if (this.keys.length === 0) return null;

    const now = Date.now();

    // Restore any keys whose cooldown has expired
    for (const key of this.keys) {
      if (key.status === 'COOLDOWN' && key.cooldownUntil <= now) {
        key.status = 'AVAILABLE';
        key.cooldownUntil = 0;
        logger.info(`Cooldown expired for ${key.label}. Key restored to AVAILABLE.`);
      }
    }

    // Find next available key starting from current rotation index
    for (let i = 0; i < this.keys.length; i++) {
      const idx = (this.currentIndex + i) % this.keys.length;
      const candidate = this.keys[idx];

      if (candidate.status === 'AVAILABLE' || candidate.status === 'ACTIVE') {
        this.currentIndex = idx;
        return candidate;
      }
    }

    return null;
  }

  /**
   * Marks key as rate-limited and triggers cooldown
   */
  markRateLimited(keyId, customCooldownMs = null, reason = 'Rate limit (429) / Quota reached') {
    const key = this.keys.find(k => k.id === keyId);
    if (!key) return;

    const cooldown = customCooldownMs || this.defaultCooldownMs;
    key.status = 'COOLDOWN';
    key.cooldownUntil = Date.now() + cooldown;
    key.rateLimitCount += 1;
    key.failureCount += 1;
    key.lastError = reason;

    const cooldownMinutes = Math.round(cooldown / 60000);
    logger.warn(`Rotating key: ${key.label} hit limit (${reason}). Entering ${cooldownMinutes}m cooldown.`);

    // Advance rotation index
    this.currentIndex = (this.currentIndex + 1) % this.keys.length;
  }

  /**
   * Marks key as failed with auth/fatal error
   */
  markFailed(keyId, reason = 'API Error') {
    const key = this.keys.find(k => k.id === keyId);
    if (!key) return;

    key.failureCount += 1;
    key.lastError = reason;

    if (reason.includes('401') || reason.includes('403') || reason.includes('Invalid API Key') || reason.includes('Unauthorized')) {
      key.status = 'EXHAUSTED';
      logger.error(`Key ${key.label} marked as EXHAUSTED due to auth error: ${reason}`);
    } else {
      this.markRateLimited(keyId, 60000, reason);
    }
  }

  /**
   * Marks key as successfully executed
   */
  markSuccess(keyId) {
    const key = this.keys.find(k => k.id === keyId);
    if (!key) return;

    key.status = 'AVAILABLE';
    key.successCount += 1;
    key.requestCount += 1;
    key.lastUsedAt = new Date().toISOString();
  }

  /**
   * Executes an asynchronous task with automatic multi-key rotation and smart retries
   * @param {Function} workerFn - Function(rawKey, keyMeta) returning Promise<result>
   * @returns {Promise<{ success: boolean, data?: any, error?: string, exhausted?: boolean, attempts: number }>}
   */
  async executeWithRotation(workerFn) {
    if (this.keys.length === 0) {
      return { success: false, error: 'No API keys configured in rotation pool.', exhausted: true, attempts: 0 };
    }

    const maxAttempts = this.keys.length;
    let attempts = 0;
    const attemptedKeyIds = new Set();

    while (attempts < maxAttempts) {
      const activeKey = this.getNextAvailableKey();

      if (!activeKey || attemptedKeyIds.has(activeKey.id)) {
        break; // All currently available keys have been attempted in this round
      }

      attemptedKeyIds.add(activeKey.id);
      attempts++;
      activeKey.status = 'ACTIVE';
      activeKey.requestCount++;

      try {
        const result = await workerFn(activeKey.rawKey, activeKey);

        // Success condition
        if (result && result.success) {
          this.markSuccess(activeKey.id);
          return {
            success: true,
            data: result.data,
            keyLabel: activeKey.label,
            attempts
          };
        }

        // Handle specific failure responses
        const errorMsg = result?.error || 'Unknown API failure';
        const isRateLimit = result?.isRateLimit ||
                            errorMsg.includes('429') ||
                            errorMsg.includes('quota') ||
                            errorMsg.includes('rate limit') ||
                            errorMsg.includes('limit reached') ||
                            errorMsg.includes('No endpoints found') ||
                            errorMsg.includes('temporarily unavailable');

        if (isRateLimit) {
          this.markRateLimited(activeKey.id, this.defaultCooldownMs, errorMsg);
        } else {
          this.markFailed(activeKey.id, errorMsg);
        }
      } catch (err) {
        const errorMsg = err.message || 'Execution error';
        const isRateLimit = errorMsg.includes('429') || errorMsg.includes('rate limit') || errorMsg.includes('quota');

        if (isRateLimit) {
          this.markRateLimited(activeKey.id, this.defaultCooldownMs, errorMsg);
        } else {
          this.markFailed(activeKey.id, errorMsg);
        }
      }
    }

    logger.warn(`All ${attempts} OpenRouter keys in pool are currently exhausted or on cooldown.`);
    return {
      success: false,
      error: 'All keys in pool are currently exhausted or on cooldown.',
      exhausted: true,
      attempts
    };
  }

  /**
   * Returns safe server-side statistics without exposing raw secret keys
   */
  getPoolStats() {
    const now = Date.now();
    return {
      totalKeys: this.keys.length,
      availableKeys: this.keys.filter(k => k.status === 'AVAILABLE' || (k.status === 'COOLDOWN' && k.cooldownUntil <= now)).length,
      cooldownKeys: this.keys.filter(k => k.status === 'COOLDOWN' && k.cooldownUntil > now).length,
      exhaustedKeys: this.keys.filter(k => k.status === 'EXHAUSTED').length,
      keys: this.keys.map(k => {
        const isCooled = k.status === 'COOLDOWN' && k.cooldownUntil > now;
        const cooldownRemainingSeconds = isCooled ? Math.max(0, Math.round((k.cooldownUntil - now) / 1000)) : 0;

        return {
          id: k.id,
          label: k.label,
          masked: k.masked,
          status: isCooled ? 'COOLDOWN' : (k.status === 'COOLDOWN' ? 'AVAILABLE' : k.status),
          cooldownRemainingSeconds,
          requestCount: k.requestCount,
          successCount: k.successCount,
          failureCount: k.failureCount,
          rateLimitCount: k.rateLimitCount,
          lastUsedAt: k.lastUsedAt
        };
      })
    };
  }
}

const keyPoolManager = new KeyPoolManager();

module.exports = {
  keyPoolManager,
  KeyPoolManager
};
