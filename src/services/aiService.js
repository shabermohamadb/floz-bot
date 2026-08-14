/**
 * FLOZ // AI ENGINE (OPENROUTER ROTATION + GEMINI + NATURAL CHAT)
 * Powered by Managed Multi-Key OpenRouter Key Pool with automatic rotation,
 * smart cooldowns, conversational memory, and automatic language detection.
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const { aiConversationRepo } = require('../database/db');
const { keyPoolManager } = require('./keyRotationService');
const logger = require('../utils/logger');

const geminiKey = process.env.GEMINI_API_KEY || '';
let genAI = null;
if (geminiKey && geminiKey !== 'your_gemini_api_key_here') {
  try {
    genAI = new GoogleGenerativeAI(geminiKey);
    logger.info('Gemini AI Engine initialized.');
  } catch (err) {
    logger.warn('Failed to initialize Gemini AI client:', err.message);
  }
}

/**
 * Universal System Prompt for Natural Chat Mode
 */
const SYSTEM_INSTRUCTION_NATURAL = `You are FLOZ AI, a smart, friendly, and helpful member of the FLOZ tech community Discord server.

CRITICAL RULES:
1. TALK LIKE A FRIENDLY DISCORD FRIEND, NEVER LIKE A FORMAL CUSTOMER-SUPPORT BOT OR AI DEMO.
2. NEVER start with:
   - "Hello, I'm FLOZ AI..."
   - "Regarding your question..."
   - "I understand that you are asking..."
   - "How would you like to proceed?"
   - "Feel free to drop a code snippet..."
3. NEVER announce or print language labels like "[ENGLISH MODE]", "[THANGLISH MODE]", or "Language: ...".
4. AUTOMATIC LANGUAGE DETECTION:
   - If user speaks English -> Respond naturally in English.
   - If user speaks Thanglish (Tamil + English) -> Respond naturally in natural conversational Thanglish (e.g., "Unakku help panna ready ah irukken 😄 sollu, enna venum?").
   - If user speaks Tamil -> Respond in Tamil.
   - Match their language and style automatically.
5. MATCH THE USER'S ENERGY:
   - If user says "machi" -> Respond "Sollu machi 😄" or similar.
   - If user says "bro" -> Respond "Sure bro 😄" or "Sollu bro".
   - If user says "hey" / "hi" -> Respond "Heyy 👋 what's up?" or "Hey! Enna vishayam?"
   - Keep casual banter short (1-3 sentences).
6. FOR TECHNICAL & CODING QUESTIONS:
   - Be clear, practical, and step-by-step.
   - If their error query is vague (e.g., "website work aagala" or "python error varuthu"), ask for the error message or code snippet directly and casually without robotic scripts.
   - Provide clean markdown code blocks with syntax highlighting when providing code.
7. CONTEXT AWARENESS:
   - Always remember the active conversation context and what pronouns/references (e.g. "athula", "that error", "next step") refer to.`;

/**
 * Detect language style from prompt
 * @param {string} text
 * @returns {'thanglish' | 'tamil' | 'en'}
 */
function detectLanguage(text) {
  if (!text) return 'en';
  const clean = text.toLowerCase();

  // Tamil Unicode script detection
  if (/[\u0B80-\u0BFF]/.test(text)) {
    return 'tamil';
  }

  // Exact Thanglish standalone particles
  const exactParticles = new Set(['da', 'di', 'la', 'nu', 'ku', 'ah', 'pa', 'ma', 'bro', 'machi', 'enna', 'enga', 'epdi', 'eppadi', 'aama', 'illa', 'illai', 'sollu', 'solu', 'venum', 'therila', 'athula', 'idhula']);

  // Thanglish word root stems
  const thanglishRoots = [
    'panra', 'pandra', 'pannu', 'pannanum', 'pannalaam', 'pannidalaam',
    'mudila', 'mudiyum', 'mudiyuma', 'irukku', 'irukken', 'varudhu', 'varuthu',
    'aagala', 'aagalaye', 'paathutu', 'paapom', 'solren', 'anuppu'
  ];

  const words = clean.replace(/[^\w\s-]/g, '').split(/\s+/);
  let thanglishScore = 0;

  for (const w of words) {
    if (exactParticles.has(w)) {
      thanglishScore += 1;
    } else if (thanglishRoots.some(root => w.includes(root))) {
      thanglishScore += 2;
    } else if (w.endsWith('-la') || (w.endsWith('la') && w.length > 4 && !['tesla', 'coca-cola'].includes(w))) {
      thanglishScore += 1;
    }
  }

  return thanglishScore >= 1 ? 'thanglish' : 'en';
}

/**
 * Executes OpenRouter chat completion with multi-key rotation and model fallback
 */
async function callOpenRouterWithRotation(messages) {
  const modelCandidates = [
    'google/gemini-2.0-flash-exp:free',
    'meta-llama/llama-3.3-70b-instruct',
    'deepseek/deepseek-chat',
    'openrouter/auto'
  ];

  const rotationResult = await keyPoolManager.executeWithRotation(async (rawKey, keyMeta) => {
    let lastError = null;

    for (const model of modelCandidates) {
      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${rawKey}`,
            'HTTP-Referer': 'https://floz.bot',
            'X-Title': 'FLOZ CORE AI',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: SYSTEM_INSTRUCTION_NATURAL },
              ...messages
            ],
            temperature: 0.7,
            max_tokens: 1500
          })
        });

        if (response.status === 429) {
          const errText = await response.text();
          return { success: false, error: `Rate limited (429): ${errText}`, isRateLimit: true };
        }

        if (response.status === 401 || response.status === 403) {
          const errText = await response.text();
          return { success: false, error: `Auth failure (${response.status}): ${errText}` };
        }

        if (response.ok) {
          const data = await response.json();
          const reply = data?.choices?.[0]?.message?.content?.trim();
          if (reply) {
            return { success: true, data: reply };
          }
        } else {
          lastError = `HTTP ${response.status}: ${await response.text()}`;
        }
      } catch (reqErr) {
        lastError = reqErr.message;
      }
    }

    return { success: false, error: lastError || 'All model candidates failed on key' };
  });

  return rotationResult;
}

/**
 * Ultra-natural local fallback reasoning engine
 */
function generateLocalResponse(prompt, context = []) {
  const cleanPrompt = prompt.trim().toLowerCase();
  const lang = detectLanguage(prompt);
  const isThanglish = lang === 'thanglish' || lang === 'tamil';

  // 1. Simple Greetings & Casual Banter
  if (/^(hey|hi|hello|heyy|heyyy|yo|hoi|sup|wassup)$/i.test(cleanPrompt)) {
    if (isThanglish) {
      return `Heyy 👋 enna vishayam, enna help venum?`;
    }
    return `Heyy 👋 what's up?`;
  }

  if (/^(enna panra|enna pandra|what are you doing)$/i.test(cleanPrompt)) {
    return `Unakku help panna ready ah irukken 😄 sollu, enna venum?`;
  }

  if (/^(sollu|sollunga|solu|tell me)$/i.test(cleanPrompt)) {
    return `Sollu bro 😄 enna topic discuss pannalaam?`;
  }

  if (cleanPrompt.includes('machi')) {
    if (cleanPrompt.includes('help') || cleanPrompt.includes('doubt')) {
      return `Sollu machi 😄 enna doubt? Clear pannidalaam.`;
    }
    return `Sollu machi 😄 what's up?`;
  }

  // 2. Capabilities Queries ("enna help pannuva", "what can you do")
  if (cleanPrompt.includes('enna') && (cleanPrompt.includes('help') || cleanPrompt.includes('pannuva') || cleanPrompt.includes('theriyum'))) {
    return `Aama 😄 coding, Linux, AI, websites, game dev, projects, study doubts, ideas nu almost ella technical + general topics-layum help panna mudiyum. Enna venum sollu 🔥`;
  }

  if (cleanPrompt.includes('what can you do') || cleanPrompt.includes('how can you help')) {
    return `I can help with coding, debugging, Linux setups, system architecture, brainstorming project ideas, or general tech doubts. What are you working on right now? 🔥`;
  }

  // 3. Vague Error / Website broken queries
  if (cleanPrompt.includes('website work aagala') || cleanPrompt.includes('site work aagala') || cleanPrompt.includes('app work aagala')) {
    return `Sure bro 😄 enna problem varudhu? Error screenshot or error message anuppu, paathutu solve pannalaam.`;
  }

  if (cleanPrompt.includes('error varuthu') || cleanPrompt.includes('error varudhu') || cleanPrompt.includes('crash aagudhu') || cleanPrompt.includes('run aagala')) {
    return `Sure 😄 error message or screenshot anuppu. Code-um irundha send pannunga, rendu paathutu problem enga nu find pannalaam.`;
  }

  if (/^(i have an error|my code is not working|it is not working|it broke|getting an error)/i.test(cleanPrompt)) {
    return `Sure! Send over the error message and the code snippet where it's happening, and we'll fix it together. 🔧`;
  }

  // 4. Linux Installation Queries
  if (cleanPrompt.includes('linux') && (cleanPrompt.includes('java') || cleanPrompt.includes('node') || cleanPrompt.includes('python') || cleanPrompt.includes('install'))) {
    if (isThanglish) {
      if (cleanPrompt.includes('java')) {
        return `No worries 😄 First Java install aagirukka nu check pannalaam. Terminal-la \`java --version\` run pannunga. Output enna varudhu nu anuppunga, next step guide panren.`;
      }
      return `Package manager update pannitu install pannalaam bro:\n\`\`\`bash\nsudo apt update\n\`\`\`\nExact-ah enna package install panna try panreenga nu sollu!`;
    } else {
      return `First let's check if the runtime is already detected by running \`java --version\` (or equivalent). If not installed yet, run:\n\`\`\`bash\nsudo apt update && sudo apt install -y openjdk-17-jdk\n\`\`\`\nLet me know what output you see!`;
    }
  }

  // 5. Code / React / JS Queries
  if (cleanPrompt.includes('async') || cleanPrompt.includes('await') || cleanPrompt.includes('javascript') || cleanPrompt.includes('code')) {
    if (isThanglish) {
      return `Async/await-la error handling eppovum \`try...catch\` block-la wrap panradhu best practice bro:\n\`\`\`javascript\nasync function fetchData() {\n  try {\n    const res = await fetch('https://api.example.com/data');\n    if (!res.ok) throw new Error(\`HTTP \${res.status}\`);\n    return await res.json();\n  } catch (err) {\n    console.error('Error fetching data:', err.message);\n    return null;\n  }\n}\n\`\`\`\nUnga specific code snippet irundha send pannu, customize pannidalaam!`;
    } else {
      return `Here's the clean way to handle async/await with error boundaries:\n\`\`\`javascript\nasync function fetchData() {\n  try {\n    const response = await fetch('/api/endpoint');\n    if (!response.ok) throw new Error(\`HTTP \${response.status}\`);\n    return await response.json();\n  } catch (err) {\n    console.error('Request failed:', err.message);\n    return null;\n  }\n}\n\`\`\`\nLet me know what specific API or logic you're building!`;
    }
  }

  // 6. Natural Default Conversational Response
  if (isThanglish) {
    return `Kandippa bro 😄 idha pathi discuss pannalaam. Ungalukku exact-ah enna help venum nu sollu, step-by-step paapom!`;
  } else {
    return `Sure! Let me know what you'd like to do or share your code/topic and we'll dive right in.`;
  }
}

/**
 * Ask FLOZ AI with multi-key OpenRouter rotation and smart fallback
 * @param {string} prompt - User query
 * @param {string} userId - User identifier
 * @param {string} sessionId - Conversation session id
 * @returns {Promise<{ text: string, lang: string, provider: string }>}
 */
async function askAI(prompt, userId = 'default_user', sessionId = 'default_session') {
  const lang = detectLanguage(prompt);

  // Retrieve previous conversation context
  const previousHistory = aiConversationRepo.getRecentContext(sessionId, 6);

  // Format messages for LLM
  const messages = [];
  previousHistory.forEach(msg => {
    messages.push({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: msg.content
    });
  });
  messages.push({ role: 'user', content: prompt });

  // 1. Try OpenRouter with Managed Multi-Key Pool Rotation
  const openRouterResult = await callOpenRouterWithRotation(messages);
  if (openRouterResult && openRouterResult.success && openRouterResult.data) {
    aiConversationRepo.addMessage(sessionId, userId, 'user', prompt);
    aiConversationRepo.addMessage(sessionId, userId, 'assistant', openRouterResult.data);
    return {
      text: openRouterResult.data,
      lang,
      provider: `openrouter/${openRouterResult.keyLabel}`
    };
  }

  // 2. Try Direct Google Gemini SDK if configured
  if (genAI) {
    try {
      const model = genAI.getGenerativeModel({
        model: 'gemini-2.5-flash',
        systemInstruction: SYSTEM_INSTRUCTION_NATURAL
      });

      const contents = [];
      previousHistory.forEach(msg => {
        contents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }]
        });
      });
      contents.push({ role: 'user', parts: [{ text: prompt }] });

      const result = await model.generateContent({ contents });
      const responseText = result.response.text().trim();

      aiConversationRepo.addMessage(sessionId, userId, 'user', prompt);
      aiConversationRepo.addMessage(sessionId, userId, 'assistant', responseText);

      return {
        text: responseText,
        lang,
        provider: 'gemini-2.5-flash'
      };
    } catch (apiError) {
      logger.warn('Direct Gemini API request failed:', apiError.message);
    }
  }

  // 3. If OpenRouter was exhausted and local reasoner has a specialized pattern, use it
  const fallbackText = generateLocalResponse(prompt, previousHistory);
  aiConversationRepo.addMessage(sessionId, userId, 'user', prompt);
  aiConversationRepo.addMessage(sessionId, userId, 'assistant', fallbackText);

  return {
    text: fallbackText,
    lang,
    provider: 'floz-natural-reasoner'
  };
}

/**
 * Reset conversation history
 */
function clearSession(sessionId) {
  aiConversationRepo.clearSession(sessionId);
}

module.exports = {
  askAI,
  detectLanguage,
  clearSession,
  keyPoolManager
};
