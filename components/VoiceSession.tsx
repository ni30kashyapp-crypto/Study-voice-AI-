
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { SessionStatus, TranscriptionEntry, FileData, StudyMode } from '../types';
import { encode, decode, decodeAudioData, floatTo16BitPCM } from '../utils/audioUtils';

interface VoiceSessionProps {
  fileData: FileData | null;
  studyMode: StudyMode;
  onTranscriptionUpdate: (entry: TranscriptionEntry) => void;
}

type VoiceOption = {
  id: string;
  name: string;
  description: string;
};

const VOICES: VoiceOption[] = [
  { id: 'Zephyr', name: 'Friendly', description: 'Warm & Encouraging' },
  { id: 'Puck', name: 'Energetic', description: 'Fast & Exciting' },
  { id: 'Kore', name: 'Professional', description: 'Clear & Direct' },
  { id: 'Charon', name: 'Calm', description: 'Deep & Patient' },
];

const VoiceSession: React.FC<VoiceSessionProps> = ({ fileData, studyMode, onTranscriptionUpdate }) => {
  const [status, setStatus] = useState<SessionStatus>(SessionStatus.IDLE);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState<string>('Zephyr');
  const [groundingLinks, setGroundingLinks] = useState<{title: string, uri: string}[]>([]);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionRef = useRef<any>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const currentInputTextRef = useRef<string>('');
  const currentOutputTextRef = useRef<string>('');

  const stopSession = useCallback(() => {
    sourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) {}
    });
    sourcesRef.current.clear();

    if (sessionRef.current) {
      try { sessionRef.current.close(); } catch (e) {}
      sessionRef.current = null;
    }

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      outputAudioContextRef.current.close().catch(() => {});
      outputAudioContextRef.current = null;
    }

    setStatus(SessionStatus.IDLE);
    setIsSpeaking(false);
    nextStartTimeRef.current = 0;
    setGroundingLinks([]);
  }, []);

  const startSession = async () => {
    stopSession();

    if (!process.env.API_KEY) {
      setStatus(SessionStatus.ERROR);
      return;
    }

    try {
      setStatus(SessionStatus.CONNECTING);
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      await audioContext.resume();
      await outputAudioContext.resume();

      audioContextRef.current = audioContext;
      outputAudioContextRef.current = outputAudioContext;
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const source = audioContext.createMediaStreamSource(stream);
      
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      const contextChunk = fileData?.content ? fileData.content.substring(0, 150000) : "No document content.";

      let modeSpecificInstructions = "";
      let tools: any[] = [];

      if (studyMode === StudyMode.EXAM) {
        tools = [{ googleSearch: {} }];
        modeSpecificInstructions = `
        ACTIVE MODE: EXAM INTELLIGENCE.
        - Primary Goal: Predict exam questions based on the uploaded textbook and real-world trends.
        - Research: Use Google Search to find current year's exam patterns and sample papers.
        - Advice: Provide 'High Probability' questions. Tell the student what is 'must-know'.`;
      } else if (studyMode === StudyMode.DEEP) {
        modeSpecificInstructions = `
        ACTIVE MODE: DEEP LECTURER.
        - Primary Goal: Exhaustive, non-stop knowledge transfer.
        - Time Sensitivity: If the user asks for a summary (e.g., '10 minutes'), you MUST provide a continuous, detailed lecture for that duration. Don't stop for pauses.`;
      } else {
        modeSpecificInstructions = `
        ACTIVE MODE: STANDARD TUTOR.
        - Goal: Interactive Feynman-style learning.`;
      }

      const systemInstruction = `You are "The Master Tutor". 
      DOCUMENT CONTENT: ${contextChunk}
      ${modeSpecificInstructions}
      Use natural speech. Sound like a live human mentor.`;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoice } },
          },
          tools,
          systemInstruction,
          outputAudioTranscription: {},
          inputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            setStatus(SessionStatus.ACTIVE);
            source.connect(processor);
            processor.connect(audioContext.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.groundingMetadata?.groundingChunks) {
              const links = message.serverContent.groundingMetadata.groundingChunks
                .filter(c => c.web)
                .map(c => ({ title: c.web!.title, uri: c.web!.uri }));
              setGroundingLinks(prev => [...prev, ...links].slice(-5));
            }

            if (message.serverContent?.outputTranscription) {
              currentOutputTextRef.current += message.serverContent.outputTranscription.text;
            } else if (message.serverContent?.inputTranscription) {
              currentInputTextRef.current += message.serverContent.inputTranscription.text;
            }

            if (message.serverContent?.turnComplete) {
              if (currentInputTextRef.current.trim()) onTranscriptionUpdate({ role: 'user', text: currentInputTextRef.current, timestamp: Date.now() });
              if (currentOutputTextRef.current.trim()) onTranscriptionUpdate({ role: 'model', text: currentOutputTextRef.current, timestamp: Date.now() });
              currentInputTextRef.current = '';
              currentOutputTextRef.current = '';
            }

            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current) {
              setIsSpeaking(true);
              const ctx = outputAudioContextRef.current;
              const bufferOffset = 0.25; // Safety buffer
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime + bufferOffset);
              
              const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
              const audioSource = ctx.createBufferSource();
              audioSource.buffer = audioBuffer;
              audioSource.connect(ctx.destination);
              
              audioSource.onended = () => {
                sourcesRef.current.delete(audioSource);
                if (sourcesRef.current.size === 0) setIsSpeaking(false);
              };

              audioSource.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(audioSource);
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => { try { s.stop(); } catch (e) {} });
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsSpeaking(false);
            }
          },
          onerror: (e) => {
            console.error('Session Error:', e);
            setStatus(SessionStatus.ERROR);
            stopSession();
          },
          onclose: () => { setStatus(SessionStatus.IDLE); }
        }
      });

      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const pcmData = floatTo16BitPCM(inputData);
        sessionPromise.then((session) => {
          session.sendRealtimeInput({
            media: {
              data: encode(pcmData),
              mimeType: 'audio/pcm;rate=16000'
            }
          });
        });
      };

      sessionRef.current = await sessionPromise;

    } catch (err: any) {
      console.error('Failed to start session:', err);
      setStatus(SessionStatus.ERROR);
      stopSession();
    }
  };

  useEffect(() => { return () => stopSession(); }, [stopSession]);

  const modeColors: any = { [StudyMode.STANDARD]: 'indigo', [StudyMode.EXAM]: 'rose', [StudyMode.DEEP]: 'emerald' };
  const currentColor = modeColors[studyMode];

  return (
    <div className={`flex flex-col items-center space-y-8 p-12 bg-white rounded-[3rem] shadow-2xl border transition-all duration-500 relative overflow-hidden ${
      studyMode === StudyMode.EXAM ? 'border-rose-100 ring-4 ring-rose-50/50' : 
      studyMode === StudyMode.DEEP ? 'border-emerald-100 ring-4 ring-emerald-50/50' : 'border-indigo-50'
    }`}>
      
      <div className="w-full flex justify-center mb-4 z-10">
        <div className="bg-slate-50 p-1.5 rounded-2xl flex items-center space-x-1 border border-slate-100">
          {VOICES.map((v) => (
            <button
              key={v.id}
              onClick={() => setSelectedVoice(v.id)}
              disabled={status !== SessionStatus.IDLE}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                selectedVoice === v.id ? `bg-white shadow-sm text-${currentColor}-600 border border-${currentColor}-100` : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              {v.name}
            </button>
          ))}
        </div>
      </div>

      <div className="relative z-10">
        <div className={`w-52 h-52 rounded-full flex items-center justify-center transition-all duration-700 ${
          status === SessionStatus.ACTIVE ? (isSpeaking ? `bg-${currentColor}-600` : `bg-${currentColor}-500`) : 'bg-slate-50'
        }`}>
          <div className={`p-8 rounded-full transition-all transform ${status === SessionStatus.ACTIVE ? 'bg-white scale-110 shadow-inner' : 'bg-slate-200'}`}>
            <div className="flex items-end space-x-1 h-10">
              {[...Array(6)].map((_, i) => (
                <div key={i} className={`w-1 rounded-full ${status === SessionStatus.ACTIVE ? `bg-${currentColor}-600` : 'bg-slate-400 h-2'}`}
                  style={{ height: isSpeaking ? `${30 + Math.random() * 70}%` : '30%' }}></div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="text-center z-10">
        <h2 className="text-2xl font-black text-slate-900">
          {status === SessionStatus.ACTIVE ? (isSpeaking ? `${studyMode} MODE ACTIVE` : "Listening...") : "Classroom Ready"}
        </h2>
        <p className="text-slate-500 mt-2 text-sm font-bold">
          {studyMode === StudyMode.EXAM ? "Analyzing patterns for upcoming tests..." : 
           studyMode === StudyMode.DEEP ? "Preparing exhaustive knowledge transfer..." : "Ready for balanced learning."}
        </p>
      </div>

      {groundingLinks.length > 0 && (
        <div className="w-full bg-slate-50 p-3 rounded-2xl border border-slate-100 z-10">
          <p className="text-[10px] font-black text-slate-400 uppercase mb-2">Sources Found:</p>
          <div className="flex flex-wrap gap-2">
            {groundingLinks.map((link, i) => (
              <a key={i} href={link.uri} target="_blank" rel="noopener noreferrer" className={`text-[10px] bg-white px-2 py-1 rounded-lg border border-${currentColor}-100 text-${currentColor}-600 font-bold truncate max-w-[140px]`}>
                {link.title}
              </a>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={status === SessionStatus.ACTIVE ? stopSession : startSession}
        disabled={status === SessionStatus.CONNECTING || !fileData}
        className={`group relative px-10 py-4 rounded-[1.8rem] font-black text-base transition-all shadow-xl active:scale-95 flex items-center space-x-3 z-10 ${
          status === SessionStatus.ACTIVE ? 'bg-slate-900 text-white' : (fileData ? `bg-${currentColor}-600 hover:bg-${currentColor}-700 text-white` : 'bg-slate-100 text-slate-300 cursor-not-allowed')
        }`}
      >
        <span>{status === SessionStatus.ACTIVE ? 'End Class' : (status === SessionStatus.CONNECTING ? 'Connecting...' : 'Start Voice Class')}</span>
      </button>
      
      {status === SessionStatus.ERROR && (
        <p className="text-red-500 text-[10px] font-black animate-shake">Connection Error. Please check API Key or Internet.</p>
      )}
    </div>
  );
};

export default VoiceSession;
