import React, { useState, useRef, useEffect, useCallback } from 'react';
import { VoiceName, VoiceSettings, AudioRecord, Dialect, Tone, Language, Quality } from '../types';
import { generateSpeech } from '../services/geminiService';
import { decodeBase64, decodeAudioData, bufferToWave } from '../utils/audioUtils';
import { saveToHistory } from '../services/storageService';
import Visualizer from '../components/Visualizer';

const Generate: React.FC = () => {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  // Progress state for batch generation
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [abortController, setAbortController] = useState<AbortController | null>(null);

  const [settings, setSettings] = useState<VoiceSettings>({
    voiceName: VoiceName.Fenrir, // Default to News/Male
    language: 'ar',
    dialect: 'msa',
    tone: 'news', // Default to News
    quality: 'standard',
    speed: 1,
    pitch: 0,
    volume: 1, 
  });
  
  // Player State
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackVolume, setPlaybackVolume] = useState(1.0); 
  const [error, setError] = useState<string | null>(null);

  // Audio Context Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  
  // Timing Refs
  const startTimeRef = useRef<number>(0);
  const pausedAtRef = useRef<number>(0);
  const animationFrameRef = useRef<number | null>(null);

  // Character limit increased to support ~100k+ words
  const MAX_CHARS = 1000000; 
  
  // Smaller chunks prevent the model from "rushing" or losing context/tone at the end of long generations.
  const CHUNK_SIZE = 1000; 

  useEffect(() => {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioContextRef.current = new AudioContextClass();
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      gainNodeRef.current = audioContextRef.current.createGain();
      gainNodeRef.current.connect(audioContextRef.current.destination);
    }

    return () => {
      stopAudio();
      if (audioContextRef.current?.state !== 'closed') {
        audioContextRef.current?.close();
      }
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = playbackVolume;
    }
  }, [playbackVolume]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  /**
   * Smartly chunks text to avoid cutting sentences in half
   */
  const chunkText = (fullText: string): string[] => {
    if (fullText.length <= CHUNK_SIZE) return [fullText];
    
    const chunks: string[] = [];
    let remaining = fullText;

    while (remaining.length > 0) {
      if (remaining.length <= CHUNK_SIZE) {
        chunks.push(remaining);
        break;
      }

      let splitIndex = CHUNK_SIZE;
      const searchWindow = remaining.substring(0, CHUNK_SIZE + 500); 

      // Prioritize splitting at newlines, then punctuation, then spaces
      const lastNewline = searchWindow.lastIndexOf('\n', CHUNK_SIZE);
      const lastPunc = Math.max(
        searchWindow.lastIndexOf('.', CHUNK_SIZE),
        searchWindow.lastIndexOf('!', CHUNK_SIZE),
        searchWindow.lastIndexOf('?', CHUNK_SIZE),
        searchWindow.lastIndexOf('،', CHUNK_SIZE)
      );
      const lastSpace = searchWindow.lastIndexOf(' ', CHUNK_SIZE);

      if (lastNewline > CHUNK_SIZE * 0.5) {
        splitIndex = lastNewline + 1;
      } else if (lastPunc > CHUNK_SIZE * 0.5) {
        splitIndex = lastPunc + 1;
      } else if (lastSpace > CHUNK_SIZE * 0.5) {
        splitIndex = lastSpace + 1;
      }

      chunks.push(remaining.substring(0, splitIndex).trim());
      remaining = remaining.substring(splitIndex).trim();
    }
    return chunks.filter(c => c.length > 0);
  };

  /**
   * Stitches multiple AudioBuffers into one
   */
  const concatenateBuffers = (buffers: AudioBuffer[], ctx: AudioContext) => {
    if (buffers.length === 0) return null;
    const totalLen = buffers.reduce((acc, b) => acc + b.length, 0);
    const tmp = ctx.createBuffer(buffers[0].numberOfChannels, totalLen, buffers[0].sampleRate);
    
    let offset = 0;
    for (const buf of buffers) {
      for (let i = 0; i < tmp.numberOfChannels; i++) {
        tmp.getChannelData(i).set(buf.getChannelData(i), offset);
      }
      offset += buf.length;
    }
    return tmp;
  };

  const handleGenerate = async () => {
    if (!text.trim()) return;
    if (!process.env.API_KEY) {
      setError("مفتاح API غير موجود. يرجى التأكد من الإعدادات.");
      return;
    }

    const controller = new AbortController();
    setAbortController(controller);
    setLoading(true);
    setError(null);
    stopAudio();
    setAudioBuffer(null);
    setProgress(null);

    try {
      const chunks = chunkText(text);
      const audioBuffers: AudioBuffer[] = [];
      
      setProgress({ current: 0, total: chunks.length });

      for (let i = 0; i < chunks.length; i++) {
        if (controller.signal.aborted) throw new Error("Generation cancelled");

        const chunk = chunks[i];
        const base64Audio = await generateSpeech(chunk, settings);
        
        if (base64Audio && audioContextRef.current) {
          const rawBytes = decodeBase64(base64Audio);
          const buffer = await decodeAudioData(rawBytes, audioContextRef.current);
          audioBuffers.push(buffer);
        }

        setProgress({ current: i + 1, total: chunks.length });
        
        if (chunks.length > 1) await new Promise(r => setTimeout(r, 300)); 
      }

      if (audioBuffers.length > 0 && audioContextRef.current) {
        const finalBuffer = concatenateBuffers(audioBuffers, audioContextRef.current);
        if (finalBuffer) {
           setAudioBuffer(finalBuffer);
           setDuration(finalBuffer.duration);

           const record: AudioRecord = {
             id: Date.now().toString(),
             text: text.substring(0, 50) + (text.length > 50 ? '...' : ''),
             date: new Date().toISOString(),
             settings: { ...settings },
             duration: finalBuffer.duration
           };
           await saveToHistory(record);
        }
      }

    } catch (err: any) {
      if (err.message !== "Generation cancelled") {
        setError("حدث خطأ أثناء التوليد. الرجاء المحاولة مرة أخرى.");
        console.error(err);
      }
    } finally {
      setLoading(false);
      setProgress(null);
      setAbortController(null);
    }
  };

  const cancelGeneration = () => {
    if (abortController) {
      abortController.abort();
      setLoading(false);
      setProgress(null);
    }
  };

  const updateProgress = useCallback(() => {
    if (!audioContextRef.current || !isPlaying) return;
    
    const elapsed = audioContextRef.current.currentTime - startTimeRef.current;
    
    if (elapsed >= duration / settings.speed) {
        setCurrentTime(duration);
        setIsPlaying(false);
        pausedAtRef.current = 0;
        if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    } else {
        setCurrentTime(elapsed * settings.speed);
        animationFrameRef.current = requestAnimationFrame(updateProgress);
    }
  }, [duration, isPlaying, settings.speed]);

  useEffect(() => {
    if (isPlaying) {
      animationFrameRef.current = requestAnimationFrame(updateProgress);
    } else {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    }
  }, [isPlaying, updateProgress]);


  const playAudio = (offsetTime: number = 0) => {
    if (!audioBuffer || !audioContextRef.current || !gainNodeRef.current || !analyserRef.current) return;

    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }

    if (sourceNodeRef.current) {
      try { sourceNodeRef.current.stop(); } catch (e) {}
      sourceNodeRef.current.disconnect();
    }

    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.playbackRate.value = settings.speed;

    source.connect(analyserRef.current);
    analyserRef.current.connect(gainNodeRef.current);

    const startOffset = offsetTime; 
    
    source.start(0, startOffset);
    startTimeRef.current = audioContextRef.current.currentTime - (startOffset / settings.speed);
    
    sourceNodeRef.current = source;
    setIsPlaying(true);
  };

  const togglePlay = () => {
    if (isPlaying) {
      if (audioContextRef.current) {
         const elapsed = (audioContextRef.current.currentTime - startTimeRef.current) * settings.speed;
         pausedAtRef.current = elapsed;
         stopAudio(false);
         setIsPlaying(false);
      }
    } else {
      playAudio(pausedAtRef.current);
    }
  };

  const stopAudio = (resetTime = true) => {
    if (sourceNodeRef.current) {
      try { sourceNodeRef.current.stop(); } catch (e) {}
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
    if (resetTime) {
      setCurrentTime(0);
      pausedAtRef.current = 0;
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    pausedAtRef.current = newTime;
    
    if (isPlaying) {
        playAudio(newTime);
    }
  };

  const downloadAudio = () => {
    if (!audioBuffer) return;
    const wavBlob = bufferToWave(audioBuffer, audioBuffer.length);
    const url = URL.createObjectURL(wavBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `natiq-${Date.now()}.wav`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const placeholderText = () => {
      switch(settings.language) {
          case 'en': return "Type your English text here...";
          case 'fr': return "Écrivez votre texte français ici...";
          case 'ar':
              if (settings.dialect === 'dz') return "اكتب واش راك حاب تقول باللهجة الجزائرية...";
              return "اكتب النص هنا باللغة العربية (يدعم النصوص الطويلة جداً)...";
          default: return "اكتب النص...";
      }
  };

  // Define Voices with Personas
  const voices = [
    { 
      id: VoiceName.Fenrir, 
      label: 'News Anchor (Fenrir)', 
      desc: 'Strong, Deep, Authoritative', 
      gender: 'male',
      bestFor: 'news' 
    },
    { 
      id: VoiceName.Zephyr, 
      label: 'Academic / Educator (Zephyr)', 
      desc: 'Calm, Clear, Patient', 
      gender: 'male',
      bestFor: 'education'
    },
    { 
      id: VoiceName.Kore, 
      label: 'General / Natural (Kore)', 
      desc: 'Balanced, Natural, Friendly', 
      gender: 'female',
      bestFor: 'standard'
    },
    { 
      id: VoiceName.Charon, 
      label: 'Documentary (Charon)', 
      desc: 'Very Deep, Cinematic, Slow', 
      gender: 'male',
      bestFor: 'sardi'
    },
    { 
      id: VoiceName.Puck, 
      label: 'Storyteller (Puck)', 
      desc: 'Expressive, Dynamic, Fun', 
      gender: 'female',
      bestFor: 'story'
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 h-full">
      {/* Settings Column */}
      <div className="lg:col-span-1 space-y-6">
        <div className="bg-white dark:bg-dark-card p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            ⚙️ إعدادات الصوت
          </h2>
          
           {/* Language Selection */}
           <div className="mb-6">
             <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              اللغة (Language)
            </label>
            <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'ar', label: 'العربية', flag: '🇸🇦' },
                  { id: 'en', label: 'English', flag: '🇺🇸' },
                  { id: 'fr', label: 'Français', flag: '🇫🇷' },
                ].map((lang) => (
                  <button
                    key={lang.id}
                    onClick={() => setSettings({ ...settings, language: lang.id as Language })}
                    className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
                      settings.language === lang.id
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400 ring-1 ring-primary-500'
                        : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <span className="text-xl">{lang.flag}</span>
                    <span className="text-xs font-bold">{lang.label}</span>
                  </button>
                ))}
            </div>
          </div>

          {/* Voice Selection (New Design) */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              اختر المعلق الصوتي (Voice Persona)
            </label>
            <div className="space-y-3">
              {voices.map((voice) => (
                <button
                  key={voice.id}
                  onClick={() => {
                     // Auto-select the tone best suited for this voice
                     setSettings({ ...settings, voiceName: voice.id, tone: voice.bestFor as Tone })
                  }}
                  disabled={loading}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-right ${
                    settings.voiceName === voice.id
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-100 ring-1 ring-primary-500 shadow-md'
                      : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex flex-col items-start gap-1">
                     <span className="font-bold text-sm">{voice.label}</span>
                     <span className="text-xs text-gray-500 dark:text-gray-400">{voice.desc}</span>
                  </div>
                  <span className="text-lg bg-gray-100 dark:bg-gray-800 p-2 rounded-full">
                    {voice.gender === 'male' ? '👨' : '👩'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Tone/Style Selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              أسلوب القراءة (Speaking Style)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'news', label: 'News / Formal', icon: '📰' },
                { id: 'education', label: 'Education / Calm', icon: '🎓' },
                { id: 'standard', label: 'Conversation', icon: '🙂' },
                { id: 'sardi', label: 'Documentary', icon: '🎙️' },
                { id: 'story', label: 'Storytelling', icon: '📖' },
              ].map((t) => (
                <button
                   key={t.id}
                   onClick={() => setSettings({ ...settings, tone: t.id as Tone })}
                   disabled={loading}
                   className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all ${
                     settings.tone === t.id
                       ? 'border-secondary-500 bg-secondary-50 dark:bg-secondary-900/20 text-secondary-700 dark:text-secondary-400 ring-1 ring-secondary-500 font-bold'
                       : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                   } ${loading ? 'opacity-50 cursor-not-allowed' : ''} ${t.id === 'story' ? 'col-span-2' : ''}`}
                >
                  <span className="text-2xl">{t.icon}</span>
                  <span className="text-sm">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Quality Selection */}
          <div className="mb-6">
             <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
               جودة الصوت (Voice Quality)
             </label>
             <select
               value={settings.quality}
               onChange={(e) => setSettings({ ...settings, quality: e.target.value as Quality })}
               disabled={loading}
               className="w-full p-3 rounded-xl bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-primary-500 outline-none disabled:opacity-50"
             >
               <option value="standard">قياسي (Standard)</option>
               <option value="enhanced">✨ محسّن (Enhanced - More Human-like)</option>
             </select>
          </div>

          {/* Dialect - Only Show for Arabic */}
          {settings.language === 'ar' && (
            <div className="mb-6 animate-fade-in-up">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                اللهجة (Dialect)
              </label>
              <select
                value={settings.dialect}
                onChange={(e) => setSettings({ ...settings, dialect: e.target.value as Dialect })}
                disabled={loading}
                className="w-full p-3 rounded-xl bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-primary-500 outline-none disabled:opacity-50"
              >
                <option value="msa">العربية الفصحى (Modern Standard)</option>
                <option value="dz">🇩🇿 اللهجة الجزائرية (Algerian)</option>
                <option value="eg">🇪🇬 اللهجة المصرية (Egyptian)</option>
                <option value="sa">🇸🇦 اللهجة السعودية (Saudi)</option>
                <option value="lb">🇱🇧 اللهجة اللبنانية (Levantine)</option>
              </select>
            </div>
          )}

          <div className="space-y-6">
            <div>
              <div className="flex justify-between mb-2">
                <label className="text-sm font-medium">سرعة القراءة</label>
                <span className="text-xs text-gray-500">{settings.speed}x</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.1"
                value={settings.speed}
                onChange={(e) => {
                    const newSpeed = parseFloat(e.target.value);
                    setSettings({ ...settings, speed: newSpeed });
                    if (sourceNodeRef.current) {
                        sourceNodeRef.current.playbackRate.value = newSpeed;
                    }
                }}
                className="w-full accent-primary-600 h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Input Column */}
      <div className="lg:col-span-2 flex flex-col gap-6">
        <div className="bg-white dark:bg-dark-card p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex-1 flex flex-col">
          <div className="flex justify-between items-center mb-4">
             <h2 className="text-xl font-bold">النص المدخل</h2>
             <span className={`text-sm font-mono ${text.length > MAX_CHARS ? 'text-red-500' : 'text-gray-400'}`}>
                {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
             </span>
          </div>
          
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={loading}
            placeholder={placeholderText()}
            className="flex-1 w-full p-4 rounded-xl bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none resize-none text-lg leading-relaxed disabled:opacity-50"
            dir={settings.language === 'ar' ? "rtl" : "ltr"}
          />
          
          <div className="mt-6 flex items-center justify-between">
            <button
               onClick={() => setText('')}
               disabled={loading}
               className="text-gray-500 hover:text-red-500 transition-colors text-sm disabled:opacity-50"
            >
              مسح النص
            </button>
            
            {loading ? (
                <div className="flex items-center gap-4">
                  {progress && (
                      <span className="text-sm text-primary-600 font-medium">
                          جاري معالجة الجزء {progress.current} من {progress.total}...
                      </span>
                  )}
                  <button 
                    onClick={cancelGeneration}
                    className="px-4 py-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition"
                  >
                    إلغاء
                  </button>
                </div>
            ) : (
                <button
                onClick={handleGenerate}
                disabled={!text.trim() || text.length > MAX_CHARS}
                className={`px-8 py-3 rounded-xl font-bold text-white shadow-lg transition-all transform active:scale-95 flex items-center gap-2 ${
                    !text.trim()
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-gradient-to-r from-primary-600 to-secondary-500 hover:from-primary-700 hover:to-secondary-600'
                }`}
                >
                ✨ تحويل إلى صوت (كامل)
                </button>
            )}
          </div>
          
          {error && (
            <div className="mt-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm border border-red-200">
              {error}
            </div>
          )}
        </div>

        {/* Advanced Player Section */}
        {audioBuffer && (
          <div className="bg-white dark:bg-dark-card p-6 rounded-2xl shadow-lg border border-primary-100 dark:border-gray-700 animate-fade-in-up">
            <div className="flex items-center justify-between mb-4">
               <h3 className="font-bold text-lg text-primary-700 dark:text-primary-400">مشغل الصوت</h3>
               <div className="flex gap-2">
                  <button onClick={downloadAudio} className="p-2 text-gray-500 hover:text-primary-600 bg-gray-100 dark:bg-gray-800 rounded-lg" title="تحميل WAV">
                    📥 تحميل (كامل)
                  </button>
               </div>
            </div>
            
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={togglePlay}
                  className="w-16 h-16 flex-shrink-0 rounded-full bg-primary-600 text-white flex items-center justify-center text-3xl hover:bg-primary-700 transition shadow-md hover:scale-105"
                >
                  {isPlaying ? '⏸️' : '▶️'}
                </button>
                
                <div className="flex-1 h-20 bg-gray-50 dark:bg-gray-800 rounded-xl overflow-hidden border dark:border-gray-700 relative">
                    <Visualizer analyser={analyserRef.current} isPlaying={isPlaying} />
                </div>
              </div>

              {/* Progress Bar & Time */}
              <div className="flex items-center gap-3">
                 <span className="text-xs font-mono w-10 text-left text-gray-500">{formatTime(currentTime)}</span>
                 <div className="relative flex-1 group">
                    <div className="absolute top-1/2 left-0 right-0 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full -translate-y-1/2 pointer-events-none">
                       <div 
                         className="h-full bg-primary-500 rounded-full" 
                         style={{ width: `${(currentTime / duration) * 100}%` }}
                       ></div>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max={duration || 0}
                        step="0.01"
                        value={currentTime}
                        onChange={handleSeek}
                        className="w-full h-4 opacity-0 cursor-pointer relative z-10"
                    />
                 </div>
                 <span className="text-xs font-mono w-10 text-right text-gray-500">{formatTime(duration)}</span>
              </div>

              {/* Volume Control */}
              <div className="flex items-center gap-2 mt-2 px-2">
                 <span className="text-xl">🔊</span>
                 <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={playbackVolume}
                    onChange={(e) => setPlaybackVolume(parseFloat(e.target.value))}
                    className="w-32 accent-gray-600 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg cursor-pointer"
                 />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Generate;