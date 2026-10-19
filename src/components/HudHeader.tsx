import React from 'react';
import {
  Volume2,
  VolumeX,
  Cpu,
  Database,
  Film,
  Sparkles,
  Activity,
} from 'lucide-react';
import type { FaceMode } from '../types/rollins.js';

interface HudHeaderProps {
  ttsEnabled: boolean;
  onToggleTts: () => void;
  faceMode: FaceMode;
  onToggleFaceMode: () => void;
  memoryCount: number;
  onOpenMemory: () => void;
  onOpenDiagnostic: () => void;
  latencyMs?: number;
}

export const HudHeader: React.FC<HudHeaderProps> = ({
  ttsEnabled,
  onToggleTts,
  faceMode,
  onToggleFaceMode,
  memoryCount,
  onOpenMemory,
  onOpenDiagnostic,
  latencyMs,
}) => {
  return (
    <header className="w-full bg-black/80 backdrop-blur-md border-b border-cyan-500/20 px-3 sm:px-6 py-2.5 flex items-center justify-between text-xs font-mono z-30 select-none">
      {/* Brand & Callsign */}
      <div className="flex items-center gap-3">
        <div className="relative flex items-center justify-center w-8 h-8 rounded border border-cyan-500/40 bg-cyan-950/30 text-cyan-400">
          <Cpu className="w-4 h-4 animate-pulse" />
          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-hud font-bold text-sm tracking-widest text-white text-glow-cyan">
              ROLLINS
            </span>
            <span className="text-[10px] text-cyan-400 font-mono px-1.5 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/30">
              MK-VII
            </span>
          </div>
          <p className="text-[10px] text-slate-400 tracking-wider">
            JARVIS OPERATIONAL ENGINE
          </p>
        </div>
      </div>

      {/* Center Telemetry (Desktop / Tablet) */}
      <div className="hidden md:flex items-center gap-4 text-cyan-400/80">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[11px] tracking-wider text-slate-300">CORE STATUS:</span>
          <span className="text-[11px] font-bold text-emerald-400">NOMINAL</span>
        </div>
        {latencyMs !== undefined && (
          <div className="flex items-center gap-1 text-[11px]">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span>LATENCY:</span>
            <span className="text-white font-bold">{latencyMs}ms</span>
          </div>
        )}
      </div>

      {/* Action Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Memory Matrix Button */}
        <button
          onClick={onOpenMemory}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 border border-cyan-500/30 hover:border-cyan-400 text-cyan-300 hover:text-white transition-all cursor-pointer active:scale-95"
          title="Open Rollins Memory Matrix"
          aria-label="Open Memory Core"
        >
          <Database className="w-3.5 h-3.5 text-cyan-400" />
          <span className="hidden sm:inline font-bold">MEMORY</span>
          <span className="px-1.5 py-0.2 bg-cyan-500/20 rounded text-[10px] text-cyan-300 font-bold">
            {memoryCount}
          </span>
        </button>

        {/* Face Mode Toggle (Interactive vs Original Heybot Video) */}
        <button
          onClick={onToggleFaceMode}
          className={`flex items-center gap-1 px-2 py-1.5 rounded border transition-all cursor-pointer active:scale-95 text-[11px] ${
            faceMode === 'heybot-video'
              ? 'bg-amber-950/40 border-amber-500/50 text-amber-300 shadow-[0_0_10px_rgba(255,170,0,0.2)]'
              : 'bg-slate-900 border-cyan-500/30 text-cyan-300 hover:border-cyan-400'
          }`}
          title={faceMode === 'interactive' ? 'Switch to Original Heybot Video Loop' : 'Switch to Interactive Reactive Face'}
          aria-label="Toggle Face Render Mode"
        >
          {faceMode === 'heybot-video' ? (
            <>
              <Film className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline font-bold">HEYBOT VIDEO</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline font-bold">REACTIVE 3D</span>
            </>
          )}
        </button>

        {/* TTS Toggle Button */}
        <button
          onClick={onToggleTts}
          className={`p-1.5 rounded border transition-all cursor-pointer active:scale-95 ${
            ttsEnabled
              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 shadow-[0_0_10px_rgba(0,243,255,0.2)]'
              : 'bg-slate-900 border-slate-700 text-slate-500 hover:text-slate-300'
          }`}
          title={ttsEnabled ? 'Mute Rollins Voice Synthesis' : 'Enable Rollins Voice Synthesis'}
          aria-label="Toggle Text to Speech"
        >
          {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        {/* Diagnostic Button */}
        <button
          onClick={onOpenDiagnostic}
          className="p-1.5 rounded bg-slate-900 border border-slate-700 hover:border-cyan-400 text-slate-400 hover:text-cyan-300 transition-all cursor-pointer active:scale-95"
          title="System Diagnostics & Reaction Tester"
          aria-label="Open System Diagnostics"
        >
          <Activity className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
