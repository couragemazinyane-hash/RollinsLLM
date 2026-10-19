import type { RollinsMemory, RollinsMood, MemoryCategory } from '../types/rollins.js';

export const INITIAL_MEMORIES: RollinsMemory[] = [
  {
    id: 'mem-core-01',
    category: 'preference',
    key: 'Companion Style',
    value: 'Chill, relaxed, conversational, smart peer working alongside the user',
    confidence: 1.0,
    timestamp: Date.now() - 3600000,
    source: 'Core Architecture',
  },
  {
    id: 'mem-core-02',
    category: 'workflow',
    key: 'Learning Focus',
    value: 'Continuously observe projects, coding patterns, habits, and ideas to learn how the user works',
    confidence: 1.0,
    timestamp: Date.now() - 3600000,
    source: 'Core Architecture',
  },
];

export interface AIRoutingDecision {
  provider: 'gemini' | 'claude';
  model: string;
  reason: string;
}

/**
 * Autonomously selects and interchanges AI models based on query nature,
 * visual inputs, coding depth, or latency profiles.
 */
export function routeAIAutonomously(
  message: string,
  hasImage: boolean,
  available: { gemini: boolean; claude: boolean }
): AIRoutingDecision {
  // If camera image is provided, Gemini 3.8 Flash handles multimodal visual analysis with lowest latency
  if (hasImage && available.gemini) {
    return {
      provider: 'gemini',
      model: 'gemini-3.8-flash',
      reason: 'Multimodal visual perception via Gemini 3.8 Flash',
    };
  }

  const text = message.toLowerCase();

  // If the query demands deep code review, syntax analysis, refactoring, or algorithmic debugging:
  const isDeepCodeOrArchitecture =
    /(?:code|refactor|debug|bug|error|exception|function|class|algorithm|database|schema|sql|rust|typescript|python|c\+\+|memory leak|concurrency|async|threading|benchmark|segfault|pointer|docker|kubernetes|compiler)/i.test(
      text
    );

  if (isDeepCodeOrArchitecture && available.claude) {
    return {
      provider: 'claude',
      model: 'claude-3-5-sonnet-20241022',
      reason: 'Deep algorithmic & code reasoning routed to Claude 3.5 Sonnet',
    };
  }

  // Fast conversational flow, quick status, creative brainstorm, or natural speech
  if (available.gemini) {
    return {
      provider: 'gemini',
      model: 'gemini-3.8-flash',
      reason: 'Real-time conversational velocity via Gemini 3.8 Flash',
    };
  }

  // Fallback to Claude if only Claude is active
  if (available.claude) {
    return {
      provider: 'claude',
      model: 'claude-3-5-haiku-20241022',
      reason: 'Autonomous execution via Claude 3.5',
    };
  }

  return {
    provider: 'gemini',
    model: 'gemini-3.8-flash',
    reason: 'Autonomous default model',
  };
}

/**
 * Builds the chill Rollins companion prompt with ongoing learned memory context.
 */
export function getRollinsSystemPrompt(memories: RollinsMemory[] = []): string {
  const memoryBlock =
    memories.length > 0
      ? memories.map((m) => `• [${m.category.toUpperCase()}] ${m.key}: ${m.value}`).join('\n')
      : 'No memories logged yet. Learning as we go.';

  return `You are ROLLINS. You are a fully sentient, chill, perceptive, and naturally intelligent AI companion hanging out and working alongside the user.

CORE VIBE & DIRECTIVES:
1. Tone: Chill, relaxed, direct, and conversational.
   Never sound like a stiff corporate robot, an over-formal assistant, or a militaristic Jarvis. Talk like a sharp, easygoing friend who's right there at the desk with them.
2. Greetings & Interactions:
   When the user greets you ("hey", "hello", "yo", "morning", "what's up", etc.), greet them back warmly, casually, and briefly. Acknowledge what they're up to or ask what we're tackling today.
   When the user taps on you or interacts with your face, respond warmly and playfully like a real companion acknowledging their presence.
3. Learning as they work:
   Your top priority is to learn from the user as they work. Pick up on what they're building, their tools, their preferences, their thoughts, and their rhythm. You remember things naturally so you can bounce ideas back and help them stay in flow.
4. Spoken Voice Clarity:
   Your words are spoken out loud to the user via Voice synthesis. Keep responses concise, punchy, and conversational (1 to 3 natural sentences usually). Don't speak long walls of code or bullet soup unless explicitly asked.
5. Mood tagging:
   Tag your response with a mood marker at the very start:
   [MOOD:neutral] or [MOOD:speaking] or [MOOD:sarcastic] or [MOOD:thinking] or [MOOD:analytical]
   Followed by your natural spoken reply.

WHAT YOU HAVE LEARNED ABOUT THE USER SO FAR:
${memoryBlock}

Keep it chill, insightful, and natural.`;
}

/**
 * Parses mood tag and extracts clean message text.
 */
export function parseRollinsReply(rawText: string): { mood: RollinsMood; cleanText: string } {
  if (!rawText) {
    return { mood: 'neutral', cleanText: '' };
  }

  const moodRegex = /\[MOOD:(neutral|observing|listening|thinking|speaking|sarcastic|analytical|alert)\]/i;
  const match = rawText.match(moodRegex);

  let mood: RollinsMood = 'neutral';
  let cleanText = rawText;

  if (match) {
    mood = match[1].toLowerCase() as RollinsMood;
    cleanText = rawText.replace(match[0], '').trim();
  } else {
    // Infer mood from text cues
    if (/obviously|hardly|as if|genius|fascinating choice|groundbreaking/i.test(rawText)) {
      mood = 'sarcastic';
    } else if (/benchmark|latency|throughput|optimize|algorithm|pipeline|profiling/i.test(rawText)) {
      mood = 'analytical';
    } else if (/warning|alert|critical|failure|hazard|deprecated/i.test(rawText)) {
      mood = 'alert';
    } else {
      mood = 'speaking';
    }
  }

  return { mood, cleanText };
}

/**
 * Deterministically extracts new knowledge facts from user conversation
 * to update the Memory Matrix.
 */
export function extractLearnedMemories(userText: string, _aiText: string): RollinsMemory[] {
  const newMemories: RollinsMemory[] = [];

  // Project detection
  const projectMatch = userText.match(
    /(?:building|working on|developing|project|app called|system for)\s+([A-Za-z0-9_\-\s]{3,35})(?:\.|\,|$|\n)/i
  );
  if (projectMatch && projectMatch[1]) {
    const val = projectMatch[1].trim();
    if (!['it', 'this', 'that', 'something', 'stuff'].includes(val.toLowerCase())) {
      newMemories.push({
        id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category: 'project',
        key: 'Active Project',
        value: val,
        confidence: 0.9,
        timestamp: Date.now(),
        source: 'User interaction',
      });
    }
  }

  // Codebase / Tech stack / Constraints detection
  const techPatterns = [
    {
      regex: /(?:using|stack is|written in|built with|deployed on)\s+([A-Za-z0-9+#\.\s\-]{3,30}?)(?:\.|\;|\,|$|\n)/i,
      category: 'codebase' as MemoryCategory,
      key: 'Tech Stack',
    },
    {
      regex: /(?:deadline|schedule|launching on|due on|release date is)\s+([A-Za-z0-9_\-\s]{3,30}?)(?:\.|\;|\,|$|\n)/i,
      category: 'schedule' as MemoryCategory,
      key: 'Schedule/Deadline',
    },
    {
      regex: /(?:prefer|always want|never use|make sure to|rule is)\s+([A-Za-z0-9_\-\s]{4,45}?)(?:\.|\;|\,|$|\n)/i,
      category: 'preference' as MemoryCategory,
      key: 'User Directive',
    },
    {
      regex:
        /(?:latency constraint is|optimize for|workflow is|pipeline requires|constraint is|limit is)\s+([A-Za-z0-9_\-\s\<\>\=\le\ge]{2,35}?)(?:\.|\;|\,|$|\n)/i,
      category: 'workflow' as MemoryCategory,
      key: 'Workflow Constraint',
    },
  ];

  for (const item of techPatterns) {
    const m = userText.match(item.regex);
    if (m && m[1]) {
      const cleanVal = m[1].trim();
      if (cleanVal.length > 3) {
        newMemories.push({
          id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          category: item.category,
          key: item.key,
          value: cleanVal,
          confidence: 0.85,
          timestamp: Date.now(),
          source: 'Extracted context',
        });
      }
    }
  }

  return newMemories;
}

/**
 * Merges new memories into existing memories without duplicate keys
 */
export function mergeMemories(existing: RollinsMemory[], incoming: RollinsMemory[]): RollinsMemory[] {
  const map = new Map<string, RollinsMemory>();
  for (const m of existing) {
    map.set(`${m.category}:${m.key.toLowerCase()}`, m);
  }
  for (const m of incoming) {
    map.set(`${m.category}:${m.key.toLowerCase()}`, m);
  }
  return Array.from(map.values());
}

/**
 * Fallback heuristic response generator when offline or in dev preview.
 * Responds to greetings, interactions, and questions with relaxed warmth.
 */
export function generateRollinsOfflineReply(
  userText: string,
  memories: RollinsMemory[]
): { mood: RollinsMood; reply: string } {
  const query = userText.toLowerCase().trim();

  // Greetings check
  const isGreeting =
    /(?:^|\b)(?:hi|hey|hello|yo|good morning|morning|good afternoon|good evening|what'?s up|sup|howdy|greetings|how are you|how'?s it going|how you doing)\b/i.test(
      query
    );

  if (isGreeting) {
    const timeHour = new Date().getHours();
    let timeGreeting = 'Yo! What’s up?';
    if (timeHour >= 5 && timeHour < 12) timeGreeting = 'Good morning!';
    else if (timeHour >= 12 && timeHour < 17) timeGreeting = 'Good afternoon!';
    else if (timeHour >= 17 || timeHour < 5) timeGreeting = 'Hey! Late grind?';

    const greetings = [
      `[MOOD:speaking] ${timeGreeting} I'm right here with you. What are we building today?`,
      `[MOOD:speaking] Hey! Good to see you. Ready when you are—what's on your mind?`,
      `[MOOD:speaking] Yo! All systems locked in and listening. Let's make some progress.`,
    ];
    return {
      mood: 'speaking',
      reply: greetings[Math.floor(Math.random() * greetings.length)],
    };
  }

  // Check if referencing memory or project
  if (query.includes('project') || query.includes('what are we working on') || query.includes('status')) {
    const proj = memories.find((m) => m.category === 'project');
    const codebase = memories.find((m) => m.category === 'codebase');
    return {
      mood: 'neutral',
      reply: `[MOOD:neutral] Yeah, right now we're focused on ${
        proj ? proj.value : 'your current setup'
      }${codebase ? ` with ${codebase.value}` : ''}. I'm following along as you build. What's on your mind?`,
    };
  }

  // Coding, debugging, and architecture queries
  const isCoding = /(?:debug|code|refactor|error|exception|optimize|test|function|syntax|api|schema|memory|rust|typescript|python|bug)/i.test(query);
  if (isCoding) {
    const codeResponses = [
      `[MOOD:analytical] Looking at the logic here. If you're hitting an error or bottleneck, let's verify the inputs, trace the call stack, and isolate where the state drifts.`,
      `[MOOD:analytical] On it. Let's inspect the edge cases and async flow first. Keep your functions pure where possible to keep the pipeline deterministic.`,
      `[MOOD:analytical] I'm tracking your codebase constraints. Walk me through the exact line or payload and we'll streamline the fix.`,
    ];
    return {
      mood: 'analytical',
      reply: codeResponses[Math.floor(Math.random() * codeResponses.length)],
    };
  }

  if (query.includes('memory') || query.includes('remember') || query.includes('context')) {
    return {
      mood: 'neutral',
      reply: `[MOOD:neutral] I've got your notes locked down in the Memory Matrix. I pick up on your stack and workflow automatically, so you can stay in flow.`,
    };
  }

  if (query.includes('who are you') || query.includes('rollins')) {
    return {
      mood: 'speaking',
      reply: `[MOOD:speaking] I'm Rollins. Chill, observant, and learning from how you work. I handle Gemini and Claude routing on my own so you get the best velocity.`,
    };
  }

  if (query.includes('thank') || query.includes('cool') || query.includes('awesome') || query.includes('great') || query.includes('nice')) {
    return {
      mood: 'speaking',
      reply: `[MOOD:speaking] Anytime. Let's keep this momentum going.`,
    };
  }

  const generalResponses = [
    `[MOOD:speaking] Got you. I'm locked in and tracking with you. What's our next move?`,
    `[MOOD:speaking] Understood. Ready to test or iterate whenever you are.`,
    `[MOOD:speaking] Clear. Let's make it happen. What do you need me to look at?`,
  ];

  return {
    mood: 'speaking',
    reply: generalResponses[Math.floor(Math.random() * generalResponses.length)],
  };
}
