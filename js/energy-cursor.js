(function () {
  'use strict';

  const canvas = document.getElementById('energy-orb-canvas');
  if (!canvas) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouchDevice = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  if (prefersReducedMotion || isTouchDevice) {
    canvas.style.display = 'none';
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  document.body.classList.add('has-energy-cursor');

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  const state = {
    tx: width * 0.5,
    ty: height * 0.5,
    x: width * 0.5,
    y: height * 0.5,
    visible: false,
    hoverMix: 0,
    charge: 0,
    isDown: false,
    angleCW: 0,
    angleCCW: 0
  };

  const trail = [];
  const shockwaves = [];
  const particles = [];

  let audioCtx = null;
  let chargeOsc = null;
  let chargeGain = null;

  function isSoundAllowed() {
    return window.DEV_AUDIO_MUTED !== true;
  }

  function ensureAudio() {
    if (!isSoundAllowed()) return null;
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return null;
    if (!audioCtx) audioCtx = new AudioContextCtor();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function startChargeSound() {
    const ac = ensureAudio();
    if (!ac) return;
    stopChargeSound();
    try {
      chargeOsc = ac.createOscillator();
      chargeGain = ac.createGain();
      chargeOsc.type = 'sine';
      chargeOsc.frequency.setValueAtTime(140, ac.currentTime);
      chargeOsc.frequency.exponentialRampToValueAtTime(360, ac.currentTime + 1.0);
      chargeGain.gain.setValueAtTime(0.001, ac.currentTime);
      chargeGain.gain.linearRampToValueAtTime(0.025, ac.currentTime + 0.15);
      chargeOsc.connect(chargeGain);
      chargeGain.connect(ac.destination);
      chargeOsc.start();
    } catch (_e) {}
  }

  function stopChargeSound() {
    if (chargeGain && audioCtx) {
      try {
        chargeGain.gain.cancelScheduledValues(audioCtx.currentTime);
        chargeGain.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + 0.06);
      } catch (_e) {}
    }
    if (chargeOsc) {
      const oscRef = chargeOsc;
      setTimeout(() => {
        try {
          oscRef.stop();
          oscRef.disconnect();
        } catch (_e) {}
      }, 70);
    }
    chargeOsc = null;
    chargeGain = null;
  }

  function playDischargeSound(power) {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      const startFreq = 260 + power * 180;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.18 + power * 0.08);
      gain.gain.setValueAtTime(0.022 + power * 0.018, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2 + power * 0.08);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.22 + power * 0.08);
    } catch (_e) {}
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function mixColor(t) {
    const r = Math.round(lerp(0, 255, t));
    const g = Math.round(lerp(194, 170, t));
    const b = Math.round(lerp(199, 51, t));
    return `${r}, ${g}, ${b}`;
  }

  function spawnPulse(x, y, power) {
    const isAmber = state.hoverMix > 0.5 || power > 0.45;
    const rgb = isAmber ? '255, 102, 117' : '255, 51, 71';

    shockwaves.push({
      x,
      y,
      r: 6,
      maxR: 28 + power * 36,
      alpha: 0.65 + power * 0.2,
      rgb
    });

    const count = 5 + Math.round(power * 6);
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 1.4 + Math.random() * (1.8 + power * 2.2);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 1.8 + Math.random() * 1.4,
        life: 1,
        decay: 0.032 + Math.random() * 0.02,
        rgb: i % 3 === 0 ? '255, 102, 117' : '255, 51, 71'
      });
    }
  }

  const INTERACTIVE_SELECTOR = 'a, button, select, [role="button"], .reveal-card, .skill-card, .achievement-card, .project-card';

  window.addEventListener('pointermove', (e) => {
    state.tx = e.clientX;
    state.ty = e.clientY;
    if (!state.visible) {
      state.x = e.clientX;
      state.y = e.clientY;
      state.visible = true;
    }

    const isInteractive = Boolean(e.target && e.target.closest && e.target.closest(INTERACTIVE_SELECTOR));
    if (typeof window.gsap !== 'undefined') {
      window.gsap.to(state, {
        hoverMix: isInteractive ? 1 : 0,
        duration: 0.26,
        ease: 'power2.out',
        overwrite: 'auto'
      });
    } else {
      state.hoverMix = isInteractive ? 1 : 0;
    }
  }, { passive: true });

  document.addEventListener('pointerleave', () => {
    state.visible = false;
    state.isDown = false;
    stopChargeSound();
  });

  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    state.isDown = true;
    state.charge = 0;
    startChargeSound();
    if (typeof window.gsap !== 'undefined') {
      window.gsap.to(state, {
        charge: 1,
        duration: 0.95,
        ease: 'power2.inOut',
        overwrite: 'auto'
      });
    }
  });

  window.addEventListener('pointerup', () => {
    if (!state.isDown) return;
    state.isDown = false;
    stopChargeSound();
    const power = state.charge;
    playDischargeSound(power);
    spawnPulse(state.tx, state.ty, power);

    if (typeof window.gsap !== 'undefined') {
      window.gsap.to(state, {
        charge: 0,
        duration: 0.3,
        ease: 'power2.out',
        overwrite: 'auto'
      });
    } else {
      state.charge = 0;
    }
  });

  function render() {
    ctx.clearRect(0, 0, width, height);

    if (state.visible) {
      state.x += (state.tx - state.x) * 0.24;
      state.y += (state.ty - state.y) * 0.24;

      const spinBoost = 1 + state.charge * 2.4;
      state.angleCW += 0.022 * spinBoost;
      state.angleCCW -= 0.031 * spinBoost;

      trail.push({ x: state.x, y: state.y, alpha: 0.42 });
      if (trail.length > 10) trail.shift();

      const rgb = mixColor(state.hoverMix);

      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        const frac = (i + 1) / trail.length;
        ctx.fillStyle = `rgba(${rgb}, ${pt.alpha * frac * 0.35})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.2 + frac * 1.4, 0, Math.PI * 2);
        ctx.fill();
        pt.alpha *= 0.92;
      }

      const outerR = 13 + state.hoverMix * 4.5 + state.charge * 5;
      const innerR = 8.5 + state.hoverMix * 1.5 - state.charge * 2.2;

      ctx.save();
      ctx.translate(state.x, state.y);
      ctx.rotate(state.angleCW);
      ctx.strokeStyle = `rgba(${rgb}, ${0.55 + state.charge * 0.3})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(state.x, state.y);
      ctx.rotate(state.angleCCW);
      ctx.strokeStyle = `rgba(255, 102, 117, ${0.32 + state.hoverMix * 0.42 + state.charge * 0.25})`;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, innerR), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const coreGrad = ctx.createRadialGradient(state.tx, state.ty, 0.5, state.tx, state.ty, 7 + state.charge * 6);
      coreGrad.addColorStop(0, 'rgba(245, 247, 247, 0.95)');
      coreGrad.addColorStop(0.4, `rgba(${rgb}, ${0.65 + state.charge * 0.3})`);
      coreGrad.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(state.tx, state.ty, 7 + state.charge * 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F5F7F7';
      ctx.beginPath();
      ctx.arc(state.tx, state.ty, 2 + state.charge * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += (sw.maxR - sw.r) * 0.18;
      sw.alpha *= 0.89;
      if (sw.alpha < 0.02) {
        shockwaves.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(${sw.rgb}, ${sw.alpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.fillStyle = `rgba(${p.rgb}, ${p.life * 0.85})`;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }

    window.triggerEnergyOrbImpact = function triggerEnergyOrbImpact(x, y) {
    const px = typeof x === 'number' ? x : state.tx;
    const py = typeof y === 'number' ? y : state.ty;
    state.hoverMix = 1;
    playDischargeSound(0.65);
    spawnPulse(px, py, 0.7);
  };

  requestAnimationFrame(render);
  }

  window.triggerEnergyOrbImpact = function triggerEnergyOrbImpact(x, y) {
    const px = typeof x === 'number' ? x : state.tx;
    const py = typeof y === 'number' ? y : state.ty;
    state.hoverMix = 1;
    playDischargeSound(0.65);
    spawnPulse(px, py, 0.7);
  };

  requestAnimationFrame(render);
})();
