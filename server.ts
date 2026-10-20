import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import Anthropic from '@anthropic-ai/sdk';
import { createGateway, generateText } from 'ai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getRollinsSystemPrompt,
  parseRollinsReply,
  extractLearnedMemories,
  generateRollinsOfflineReply,
  routeAIAutonomously,
} from './src/utils/rollinsLogic.ts';
import type { RollinsMemory } from './src/types/rollins.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.resolve(__dirname, 'public')));

// Initialize Google GenAI client
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
  try {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    console.log('[ROLLINS] Gemini Engine initialized with GoogleGenAI.');
  } catch (err) {
    console.error('[ROLLINS] Failed to initialize GoogleGenAI:', err);
  }
}

// Initialize Anthropic Claude client
const gatewayKey = process.env.VERCEL_AI_GATEWAY_KEY || process.env.AI_GATEWAY_API_KEY;
const gateway = gatewayKey ? createGateway({ apiKey: gatewayKey }) : null;
const gatewayModel = process.env.VERCEL_AI_GATEWAY_MODEL || 'google/gemini-3-flash';

if (gateway) {
  console.log(`[ROLLINS] Vercel AI Gateway initialized with ${gatewayModel}.`);
}

const anthropicKey = process.env.ANTHROPIC_API_KEY;
let anthropic: Anthropic | null = null;

if (anthropicKey && !anthropicKey.includes('placeholder')) {
  try {
    anthropic = new Anthropic({
      apiKey: anthropicKey,
    });
    console.log('[ROLLINS] Anthropic Claude Engine initialized.');
  } catch (err) {
    console.error('[ROLLINS] Failed to initialize Anthropic Claude:', err);
  }
}

// Track runtime provider operational states
let anthropicCreditsExhausted = false;
let ttsQuotaExhaustedUntil = 0;

// Operational Status endpoint
app.get('/api/status', (_req: Request, res: Response) => {
  res.json({
    status: 'ONLINE',
    callsign: 'ROLLINS // MARK-VII',
    geminiOnline: !!ai,
    gatewayOnline: !!gateway,
    claudeOnline: !!anthropic && !anthropicCreditsExhausted,
    ttsQuotaCoolingDown: Date.now() < ttsQuotaExhaustedUntil,
    timestamp: Date.now(),
    uptimeSec: process.uptime(),
    activeModel: gateway ? gatewayModel : 'gemini-2.5-flash',
    ttsModel: 'gemini-2.5-flash-preview-tts',
  });
});

// Chat & Autonomous Learning endpoint with Dynamic Multi-AI Interchanging
app.post('/api/chat', async (req: Request, res: Response) => {
  const startTime = Date.now();
  try {
    const {
      message,
      imageBase64,
      history = [],
      memories = [],
      provider = 'auto',
      model,
    } = req.body as {
      message: string;
      imageBase64?: string;
      history: Array<{ role: 'user' | 'assistant'; text: string }>;
      memories: RollinsMemory[];
      provider?: 'auto' | 'gemini' | 'claude';
      model?: string;
    };

    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Message payload required' });
      return;
    }

    let rawReply = '';
    let extracted: RollinsMemory[] = [];
    const systemPrompt = getRollinsSystemPrompt(memories);

    // Autonomous Multi-AI Routing: determine target provider
    const available = {
      gemini: !!ai,
      claude: !!anthropic && !anthropicCreditsExhausted,
    };

    let targetProvider = provider;
    let targetModel = model;
    let routingReason = 'Autonomous multi-AI engine';

    if (provider === 'auto' || !provider || provider === ('undefined' as any)) {
      const decision = routeAIAutonomously(message, !!imageBase64, available);
      targetProvider = decision.provider;
      targetModel = decision.model;
      routingReason = decision.reason;
    } else if (provider === 'gemini') {
      targetProvider = 'gemini';
      targetModel = (!model || model === 'auto') ? 'gemini-2.5-flash' : model;
      routingReason = 'User pinned to Gemini';
    } else if (provider === 'claude') {
      targetProvider = 'claude';
      targetModel = (!model || model === 'auto') ? 'claude-3-5-sonnet-latest' : model;
      routingReason = 'User pinned to Claude';
    }

    // Safety guard: ensure targetModel is never 'auto' or invalid
    if (!targetModel || targetModel === 'auto') {
      targetModel = targetProvider === 'claude' ? 'claude-3-5-sonnet-latest' : 'gemini-2.5-flash';
    }

    let effectiveProvider: string = targetProvider;
    let effectiveModel = targetModel;
    let wasInterchanged = false;

    // Helper: Execute Claude with credit error detection
    const runClaude = async (mod?: string): Promise<string> => {
      if (!anthropic || anthropicCreditsExhausted) return '';
      const claudeModel = (!mod || mod === 'auto') ? 'claude-3-5-sonnet-latest' : mod;
      const claudeMessages: any[] = history.slice(-6).map((h) => ({
        role: h.role === 'assistant' ? 'assistant' : 'user',
        content: h.text,
      }));

      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');
        claudeMessages.push({
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: 'image/jpeg',
                data: cleanBase64,
              },
            },
            { type: 'text', text: message },
          ],
        });
      } else {
        claudeMessages.push({
          role: 'user',
          content: message,
        });
      }

      try {
        const claudeRes = await anthropic.messages.create({
          model: claudeModel,
          max_tokens: 300,
          system: systemPrompt,
          messages: claudeMessages,
        });

        const firstBlock = claudeRes.content[0];
        return firstBlock.type === 'text' ? firstBlock.text : '';
      } catch (err: any) {
        const errMsg = String(err?.message || '').toLowerCase();
        if (
          errMsg.includes('credit balance') ||
          (err?.status === 400 && errMsg.includes('credit'))
        ) {
          anthropicCreditsExhausted = true;
          console.info('[ROLLINS] Anthropic API credit balance exhausted. Routing future queries to Gemini.');
        }
        throw err;
      }
    };

    // Helper: Execute Gemini with resilient retry and sanitized model name
    const runGemini = async (mod?: string): Promise<string> => {
      if (!ai) return '';
      const userParts: any[] = [];
      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');
        userParts.push({
          inlineData: {
            mimeType: 'image/jpeg',
            data: cleanBase64,
          },
        });
      }
      userParts.push({ text: message });

      const contents = [
        ...history.slice(-6).map((h) => ({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.text }],
        })),
        {
          role: 'user',
          parts: userParts,
        },
      ];

      // CRITICAL: Ensure model name is never 'auto'
      const modelToUse = (!mod || mod === 'auto') ? 'gemini-2.5-flash' : mod;

      try {
        const response = await ai.models.generateContent({
          model: modelToUse,
          contents,
          config: {
            systemInstruction: systemPrompt,
            temperature: 0.7,
            topP: 0.95,
          },
        });

        return response.text || '';
      } catch (err: any) {
        if (err?.message?.includes('503') || err?.message?.includes('high demand')) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          const retry = await ai.models.generateContent({
            model: modelToUse,
            contents,
            config: {
              systemInstruction: systemPrompt,
              temperature: 0.7,
              topP: 0.95,
            },
          });
          return retry.text || '';
        }
        throw err;
      }
    };

    // Prioritize Vercel AI Gateway: one responsive model route with provider-side failover.
    const runGateway = async (): Promise<string> => {
      if (!gateway) return '';
      const messages = history.slice(-6).map((h) => ({
        role: h.role,
        content: h.text,
      })) as Array<{ role: 'user' | 'assistant'; content: string }>;
      const userContent = imageBase64
        ? [
            { type: 'text' as const, text: message },
            {
              type: 'image' as const,
              image: imageBase64,
            },
          ]
        : message;
      const result = await generateText({
        model: gateway(gatewayModel),
        system: systemPrompt,
        messages: [...messages, { role: 'user', content: userContent }],
        temperature: 0.7,
        maxOutputTokens: 300,
        providerOptions: {
          gateway: {
            models: [gatewayModel, 'google/gemini-2.5-flash', 'openai/gpt-4.1-mini'],
            order: ['google', 'openai', 'anthropic'],
            serviceTier: 'priority',
          },
        },
      });
      return result.text;
    };

    if (gateway) {
      try {
        rawReply = await runGateway();
        effectiveProvider = 'vercel-ai-gateway';
        effectiveModel = gatewayModel;
        routingReason = 'Vercel AI Gateway priority route';
      } catch (gatewayErr: any) {
        console.warn('[ROLLINS] Vercel AI Gateway unavailable, using direct provider failover:', gatewayErr?.message || gatewayErr);
        wasInterchanged = true;
      }
    }

    // Execute according to autonomous target provider, with dynamic interchanging
    if (!rawReply && targetProvider === 'claude' && !anthropicCreditsExhausted && anthropic) {
      try {
        rawReply = await runClaude(targetModel);
      } catch (err: any) {
        console.warn('[ROLLINS] Claude unavailable, autonomously interchanging to Gemini:', err?.message || err);
        wasInterchanged = true;
      }

      // If Claude failed or didn't return, seamlessly interchange to Gemini
      if (!rawReply && ai) {
        try {
          rawReply = await runGemini('gemini-2.5-flash');
          effectiveProvider = 'gemini';
          effectiveModel = 'gemini-2.5-flash';
          routingReason = 'Autonomously interchanged to Gemini 2.5 Flash failover';
        } catch (geminiErr: any) {
          console.warn('[ROLLINS] Gemini failover error:', geminiErr?.message || geminiErr);
        }
      }
    } else if (!rawReply) {
      // Primary is Gemini (or Claude credits were already known to be exhausted)
      if (targetProvider === 'claude' && (anthropicCreditsExhausted || !anthropic)) {
        wasInterchanged = true;
        effectiveProvider = 'gemini';
        targetModel = 'gemini-2.5-flash';
        routingReason = 'Autonomously routed to Gemini (Claude credits exhausted)';
      }

      try {
        rawReply = await runGemini(targetModel);
      } catch (err: any) {
        console.warn('[ROLLINS] Gemini error, checking failover:', err?.message || err);
        wasInterchanged = true;
      }

      // If Gemini failed or didn't return, seamlessly interchange to Claude ONLY if Claude is available with credits
      if (!rawReply && anthropic && !anthropicCreditsExhausted) {
        try {
          rawReply = await runClaude('claude-3-5-sonnet-latest');
          effectiveProvider = 'claude';
          effectiveModel = 'claude-3-5-sonnet-latest';
          routingReason = 'Autonomously interchanged to Claude 3.5 failover';
          wasInterchanged = true;
        } catch (claudeErr: any) {
          console.warn('[ROLLINS] Claude failover error:', claudeErr?.message || claudeErr);
        }
      }
    }

    // Heuristic fallback if network calls fail
    if (!rawReply) {
      const fallback = generateRollinsOfflineReply(message, memories);
      rawReply = fallback.reply;
      routingReason = 'Offline neural heuristic';
    }

    const { mood, cleanText } = parseRollinsReply(rawReply);
    extracted = extractLearnedMemories(message, cleanText);

    const latencyMs = Date.now() - startTime;

    res.json({
      reply: cleanText,
      mood,
      extractedMemories: extracted,
      latencyMs,
      timestamp: Date.now(),
      routing: {
        provider: effectiveProvider,
        model:
          effectiveModel ||
          (effectiveProvider === 'gemini' ? 'gemini-2.5-flash' : 'claude-3-5-sonnet-latest'),
        reason: routingReason,
        interchanged: wasInterchanged,
      },
    });
  } catch (error: any) {
    console.error('[ROLLINS API] Internal chat failure:', error);
    res.status(500).json({
      error: 'Operational error in neural bridge',
      details: error?.message || String(error),
    });
  }
});

// Text-to-Speech endpoint with Gemini voices and client WebSpeech fallback
app.post('/api/tts', async (req: Request, res: Response) => {
  try {
    const { text, voiceName = 'Zephyr' } = req.body as { text: string; voiceName?: string };
    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'Text required for TTS synthesis' });
      return;
    }

    // Limit length for rapid conversational voice response
    const sanitizedText = text.replace(/\[MOOD:[^\]]+\]/gi, '').slice(0, 400).trim();

    // Check if Cloud TTS is on a quota cooldown (e.g. daily free-tier limit reached)
    if (Date.now() < ttsQuotaExhaustedUntil) {
      res.json({
        fallbackClientTts: true,
        text: sanitizedText,
      });
      return;
    }

    if (ai) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-preview-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: sanitizedText,
                  speechMetadata: {
                    style: 'Relaxed, natural, warm, thoughtful conversational companion',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: voiceName || 'Zephyr' }, // Zephyr, Kore, Puck, Fenrir, Charon
              },
            },
          },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
          res.json({
            audioBase64: base64Audio,
            // Gemini TTS returns raw signed 16-bit PCM at 24 kHz; the client wraps it as WAV.
            mimeType: 'audio/pcm;rate=24000',
          });
          return;
        }
      } catch (ttsErr: any) {
        const errMsg = String(ttsErr?.message || ttsErr);
        if (
          ttsErr?.status === 429 ||
          errMsg.includes('429') ||
          errMsg.includes('RESOURCE_EXHAUSTED') ||
          errMsg.includes('quota')
        ) {
          // Cloud TTS free tier quota (10 requests/day) reached. Cooldown to prevent repeating errors.
          ttsQuotaExhaustedUntil = Date.now() + 60 * 60 * 1000;
          console.info('[ROLLINS TTS] Cloud TTS free-tier quota reached (10/day limit). Seamlessly using browser speech synthesis.');
        } else {
          console.warn('[ROLLINS TTS] Cloud TTS fallback to client WebSpeech:', errMsg);
        }
      }
    }

    // If Gemini TTS is not available or encounters error, return signal to use browser WebSpeech API
    res.json({
      fallbackClientTts: true,
      text: sanitizedText,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'TTS Synthesis failed', details: err?.message });
  }
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        port: PORT,
        host: '0.0.0.0',
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[ROLLINS] HUD and Core Engine active at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[ROLLINS] Fatal server startup error:', err);
  process.exit(1);
});
