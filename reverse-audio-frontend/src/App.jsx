import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Play, RotateCcw, Upload } from 'lucide-react';

const BACKEND_URL = 'https://reverse-audio-sing-challenge.onrender.com';

export default function PremiumReverseApp() {
  const [isRecording, setIsRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioBlobState, setAudioBlobState] = useState(null);
  const [isReversed, setIsReversed] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [serverMessage, setServerMessage] = useState('');
  const [audioContext, setAudioContext] = useState(null);
  const [audioBuffer, setAudioBuffer] = useState(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  useEffect(() => {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    setAudioContext(ctx);
    return () => ctx.close();
  }, []);

  const handleStartRecording = async () => {
    setServerMessage('');
    audioChunksRef.current = [];
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorderRef.current = new MediaRecorder(stream);

    mediaRecorderRef.current.ondataavailable = (event) => {
      audioChunksRef.current.push(event.data);
    };

    mediaRecorderRef.current.onstop = async () => {
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      setAudioBlobState(audioBlob);
      setAudioUrl(URL.createObjectURL(audioBlob));

      const arrayBuffer = await audioBlob.arrayBuffer();
      const decodedBuffer = await audioContext.decodeAudioData(arrayBuffer);
      setAudioBuffer(decodedBuffer);
      setIsReversed(false);

      stream.getTracks().forEach((track) => track.stop());
    };

    mediaRecorderRef.current.start();
    setIsRecording(true);
  };

  const handleStopRecording = () => {
    mediaRecorderRef.current.stop();
    setIsRecording(false);
  };

  const playAudio = (bufferToPlay) => {
    const source = audioContext.createBufferSource();
    source.buffer = bufferToPlay;
    source.connect(audioContext.destination);
    source.start();
  };

  const handlePlayRecorded = () => {
    if (!audioBuffer) return;
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
    setIsReversed(false);
    playAudio(audioBuffer);
  };

  const handlePlayReverse = () => {
    if (!audioBuffer) return;
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }

    const reversedBuffer = audioContext.createBuffer(
      audioBuffer.numberOfChannels,
      audioBuffer.length,
      audioBuffer.sampleRate
    );

    for (let i = 0; i < audioBuffer.numberOfChannels; i++) {
      const channelData = audioBuffer.getChannelData(i);
      const reversedData = reversedBuffer.getChannelData(i);
      for (let j = 0; j < channelData.length; j++) {
        reversedData[j] = channelData[channelData.length - 1 - j];
      }
    }

    setIsReversed(true);
    playAudio(reversedBuffer);
  };

  // റെക്കോർഡ് ചെയ്ത ഓഡിയോ Render ബാക്ക്എൻഡിലേക്ക് അയക്കാനുള്ള ഫങ്ക്ഷൻ
  const handleSendToBackend = async () => {
    if (!audioBlobState) return;
    setIsUploading(true);
    setServerMessage('');

    try {
      const formData = new FormData();
      formData.append('audio', audioBlobState, 'recorded_audio.webm');

      const response = await fetch(`${BACKEND_URL}/api/upload-audio/`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (response.ok) {
        setServerMessage(data.message || 'ബാക്ക്എൻഡിലേക്ക് വിജയകരമായി അയച്ചു!');
      } else {
        setServerMessage(data.error || 'സെർവറിൽ നിന്ന് പിശക് ലഭിച്ചു.');
      }
    } catch (err) {
      setServerMessage('ബാക്ക്എൻഡിലേക്ക് കണക്ട് ചെയ്യാൻ കഴിഞ്ഞില്ല.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-slate-950 text-white p-6 font-sans overflow-hidden flex flex-col items-center justify-center">
      {/* Falling Emojis Background Loop */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {['🎙️', '✨', '🎵', '🔄', '🔥'].map((emoji, index) => (
          <div
            key={index}
            className="absolute text-2xl animate-fall opacity-40"
            style={{
              left: `${(index * 25) % 100}%`,
              animationDuration: `${5 + index * 2}s`,
              animationDelay: `${index * 1}s`,
            }}
          >
            {emoji}
          </div>
        ))}
      </div>

      <div className="relative z-10 w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl backdrop-blur-lg bg-opacity-90">
        <h1 className="text-3xl font-black text-center mb-2 bg-gradient-to-r from-pink-500 via-purple-500 to-cyan-500 bg-clip-text text-transparent">
          Reverse Audio Lab
        </h1>
        <p className="text-center text-slate-400 text-xs mb-8">Experience sound backwards</p>

        <div className="flex flex-col gap-6">
          {!isRecording ? (
            <button
              onClick={handleStartRecording}
              className="group relative flex items-center justify-center gap-3 w-full py-4 bg-gradient-to-r from-red-600 to-pink-600 rounded-2xl font-bold text-lg text-white shadow-[0_10px_0_rgb(159,18,57)] active:translate-y-2 active:shadow-none transition-all duration-100"
            >
              <Mic className="w-6 h-6 group-hover:scale-110 transition-transform" /> Start Recording
            </button>
          ) : (
            <button
              onClick={handleStopRecording}
              className="flex items-center justify-center gap-3 w-full py-4 bg-gradient-to-r from-amber-600 to-orange-600 rounded-2xl font-bold text-lg text-white shadow-[0_10px_0_rgb(180,83,9)] active:translate-y-2 active:shadow-none transition-all duration-100 animate-pulse"
            >
              <Square className="w-6 h-6" /> Stop Recording
            </button>
          )}

          <button
            onClick={handlePlayRecorded}
            disabled={!audioBuffer || isRecording}
            className="group relative flex items-center justify-center gap-3 w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-2xl font-bold text-lg text-white shadow-[0_10px_0_rgb(4,120,87)] active:translate-y-2 active:shadow-none transition-all duration-100 disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0 disabled:shadow-[0_10px_0_rgba(0,0,0,0.3)]"
          >
            <Play className="w-6 h-6 fill-current group-hover:scale-110 transition-transform" /> Play Recorded
          </button>

          <button
            onClick={handlePlayReverse}
            disabled={!audioBuffer || isRecording}
            className="group relative flex items-center justify-center gap-3 w-full py-4 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-2xl font-bold text-lg text-white shadow-[0_10px_0_rgb(29,78,216)] active:translate-y-2 active:shadow-none transition-all duration-100 disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0 disabled:shadow-[0_10px_0_rgba(0,0,0,0.3)]"
          >
            <RotateCcw className="w-6 h-6 group-hover:-rotate-45 transition-transform" /> Play Reverse
          </button>

          <button
            onClick={handleSendToBackend}
            disabled={!audioBlobState || isRecording || isUploading}
            className="group relative flex items-center justify-center gap-3 w-full py-4 bg-gradient-to-r from-purple-600 to-indigo-600 rounded-2xl font-bold text-lg text-white shadow-[0_10px_0_rgb(88,28,135)] active:translate-y-2 active:shadow-none transition-all duration-100 disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0 disabled:shadow-[0_10px_0_rgba(0,0,0,0.3)]"
          >
            <Upload className="w-6 h-6" /> {isUploading ? 'Sending...' : 'Send to Backend'}
          </button>
        </div>

        {serverMessage && (
          <p className="mt-4 text-center text-xs text-cyan-300">{serverMessage}</p>
        )}

        {audioUrl && (
          <div className="mt-8 text-center pt-6 border-t border-slate-800">
            <div className="inline-block px-4 py-1.5 rounded-full bg-slate-950 border border-slate-700 text-xs font-semibold mb-4 animate-bounce">
              Status: <span className="text-pink-400">{isReversed ? 'Playing Reversed Audio' : 'Playing Normal Audio'}</span>
            </div>
            <audio controls src={audioUrl} className="w-full rounded-xl accent-pink-500" />
          </div>
        )}
      </div>

      <style jsx>{`
        @keyframes fall {
          0% {
            transform: translateY(-10vh) rotate(0deg);
          }
          100% {
            transform: translateY(110vh) rotate(360deg);
          }
        }
        .animate-fall {
          animation-name: fall;
          animation-iteration-count: infinite;
          animation-timing-function: linear;
        }
      `}</style>
    </div>
  );
}