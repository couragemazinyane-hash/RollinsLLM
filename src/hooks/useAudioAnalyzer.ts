import { useState, useEffect, useRef } from 'react';

export interface AudioVisualizerState {
  audioLevel: number; // 0 to 1
  frequencyData: number[]; // 32 frequency points (0 to 1)
}

export function useAudioAnalyzer(isListening: boolean, isSpeaking: boolean, isProcessing: boolean): AudioVisualizerState {
  const [visualState, setVisualState] = useState<AudioVisualizerState>({
    audioLevel: 0,
    frequencyData: new Array(36).fill(0),
  });

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  // Setup mic listening when isListening is true
  useEffect(() => {
    let active = true;

    async function initMic() {
      if (!isListening) return;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        mediaStreamRef.current = stream;
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.75;
        source.connect(analyser);
        analyserRef.current = analyser;
      } catch (err) {
        console.warn('Microphone access for visualizer failed or denied:', err);
      }
    }

    if (isListening) {
      initMic();
    } else {
      // Clean up mic stream
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
      analyserRef.current = null;
    }

    return () => {
      active = false;
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, [isListening]);

  // Animation frame loop for real-time audio and simulated speaking/processing waveforms
  useEffect(() => {
    const dataArray = new Uint8Array(64);
    let phase = 0;

    const tick = () => {
      phase += 0.08;

      if (isListening && analyserRef.current) {
        // Real microphone frequency data
        analyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        const count = 36;
        const freqs: number[] = [];

        for (let i = 0; i < count; i++) {
          const val = dataArray[i + 2] / 255;
          freqs.push(val);
          sum += val;
        }

        const avg = sum / count;
        setVisualState({
          audioLevel: Math.min(1, avg * 2.2),
          frequencyData: freqs,
        });
      } else if (isSpeaking) {
        // Rhythmic speech simulation (oscillating speech envelope)
        const speechEnvelope = Math.sin(phase * 2) * 0.4 + Math.sin(phase * 4.5) * 0.3 + 0.35;
        const count = 36;
        const freqs: number[] = [];

        for (let i = 0; i < count; i++) {
          const harmonic = Math.sin(i * 0.4 + phase * 3) * 0.5 + 0.5;
          freqs.push(harmonic * speechEnvelope * 0.85);
        }

        setVisualState({
          audioLevel: Math.max(0.15, speechEnvelope),
          frequencyData: freqs,
        });
      } else if (isProcessing) {
        // Calm computing ripple
        const count = 36;
        const freqs: number[] = [];
        const pulse = (Math.sin(phase * 2.5) + 1) * 0.25;

        for (let i = 0; i < count; i++) {
          const wave = (Math.sin(i * 0.35 + phase * 4) + 1) * 0.2 * pulse;
          freqs.push(wave);
        }

        setVisualState({
          audioLevel: 0.2,
          frequencyData: freqs,
        });
      } else {
        // Idle gentle static noise floor
        const count = 36;
        const freqs: number[] = [];
        for (let i = 0; i < count; i++) {
          freqs.push(Math.random() * 0.04);
        }
        setVisualState({
          audioLevel: 0.02,
          frequencyData: freqs,
        });
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isListening, isSpeaking, isProcessing]);

  return visualState;
}
