import { useCallback, useEffect, useRef, useState } from 'react';
import { interviewService } from '../services/platformService';

const FILLER_PATTERNS: { label: string; regex: RegExp }[] = [
  { label: 'um', regex: /\bum+\b/gi },
  { label: 'uh', regex: /\buh+\b/gi },
  { label: 'like', regex: /\blike\b/gi },
  { label: 'basically', regex: /\bbasically\b/gi },
  { label: 'actually', regex: /\bactually\b/gi },
  { label: 'literally', regex: /\bliterally\b/gi },
  { label: 'you know', regex: /\byou know\b/gi },
  { label: 'kind of', regex: /\bkind of\b/gi },
  { label: 'sort of', regex: /\bsort of\b/gi },
];

export function countFillerWords(text: string): { total: number; breakdown: Record<string, number> } {
  const breakdown: Record<string, number> = {};
  let total = 0;
  for (const { label, regex } of FILLER_PATTERNS) {
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      breakdown[label] = matches.length;
      total += matches.length;
    }
  }
  return { total, breakdown };
}

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function useSpeechRecognition(onTranscriptAppend: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [mode, setMode] = useState<'browser' | 'whisper'>('browser');
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const wantRecordingRef = useRef(false);
  const forceWhisperRef = useRef(false);
  const callbackRef = useRef(onTranscriptAppend);

  useEffect(() => {
    callbackRef.current = onTranscriptAppend;
  }, [onTranscriptAppend]);

  const stopAudioStream = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    const canMediaRecord =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined';

    // Brave strips Google's cloud speech API key so SpeechRecognition fails with "network".
    const isBrave = typeof navigator !== 'undefined' && Boolean((navigator as any).brave);
    if (!SR || isBrave) {
      forceWhisperRef.current = true;
      setMode('whisper');
    }

    setSupported(Boolean(SR || canMediaRecord));
    return () => {
      wantRecordingRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup errors
      }
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      stopAudioStream();
    };
  }, [stopAudioStream]);

  const startWhisperRecording = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Audio recording is not supported in this browser. Please type your answer.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stopAudioStream();
        const baseType = (recorder.mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: baseType });
        audioChunksRef.current = [];
        if (blob.size < 250) {
          setError('Recording was too short. Hold Speak and talk for at least 1 second before clicking Stop.');
          return;
        }
        setIsTranscribing(true);
        setInterimText('Transcribing your voice with AI...');
        try {
          const ext = baseType.includes('mp4') ? 'mp4' : baseType.includes('ogg') ? 'ogg' : 'webm';
          const result = await interviewService.transcribeAudio(blob, `answer.${ext}`);
          if (result.text && result.text.trim()) {
            callbackRef.current(result.text.trim());
          } else {
            setError('No clear speech detected. Please speak closer to the mic and try again.');
          }
        } catch (err: any) {
          const detail =
            err?.response?.data?.detail ||
            err?.response?.data?.message ||
            'Voice transcription failed. Please try again or type your answer.';
          setError(detail);
        } finally {
          setIsTranscribing(false);
          setInterimText('');
        }
      };

      mediaRecorderRef.current = recorder;
      setMode('whisper');
      wantRecordingRef.current = true;
      setIsRecording(true);
      setInterimText('Recording audio — click Stop when finished speaking.');
      // Start without small timeslice so Chromium/Brave writes a single complete WebM header.
      recorder.start();
    } catch (err: any) {
      stopAudioStream();
      const name = err?.name || '';
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError('No microphone detected on this device. Please type your answer.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setError('Microphone is in use by another app. Close it and retry.');
      } else if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Microphone permission denied. Allow Microphone in your browser site settings.');
      } else {
        setError('Could not access microphone.');
      }
      setIsRecording(false);
      wantRecordingRef.current = false;
    }
  }, [stopAudioStream]);

  const startRecording = useCallback(() => {
    setError(null);
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (forceWhisperRef.current || !SR) {
      void startWhisperRecording();
      return;
    }

    try {
      const recognition = new SR();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setMode('browser');
        setIsRecording(true);
        setInterimText('');
      };

      recognition.onresult = (event: any) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result[0]?.transcript || '';
          if (result.isFinal) {
            finalChunk += transcript + ' ';
          } else {
            interimChunk += transcript;
          }
        }
        if (finalChunk.trim()) {
          callbackRef.current(finalChunk.trim());
        }
        setInterimText(interimChunk.trim());
      };

      recognition.onerror = (event: any) => {
        if (event.error === 'not-allowed') {
          setError('Microphone permission denied. Click the lock/site-settings icon in the address bar and allow Microphone.');
          wantRecordingRef.current = false;
          setIsRecording(false);
        } else if (event.error === 'network' || event.error === 'service-not-allowed') {
          // Seamlessly fall back to Groq Whisper recording (fixes Brave & restricted browsers!)
          forceWhisperRef.current = true;
          wantRecordingRef.current = false;
          try {
            recognition.stop();
          } catch {
            // ignore
          }
          setIsRecording(false);
          setInterimText('');
          void startWhisperRecording();
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setError(`Mic error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        if (forceWhisperRef.current) return;
        setInterimText('');
        if (wantRecordingRef.current) {
          try {
            recognition.start();
          } catch {
            setIsRecording(false);
            wantRecordingRef.current = false;
          }
        } else {
          setIsRecording(false);
        }
      };

      recognitionRef.current = recognition;
      wantRecordingRef.current = true;
      recognition.start();
    } catch {
      forceWhisperRef.current = true;
      void startWhisperRecording();
    }
  }, [startWhisperRecording]);

  const stopRecording = useCallback(() => {
    wantRecordingRef.current = false;
    setIsRecording(false);
    setInterimText('');
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
  }, []);

  return {
    supported,
    isRecording,
    isTranscribing,
    mode,
    interimText,
    error,
    startRecording,
    stopRecording,
    clearError: () => setError(null),
  };
}

export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const stop = useCallback(() => {
    if (!supported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    setIsSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text: string) => {
      if (!supported) return;
      const clean = stripMarkdownForSpeech(text);
      if (!clean) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(clean);
        utter.rate = 1.02;
        utter.pitch = 1.0;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    },
    [supported]
  );

  useEffect(() => stop, [stop]);

  return { supported, isSpeaking, speak, stop };
}

export function useWebcamRecorder() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [recordingVideoUrl, setRecordingVideoUrl] = useState<string | null>(null);

  const attachStream = useCallback(() => {
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, []);

  const stopCamera = useCallback(() => {
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera recording is not supported in this browser.');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      setRecordingVideoUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setCameraActive(true);

      if (typeof MediaRecorder !== 'undefined') {
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
          ? 'video/webm;codecs=vp8,opus'
          : MediaRecorder.isTypeSupported('video/webm')
            ? 'video/webm'
            : '';
        const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          if (chunksRef.current.length > 0) {
            const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' });
            const url = URL.createObjectURL(blob);
            setRecordingVideoUrl(url);
          }
        };
        recorder.start(1000);
        recorderRef.current = recorder;
      }
      return true;
    } catch (err: any) {
      const name = err?.name || '';
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No camera or microphone found on this device. You can continue with text or voice.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setCameraError('Camera or microphone is already in use by another app. Close it and retry.');
      } else if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError('Camera/Mic access blocked. Click the lock/site-settings icon in the address bar to allow Camera & Microphone.');
      } else {
        setCameraError('Could not access camera/mic. You can continue with audio or text only.');
      }
      setCameraActive(false);
      return false;
    }
  }, []);

  useEffect(() => {
    if (cameraActive) {
      attachStream();
    }
  }, [cameraActive, attachStream]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return {
    videoRef,
    cameraActive,
    cameraError,
    recordingVideoUrl,
    startCamera,
    stopCamera,
    clearRecording: () => {
      setRecordingVideoUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    },
  };
}
