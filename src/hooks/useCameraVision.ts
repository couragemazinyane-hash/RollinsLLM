import { useState, useRef, useEffect, useCallback } from 'react';

export interface CameraVisionState {
  isCameraActive: boolean;
  toggleCamera: () => void;
  captureFrame: () => string | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  cameraGaze: { x: number; y: number } | null;
  cameraError: string | null;
}

export function useCameraVision(): CameraVisionState {
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraGaze, setCameraGaze] = useState<{ x: number; y: number } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevFrameDataRef = useRef<Uint8ClampedArray | null>(null);
  const rafRef = useRef<number | null>(null);

  // Initialize offscreen canvas for frame capture & tracking
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 48;
    offscreenCanvasRef.current = canvas;
  }, []);

  const startCamera = async () => {
    try {
      setCameraError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setIsCameraActive(true);
    } catch (err: any) {
      console.warn('Camera access denied or unavailable:', err);
      setCameraError('Camera access unavailable or declined.');
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsCameraActive(false);
    setCameraGaze(null);
  };

  const toggleCamera = () => {
    if (isCameraActive) {
      stopCamera();
    } else {
      startCamera();
    }
  };

  // Capture frame as JPEG base64
  const captureFrame = useCallback((): string | null => {
    if (!videoRef.current || !isCameraActive) return null;
    const video = videoRef.current;
    if (video.readyState < 2) return null;

    try {
      const snapCanvas = document.createElement('canvas');
      snapCanvas.width = 640;
      snapCanvas.height = 480;
      const ctx = snapCanvas.getContext('2d');
      if (!ctx) return null;

      // Draw current video frame (mirroring horizontally for natural selfie view)
      ctx.translate(640, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, 640, 480);

      return snapCanvas.toDataURL('image/jpeg', 0.82);
    } catch (e) {
      console.warn('Frame capture error:', e);
      return null;
    }
  }, [isCameraActive]);

  // Motion centroid tracker: Rollins eyes follow user in front of the camera
  useEffect(() => {
    if (!isCameraActive) return;

    let targetGazeX = 0;
    let targetGazeY = 0;
    let currentGazeX = 0;
    let currentGazeY = 0;

    const trackUserMotion = () => {
      const video = videoRef.current;
      const canvas = offscreenCanvasRef.current;

      if (video && canvas && video.readyState >= 2) {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, 64, 48);
          const frame = ctx.getImageData(0, 0, 64, 48);
          const data = frame.data;
          const prev = prevFrameDataRef.current;

          if (prev) {
            let totalMotion = 0;
            let weightedX = 0;
            let weightedY = 0;

            for (let y = 0; y < 48; y += 2) {
              for (let x = 0; x < 64; x += 2) {
                const idx = (y * 64 + x) * 4;
                // Luminance difference
                const diff = Math.abs(data[idx] - prev[idx]) + Math.abs(data[idx + 1] - prev[idx + 1]);
                if (diff > 35) {
                  totalMotion += diff;
                  // Invert X because camera is mirrored
                  weightedX += (64 - x) * diff;
                  weightedY += y * diff;
                }
              }
            }

            if (totalMotion > 400) {
              const centroidX = weightedX / totalMotion;
              const centroidY = weightedY / totalMotion;
              // Map from 64x48 to -14 to +14 pixels
              targetGazeX = ((centroidX / 64) - 0.5) * 28;
              targetGazeY = ((centroidY / 48) - 0.5) * 20;
            }
          }

          // Smooth interpolation
          currentGazeX += (targetGazeX - currentGazeX) * 0.15;
          currentGazeY += (targetGazeY - currentGazeY) * 0.15;

          setCameraGaze({ x: currentGazeX, y: currentGazeY });
          prevFrameDataRef.current = new Uint8ClampedArray(data);
        }
      }

      rafRef.current = requestAnimationFrame(trackUserMotion);
    };

    rafRef.current = requestAnimationFrame(trackUserMotion);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isCameraActive]);

  // Teardown on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  return {
    isCameraActive,
    toggleCamera,
    captureFrame,
    videoRef,
    cameraGaze,
    cameraError,
  };
}
