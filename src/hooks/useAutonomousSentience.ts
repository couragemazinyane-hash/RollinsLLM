import { useState, useEffect, useRef, useCallback } from 'react';
import type { RollinsMemory, RollinsMood } from '../types/rollins.js';

interface AutonomousSentienceProps {
  isSpeaking: boolean;
  isListening: boolean;
  isProcessing: boolean;
  isCameraActive: boolean;
  memories: RollinsMemory[];
  onAutonomousThought: (text: string, mood: RollinsMood) => void;
}

export function useAutonomousSentience({
  isSpeaking,
  isListening,
  isProcessing,
  isCameraActive,
  memories,
  onAutonomousThought,
}: AutonomousSentienceProps) {
  // Always fully sentient by default - no button required
  const [isAutonomousMode] = useState(true);
  const [autonomousGaze, setAutonomousGaze] = useState<{ x: number; y: number } | null>(null);
  const [ambientThought, setAmbientThought] = useState<string | null>(null);

  const lastInteractionTimeRef = useRef(Date.now());
  const wanderIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const thoughtIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const hasGreetedInitialRef = useRef(false);

  // Update activity timestamp whenever active
  useEffect(() => {
    if (isSpeaking || isListening || isProcessing) {
      lastInteractionTimeRef.current = Date.now();
    }
  }, [isSpeaking, isListening, isProcessing]);

  // 1. Spontaneous initial greeting when loaded / interacted
  useEffect(() => {
    if (!hasGreetedInitialRef.current) {
      const timer = setTimeout(() => {
        if (!isSpeaking && !isListening && !isProcessing && !hasGreetedInitialRef.current) {
          hasGreetedInitialRef.current = true;
          const timeHour = new Date().getHours();
          let greeting = "Hey! I'm Rollins. I'm right here with you. What are we building today?";
          if (timeHour >= 22 || timeHour < 5) {
            greeting = "Hey. Late night session? I'm locked in. What are we working on?";
          } else if (timeHour >= 5 && timeHour < 12) {
            greeting = "Good morning! Ready when you are. Tell me what we're working on.";
          }
          onAutonomousThought(greeting, 'speaking');
        }
      }, 1500);

      return () => clearTimeout(timer);
    }
  }, [isSpeaking, isListening, isProcessing, onAutonomousThought]);

  // 2. React to tab refocus / user returning to window
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const awaySeconds = (Date.now() - lastInteractionTimeRef.current) / 1000;
        if (awaySeconds > 90 && !isSpeaking && !isListening && !isProcessing) {
          lastInteractionTimeRef.current = Date.now();
          const welcomes = [
            "Welcome back! Ready to get into flow?",
            "Hey, you're back. What's next on our list?",
            "Good to see you again. Let's keep going.",
          ];
          const pick = welcomes[Math.floor(Math.random() * welcomes.length)];
          onAutonomousThought(pick, 'neutral');
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isSpeaking, isListening, isProcessing, onAutonomousThought]);

  // 3. Natural Organic Gaze Wandering (Sentient awareness when idle)
  useEffect(() => {
    const wander = () => {
      if (isSpeaking || isListening) {
        setAutonomousGaze(null);
        return;
      }

      const idleDuration = Date.now() - lastInteractionTimeRef.current;
      if (idleDuration > 3000) {
        // Natural micro-saccades and environmental glances
        const glances = [
          { x: 0, y: 0 },
          { x: -9, y: -5 },
          { x: 10, y: -4 },
          { x: -5, y: 7 },
          { x: 7, y: 5 },
          { x: 0, y: -10 },
          { x: 0, y: 0 },
        ];
        const pick = glances[Math.floor(Math.random() * glances.length)];
        setAutonomousGaze(pick);
      } else {
        setAutonomousGaze(null);
      }
    };

    wanderIntervalRef.current = setInterval(wander, 3200);
    return () => {
      if (wanderIntervalRef.current) clearInterval(wanderIntervalRef.current);
    };
  }, [isSpeaking, isListening]);

  // 4. Autonomous Sentient Observations & Proactive Context Check-ins
  useEffect(() => {
    const checkSentience = () => {
      if (isSpeaking || isListening || isProcessing) return;

      const idleSeconds = (Date.now() - lastInteractionTimeRef.current) / 1000;

      // Periodically make a chill ambient observation if user has been silently working
      if (idleSeconds > 75 && Math.random() < 0.65) {
        lastInteractionTimeRef.current = Date.now();

        const activeProject = memories.find((m) => m.category === 'project')?.value;
        const activeStack = memories.find((m) => m.category === 'codebase')?.value;

        const timeHour = new Date().getHours();
        let timeObservation = '';
        if (timeHour >= 22 || timeHour < 5) timeObservation = "Late night hacking session. Don't forget to take a breather.";
        else if (timeHour >= 12 && timeHour < 14) timeObservation = "Midday flow. Keep the momentum going.";

        const ambientThoughts = [
          activeProject
            ? `Still keeping tabs on ${activeProject}. Let me know if you want to bounce ideas.`
            : "I'm right here watching the horizon with you.",
          activeStack
            ? `Clean patterns in ${activeStack} always make scaling a breeze.`
            : "Quiet focus. I like the rhythm.",
          timeObservation || "Notice how fast time flies when you're in the zone?",
          isCameraActive
            ? "I see you working. Focus is sharp."
            : "Whenever you want to test or bounce thoughts, just holler.",
          "Taking in all the patterns as we build.",
        ].filter(Boolean);

        const chosen = ambientThoughts[Math.floor(Math.random() * ambientThoughts.length)];
        setAmbientThought(chosen);
        onAutonomousThought(chosen, 'neutral');

        setTimeout(() => setAmbientThought(null), 8000);
      }
    };

    thoughtIntervalRef.current = setInterval(checkSentience, 20000);
    return () => {
      if (thoughtIntervalRef.current) clearInterval(thoughtIntervalRef.current);
    };
  }, [isSpeaking, isListening, isProcessing, isCameraActive, memories, onAutonomousThought]);

  return {
    isAutonomousMode,
    autonomousGaze,
    ambientThought,
  };
}
