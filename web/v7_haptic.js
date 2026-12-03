(() => {
  let context;
  window.evilV7Haptic = () => {
    try { if ('vibrate' in navigator) navigator.vibrate(8); } catch (_) {}
    try {
      if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
      if (context.state === 'suspended') context.resume().catch(() => {});
      const now = context.currentTime;
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + .035);
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(.055, now + .003);
      gain.gain.exponentialRampToValueAtTime(.0001, now + .035);
      osc.connect(gain); gain.connect(context.destination); osc.start(now); osc.stop(now + .038);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    } catch (_) {}
  };
})();
