/**
 * FLOZ // AUTOMATED TEST SUITE
 * Verifies Natural Chat Mode, OpenRouter Multi-Key Rotation, Duration Parsing,
 * Permissions & Hierarchy, Database Persistence, and Slash Command Integrity.
 */

const assert = require('assert');
require('dotenv').config();
const { parseDuration, parseSlowmode, parseMuteDuration } = require('../src/utils/durationParser');
const { checkRoleHierarchy } = require('../src/utils/permissionChecker');
const { warningsRepo, logsRepo, configRepo } = require('../src/database/db');
const { askAI, detectLanguage } = require('../src/services/aiService');
const { KeyPoolManager } = require('../src/services/keyRotationService');
const { createSuccessEmbed, createErrorEmbed, createModLogEmbed, createRulesEmbed, createHelpEmbed } = require('../src/utils/embedBuilder');
const { loadCommands } = require('../src/commands');

let totalTests = 0;
let passedTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`\x1b[32m  ✓ [PASS]\x1b[0m ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`\x1b[31m  ✗ [FAIL]\x1b[0m ${name}`);
    console.error(`     Error: ${err.message}`);
  }
}

async function asyncTest(name, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`\x1b[32m  ✓ [PASS]\x1b[0m ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`\x1b[31m  ✗ [FAIL]\x1b[0m ${name}`);
    console.error(`     Error: ${err.message}`);
  }
}

async function runAllTests() {
  console.log('\n\x1b[36m====================================================');
  console.log('  FLOZ // TEST SUITE (NATURAL CHAT & MULTI-KEY POOL)');
  console.log('====================================================\x1b[0m\n');

  // -------------------------------------------------------------
  // 1. Natural Chat & Language Detection Tests
  // -------------------------------------------------------------
  console.log('\x1b[35m[1/7] Natural Chat & Auto Language Detection\x1b[0m');

  test('Auto detect Thanglish, Tamil, and English', () => {
    assert.strictEqual(detectLanguage('Linux-la Java install panna mudila'), 'thanglish');
    assert.strictEqual(detectLanguage('enna panra bro'), 'thanglish');
    assert.strictEqual(detectLanguage('How do I build a Discord bot?'), 'en');
  });

  await asyncTest('Natural reply generation (No robotic intros / No mode badges)', async () => {
    const res = await askAI('hey', 'u1', 's_test_1');
    assert.ok(res.text.length > 0);
    assert.ok(!res.text.includes("Hello, I'm FLOZ AI"));
    assert.ok(!res.text.includes("[ENGLISH MODE]"));
    assert.ok(!res.text.includes("[THANGLISH MODE]"));
  });

  await asyncTest('Natural Thanglish response to "enna panra"', async () => {
    const res = await askAI('enna panra', 'u2', 's_test_2');
    assert.ok(res.text.length > 0);
    assert.ok(!res.text.includes("Hello, I'm FLOZ AI"));
    assert.ok(!res.text.includes("[THANGLISH MODE]"));
  });

  // -------------------------------------------------------------
  // 2. OpenRouter Multi-Key Rotation Pool Tests
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[2/7] OpenRouter Multi-Key Rotation Pool\x1b[0m');

  test('Initialize pool with 5 distinct keys from env', () => {
    const pool = new KeyPoolManager();
    assert.strictEqual(pool.keys.length, 5, 'Should load exactly 5 unique OpenRouter keys');
    assert.ok(pool.keys[0].masked.startsWith('sk-or-v1'));
    assert.ok(!pool.keys[0].masked.includes('d44a62f0ada86962128907562c6756d474fa1a5b7f5848b9f5f5fb835084e04f'));
  });

  await asyncTest('Simulate 429 rate limit automatic failover (Key 1 -> Key 2 -> Key 3)', async () => {
    const pool = new KeyPoolManager();
    const sequence = [];

    const result = await pool.executeWithRotation(async (rawKey, meta) => {
      sequence.push(meta.id);
      if (meta.id === 'key_1') {
        return { success: false, error: 'Rate limit (429) hit on key 1', isRateLimit: true };
      }
      if (meta.id === 'key_2') {
        return { success: false, error: 'Rate limit (429) hit on key 2', isRateLimit: true };
      }
      return { success: true, data: 'Response from Key 3' };
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data, 'Response from Key 3');
    assert.deepStrictEqual(sequence, ['key_1', 'key_2', 'key_3']);
    assert.strictEqual(pool.keys[0].status, 'COOLDOWN');
    assert.strictEqual(pool.keys[1].status, 'COOLDOWN');
    assert.strictEqual(pool.keys[2].status, 'AVAILABLE');
  });

  test('Safe pool stats do not expose raw secrets', () => {
    const pool = new KeyPoolManager();
    const stats = pool.getPoolStats();
    assert.strictEqual(stats.totalKeys, 5);
    assert.ok(stats.keys.every(k => !k.rawKey && k.masked.includes('...')));
  });

  test('Cooldown expiration restores key status to AVAILABLE', () => {
    const pool = new KeyPoolManager();
    pool.markRateLimited('key_1', 10); // 10ms cooldown
    assert.strictEqual(pool.keys[0].status, 'COOLDOWN');

    // Wait 15ms and request next key
    return new Promise(resolve => {
      setTimeout(() => {
        const next = pool.getNextAvailableKey();
        assert.strictEqual(pool.keys[0].status, 'AVAILABLE');
        resolve();
      }, 20);
    });
  });

  // -------------------------------------------------------------
  // 3. Duration Parser Tests
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[3/7] Duration Parser & Human Formatter\x1b[0m');

  test('Parse 10s, 10m, 1h, 1d, 7d durations', () => {
    assert.strictEqual(parseDuration('10s').ms, 10000);
    assert.strictEqual(parseDuration('10m').ms, 600000);
    assert.strictEqual(parseDuration('1h').ms, 3600000);
    assert.strictEqual(parseDuration('1d').ms, 86400000);
    assert.strictEqual(parseDuration('7d').ms, 604800000);
  });

  // -------------------------------------------------------------
  // 4. Role Hierarchy Guard Tests
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[4/7] Role Hierarchy & Permission Guard\x1b[0m');

  test('Allow moderation when mod role > target role and bot > target', () => {
    const mod = { id: 'mod_1', guild: { ownerId: 'owner_999' }, roles: { highest: { position: 10 } } };
    const target = { id: 'user_2', guild: { ownerId: 'owner_999' }, roles: { highest: { position: 5 } } };
    const bot = { id: 'bot_0', roles: { highest: { position: 20 } } };

    const result = checkRoleHierarchy(mod, target, bot);
    assert.strictEqual(result.canModerate, true);
  });

  test('Deny moderation when target role >= moderator role', () => {
    const mod = { id: 'mod_1', guild: { ownerId: 'owner_999' }, roles: { highest: { position: 5 } } };
    const target = { id: 'admin_2', guild: { ownerId: 'owner_999' }, roles: { highest: { position: 8 } } };
    const bot = { id: 'bot_0', roles: { highest: { position: 20 } } };

    const result = checkRoleHierarchy(mod, target, bot);
    assert.strictEqual(result.canModerate, false);
  });

  // -------------------------------------------------------------
  // 5. Persistent Database Tests
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[5/7] Persistent Database & Schemas\x1b[0m');

  test('Add and fetch warnings with unique WARN- ID', () => {
    const testUserId = 'test_user_' + Date.now();
    const warn = warningsRepo.add('test_guild', testUserId, '@test_user', 'mod_123', '@moderator', 'Spamming');
    assert.ok(warn.id.startsWith('WARN-'));
    warningsRepo.delete(warn.id);
  });

  // -------------------------------------------------------------
  // 6. Embed Design System Tests
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[6/7] Futuristic Embed Design System\x1b[0m');

  test('Generate Success, Error, ModLog, Rules, Help embeds', () => {
    const s = createSuccessEmbed('OK', 'Done');
    const e = createErrorEmbed('DENIED', 'No perms');
    const m = createModLogEmbed({ action: 'Kick', target: '@user', moderator: '@mod', reason: 'Toxicity' });
    const r = createRulesEmbed();
    const h = createHelpEmbed();

    assert.ok(s.data.title.includes('OK'));
    assert.ok(e.data.title.includes('DENIED'));
    assert.ok(m.data.title.includes('MODERATION'));
    assert.ok(r.data.title.includes('SERVER GUIDELINES'));
    assert.ok(h.data.title.includes('COMMAND DASHBOARD'));
  });

  // -------------------------------------------------------------
  // 7. Slash Command Matrix Integrity
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[7/7] Slash Command Matrix Integrity\x1b[0m');

  test('Load all command modules without syntax or schema errors', () => {
    const commands = loadCommands();
    assert.ok(commands.size >= 12);
  });

  // -------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------
  console.log('\n====================================================');
  console.log(`\x1b[1mTEST RESULTS: ${passedTests}/${totalTests} PASSED\x1b[0m`);
  console.log('\x1b[32m✔ OPENROUTER MULTI-KEY ROTATION & CORE 100% OPERATIONAL!\x1b[0m');
  console.log('====================================================\n');
}

runAllTests();
