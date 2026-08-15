/**
 * FLOZ // ADMIN AUTHENTICATION SERVICE & MIDDLEWARE
 * Cryptographically secure password authentication, session token generation,
 * and route protection for FLOZ Web Command Center.
 */

const crypto = require('crypto');
const logger = require('../utils/logger');
const { db } = require('../database/db');

class AuthService {
  constructor() {
    this.sessions = new Map(); // token -> { createdAt, expiresAt }
    this.sessionTtlMs = 7 * 24 * 60 * 60 * 1000; // 7 days session lifetime
    this.initSecurity();
  }

  /**
   * Initializes or fetches password hash from persistent db / env
   */
  initSecurity() {
    if (!db.data.admin_security) {
      const defaultPassword = process.env.ADMIN_PASSWORD || 'floz@admin2026';
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = this.hashPassword(defaultPassword, salt);

      db.data.admin_security = {
        salt,
        hash,
        updated_at: new Date().toISOString()
      };
      db.save();
      logger.info('Initialized admin security credentials in database.');
    }
  }

  /**
   * Hash password with PBKDF2
   */
  hashPassword(password, salt) {
    return crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  }

  /**
   * Verify provided plaintext password against stored hash
   */
  verifyPassword(inputPassword) {
    if (!inputPassword || typeof inputPassword !== 'string') return false;

    // Check against DB hash
    const sec = db.data.admin_security;
    if (sec && sec.salt && sec.hash) {
      const computedHash = this.hashPassword(inputPassword, sec.salt);
      try {
        const hashBuf = Buffer.from(sec.hash, 'hex');
        const compBuf = Buffer.from(computedHash, 'hex');
        if (hashBuf.length === compBuf.length && crypto.timingSafeEqual(hashBuf, compBuf)) {
          return true;
        }
      } catch (_) {}
    }

    // Check against current .env ADMIN_PASSWORD if set
    const envPass = process.env.ADMIN_PASSWORD;
    if (envPass && inputPassword === envPass) {
      return true;
    }

    return false;
  }

  /**
   * Updates admin password securely
   */
  changePassword(currentPassword, newPassword) {
    if (!this.verifyPassword(currentPassword)) {
      throw new Error('Current password is incorrect.');
    }

    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters long.');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = this.hashPassword(newPassword, salt);

    db.data.admin_security = {
      salt,
      hash,
      updated_at: new Date().toISOString()
    };
    db.save();

    // Invalidate all existing sessions on password change for security
    this.sessions.clear();
    logger.success('Admin password successfully updated. All sessions revoked.');
    return true;
  }

  /**
   * Creates a new cryptographically random session token
   */
  createSession() {
    const token = 'floz_sec_' + crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const expiresAt = now + this.sessionTtlMs;

    this.sessions.set(token, {
      createdAt: now,
      expiresAt
    });

    return { token, expiresAt };
  }

  /**
   * Verifies if a token is active and valid
   */
  validateSession(token) {
    if (!token || typeof token !== 'string') return false;
    const session = this.sessions.get(token);
    if (!session) return false;

    if (Date.now() > session.expiresAt) {
      this.sessions.delete(token);
      return false;
    }

    return true;
  }

  /**
   * Revoke session token
   */
  revokeSession(token) {
    if (token) {
      this.sessions.delete(token);
    }
  }

  /**
   * Express middleware for protecting sensitive endpoints
   */
  requireAuth() {
    return (req, res, next) => {
      let token = null;

      // Extract from Authorization header: "Bearer <token>"
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7).trim();
      }

      // Or custom header: x-admin-token
      if (!token && req.headers['x-admin-token']) {
        token = String(req.headers['x-admin-token']).trim();
      }

      if (this.validateSession(token)) {
        req.adminSession = this.sessions.get(token);
        return next();
      }

      return res.status(401).json({
        success: false,
        error: 'ACCESS DENIED // Admin authentication required.',
        requiresLogin: true
      });
    };
  }
}

const authService = new AuthService();

module.exports = {
  authService,
  AuthService
};
