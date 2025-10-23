import React, { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob, LiveSession } from '@google/genai';
import { Mic, MicOff, BrainCircuit, User } from 'lucide-react';
import { decode, encode } from '../utils/audio';

const LiveConversationTab: React.FC = () => {
  const [isListening, setIsListening] = useState(false);
  const [transcriptions, setTranscriptions] = useState<{ speaker: 'user' | 'model'; text: string }[]>([]);
  const [status, setStatus] = useState('Idle. Press Start to talk.');

  const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  
  const currentInputTranscriptionRef = useRef('');
  const currentOutputTranscriptionRef = useRef('');
  let nextStartTime = 0;

  // Fix: Aligned decodeAudioData with Gemini API guidelines for robustness.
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

  const startConversation = useCallback(async () => {
    if (isListening) return;
    setIsListening(true);
    setStatus('Connecting to Gemini...');
    setTranscriptions([]);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: async () => {
            setStatus('Connected! Start speaking...');
            mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            
            const source = audioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
            scriptProcessorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);
            
            scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for (let i = 0; i < l; i++) {
                  int16[i] = inputData[i] * 32768;
              }
              const pcmBlob: Blob = {
                  data: encode(new Uint8Array(int16.buffer)),
                  mimeType: 'audio/pcm;rate=16000',
              };
              if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then((session) => {
                  session.sendRealtimeInput({ media: pcmBlob });
                });
              }
            };
            source.connect(scriptProcessorRef.current);
            scriptProcessorRef.current.connect(audioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.outputTranscription) {
              currentOutputTranscriptionRef.current += message.serverContent.outputTranscription.text;
            }
            if (message.serverContent?.inputTranscription) {
              currentInputTranscriptionRef.current += message.serverContent.inputTranscription.text;
            }
            
            if (message.serverContent?.turnComplete) {
              const fullInput = currentInputTranscriptionRef.current.trim();
              const fullOutput = currentOutputTranscriptionRef.current.trim();
              if (fullInput) {
                setTranscriptions(prev => [...prev, { speaker: 'user', text: fullInput }]);
              }
              if (fullOutput) {
                setTranscriptions(prev => [...prev, { speaker: 'model', text: fullOutput }]);
              }
              currentInputTranscriptionRef.current = '';
              currentOutputTranscriptionRef.current = '';
            }

            const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData && outputAudioContextRef.current) {
              nextStartTime = Math.max(nextStartTime, outputAudioContextRef.current.currentTime);
              // Fix: Pass sampleRate and numChannels to the updated decodeAudioData function.
              const audioBuffer = await decodeAudioData(decode(audioData), outputAudioContextRef.current, 24000, 1);
              const source = outputAudioContextRef.current.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outputAudioContextRef.current.destination);
              source.start(nextStartTime);
              nextStartTime += audioBuffer.duration;
            }
          },
          onerror: (e: ErrorEvent) => {
            console.error('Live API Error:', e);
            setStatus(`Error: ${e.message}. Please try again.`);
            stopConversation();
          },
          onclose: () => {
            setStatus('Connection closed.');
          },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: 'You are a friendly and helpful AI assistant.'
        },
      });
    } catch (error) {
      console.error("Failed to start conversation:", error);
      setStatus("Failed to start. Check permissions and API key.");
      setIsListening(false);
    }
  }, [isListening]);
  
  const stopConversation = useCallback(() => {
    if (!isListening) return;

    if (sessionPromiseRef.current) {
      sessionPromiseRef.current.then(session => session.close());
      sessionPromiseRef.current = null;
    }
    
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    
    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current = null;
    }
    
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    
    if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
      outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }

    setIsListening(false);
    setStatus('Idle. Press Start to talk.');
  }, [isListening]);
  
  useEffect(() => {
    return () => {
      stopConversation();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col items-center justify-center h-full text-center">
      <div className="w-full max-w-2xl bg-gray-900 rounded-xl shadow-lg p-6">
        <h2 className="text-2xl font-bold mb-2">Live Conversation with Gemini</h2>
        <p className="text-gray-400 mb-6">{status}</p>
        
        <button
          onClick={isListening ? stopConversation : startConversation}
          className={`px-8 py-4 rounded-full text-white font-bold text-lg transition-all duration-300 flex items-center gap-3 shadow-lg ${
            isListening ? 'bg-red-600 hover:bg-red-500' : 'bg-blue-600 hover:bg-blue-500'
          }`}
        >
          {isListening ? <MicOff /> : <Mic />}
          {isListening ? 'Stop Conversation' : 'Start Conversation'}
        </button>

        <div className="mt-8 text-left h-64 overflow-y-auto p-4 bg-gray-800/50 rounded-lg border border-gray-700">
          {transcriptions.length === 0 ? (
            <div className="flex items-center justify-center h-full text-gray-500">
                Your conversation will appear here.
            </div>
          ) : (
            transcriptions.map((t, i) => (
              <div key={i} className={`flex items-start gap-3 my-3 ${t.speaker === 'user' ? 'justify-end' : ''}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${t.speaker === 'model' ? 'bg-blue-600' : 'bg-gray-600'}`}>
                  {t.speaker === 'model' ? <BrainCircuit className="w-5 h-5 text-white" /> : <User className="w-5 h-5 text-white" />}
                </div>
                <div className={`p-3 rounded-lg max-w-md ${t.speaker === 'model' ? 'bg-gray-700' : 'bg-blue-600 text-white'}`}>
                  <p className="text-sm">{t.text}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default LiveConversationTab;