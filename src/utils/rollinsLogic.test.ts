import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getRollinsSystemPrompt,
  parseRollinsReply,
  extractLearnedMemories,
  mergeMemories,
  generateRollinsOfflineReply,
  routeAIAutonomously,
  INITIAL_MEMORIES,
} from './rollinsLogic.ts';
import type { RollinsMemory } from '../types/rollins.ts';

test('getRollinsSystemPrompt includes chill tone, greetings, and memories', () => {
  const testMem: RollinsMemory[] = [
    {
      id: 'm1',
      category: 'project',
      key: 'Project Omega',
      value: 'Autonomous satellite relay system',
      confidence: 1,
      timestamp: Date.now(),
      source: 'test',
    },
  ];

  const prompt = getRollinsSystemPrompt(testMem);
  assert.match(prompt, /ROLLINS/i);
  assert.match(prompt, /chill/i);
  assert.match(prompt, /greetings/i);
  assert.match(prompt, /Autonomous satellite relay system/);
  assert.match(prompt, /learning/i);
});

test('parseRollinsReply parses explicit [MOOD] tag', () => {
  const raw = '[MOOD:sarcastic] That is an ingenious way to crash your production database, sir.';
  const { mood, cleanText } = parseRollinsReply(raw);
  assert.equal(mood, 'sarcastic');
  assert.equal(cleanText, 'That is an ingenious way to crash your production database, sir.');
});

test('parseRollinsReply infers analytical mood without tag', () => {
  const raw = 'Profiling memory allocations. Latency dropped to 12ms across all nodes.';
  const { mood, cleanText } = parseRollinsReply(raw);
  assert.equal(mood, 'analytical');
  assert.equal(cleanText, raw);
});

test('extractLearnedMemories captures project and tech stack', () => {
  const userText = 'We are building an ultra-fast trading engine using Rust and Tokio.';
  const learned = extractLearnedMemories(userText, '');
  assert.ok(learned.length >= 1, 'Should extract at least one memory item');
  const hasProjectOrTech = learned.some(
    (m) => m.category === 'project' || m.category === 'codebase'
  );
  assert.ok(hasProjectOrTech, 'Should detect project or codebase');
});

test('mergeMemories deduplicates by category and key', () => {
  const m1: RollinsMemory[] = [
    {
      id: '1',
      category: 'project',
      key: 'Engine',
      value: 'v1.0',
      confidence: 0.8,
      timestamp: 100,
      source: 'test',
    },
  ];
  const m2: RollinsMemory[] = [
    {
      id: '2',
      category: 'project',
      key: 'Engine',
      value: 'v2.0 Turbo',
      confidence: 0.95,
      timestamp: 200,
      source: 'test',
    },
  ];

  const merged = mergeMemories(m1, m2);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].value, 'v2.0 Turbo');
});

test('generateRollinsOfflineReply responds to greetings with warmth', () => {
  const reply = generateRollinsOfflineReply('Hey Rollins! How are you doing?', INITIAL_MEMORIES);
  assert.equal(reply.mood, 'speaking');
  assert.match(reply.reply, /Hey|Yo|Good/i);
});

test('routeAIAutonomously routes deep code queries to Claude if available', () => {
  const routing = routeAIAutonomously(
    'Can you debug this memory leak in our Rust async Tokio runtime and refactor the sql queries?',
    false,
    { gemini: true, claude: true }
  );
  assert.equal(routing.provider, 'claude');
  assert.match(routing.model, /claude/i);
});

test('routeAIAutonomously routes multimodal image queries to Gemini Flash', () => {
  const routing = routeAIAutonomously(
    'What do you see in front of you?',
    true,
    { gemini: true, claude: true }
  );
  assert.equal(routing.provider, 'gemini');
  assert.match(routing.model, /gemini-3.8-flash/i);
});

test('routeAIAutonomously routes conversational flow to Gemini Flash', () => {
  const routing = routeAIAutonomously(
    'Yo Rollins, how is your day going?',
    false,
    { gemini: true, claude: true }
  );
  assert.equal(routing.provider, 'gemini');
  assert.match(routing.model, /gemini-3.8-flash/i);
});

test('routeAIAutonomously routes code queries to Gemini when Claude is unavailable or out of credits', () => {
  const routing = routeAIAutonomously(
    'Can you debug this memory leak in our Rust async Tokio runtime and refactor the sql queries?',
    false,
    { gemini: true, claude: false }
  );
  assert.equal(routing.provider, 'gemini');
  assert.equal(routing.model, 'gemini-3.8-flash');
  assert.notEqual(routing.model, 'auto');
});

