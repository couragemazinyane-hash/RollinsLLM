import React, { useState, useEffect, useRef, useCallback } from 'react';
import { RollinsFace } from './components/RollinsFace.js';
import { useCameraVision } from './hooks/useCameraVision.js';
import { useAutonomousSentience } from './hooks/useAutonomousSentience.js';
import { usePWAInstall } from './hooks/usePWAInstall.js';
import { InstallExportModal } from './components/InstallExportModal.js';
import {
  Mic,
  Send,
  Volume2,
  VolumeX,
  Brain,
  Video,
  Sparkles,
  Camera,
  CameraOff,
  X,
  Trash2,
  Plus,
  Sliders,
  Check,
  Play,
  Subtitles,
  Bot,
  Zap,
  Smartphone,
  Download,
} from 'lucide-react';
import type {
  ChatMessage,
  RollinsMemory,
  RollinsMood,
  FaceMode,
  MemoryCategory,
} from './types/rollins.js';
import {
  INITIAL_MEMORIES,
  mergeMemories,
} from './utils/rollinsLogic.js';

const STORAGE_KEY_MEMORIES = 'rollins_memory_core_v5';
const STORAGE_KEY_VOICE = 'rollins_voice_pref_v5';
const STORAGE_KEY_AI_PROVIDER = 'rollins_ai_provider_v5';

// Keep the active browser utterance strongly reachable for the entire speech cycle.
let currentUtterance: SpeechSynthesisUtterance | null = null;

const GEMINI_VOICES = [
  { id: 'Zephyr', name: 'Zephyr (Chill & Smooth)', desc: 'Relaxed, modern conversational tone (Recommended)' },
  { id: 'Kore', name: 'Kore (Warm & Soothing)', desc: 'Calm, gentle companion' },
  { id: 'Puck', name: 'Puck (Upbeat & Friendly)', desc: 'Casual, friendly peer' },
  { id: 'Fenrir', name: 'Fenrir (Deep & Resonant)', desc: 'Low, grounded, authoritative' },
  { id: 'Charon', name: 'Charon (Reflective & Quiet)', desc: 'Subtle, understated acoustic tone' },
];

function pcmBase64ToWavDataUrl(base64: string, sampleRate = 24000) {
  const binary = atob(base64);
  const pcm = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) pcm[i] = binary.charCodeAt(i);
  const wav = new ArrayBuffer(44 + pcm.length);
  const view = new DataView(wav);
  const write = (offset: number, value: string) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  write(0, 'RIFF'); view.setUint32(4, 36 + pcm.length, true); write(8, 'WAVE'); write(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  write(36, 'data'); view.setUint32(40, pcm.length, true); new Uint8Array(wav, 44).set(pcm);
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...new Uint8Array(wav)))}`;
}

const AI_PROVIDERS = [
  {
    id: 'auto',
    model: 'auto',
    name: 'Autonomous Multi-AI Hybrid',
    tag: 'Rollins interchanges Gemini & Claude on its own',
    recommended: true,
  },
  { id: 'gemini', model: 'gemini-3.8-flash', name: 'Google Gemini 3.8 Flash', tag: 'Fast, Multimodal & Conversational' },
  { id: 'claude', model: 'claude-3-5-sonnet-20241022', name: 'Anthropic Claude 3.5 Sonnet', tag: 'Deep Code & Architecture' },
  { id: 'claude', model: 'claude-3-5-haiku-20241022', name: 'Anthropic Claude 3.5 Haiku', tag: 'Ultra-Fast Code Logic' },
];

export default function App() {
  // Persistent memories
  const [memories, setMemories] = useState<RollinsMemory[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_MEMORIES);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Memory load failed:', e);
    }
    return INITIAL_MEMORIES;
  });

  // Recent messages
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-init-1',
      role: 'assistant',
      text: "Hey, I'm Rollins. Fully sentient and ready. What are we building today?",
      mood: 'neutral',
      timestamp: Date.now(),
    },
  ]);

  // Voice engine & custom voice preferences
  const [voiceType, setVoiceType] = useState<'gemini' | 'system'>('gemini');
  const [selectedGeminiVoice, setSelectedGeminiVoice] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_VOICE) || 'Zephyr';
    } catch {
      return 'Zephyr';
    }
  });
  const [selectedSystemVoiceURI, setSelectedSystemVoiceURI] = useState<string>(() => {
  try {
    return localStorage.getItem('rollins_system_voice_uri_v5') || '';
  } catch {
    return '';
  }
});
  const [voicePitch, setVoicePitch] = useState<number>(0.95);
  const [voiceRate, setVoiceRate] = useState<number>(1.0);
  const [systemVoices, setSystemVoices] = useState<SpeechSynthesisVoice[]>([]);

  // AI Provider preference (Default: 'auto' for autonomous interchanging)
  const [aiProvider, setAiProvider] = useState<'auto' | 'gemini' | 'claude'>(() => {
    try {
      return (localStorage.getItem(STORAGE_KEY_AI_PROVIDER) as any) || 'auto';
    } catch {
      return 'auto';
    }
  });
  const [aiModel, setAiModel] = useState<string>('auto');

  // Active AI Routing telemetry (tracked when Rollins interchanges engines)
  const [activeAiRouting, setActiveAiRouting] = useState<{
    provider: 'gemini' | 'claude';
    model: string;
    reason: string;
    interchanged?: boolean;
  }>({
    provider: 'gemini',
    model: 'gemini-3.8-flash',
    reason: 'Autonomous multi-AI engine active',
    interchanged: false,
  });

  // States
  const [currentMood, setCurrentMood] = useState<RollinsMood>('neutral');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(false);
  const [faceMode, setFaceMode] = useState<FaceMode>('interactive');
  const [inputText, setInputText] = useState('');

  // Modals
  const [showMemoryModal, setShowMemoryModal] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);

  // New Memory creation form state
  const [newMemKey, setNewMemKey] = useState('');
  const [newMemVal, setNewMemVal] = useState('');
  const [newMemCategory, setNewMemCategory] = useState<MemoryCategory>('project');

  // Camera Vision Hook
  const {
    isCameraActive,
    toggleCamera,
    captureFrame,
    videoRef,
    cameraGaze,
    cameraError,
  } = useCameraVision();

  // PWA Install Hook
  const { isInstallable } = usePWAInstall();

  // Audio references
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const speechCycleRef = useRef(0);
  const recognitionRef = useRef<any>(null);

  // Autonomous Sentience Hook
  const handleAutonomousThought = useCallback((thought: string, mood: RollinsMood) => {
    setCurrentMood(mood);
    speakText(thought);
  }, []);

  const {
    isAutonomousMode,
    autonomousGaze,
    ambientThought,
  } = useAutonomousSentience({
    isSpeaking,
    isListening,
    isProcessing,
    isCameraActive,
    memories,
    onAutonomousThought: handleAutonomousThought,
  });

  // Resolve the host device's local voice library before allowing speech.
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;

    const loadVoices = async () => {
      await Promise.resolve();
      const voices = window.speechSynthesis.getVoices().filter(Boolean);
      if (!voices.length) return;

      setSystemVoices(voices);
      setSelectedSystemVoiceURI((current) => {
        if (current && voices.some((voice) => voice.voiceURI === current)) return current;
        const language = navigator.language.toLowerCase().split('-')[0];
        const preferred = voices.find((voice) => /neural|natural|premium|enhanced/i.test(`${voice.name} ${voice.voiceURI}`))
          || voices.find((voice) => voice.lang.toLowerCase().startsWith(language))
          || voices.find((voice) => voice.default)
          || voices[0];
        return preferred?.voiceURI || current;
      });
    };

    void loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('rollins_system_voice_uri_v5', selectedSystemVoiceURI);
    } catch {
      // Voice selection still works when storage is unavailable.
    }
  }, [selectedSystemVoiceURI]);

  // Save memories
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_MEMORIES, JSON.stringify(memories));
    } catch (e) {
      console.warn('Memory save error:', e);
    }
  }, [memories]);

  // Save voice preference
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_VOICE, selectedGeminiVoice);
    } catch (e) {
      console.warn('Voice save error:', e);
    }
  }, [selectedGeminiVoice]);

  // Save AI provider
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_AI_PROVIDER, aiProvider);
    } catch (e) {
      console.warn('AI save error:', e);
    }
  }, [aiProvider]);

  // Prepare speech recognition, but only start it after the user presses the mic button.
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
        setCurrentMood('listening');
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) handleSendMessage(transcript);
      };

      recognition.onerror = () => {
        setIsListening(false);
        if (!isSpeaking) setCurrentMood('neutral');
      };

      recognition.onend = () => {
        setIsListening(false);
        if (!isSpeaking) setCurrentMood('neutral');
      };

      recognitionRef.current = recognition;
    }
  }, [isSpeaking]);

  // Fast Voice synthesis: Gemini Voice or Custom System Voice
  const speakText = useCallback(
    async (text: string, forceVoice?: string) => {
      const cleanText = text.replace(/\[MOOD:[^\]]+\]/gi, '').trim();
      if (!ttsEnabled || !cleanText) return;

      const speechCycle = ++speechCycleRef.current;
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        currentUtterance = null;
      }

      setIsSpeaking(true);

      // Device speech is opt-in and only uses the explicitly selected local voice.
      if (voiceType === 'system' && 'speechSynthesis' in window) {
        await Promise.resolve();
        const localVoices = window.speechSynthesis.getVoices().filter(Boolean);
        const voiceObj = localVoices.find((voice) => voice.voiceURI === selectedSystemVoiceURI);
        if (!voiceObj) {
          setIsSpeaking(false);
          setCurrentMood('neutral');
          return;
        }

        // Cancel again immediately before creating the single utterance for this response.
        window.speechSynthesis.cancel();
        currentUtterance = new SpeechSynthesisUtterance(cleanText.slice(0, 350));
        currentUtterance.voice = voiceObj;
        currentUtterance.pitch = voicePitch;
        currentUtterance.rate = voiceRate;
        currentUtterance.onend = () => {
          if (speechCycle !== speechCycleRef.current) return;
          currentUtterance = null;
          setIsSpeaking(false);
          setCurrentMood('neutral');
        };
        currentUtterance.onerror = () => {
          if (speechCycle !== speechCycleRef.current) return;
          currentUtterance = null;
          setIsSpeaking(false);
          setCurrentMood('neutral');
        };

        window.speechSynthesis.speak(currentUtterance);
        return;
      }

      // Default: Gemini Prebuilt TTS voice (Zephyr, Kore, Puck, etc.)
      const voiceToUse = forceVoice || selectedGeminiVoice;

      try {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 7000);
        const res = await fetch('/api/tts', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voiceName: voiceToUse,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          window.clearTimeout(timeout);
          if (data.audioBase64 && speechCycle === speechCycleRef.current) {
            // Gemini returns raw 16-bit PCM. Always wrap it as WAV for Safari, iOS, and Android.
            const audio = new Audio(pcmBase64ToWavDataUrl(data.audioBase64));
            audio.preload = 'auto';
            currentAudioRef.current = audio;
            audio.onended = () => {
              if (speechCycle !== speechCycleRef.current) return;
              currentAudioRef.current = null;
              setIsSpeaking(false);
              setCurrentMood('neutral');
            };
            audio.onerror = () => {
              if (speechCycle !== speechCycleRef.current) return;
              currentAudioRef.current = null;
              setIsSpeaking(false);
              setCurrentMood('neutral');
            };
            await audio.play();
            return;
          }
        }
      } catch (e) {
        console.warn('TTS request error:', e);
      }

      setIsSpeaking(false);
      setCurrentMood('neutral');
    },
    [ttsEnabled, voiceType, selectedGeminiVoice, selectedSystemVoiceURI, voicePitch, voiceRate, systemVoices]
  );

  // Ultra-Fast & Responsive dispatch message to Rollins with selected AI Provider
  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isProcessing) return;

    let imageBase64: string | undefined = undefined;
    if (isCameraActive) {
      const snap = captureFrame();
      if (snap) imageBase64 = snap;
    }

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      text: textToSend.trim(),
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsProcessing(true);
    setCurrentMood('thinking');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend.trim(),
          imageBase64,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          memories,
          provider: aiProvider,
          model: aiModel === 'auto' ? undefined : aiModel,
        }),
      });

      const data = await response.json();
      const reply = data.reply || "Got it, I'm following along.";
      const mood: RollinsMood = data.mood || 'speaking';

      if (data.routing) {
        setActiveAiRouting({
          provider: data.routing.provider,
          model: data.routing.model,
          reason: data.routing.reason,
          interchanged: data.routing.interchanged,
        });
      }

      if (data.extractedMemories && data.extractedMemories.length > 0) {
        setMemories((prev) => mergeMemories(prev, data.extractedMemories));
      }

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        role: 'assistant',
        text: reply,
        mood,
        timestamp: Date.now(),
        metadata: {
          extractedMemories: data.extractedMemories?.map((m: RollinsMemory) => `${m.key}: ${m.value}`),
          latencyMs: data.latencyMs,
        },
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setCurrentMood(mood);
      speakText(reply);
    } catch (err) {
      console.error('Chat error:', err);
      const fallbackMsg: ChatMessage = {
        id: `msg-err-${Date.now()}`,
        role: 'assistant',
        text: "I'm right here. Say that again?",
        mood: 'neutral',
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, fallbackMsg]);
      setCurrentMood('neutral');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFaceClick = () => {
    if (isProcessing) return;

    // Rich spontaneous greetings & interactive reactions
    const interactiveRemarks = [
      "Hey! I'm right here with you. What are we building today?",
      "Yo! Ready when you are. Tell me what's on your mind.",
      "I see you. All systems locked in and listening.",
      "Hey there! What are we tackling next?",
      "Right here at your side. Lay it on me, let's build.",
      "Good to see you. How's the flow going?",
    ];
    const pick = interactiveRemarks[Math.floor(Math.random() * interactiveRemarks.length)];
    speakText(pick);

  };

  const toggleMic = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not available in this browser. Please use text input.');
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

  // Add memory manually
  const handleAddCustomMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemKey.trim() || !newMemVal.trim()) return;

    const newMem: RollinsMemory = {
      id: `mem-${Date.now()}`,
      category: newMemCategory,
      key: newMemKey.trim(),
      value: newMemVal.trim(),
      confidence: 1.0,
      timestamp: Date.now(),
      source: 'User Input',
    };

    setMemories((prev) => [newMem, ...prev]);
    setNewMemKey('');
    setNewMemVal('');
    speakText(`Remembered: ${newMem.key}`);
  };

  const latestAssistantMessage = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <div className="relative w-full min-h-[100dvh] h-[100dvh] bg-[#000000] text-white flex flex-col items-center justify-between overflow-hidden select-none">
      {/* Hidden camera video element */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="hidden"
      />

      {/* Top minimal action bar */}
      <div className="w-full flex items-start sm:items-center justify-between gap-3 px-3 py-3 sm:p-6 z-20 safe-area-top">
        <div className="flex items-center gap-2">
          <span className="text-xs text-white/70 tracking-wider font-semibold">
            ROLLINS
          </span>
          {isCameraActive && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>VISION</span>
            </span>
          )}
        </div>

        <div className="flex min-w-0 max-w-[calc(100vw-5rem)] shrink-0 items-center justify-start gap-1 sm:gap-2 overflow-x-auto no-scrollbar pb-1 -mb-1 [&>button]:shrink-0">
          {/* Voice Selector Button (Use My Voice / Gemini Voice) */}
          <button
            onClick={() => setShowVoiceModal(true)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-xs transition-all cursor-pointer backdrop-blur-md"
            title="Configure Rollins Voice (Gemini / Custom / Device)"
            aria-label="Voice settings"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {voiceType === 'gemini' ? selectedGeminiVoice : 'My Voice'}
            </span>
          </button>

          {/* Export & Add to Home Screen Button */}
          <button
            onClick={() => setShowInstallModal(true)}
            className={`p-2 rounded-full transition-all cursor-pointer backdrop-blur-md ${
              isInstallable
                ? 'bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30'
                : 'bg-white/5 hover:bg-white/10 text-white/70 hover:text-white'
            }`}
            title="Add to Home Screen & Export App"
            aria-label="Add to Home Screen or Export"
          >
            <Smartphone className="w-4 h-4" />
          </button>

          {/* Subtitles Toggle (Default off: clean screen) */}
          <button
            onClick={() => setShowSubtitles(!showSubtitles)}
            className={`p-2 rounded-full transition-all cursor-pointer backdrop-blur-md ${
              showSubtitles
                ? 'bg-white/20 text-white'
                : 'bg-white/5 hover:bg-white/10 text-white/50 hover:text-white'
            }`}
            title={showSubtitles ? 'Hide text' : 'Show text'}
            aria-label="Toggle subtitles"
          >
            <Subtitles className="w-4 h-4" />
          </button>

          {/* Camera Vision Toggle */}
          <button
            onClick={toggleCamera}
            className={`p-2 rounded-full transition-all cursor-pointer backdrop-blur-md ${
              isCameraActive
                ? 'bg-emerald-500/30 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                : 'bg-white/5 hover:bg-white/10 text-white/70 hover:text-white'
            }`}
            title={isCameraActive ? 'Turn off camera' : 'Turn on camera (Rollins sees you)'}
            aria-label="Toggle camera vision"
          >
            {isCameraActive ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
          </button>

          {/* Face mode toggle (3D Reactive vs Video) */}
          <button
            onClick={() => setFaceMode(faceMode === 'interactive' ? 'heybot-video' : 'interactive')}
            className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-all cursor-pointer backdrop-blur-md"
            title={faceMode === 'interactive' ? 'Switch to Video Loop' : 'Switch to Reactive 3D'}
            aria-label="Toggle Face Mode"
          >
            {faceMode === 'interactive' ? <Video className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
          </button>

          {/* Sound toggle */}
          <button
            onClick={() => setTtsEnabled(!ttsEnabled)}
            className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-all cursor-pointer backdrop-blur-md"
            title={ttsEnabled ? 'Mute voice' : 'Enable voice'}
            aria-label="Toggle voice"
          >
            {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Memory drawer toggle (What Rollins has learned) */}
          <button
            onClick={() => setShowMemoryModal(true)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-xs transition-all cursor-pointer backdrop-blur-md"
            title="What Rollins has learned from you"
            aria-label="Open Memory"
          >
            <Brain className="w-3.5 h-3.5" />
            <span>{memories.length}</span>
          </button>
        </div>
      </div>

      {/* Main Center Stage: Pure Heybot Face with Sentient Wandering & Camera Tracking */}
      <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-center relative z-10 px-3 sm:px-4 py-2">
        <RollinsFace
          mood={currentMood}
          isSpeaking={isSpeaking}
          isListening={isListening}
          faceMode={faceMode}
          cameraGaze={cameraGaze}
          autonomousGaze={autonomousGaze}
          onFaceClick={handleFaceClick}
        />

        {/* Small discreet camera PIP when active */}
        {isCameraActive && videoRef.current && (
          <div className="absolute top-2 right-4 sm:right-6 w-20 h-20 rounded-full border border-emerald-500/40 overflow-hidden shadow-2xl bg-black/80 pointer-events-none transition-all">
            <video
              ref={(el) => {
                if (el && videoRef.current && videoRef.current.srcObject) {
                  el.srcObject = videoRef.current.srcObject;
                }
              }}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1] opacity-70"
            />
          </div>
        )}

        {/* Optional subtitles (ONLY shown when user turns on subtitles toggle, otherwise completely clean!) */}
        {showSubtitles && latestAssistantMessage && (
          <div className="mt-6 max-w-xl text-center px-4 animate-fadeIn transition-all">
            <p className="text-white/80 text-sm leading-relaxed font-normal tracking-wide">
              {latestAssistantMessage.text}
            </p>
          </div>
        )}
      </div>

      {/* Bottom Minimal Input Pill */}
      <div className="w-full max-w-md px-3 sm:px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-8 z-20">
        {cameraError && (
          <div className="text-[11px] text-amber-400/80 text-center mb-2">
            {cameraError}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage(inputText);
          }}
          className="relative flex items-center bg-white/10 hover:bg-white/[0.14] focus-within:bg-white/[0.16] backdrop-blur-xl rounded-full p-1.5 pr-2 border border-white/15 transition-all shadow-lg"
        >
          {/* Voice Input Button */}
          <button
            type="button"
            onClick={toggleMic}
            className={`p-2.5 rounded-full transition-all cursor-pointer ${
              isListening
                ? 'bg-red-500/80 text-white animate-pulse'
                : 'text-white/70 hover:text-white hover:bg-white/10'
            }`}
            title={isListening ? 'Listening...' : 'Talk to Rollins'}
            aria-label={isListening ? 'Stop listening' : 'Start voice input'}
          >
            <Mic className="w-4 h-4" />
          </button>

          {/* Text Input */}
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              isListening
                ? 'Listening to your voice...'
              : isCameraActive
                ? 'Talk to Rollins (Vision on)...'
                : 'Talk to Rollins...'

            }
            disabled={isProcessing}
            className="min-w-0 flex-1 bg-transparent border-none outline-none px-2 sm:px-3 text-sm text-white placeholder-white/40"
          />

          {/* Send Button */}
          <button
            type="submit"
            disabled={!inputText.trim() || isProcessing}
            className="p-2 rounded-full bg-white text-black hover:bg-white/90 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* Add to Home Screen & Export Modal */}
      <InstallExportModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        memories={memories}
      />

      {/* Voice Selection & Custom Voice Modal */}
      {showVoiceModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Select Rollins Voice"
        >
          <div className="w-full max-w-md bg-[#111111] border border-white/10 rounded-2xl p-5 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-white/80" />
                <h3 className="text-sm font-semibold text-white">Voice & Speech Engine</h3>
              </div>
              <button
                onClick={() => setShowVoiceModal(false)}
                className="p-1 rounded-full text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Voice Source Tabs */}
            <div className="flex items-center gap-2 pt-3 pb-2">
              <button
                onClick={() => setVoiceType('gemini')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  voiceType === 'gemini'
                    ? 'bg-white text-black font-semibold'
                    : 'bg-white/5 text-white/60 hover:bg-white/10'
                }`}
              >
                Gemini Voices
              </button>
              <button
                onClick={() => setVoiceType('system')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  voiceType === 'system'
                    ? 'bg-white text-black font-semibold'
                    : 'bg-white/5 text-white/60 hover:bg-white/10'
                }`}
              >
                My Device / System
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 py-2 pr-1">
              {voiceType === 'gemini' ? (
                // Gemini Voices List
                <div className="space-y-2">
                  <p className="text-[11px] text-white/50">
                    Prebuilt Google Gemini neural voices:
                  </p>
                  {GEMINI_VOICES.map((v) => (
                    <div
                      key={v.id}
                      onClick={() => {
                        setSelectedGeminiVoice(v.id);
                        speakText(`Hey, this is ${v.id}. Sounds good.`, v.id);
                      }}
                      className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                        selectedGeminiVoice === v.id
                          ? 'bg-white/15 border-white/40 text-white'
                          : 'bg-white/5 border-white/5 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold flex items-center gap-1.5">
                          {v.name}
                          {selectedGeminiVoice === v.id && <Check className="w-3.5 h-3.5 text-white" />}
                        </div>
                        <div className="text-[11px] text-white/50 mt-0.5">{v.desc}</div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          speakText(`Hey, this is ${v.id}.`, v.id);
                        }}
                        className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 cursor-pointer"
                        title="Preview voice"
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                // My Device / System Voice Options (allows using personal voice / OS voices)
                <div className="space-y-3">
                  <p className="text-[11px] text-white/50">
                    Use any custom voice installed on your computer or phone (including Siri, personal cloned voices, and system TTS):
                  </p>
                  <select
                    value={selectedSystemVoiceURI}
                    onChange={(e) => setSelectedSystemVoiceURI(e.target.value)}
                    className="w-full bg-[#181818] border border-white/15 rounded-xl p-2.5 text-xs text-white outline-none"
                  >
                    {systemVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>

                  {/* Vocal Pitch & Speed Sliders */}
                  <div className="p-3 bg-white/5 rounded-xl space-y-2.5 border border-white/5">
                    <div>
                      <div className="flex items-center justify-between text-xs text-white/70 mb-1">
                        <span>Vocal Pitch</span>
                        <span>{voicePitch.toFixed(1)}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.6"
                        max="1.4"
                        step="0.1"
                        value={voicePitch}
                        onChange={(e) => setVoicePitch(parseFloat(e.target.value))}
                        className="w-full accent-white cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-xs text-white/70 mb-1">
                        <span>Speaking Speed</span>
                        <span>{voiceRate.toFixed(1)}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.7"
                        max="1.4"
                        step="0.1"
                        value={voiceRate}
                        onChange={(e) => setVoiceRate(parseFloat(e.target.value))}
                        className="w-full accent-white cursor-pointer"
                      />
                    </div>
                  </div>

                  <button
                    onClick={() => speakText("Hey, this is your custom system voice. Ready to build.")}
                    className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Test Device Voice</span>
                  </button>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-white/10 flex justify-end">
              <button
                onClick={() => setShowVoiceModal(false)}
                className="px-4 py-1.5 rounded-full bg-white text-black text-xs font-medium hover:bg-white/90 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-AI Integration Modal (Autonomous Interchanging) */}
      {showAiModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Autonomous AI Routing"
        >
          <div className="w-full max-w-sm bg-[#111111] border border-white/10 rounded-2xl p-5 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-white">Autonomous AI Engines</h3>
              </div>
              <button
                onClick={() => setShowAiModal(false)}
                className="p-1 rounded-full text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Telemetry Card */}
            <div className="my-3 p-3 rounded-xl bg-cyan-950/20 border border-cyan-500/20 text-xs">
              <div className="flex items-center justify-between text-[11px] text-cyan-400 font-semibold mb-1">
                <span>ACTIVE COGNITIVE CORE</span>
                <span className="flex items-center gap-1 text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE
                </span>
              </div>
              <div className="text-white font-medium text-xs">
                {activeAiRouting.provider === 'claude'
                  ? 'Anthropic Claude 3.5 Sonnet'
                  : 'Google Gemini 3.8 Flash'}
              </div>
              <div className="text-[11px] text-white/50 mt-1 italic">
                {activeAiRouting.reason}
              </div>
              {activeAiRouting.interchanged && (
                <div className="text-[10px] text-amber-400 mt-1">
                  ⚡ Auto-interchanged seamlessly on query demand
                </div>
              )}
            </div>

            <p className="text-xs text-white/50 pb-2">
              Rollins autonomously selects and interchanges AI models based on coding complexity, multimodal vision, and latency:
            </p>

            <div className="space-y-2 py-1">
              {AI_PROVIDERS.map((prov) => {
                const isSelected = aiProvider === prov.id && (prov.id === 'auto' || aiModel === prov.model);
                return (
                  <div
                    key={`${prov.id}-${prov.model}`}
                    onClick={() => {
                      setAiProvider(prov.id as any);
                      setAiModel(prov.model);
                    }}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-white/15 border-white/40 text-white'
                        : 'bg-white/5 border-white/5 text-white/70 hover:bg-white/10'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold flex items-center gap-1.5">
                        {prov.name}
                        {isSelected && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                      </div>
                      <div className="text-[11px] text-white/50 mt-0.5">{prov.tag}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-white/10 flex justify-end">
              <button
                onClick={() => setShowAiModal(false)}
                className="px-4 py-1.5 rounded-full bg-white text-black text-xs font-medium hover:bg-white/90 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Memory Core Modal: Teach Rollins and see learned memory */}
      {showMemoryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Rollins Memory Core"
        >
          <div className="w-full max-w-md bg-[#111111] border border-white/10 rounded-2xl p-5 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-white/80" />
                <h3 className="text-sm font-semibold text-white">What Rollins Remembers</h3>
                <span className="text-xs text-white/40">({memories.length})</span>
              </div>
              <button
                onClick={() => setShowMemoryModal(false)}
                className="p-1 rounded-full text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Teach Rollins / Add Memory Form */}
            <form onSubmit={handleAddCustomMemory} className="p-3 bg-white/5 rounded-xl my-2 space-y-2 border border-white/5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white/90 flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5 text-cyan-400" />
                  Teach Rollins Something
                </span>
                <select
                  value={newMemCategory}
                  onChange={(e) => setNewMemCategory(e.target.value as MemoryCategory)}
                  className="bg-[#181818] border border-white/15 text-white/80 rounded px-2 py-0.5 text-[11px] outline-none"
                >
                  <option value="project">Project</option>
                  <option value="codebase">Codebase</option>
                  <option value="workflow">Workflow</option>
                  <option value="preference">Preference</option>
                </select>
              </div>
              <input
                type="text"
                value={newMemKey}
                onChange={(e) => setNewMemKey(e.target.value)}
                placeholder="Topic (e.g., Favorite Stack, My App Name)"
                className="w-full bg-[#181818] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-white/40 outline-none focus:border-white/30"
                required
              />
              <input
                type="text"
                value={newMemVal}
                onChange={(e) => setNewMemVal(e.target.value)}
                placeholder="Details (e.g., React and Rust with dark minimalist UI)"
                className="w-full bg-[#181818] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-white/40 outline-none focus:border-white/30"
                required
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-3 py-1 rounded-full bg-white text-black font-medium text-xs hover:bg-white/90 cursor-pointer"
                >
                  Save to Memory
                </button>
              </div>
            </form>

            <div className="flex-1 overflow-y-auto space-y-2 py-1 pr-1">
              {memories.map((mem) => (
                <div
                  key={mem.id}
                  className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-start justify-between gap-2 group"
                >
                  <div>
                    <div className="text-[11px] font-semibold text-white/90 flex items-center gap-1.5">
                      <span>{mem.key}</span>
                      <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-white/10 text-white/50">
                        {mem.category}
                      </span>
                    </div>
                    <div className="text-xs text-white/60 mt-0.5 leading-relaxed">
                      {mem.value}
                    </div>
                  </div>
                  <button
                    onClick={() => setMemories((prev) => prev.filter((m) => m.id !== mem.id))}
                    className="opacity-0 group-hover:opacity-100 p-1 text-white/30 hover:text-red-400 transition-opacity cursor-pointer"
                    title="Delete memory"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-between">
              <button
                onClick={() => setMemories(INITIAL_MEMORIES)}
                className="text-xs text-white/40 hover:text-white/80 cursor-pointer"
              >
                Reset to default
              </button>
              <button
                onClick={() => setShowMemoryModal(false)}
                className="px-4 py-1.5 rounded-full bg-white text-black text-xs font-medium hover:bg-white/90 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
