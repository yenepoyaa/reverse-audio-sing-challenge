import React, { useEffect, useRef } from 'react';

export default function WaveformCanvas({ stream, isRecording }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!isRecording || !stream) return;

    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;

    const source = audioCtx.createMediaStreamSource(stream);
    source.connect(analyser);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    let animationId;

    const draw = () => {
      animationId = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;

      ctx.clearRect(0, 0, width, height);

      const barWidth = (width / bufferLength) * 2.2;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * height * 0.85;
        const gradient = ctx.createLinearGradient(0, height, 0, 0);
        gradient.addColorStop(0, '#ec4899');
        gradient.addColorStop(0.5, '#8b5cf6');
        gradient.addColorStop(1, '#38bdf8');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.roundRect(x, (height - barHeight) / 2, barWidth - 2, Math.max(barHeight, 4), 6);
        ctx.fill();

        x += barWidth;
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(animationId);
      audioCtx.close();
    };
  }, [stream, isRecording]);

  return (
    <div className="relative w-full h-28 rounded-2xl bg-slate-950/60 border border-white/10 shadow-inner overflow-hidden flex items-center justify-center">
      {!isRecording && (
        <span className="text-xs uppercase tracking-widest text-slate-400">
          Mic Ready • Tap Record to Sing
        </span>
      )}
      <canvas
        ref={canvasRef}
        width={600}
        height={112}
        className={`w-full h-full ${isRecording ? 'block' : 'hidden'}`}
      />
    </div>
  );
}
