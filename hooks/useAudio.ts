import { useRef } from 'react';

export const useAudio = () => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const initContext = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  };

  const startAlarm = () => {
    initContext();
    const ctx = audioContextRef.current;
    if (!ctx) return;

    if (oscRef.current) return; // Already playing

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(440, ctx.currentTime);
    
    // Siren effect (LFO modulation manually)
    osc.frequency.linearRampToValueAtTime(880, ctx.currentTime + 0.5);
    
    // Create an LFO for the siren wail
    const lfo = ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 2; // 2Hz siren
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 200; // Modulation depth
    
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start();

    osc.connect(gain);
    gain.connect(ctx.destination);
    
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    
    osc.start();
    oscRef.current = osc;
    gainRef.current = gain;

    // Attach lfo to ref just to stop it later (hacky but works for simple case)
    (oscRef.current as any)._lfo = lfo;
  };

  const stopAlarm = () => {
    if (oscRef.current) {
      try {
        oscRef.current.stop();
        if ((oscRef.current as any)._lfo) {
          (oscRef.current as any)._lfo.stop();
        }
        oscRef.current.disconnect();
      } catch (e) {
        console.error("Audio stop error", e);
      }
      oscRef.current = null;
    }
  };

  return { startAlarm, stopAlarm };
};