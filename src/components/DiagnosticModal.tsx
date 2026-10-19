import React from 'react';
import {
  X,
  Activity,
  Cpu,
  Zap,
  Radio,
  Sliders,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import type { RollinsMood } from '../types/rollins.js';

interface DiagnosticModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentMood: RollinsMood;
  onSetMood: (mood: RollinsMood) => void;
  latencyMs?: number;
  memoryCount: number;
  ttsEnabled: boolean;
  onTestVoice: () => void;
  wakeWordEnabled?: boolean;
  onTestWakeWord?: () => void;
}

export const DiagnosticModal: React.FC<DiagnosticModalProps> = ({
  isOpen,
  onClose,
  currentMood,
  onSetMood,
  latencyMs = 180,
  memoryCount,
  ttsEnabled,
  onTestVoice,
  wakeWordEnabled = true,
  onTestWakeWord,
}) => {
  if (!isOpen) return null;

  const testMoods: RollinsMood[] = [
    'neutral',
    'sarcastic',
    'analytical',
    'thinking',
    'speaking',
    'alert',
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Rollins Diagnostics and Reaction Test"
    >
      <div className="w-full max-w-md bg-[#050b12] border border-cyan-500/30 rounded-xl overflow-hidden shadow-2xl font-mono text-xs flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-cyan-500/20 bg-black/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400 animate-pulse" />
            <div>
              <h2 className="font-hud font-bold text-sm tracking-wider text-white text-glow-cyan">
                ROLLINS HARDWARE & NEURAL DIAGNOSTICS
              </h2>
              <p className="text-[10px] text-cyan-400/70">
                TELEMETRY SUB-SYSTEM // MARK-VII
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close Diagnostic Dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Reaction Simulator */}
          <div className="p-3 bg-black/50 rounded-lg border border-cyan-500/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white text-[11px] flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                MANUAL REACTION CONTROLLER
              </span>
              <span className="text-[10px] uppercase text-cyan-300 font-bold px-2 py-0.5 rounded bg-cyan-500/20">
                ACTIVE: {currentMood}
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Click a reaction state to observe how Rollins' Heybot face morphs its gaze, eyelids, and aura:
            </p>
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {testMoods.map((m) => (
                <button
                  key={m}
                  onClick={() => onSetMood(m)}
                  className={`py-1.5 px-2 rounded uppercase font-bold text-[10px] transition-all cursor-pointer ${
                    currentMood === m
                      ? 'bg-cyan-500 text-black shadow-[0_0_10px_rgba(0,243,255,0.4)]'
                      : 'bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-500/40'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Core Telemetry Metrics */}
          <div className="grid grid-cols-2 gap-2">
            <div className="p-3 bg-black/50 rounded-lg border border-slate-800">
              <div className="flex items-center gap-1.5 text-slate-400 text-[10px] mb-1">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>NEURAL LATENCY</span>
              </div>
              <div className="text-lg font-bold text-white font-hud">
                {latencyMs} <span className="text-xs text-slate-400">ms</span>
              </div>
              <div className="text-[9px] text-emerald-400 flex items-center gap-1 mt-1">
                <CheckCircle2 className="w-3 h-3" /> P99 WITHIN LIMITS
              </div>
            </div>

            <div className="p-3 bg-black/50 rounded-lg border border-slate-800">
              <div className="flex items-center gap-1.5 text-slate-400 text-[10px] mb-1">
                <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                <span>MEMORY CORE NODES</span>
              </div>
              <div className="text-lg font-bold text-white font-hud">
                {memoryCount} <span className="text-xs text-slate-400">SLOTS</span>
              </div>
              <div className="text-[9px] text-cyan-400 flex items-center gap-1 mt-1">
                <Sparkles className="w-3 h-3" /> AUTO-INDEXING ON
              </div>
            </div>
          </div>

          {/* Voice Synth Diagnostics */}
          <div className="p-3 bg-black/50 rounded-lg border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white text-[11px] flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-emerald-400" />
                VOICE SYNTHESIS ENGINE
              </span>
              <span className="text-[10px] text-emerald-400 font-bold">
                {ttsEnabled ? 'ONLINE' : 'MUTED'}
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Synthesizer tuned to authoritative, crisp, sharp-witted British/Jarvis cadence via Gemini 3.8 Flash Lite TTS with fallback to client WebSpeech API.
            </p>
            <button
              onClick={onTestVoice}
              className="w-full py-1.5 rounded bg-slate-900 border border-cyan-500/40 text-cyan-300 hover:text-white hover:bg-cyan-950/40 transition-all font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>TEST VOICE TRANSMISSION</span>
            </button>
          </div>

          {/* Wake Word Diagnostics */}
          <div className="p-3 bg-black/50 rounded-lg border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white text-[11px] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                WAKE WORD SUBSYSTEM ("ROLLINS")
              </span>
              <span className="text-[10px] text-cyan-400 font-bold">
                {wakeWordEnabled ? 'STANDBY ACTIVE' : 'DISABLED'}
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Continuously listens for "Rollins" or "Hey Rollins" to trigger hands-free microphone listening and audio chime.
            </p>
            {onTestWakeWord && (
              <button
                onClick={onTestWakeWord}
                className="w-full py-1.5 rounded bg-cyan-950/40 border border-cyan-400/60 text-cyan-200 hover:text-white hover:bg-cyan-900/50 transition-all font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer shadow-[0_0_10px_rgba(0,243,255,0.2)]"
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>SIMULATE WAKE WORD TRIGGER</span>
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-cyan-500/20 bg-black/80 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-cyan-400 text-black font-bold hover:bg-cyan-300 transition-colors cursor-pointer"
          >
            Acknowledge & Close
          </button>
        </div>
      </div>
    </div>
  );
};
