import React, { useEffect, useRef, useState } from 'react';
import { ai } from '../services/geminiService';
import { LiveServerMessage, Modality } from '@google/genai';
import { Mic, MicOff, X, Volume2, Loader2 } from 'lucide-react';

interface LiveVoiceModeProps {
  onClose: () => void;
}

export const LiveVoiceMode: React.FC<LiveVoiceModeProps> = ({ onClose }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [status, setStatus] = useState<string>('Initializing...');
  const [isMicOn, setIsMicOn] = useState(true);
  const [currentTranscription, setCurrentTranscription] = useState<string>('');

  // Audio Context Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  
  // Playback State
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Cleanup flag
  const isComponentMounted = useRef(true);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);

  useEffect(() => {
    isComponentMounted.current = true;
    startSession();

    return () => {
      isComponentMounted.current = false;
      cleanup();
    };
  }, []);

  const cleanup = () => {
    // Close session logic would go here if SDK exposed disconnect, 
    // for now we clean up audio contexts and stop processing.
    
    // Stop all playing audio
    sourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) {}
    });
    sourcesRef.current.clear();

    // Close Audio Output Context
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    // Close Audio Input Context & Stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (inputContextRef.current) {
      inputContextRef.current.close();
      inputContextRef.current = null;
    }
  };

  const startSession = async () => {
    try {
      setStatus('Requesting microphone...');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      setStatus('Connecting to Gemini Live...');
      
      // Initialize Audio Contexts
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = audioCtx;
      
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      inputContextRef.current = inputCtx;

      // Connect to Gemini Live
      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
          systemInstruction: `You are a friendly, compassionate, and patient Socratic math tutor. 
          We are having a voice conversation. Keep your responses concise, conversational, and encouraging. 
          Do not give long lectures. Ask questions to guide me.`,
          outputAudioTranscription: { },
        },
        callbacks: {
          onopen: () => {
            if (!isComponentMounted.current) return;
            console.log('Gemini Live Session Opened');
            setIsConnected(true);
            setStatus('Listening');
            setupAudioInput(stream, inputCtx);
          },
          onmessage: (message: LiveServerMessage) => {
            if (!isComponentMounted.current) return;
            handleServerMessage(message, audioCtx);
          },
          onclose: (e) => {
            if (!isComponentMounted.current) return;
            console.log('Session Closed', e);
            setStatus('Disconnected');
            setIsConnected(false);
          },
          onerror: (e) => {
            if (!isComponentMounted.current) return;
            console.error('Session Error', e);
            setStatus('Error occurred');
          }
        }
      });

    } catch (error) {
      console.error('Failed to start session:', error);
      setStatus('Failed to connect');
    }
  };

  const setupAudioInput = (stream: MediaStream, inputCtx: AudioContext) => {
    const source = inputCtx.createMediaStreamSource(stream);
    sourceRef.current = source;
    
    // Use ScriptProcessor for raw PCM access (Standard web audio approach for this SDK)
    const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
    processorRef.current = scriptProcessor;

    scriptProcessor.onaudioprocess = (e) => {
      if (!isMicOn || !sessionPromiseRef.current) return;

      const inputData = e.inputBuffer.getChannelData(0);
      const pcmBlob = createBlob(inputData);

      sessionPromiseRef.current.then((session) => {
        if (isComponentMounted.current) {
          session.sendRealtimeInput({ media: pcmBlob });
        }
      });
    };

    source.connect(scriptProcessor);
    scriptProcessor.connect(inputCtx.destination);
  };

  const handleServerMessage = async (message: LiveServerMessage, audioCtx: AudioContext) => {
    // Handle Transcription
    if (message.serverContent?.outputTranscription?.text) {
      setCurrentTranscription(prev => {
        // Simple strategy: Keep last 100 chars or just replace if it's a new turn
        const newText = prev + message.serverContent?.outputTranscription?.text;
        return newText.slice(-200); 
      });
    }

    // Handle Interruption
    if (message.serverContent?.interrupted) {
      sourcesRef.current.forEach(source => {
        try { source.stop(); } catch (e) {}
      });
      sourcesRef.current.clear();
      nextStartTimeRef.current = 0;
      setCurrentTranscription(''); // Clear text on interruption
      return;
    }

    // Handle Audio
    const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      try {
        // Sync timing
        nextStartTimeRef.current = Math.max(
          nextStartTimeRef.current,
          audioCtx.currentTime
        );

        const audioBuffer = await decodeAudioData(
          decode(base64Audio),
          audioCtx,
          24000,
          1
        );

        const source = audioCtx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioCtx.destination);
        
        source.onended = () => {
          sourcesRef.current.delete(source);
        };

        source.start(nextStartTimeRef.current);
        sourcesRef.current.add(source);

        nextStartTimeRef.current += audioBuffer.duration;
      } catch (err) {
        console.error('Audio decode error:', err);
      }
    }
  };

  const toggleMic = () => {
    setIsMicOn(!isMicOn);
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !isMicOn;
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/95 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="relative w-full max-w-lg p-8 mx-4 flex flex-col items-center gap-8">
        
        {/* Status Indicator */}
        <div className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors duration-300 ${
          isConnected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-yellow-500/20 text-yellow-300'
        }`}>
          {status}
        </div>

        {/* Visualizer Orb */}
        <div className="relative">
          <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500 ${
            isConnected ? 'bg-gradient-to-tr from-indigo-500 to-teal-400 shadow-[0_0_60px_-10px_rgba(45,212,191,0.5)]' : 'bg-slate-700'
          }`}>
             {isConnected ? (
                <div className="w-full h-full rounded-full animate-pulse opacity-80 bg-white/10" />
             ) : (
                <Loader2 className="w-10 h-10 text-slate-400 animate-spin" />
             )}
          </div>
          
          {/* Ripples */}
          {isConnected && (
            <>
              <div className="absolute inset-0 rounded-full border border-teal-500/30 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]" />
              <div className="absolute inset-0 rounded-full border border-indigo-500/30 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite_0.5s]" />
            </>
          )}
        </div>

        {/* Live Transcription */}
        <div className="h-24 w-full flex items-center justify-center text-center">
            <p className="text-xl font-light text-slate-200 leading-relaxed transition-all">
              {currentTranscription || (isConnected ? "Speak now..." : "")}
            </p>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-6">
          <button 
            onClick={toggleMic}
            className={`p-4 rounded-full transition-all duration-200 ${
              isMicOn 
                ? 'bg-slate-800 text-white hover:bg-slate-700' 
                : 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
            }`}
          >
            {isMicOn ? <Mic size={24} /> : <MicOff size={24} />}
          </button>

          <button 
            onClick={onClose}
            className="p-4 rounded-full bg-red-600 text-white hover:bg-red-700 hover:scale-105 transition-all shadow-lg"
          >
            <X size={24} />
          </button>
        </div>
        
        <p className="text-xs text-slate-500 mt-4">
          Powered by Gemini Live API
        </p>
      </div>
    </div>
  );
};

// --- Audio Helper Functions ---

function createBlob(data: Float32Array): any {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}
