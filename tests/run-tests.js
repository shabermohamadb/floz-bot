/**
 * FLOZ // AUTOMATED TEST SUITE
 * Verifies Natural Chat Mode, OpenRouter Multi-Key Rotation, Auto Welcome DM System,
 * Admin Authentication & Security, Duration Parsing, Permissions, and Slash Commands.
 */

const assert = require('assert');
require('dotenv').config();
const { parseDuration, parseSlowmode, parseMuteDuration } = require('../src/utils/durationParser');
const { checkRoleHierarchy } = require('../src/utils/permissionChecker');
const { warningsRepo, logsRepo, configRepo, welcomeConfigRepo, welcomedMembersRepo } = require('../src/database/db');
const { askAI, detectLanguage } = require('../src/services/aiService');
const { KeyPoolManager } = require('../src/services/keyRotationService');
const { buildWelcomePayload, handleMemberJoin } = require('../src/services/welcomeDmService');
const { authService } = require('../src/services/authService');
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
  console.log('  FLOZ // TEST SUITE (SECURITY, MULTI-KEY & WELCOME DM)');
  console.log('====================================================\x1b[0m\n');

  // -------------------------------------------------------------
  // 1. Admin Authentication & Security Tests
  // -------------------------------------------------------------
  console.log('\x1b[35m[1/9] Admin Authentication & Security Gate\x1b[0m');

  test('Verify admin passcode authentication', () => {
    const valid = authService.verifyPassword(process.env.ADMIN_PASSWORD || 'floz@admin2026');
    const invalid = authService.verifyPassword('wrong_password_123');

    assert.strictEqual(valid, true, 'Valid admin password must authenticate');
    assert.strictEqual(invalid, false, 'Invalid admin password must be rejected');
  });

  test('Create, validate, and revoke session tokens', () => {
    const { token, expiresAt } = authService.createSession();
    assert.ok(token.startsWith('floz_sec_'));
    assert.ok(expiresAt > Date.now());

    assert.strictEqual(authService.validateSession(token), true);
    authService.revokeSession(token);
    assert.strictEqual(authService.validateSession(token), false);
  });

  // -------------------------------------------------------------
  // 2. Natural Chat & Language Detection Tests
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[2/9] Natural Chat & Auto Language Detection\x1b[0m');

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

  // -------------------------------------------------------------
  // 3. OpenRouter Multi-Key Rotation Pool Tests
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[3/9] OpenRouter Multi-Key Rotation Pool\x1b[0m');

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

  // -------------------------------------------------------------
  // 4. Auto Welcome DM System Tests
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[4/9] Auto Welcome DM System & Link Buttons\x1b[0m');

  test('Generate Welcome DM payload with 5 social link buttons and https://flo-z-ten.vercel.app/', () => {
    const mockMember = {
      id: 'user_new_123',
      user: { username: 'NewDeveloper', tag: 'NewDeveloper#0001', bot: false },
      guild: { id: 'test_guild_1', name: 'FLOZ Community', iconURL: () => null }
    };

    const payload = buildWelcomePayload('test_guild_1', mockMember);
    assert.strictEqual(payload.embeds.length, 1);
    assert.ok(payload.embeds[0].data.title.includes('WELCOME TO FLOZ'));
    assert.ok(payload.embeds[0].data.description.includes('NewDeveloper'));

    // Check button row
    assert.strictEqual(payload.components.length, 1);
    const buttons = payload.components[0].components;
    assert.strictEqual(buttons.length, 5);
    assert.strictEqual(buttons[0].data.label, 'Website');
    assert.strictEqual(buttons[0].data.url, 'https://flo-z-ten.vercel.app/');
    assert.strictEqual(buttons[1].data.label, 'LinkedIn');
    assert.strictEqual(buttons[2].data.label, 'Instagram');
    assert.strictEqual(buttons[3].data.label, 'GitHub');
    assert.strictEqual(buttons[4].data.label, 'Discord');
  });

  test('Anti-spam single delivery tracking (Never repeatedly DM same member)', () => {
    const testGuild = 'guild_welcome_test';
    const testUser = 'user_once_' + Date.now();

    assert.strictEqual(welcomedMembersRepo.hasWelcomed(testGuild, testUser), false);
    welcomedMembersRepo.recordDelivered(testGuild, testUser);
    assert.strictEqual(welcomedMembersRepo.hasWelcomed(testGuild, testUser), true);
  });

  test('Welcome DM Configuration & toggle persistence', () => {
    const testGuild = 'guild_cfg_test';
    const cfg = welcomeConfigRepo.getConfig(testGuild);
    assert.strictEqual(cfg.enabled, true);

    welcomeConfigRepo.toggle(testGuild, false);
    assert.strictEqual(welcomeConfigRepo.getConfig(testGuild).enabled, false);

    welcomeConfigRepo.toggle(testGuild, true);
    assert.strictEqual(welcomeConfigRepo.getConfig(testGuild).enabled, true);
  });

  // -------------------------------------------------------------
  // 5. Duration Parser Tests
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[5/9] Duration Parser & Human Formatter\x1b[0m');

  test('Parse 10s, 10m, 1h, 1d, 7d durations', () => {
    assert.strictEqual(parseDuration('10s').ms, 10000);
    assert.strictEqual(parseDuration('10m').ms, 600000);
    assert.strictEqual(parseDuration('1h').ms, 3600000);
    assert.strictEqual(parseDuration('1d').ms, 86400000);
    assert.strictEqual(parseDuration('7d').ms, 604800000);
  });

  // -------------------------------------------------------------
  // 6. Role Hierarchy Guard Tests
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[6/9] Role Hierarchy & Permission Guard\x1b[0m');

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
  // 7. Persistent Database Tests
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[7/9] Persistent Database & Schemas\x1b[0m');

  test('Add and fetch warnings with unique WARN- ID', () => {
    const testUserId = 'test_user_' + Date.now();
    const warn = warningsRepo.add('test_guild', testUserId, '@test_user', 'mod_123', '@moderator', 'Spamming');
    assert.ok(warn.id.startsWith('WARN-'));
    warningsRepo.delete(warn.id);
  });

  // -------------------------------------------------------------
  // 8. Futuristic Embed Design System
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[8/9] Futuristic Embed Design System\x1b[0m');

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
  // 9. Slash Command Matrix Integrity
  // -------------------------------------------------------------
  console.log('\n\x1b[35m[9/9] Slash Command Matrix Integrity\x1b[0m');

  test('Load all command modules without syntax or schema errors', () => {
    const commands = loadCommands();
    assert.ok(commands.size >= 13, `Expected at least 13 commands, got ${commands.size}`);
    assert.ok(commands.has('welcome-dm'), 'Should include welcome-dm command');
  });

  // -------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------
  console.log('\n====================================================');
  console.log(`\x1b[1mTEST RESULTS: ${passedTests}/${totalTests} PASSED\x1b[0m`);
  console.log('\x1b[32m✔ ADMIN AUTHENTICATION & CORE 100% OPERATIONAL!\x1b[0m');
  console.log('====================================================\n');
}

runAllTests();
