import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import type { RollinsMood, FaceMode } from '../types/rollins.js';

interface RollinsFaceProps {
  mood: RollinsMood;
  isSpeaking: boolean;
  isListening: boolean;
  faceMode: FaceMode;
  cameraGaze?: { x: number; y: number } | null;
  autonomousGaze?: { x: number; y: number } | null;
  onFaceClick?: () => void;
}

export const RollinsFace: React.FC<RollinsFaceProps> = ({
  mood,
  isSpeaking,
  isListening,
  faceMode,
  cameraGaze = null,
  autonomousGaze = null,
  onFaceClick,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Mouse / Pointer Gaze Tracking
  const [pointerGaze, setPointerGaze] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);
  const [isWinking, setIsWinking] = useState(false);
  const [tapBounce, setTapBounce] = useState(false);

  // Handle pointer tracking
  useEffect(() => {
    const handlePointerMove = (e: MouseEvent | TouchEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      let clientX = 0;
      let clientY = 0;

      if ('touches' in e && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else if ('clientX' in e) {
        clientX = (e as MouseEvent).clientX;
        clientY = (e as MouseEvent).clientY;
      }

      const maxDistance = 22;
      const deltaX = clientX - centerX;
      const deltaY = clientY - centerY;
      const angle = Math.atan2(deltaY, deltaX);
      const distance = Math.min(Math.hypot(deltaX, deltaY) / 14, maxDistance);

      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance;

      setPointerGaze({ x, y });
    };

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('touchmove', handlePointerMove);

    return () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('touchmove', handlePointerMove);
    };
  }, []);

  // Combine pointer gaze, camera tracking gaze, and autonomous sentient gaze
  const gaze = useMemo(() => {
    if (cameraGaze && Math.abs(pointerGaze.x) < 2 && Math.abs(pointerGaze.y) < 2) {
      return cameraGaze;
    }
    if (autonomousGaze && Math.abs(pointerGaze.x) < 2 && Math.abs(pointerGaze.y) < 2) {
      return autonomousGaze;
    }
    return pointerGaze;
  }, [pointerGaze, cameraGaze, autonomousGaze]);

  // Autonomous Natural Blinking cycle
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    const scheduleBlink = () => {
      const nextBlinkDelay = Math.random() * 3200 + 2200;
      timeoutId = setTimeout(() => {
        setIsBlinking(true);
        setTimeout(() => {
          setIsBlinking(false);
          if (Math.random() < 0.2) {
            setTimeout(() => {
              setIsBlinking(true);
              setTimeout(() => {
                setIsBlinking(false);
                scheduleBlink();
              }, 120);
            }, 100);
          } else {
            scheduleBlink();
          }
        }, 140);
      }, nextBlinkDelay);
    };

    scheduleBlink();
    return () => clearTimeout(timeoutId);
  }, []);

  // Handle tap interaction
  const handleInteraction = useCallback(() => {
    setTapBounce(true);
    setIsWinking(true);
    setTimeout(() => {
      setTapBounce(false);
      setIsWinking(false);
    }, 350);
    if (onFaceClick) {
      onFaceClick();
    }
  }, [onFaceClick]);

  // Authentic Heybot Video mode
  if (faceMode === 'heybot-video') {
    return (
      <div
        ref={containerRef}
        onClick={handleInteraction}
        className="relative w-full h-full max-w-xl max-h-xl flex items-center justify-center cursor-pointer select-none"
      >
        <video
          src="/heybot-hero.webm"
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-contain pointer-events-none"
        />
      </div>
    );
  }

  // Interactive Reactive Face mode
  const isSarcastic = mood === 'sarcastic';
  const isThinking = mood === 'thinking';
  const isAlert = mood === 'alert';

  let leftEyeScaleY = 1;
  let rightEyeScaleY = 1;
  let leftEyeScaleX = 1;
  let rightEyeScaleX = 1;
  let headTilt = 0;

  if (isBlinking) {
    leftEyeScaleY = 0.05;
    rightEyeScaleY = 0.05;
  } else if (isWinking) {
    rightEyeScaleY = 0.08;
    leftEyeScaleY = 1.1;
    headTilt = 4;
  } else if (isSarcastic) {
    rightEyeScaleY = 0.45;
    leftEyeScaleY = 1.05;
    headTilt = -4;
  } else if (isThinking) {
    leftEyeScaleY = 0.85;
    rightEyeScaleY = 0.85;
    headTilt = 2;
  } else if (isAlert) {
    leftEyeScaleY = 1.15;
    rightEyeScaleY = 1.15;
    leftEyeScaleX = 1.05;
    rightEyeScaleX = 1.05;
  } else if (isSpeaking) {
    leftEyeScaleY = 1.04;
    rightEyeScaleY = 1.04;
  } else if (isListening) {
    leftEyeScaleY = 1.06;
    rightEyeScaleY = 1.06;
  }

  return (
    <div
      ref={containerRef}
      onClick={handleInteraction}
      role="button"
      tabIndex={0}
      aria-label="Rollins face. Click to interact."
      className="relative w-full max-w-[min(82vw,28rem)] flex items-center justify-center cursor-pointer select-none outline-none touch-none py-4"
    >
      {/* Ambient Floor Shadow Grounding */}
      <div className="absolute -bottom-6 w-48 sm:w-64 h-10 bg-black/95 rounded-[50%] blur-md pointer-events-none" />

      {/* THE HEYBOT MATTE WHITE ORB (Pure & Uncluttered) */}
      <div
        className={`relative aspect-square w-[clamp(11rem,52vw,16rem)] rounded-full flex items-center justify-center transition-all duration-300 ${
          tapBounce ? 'scale-95' : 'scale-100'
        } ${isSpeaking ? 'animate-pulse-soft' : ''}`}
        style={{
          transform: `rotate(${headTilt}deg) translate(${gaze.x * 0.2}px, ${gaze.y * 0.2}px)`,
          background: `
            radial-gradient(circle at 48% 36%, 
              #ffffff 0%, 
              #fafafa 38%, 
              #f0f0f2 62%, 
              #d8d8de 85%, 
              #a8a8b2 100%
            )
          `,
          boxShadow: `
            0 30px 60px -15px rgba(0, 0, 0, 0.95),
            0 0 30px -5px rgba(255, 255, 255, 0.15),
            inset 0 4px 12px rgba(255, 255, 255, 0.9),
            inset 0 -14px 24px rgba(0, 0, 0, 0.35)
          `,
        }}
      >
        {/* Soft top highlight */}
        <div
          className="absolute top-2 w-36 sm:w-48 h-16 sm:h-22 rounded-[50%] pointer-events-none opacity-40 blur-[2px]"
          style={{
            background: 'radial-gradient(ellipse at center, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 70%)',
          }}
        />

        {/* Eyes (Smooth fluid tracking) */}
        <div
          className="relative flex items-center justify-center gap-6 sm:gap-8 transition-transform duration-100 ease-out"
          style={{
            transform: `translate(${gaze.x}px, ${gaze.y}px)`,
          }}
        >
          {/* Left Eye (Vertical Capsule) */}
          <div
            className="w-6 sm:w-8 h-14 sm:h-18 bg-[#000000] rounded-full transition-all duration-100 ease-out relative overflow-hidden"
            style={{
              transform: `scaleY(${leftEyeScaleY}) scaleX(${leftEyeScaleX})`,
              boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.8)',
            }}
          >
            <div className="absolute top-2 left-1.5 w-1.5 h-3 bg-white/30 rounded-full blur-[0.5px]" />
          </div>

          {/* Right Eye (Vertical Capsule) */}
          <div
            className="w-6 sm:w-8 h-14 sm:h-18 bg-[#000000] rounded-full transition-all duration-100 ease-out relative overflow-hidden"
            style={{
              transform: `scaleY(${rightEyeScaleY}) scaleX(${rightEyeScaleX})`,
              boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.8)',
            }}
          >
            <div className="absolute top-2 left-1.5 w-1.5 h-3 bg-white/30 rounded-full blur-[0.5px]" />
          </div>
        </div>

        {/* The classic subtle speech animation mouth (only visible when speaking) */}
        {isSpeaking && (
          <div className="absolute bottom-5 sm:bottom-7 flex items-center justify-center gap-1">
            <span className="w-1 h-2 bg-black/25 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-1 h-3 bg-black/35 rounded-full animate-bounce" style={{ animationDelay: '100ms' }} />
            <span className="w-1 h-2 bg-black/25 rounded-full animate-bounce" style={{ animationDelay: '200ms' }} />
          </div>
        )}
      </div>
    </div>
  );
};
