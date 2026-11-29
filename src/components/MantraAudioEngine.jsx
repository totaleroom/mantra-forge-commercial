import { useEffect, useRef, useState } from "react";

/**
 * MantraAudioEngine Component
 * A dedicated, zero-asset Web Audio API sound synthesizer.
 * Automatically binds global hover & click sound sweeps to buttons, links, tag pills, and tabs.
 * Supports compiler continuous low hums and generation completion bells.
 * Renders no UI — toggle lives in the workspace sidebar footer.
 */
export default function MantraAudioEngine({ isGenerating = false }) {
  const audioContextRef = useRef(null);
  const synthRef = useRef(null);
  const lastPlayTimes = useRef({});

  const [isMuted, setIsMuted] = useState(() => {
    return localStorage.getItem("mantra_audio_muted") === "true";
  });

  const toggleMute = () => {
    const newState = !isMuted;
    setIsMuted(newState);
    localStorage.setItem("mantra_audio_muted", String(newState));
    // Dispatch event to sync other components
    window.dispatchEvent(new Event("mantra_audio_settings_changed"));
    
    // Play a click sound if unmuting
    if (!newState) {
      setTimeout(() => playSound("click"), 50);
    }
  };

  // Sync mute state across duplicate tabs or page loads
  useEffect(() => {
    const handleSync = () => {
      setIsMuted(localStorage.getItem("mantra_audio_muted") === "true");
    };
    window.addEventListener("mantra_audio_settings_changed", handleSync);
    return () => window.removeEventListener("mantra_audio_settings_changed", handleSync);
  }, []);

  const initAudio = () => {
    if (audioContextRef.current) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioContextRef.current = new AudioCtx();
    } catch (e) {
      console.warn("Failed to initialize AudioContext", e);
    }
  };

  // User activation listener to resume AudioContext early on first user click/touch
  useEffect(() => {
    const resumeOnInteraction = () => {
      initAudio();
      if (audioContextRef.current && audioContextRef.current.state === "suspended") {
        audioContextRef.current.resume().catch(() => {});
      }
      // Once resumed, we clean up
      window.removeEventListener("click", resumeOnInteraction);
      window.removeEventListener("keydown", resumeOnInteraction);
      window.removeEventListener("touchstart", resumeOnInteraction);
    };
    window.addEventListener("click", resumeOnInteraction);
    window.addEventListener("keydown", resumeOnInteraction);
    window.addEventListener("touchstart", resumeOnInteraction);
    return () => {
      window.removeEventListener("click", resumeOnInteraction);
      window.removeEventListener("keydown", resumeOnInteraction);
      window.removeEventListener("touchstart", resumeOnInteraction);
    };
  }, []);

  const playSound = (type) => {
    // Check if muted inside this specific render check
    const currentMute = localStorage.getItem("mantra_audio_muted") === "true";
    if (currentMute) return;

    // Deduplicate identical sound plays within 80ms to prevent double-triggering
    const nowMs = Date.now();
    if (lastPlayTimes.current[type] && nowMs - lastPlayTimes.current[type] < 80) {
      return;
    }
    lastPlayTimes.current[type] = nowMs;

    initAudio();
    const ctx = audioContextRef.current;
    if (!ctx) return;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    if (type === "hover") {
      // Crisp mechanical/glitchy hover sweep chime - boosted volume
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(500, now);
      osc.frequency.exponentialRampToValueAtTime(1000, now + 0.1);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === "click") {
      // Tactile high-end click sound - boosted volume
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(700, now);
      osc.frequency.setValueAtTime(350, now + 0.02);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === "complete") {
      // Crystal C5-E5-G5-C6 completion chime - boosted volume
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      const gain2 = ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(523.25, now);
      osc1.frequency.exponentialRampToValueAtTime(783.99, now + 0.25);

      osc2.type = "sine";
      osc2.frequency.setValueAtTime(659.25, now + 0.04);
      osc2.frequency.exponentialRampToValueAtTime(1046.50, now + 0.4);

      gain1.gain.setValueAtTime(0.15, now);
      gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      gain2.gain.setValueAtTime(0.12, now + 0.04);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.4);
      osc2.start(now + 0.04);
      osc2.stop(now + 0.5);
    }
  };

  // Compile continuous hum generator
  useEffect(() => {
    const currentMute = localStorage.getItem("mantra_audio_muted") === "true";
    if (currentMute || !isGenerating) {
      if (synthRef.current) {
        try {
          synthRef.current.osc.stop();
        } catch (e) {}
        synthRef.current = null;
      }
      return;
    }

    initAudio();
    const ctx = audioContextRef.current;
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(55, now);

    lfo.type = "sine";
    lfo.frequency.setValueAtTime(3.5, now);
    lfoGain.gain.setValueAtTime(10, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(170, now);
    filter.Q.setValueAtTime(4, now);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.4);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    lfo.start(now);
    osc.start(now);

    synthRef.current = { osc, lfo, gain, ctx };

    return () => {
      if (synthRef.current) {
        const stopTime = synthRef.current.ctx.currentTime;
        try {
          synthRef.current.gain.gain.setValueAtTime(0.06, stopTime);
          synthRef.current.gain.gain.exponentialRampToValueAtTime(0.0001, stopTime + 0.2);
          synthRef.current.osc.stop(stopTime + 0.2);
          synthRef.current.lfo.stop(stopTime + 0.2);
        } catch (e) {}
        synthRef.current = null;
      }
    };
  }, [isGenerating, isMuted]);

  // Expose global playSound hooks & register document-level event listeners
  useEffect(() => {
    window.__MantraAudio = {
      playSound,
      toggleMute,
      isMuted: () => isMuted
    };

    let lastHoveredElement = null;

    const handleMouseOver = (e) => {
      let current = e.target;
      let isInteractive = false;
      let interactiveEl = null;

      while (current && current !== document.body) {
        if (current.nodeType !== 1) {
          current = current.parentElement;
          continue;
        }
        
        const style = window.getComputedStyle(current);
        if (
          style.cursor === "pointer" || 
          current.tagName === "BUTTON" || 
          current.tagName === "A" || 
          current.getAttribute("role") === "button" ||
          current.classList.contains("tag-pill") ||
          current.classList.contains("pill") ||
          current.classList.contains("lang-active")
        ) {
          isInteractive = true;
          interactiveEl = current;
          break;
        }
        current = current.parentElement;
      }

      if (isInteractive && interactiveEl !== lastHoveredElement) {
        lastHoveredElement = interactiveEl;
        playSound("hover");
      } else if (!isInteractive) {
        lastHoveredElement = null;
      }
    };

    const handleClick = (e) => {
      let current = e.target;
      let isInteractive = false;

      while (current && current !== document.body) {
        if (current.nodeType !== 1) {
          current = current.parentElement;
          continue;
        }

        const style = window.getComputedStyle(current);
        if (
          style.cursor === "pointer" || 
          current.tagName === "BUTTON" || 
          current.tagName === "A" || 
          current.getAttribute("role") === "button" ||
          current.classList.contains("tag-pill") ||
          current.classList.contains("pill") ||
          current.classList.contains("lang-active")
        ) {
          isInteractive = true;
          break;
        }
        current = current.parentElement;
      }

      if (isInteractive) {
        playSound("click");
      }
    };

    window.addEventListener("mouseover", handleMouseOver);
    window.addEventListener("click", handleClick);

    return () => {
      delete window.__MantraAudio;
      window.removeEventListener("mouseover", handleMouseOver);
      window.removeEventListener("click", handleClick);
    };
  }, [isMuted]);

  return null;
}
