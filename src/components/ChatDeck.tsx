import React, { useRef, useEffect } from 'react';
import {
  Copy,
  Check,
  Volume2,
  Terminal,
  Zap,
  CornerDownRight,
} from 'lucide-react';
import type { ChatMessage, RollinsMood } from '../types/rollins.js';

interface ChatDeckProps {
  messages: ChatMessage[];
  onQuickAction: (actionText: string) => void;
  onSpeakMessage: (text: string) => void;
  isProcessing: boolean;
}

export const ChatDeck: React.FC<ChatDeckProps> = ({
  messages,
  onQuickAction,
  onSpeakMessage,
  isProcessing,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isProcessing]);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const renderFormattedText = (raw: string, msgId: string) => {
    // Split text by markdown code fences
    const parts = raw.split(/(```[\s\S]*?```)/g);

    return parts.map((part, index) => {
      if (part.startsWith('```') && part.endsWith('```')) {
        const lines = part.slice(3, -3).trim().split('\n');
        const lang = lines[0].trim();
        const code = (lang.length < 15 && !lines[0].includes(' ') ? lines.slice(1) : lines).join('\n');
        const codeId = `${msgId}-code-${index}`;

        return (
          <div key={index} className="my-2.5 rounded border border-cyan-500/25 bg-black/90 overflow-hidden font-mono text-xs">
            <div className="flex items-center justify-between px-3 py-1 bg-cyan-950/40 border-b border-cyan-500/20 text-[10px] text-cyan-400">
              <span className="uppercase font-bold tracking-wider">{lang || 'CODE'}</span>
              <button
                onClick={() => copyToClipboard(code, codeId)}
                className="hover:text-white flex items-center gap-1 cursor-pointer"
                title="Copy code"
              >
                {copiedId === codeId ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedId === codeId ? 'COPIED' : 'COPY'}</span>
              </button>
            </div>
            <pre className="p-3 overflow-x-auto text-slate-200 text-[11px] leading-relaxed selection:bg-cyan-500/30">
              <code>{code}</code>
            </pre>
          </div>
        );
      }

      // Render regular text with bullet and bold parsing
      const paragraphs = part.split('\n');
      return (
        <span key={index}>
          {paragraphs.map((p, pIdx) => {
            if (!p.trim()) return <br key={pIdx} />;

            // Headings
            if (p.startsWith('### ')) {
              return (
                <div key={pIdx} className="font-hud font-bold text-white text-xs sm:text-sm mt-2 mb-1 text-cyan-300">
                  {p.slice(4)}
                </div>
              );
            }
            if (p.startsWith('## ') || p.startsWith('# ')) {
              return (
                <div key={pIdx} className="font-hud font-bold text-white text-sm mt-3 mb-1 text-glow-cyan text-cyan-200">
                  {p.replace(/^#+\s*/, '')}
                </div>
              );
            }

            // Bullet points
            const isBullet = p.trim().startsWith('•') || p.trim().startsWith('* ') || p.trim().startsWith('- ');
            const bulletText = isBullet ? p.trim().replace(/^([•\*\-]\s*)/, '') : p;

            // Simple bold replacement
            const boldParts = bulletText.split(/(\*\*[^*]+\*\*)/g);

            return (
              <div key={pIdx} className={isBullet ? 'flex items-start gap-1.5 my-0.5' : 'my-0.5'}>
                {isBullet && <span className="text-cyan-400 shrink-0 select-none">•</span>}
                <div>
                  {boldParts.map((bp, bIdx) => {
                    if (bp.startsWith('**') && bp.endsWith('**')) {
                      return <strong key={bIdx} className="font-bold text-white">{bp.slice(2, -2)}</strong>;
                    }
                    if (bp.startsWith('`') && bp.endsWith('`')) {
                      return <code key={bIdx} className="px-1 py-0.2 rounded bg-black/60 border border-cyan-500/30 text-cyan-300 font-mono text-[11px]">{bp.slice(1, -1)}</code>;
                    }
                    return bp;
                  })}
                </div>
              </div>
            );
          })}
        </span>
      );
    });
  };

  const getMoodBadgeColor = (mood?: RollinsMood) => {
    switch (mood) {
      case 'sarcastic':
        return 'text-amber-400 border-amber-500/40 bg-amber-950/30';
      case 'analytical':
        return 'text-cyan-400 border-cyan-500/40 bg-cyan-950/30';
      case 'alert':
        return 'text-rose-400 border-rose-500/40 bg-rose-950/30';
      case 'thinking':
        return 'text-purple-400 border-purple-500/40 bg-purple-950/30';
      case 'speaking':
        return 'text-emerald-400 border-emerald-500/40 bg-emerald-950/30';
      default:
        return 'text-slate-400 border-slate-700 bg-slate-900/50';
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-transparent text-xs font-mono overflow-hidden">
      {/* Quick Action Chips Bar */}
      <div className="p-2 border-b border-cyan-500/15 flex items-center gap-1.5 overflow-x-auto no-scrollbar select-none bg-black/40">
        <span className="text-[10px] text-cyan-400/80 font-bold uppercase tracking-wider flex items-center gap-1 shrink-0 pl-1">
          <Terminal className="w-3 h-3 text-cyan-400" />
          DIRECTIVES:
        </span>
        {[
          'Run System Diagnostic',
          'Audit Active Projects',
          'Optimize Docker Build Pipeline',
          'Memory Core Dump',
          'Engineering Review',
        ].map((action) => (
          <button
            key={action}
            onClick={() => onQuickAction(action)}
            className="px-2.5 py-1 rounded bg-slate-900/80 hover:bg-cyan-950/50 border border-slate-800 hover:border-cyan-400/60 text-slate-300 hover:text-cyan-300 transition-all text-[10px] whitespace-nowrap cursor-pointer active:scale-95"
          >
            {action}
          </button>
        ))}
      </div>

      {/* Messages Stream */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3.5 scroll-smooth"
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} max-w-full`}
            >
              {/* Message Meta Header */}
              <div
                className={`flex items-center gap-2 mb-1 text-[10px] ${
                  isUser ? 'flex-row-reverse text-slate-400' : 'text-cyan-400'
                }`}
              >
                <span className="font-bold tracking-wider">
                  {isUser ? 'OPERATOR' : 'ROLLINS // JARVIS'}
                </span>
                {!isUser && msg.mood && (
                  <span
                    className={`px-1.5 py-0.2 rounded border uppercase text-[9px] font-bold ${getMoodBadgeColor(
                      msg.mood
                    )}`}
                  >
                    {msg.mood}
                  </span>
                )}
                {msg.metadata?.latencyMs && (
                  <span className="text-slate-500">
                    {msg.metadata.latencyMs}ms
                  </span>
                )}
                <span className="text-slate-600">
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>

              {/* Message Bubble */}
              <div
                className={`relative group max-w-[92%] sm:max-w-[85%] rounded-lg p-3 transition-all ${
                  isUser
                    ? 'bg-slate-900 border border-slate-700 text-slate-100 rounded-tr-none'
                    : 'bg-[#030913]/90 border border-cyan-500/30 text-slate-100 rounded-tl-none shadow-[0_4px_20px_rgba(0,0,0,0.5)]'
                }`}
              >
                {/* Content formatting */}
                <div className="leading-relaxed break-words font-sans text-xs sm:text-[13px] selection:bg-cyan-500/30">
                  {renderFormattedText(msg.text, msg.id)}
                </div>

                {/* Extracted Memory Tag */}
                {msg.metadata?.extractedMemories &&
                  msg.metadata.extractedMemories.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-cyan-500/20 flex flex-wrap gap-1 items-center">
                      <span className="text-[9px] text-cyan-400/70 uppercase tracking-widest flex items-center gap-1">
                        <CornerDownRight className="w-2.5 h-2.5" /> LEARNED:
                      </span>
                      {msg.metadata.extractedMemories.map((txt, i) => (
                        <span
                          key={i}
                          className="px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30 text-[9px] text-cyan-300"
                        >
                          {txt}
                        </span>
                      ))}
                    </div>
                  )}

                {/* Floating Quick Actions on Message */}
                <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 bg-black/80 rounded px-1 py-0.5 border border-slate-800">
                  <button
                    onClick={() => copyToClipboard(msg.text, msg.id)}
                    className="p-1 text-slate-400 hover:text-white cursor-pointer"
                    title="Copy message"
                    aria-label="Copy message"
                  >
                    {copiedId === msg.id ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                  {!isUser && (
                    <button
                      onClick={() => onSpeakMessage(msg.text)}
                      className="p-1 text-slate-400 hover:text-cyan-300 cursor-pointer"
                      title="Vocalize response"
                      aria-label="Vocalize message"
                    >
                      <Volume2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Processing State */}
        {isProcessing && (
          <div className="flex flex-col items-start">
            <div className="flex items-center gap-2 mb-1 text-[10px] text-cyan-400 font-bold">
              <span>ROLLINS // COMPUTING</span>
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
            </div>
            <div className="rounded-lg rounded-tl-none p-3 bg-[#030913] border border-cyan-500/40 text-cyan-300 flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-400 animate-spin" />
              <span className="font-mono text-xs tracking-wider animate-pulse">
                Accessing neural model & memory index...
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
