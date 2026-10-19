import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  Send,
  CornerDownLeft,
  AudioWaveform,
} from 'lucide-react';

interface CommandInputProps {
  onSendMessage: (text: string) => void;
  isProcessing: boolean;
  onListeningChange?: (isListening: boolean) => void;
  wakeWordTriggerCount?: number;
}

export const CommandInput: React.FC<CommandInputProps> = ({
  onSendMessage,
  isProcessing,
  onListeningChange,
  wakeWordTriggerCount = 0,
}) => {
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const prevTriggerCountRef = useRef(wakeWordTriggerCount);

  // Setup Web Speech Recognition
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        if (onListeningChange) onListeningChange(true);
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };

      recognition.onerror = (err: any) => {
        console.warn('[SPEECH RECOGNITION ERROR]', err);
        setIsListening(false);
        if (onListeningChange) onListeningChange(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        if (onListeningChange) onListeningChange(false);
      };

      recognitionRef.current = recognition;
    }
  }, [onListeningChange]);

  // Activate microphone automatically when Wake Word triggers
  useEffect(() => {
    if (wakeWordTriggerCount > prevTriggerCountRef.current) {
      prevTriggerCountRef.current = wakeWordTriggerCount;
      if (!isListening && recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {
          console.warn('[MIC AUTO-START]', e);
        }
      }
    }
  }, [wakeWordTriggerCount, isListening]);

  const toggleMic = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser environment. Use direct text input.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.warn('Speech start error:', e);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isProcessing) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  return (
    <div className="flex flex-col bg-black/90 border-t border-cyan-500/25 z-20 backdrop-blur-md select-none">
      {/* Listening State Banner */}
      {isListening && (
        <div className="px-3 py-1 bg-amber-500/15 border-b border-amber-500/30 text-[10px] font-mono text-amber-300 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            <span className="font-bold tracking-wider uppercase">
              ACOUSTIC SENSORS ONLINE // CAPTURING DIRECTIVE...
            </span>
          </div>
          <span className="text-[9px] text-amber-400/80">Speak naturally</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="p-2.5 sm:p-3 flex items-center gap-2"
      >
        {/* Voice Input Trigger */}
        <button
          type="button"
          onClick={toggleMic}
          className={`p-2.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center shrink-0 active:scale-95 ${
            isListening
              ? 'bg-amber-500/25 border-amber-400 text-amber-300 shadow-[0_0_15px_rgba(255,170,0,0.5)] animate-pulse'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/40'
          }`}
          title={isListening ? 'Listening... click to halt' : 'Speak to Rollins via Microphone'}
          aria-label={isListening ? 'Stop listening' : 'Start voice input'}
        >
          <Mic className={`w-4 h-4 ${isListening ? 'text-amber-400' : ''}`} />
        </button>

        {/* Directive Text Input */}
        <div className="relative flex-1 flex items-center">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              isListening
                ? 'Listening to operator voice...'
                : 'Transmit directive or query to Rollins...'
            }
            disabled={isProcessing}
            className="w-full bg-[#03070d] border border-cyan-500/30 focus:border-cyan-400 text-white placeholder-slate-600 rounded-lg py-2.5 pl-3 pr-10 text-xs sm:text-sm font-mono outline-none shadow-inner transition-colors disabled:opacity-50"
          />
          <div className="absolute right-3 hidden sm:flex items-center text-[10px] text-slate-600 font-mono pointer-events-none">
            <CornerDownLeft className="w-3 h-3" />
          </div>
        </div>

        {/* Dispatch Button */}
        <button
          type="submit"
          disabled={!inputText.trim() || isProcessing}
          className="px-3.5 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black font-mono font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_0_12px_rgba(0,243,255,0.25)] shrink-0 active:scale-95"
          aria-label="Send Directive"
        >
          <span className="hidden sm:inline">DISPATCH</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
