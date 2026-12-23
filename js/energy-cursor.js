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
    angleCW: 0
  };

  const smokeTrail = [];
  const shockwaves = [];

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
      chargeOsc.frequency.setValueAtTime(135, ac.currentTime);
      chargeOsc.frequency.exponentialRampToValueAtTime(340, ac.currentTime + 1.0);
      chargeGain.gain.setValueAtTime(0.001, ac.currentTime);
      chargeGain.gain.linearRampToValueAtTime(0.022, ac.currentTime + 0.15);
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
      const startFreq = 240 + power * 170;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.18 + power * 0.08);
      gain.gain.setValueAtTime(0.02 + power * 0.016, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2 + power * 0.08);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.22 + power * 0.08);
    } catch (_e) {}
  }

  function spawnShockwave(x, y, power) {
    shockwaves.push({
      x,
      y,
      r: 5,
      maxR: 26 + power * 32,
      alpha: 0.6 + power * 0.25
    });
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
        duration: 0.24,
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
    spawnShockwave(state.tx, state.ty, power);

    if (typeof window.gsap !== 'undefined') {
      window.gsap.to(state, {
        charge: 0,
        duration: 0.28,
        ease: 'power2.out',
        overwrite: 'auto'
      });
    } else {
      state.charge = 0;
    }
  });

  window.triggerEnergyOrbImpact = function triggerEnergyOrbImpact(x, y) {
    const px = typeof x === 'number' ? x : state.tx;
    const py = typeof y === 'number' ? y : state.ty;
    state.hoverMix = 1;
    playDischargeSound(0.6);
    spawnShockwave(px, py, 0.65);
  };

  function render() {
    ctx.clearRect(0, 0, width, height);

    if (state.visible) {
      const dx = state.tx - state.x;
      const dy = state.ty - state.y;
      state.x += dx * 0.25;
      state.y += dy * 0.25;

      const spinBoost = 1 + state.charge * 2.2;
      state.angleCW += 0.022 * spinBoost;

      const speed = Math.hypot(dx, dy);
      if (speed > 0.6 || smokeTrail.length < 6) {
        smokeTrail.push({
          x: state.x + (Math.random() - 0.5) * 2.2,
          y: state.y + (Math.random() - 0.5) * 2.2,
          r: 4 + Math.min(4, speed * 0.12),
          alpha: 0.22 + state.hoverMix * 0.08
        });
        if (smokeTrail.length > 14) smokeTrail.shift();
      }

      for (let i = smokeTrail.length - 1; i >= 0; i--) {
        const pt = smokeTrail[i];
        pt.r += 0.25;
        pt.alpha *= 0.88;
        if (pt.alpha < 0.01) {
          smokeTrail.splice(i, 1);
          continue;
        }
        const smokeGrad = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, pt.r);
        smokeGrad.addColorStop(0, `rgba(220, 38, 38, ${pt.alpha})`);
        smokeGrad.addColorStop(0.55, `rgba(153, 15, 36, ${pt.alpha * 0.55})`);
        smokeGrad.addColorStop(1, 'rgba(8, 9, 11, 0)');
        ctx.fillStyle = smokeGrad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const outerR = 11.5 + state.hoverMix * 4 + state.charge * 4.5;

      ctx.save();
      ctx.translate(state.x, state.y);
      ctx.rotate(state.angleCW);
      ctx.strokeStyle = state.hoverMix > 0.5
        ? `rgba(255, 51, 71, ${0.65 + state.charge * 0.25})`
        : `rgba(153, 15, 36, ${0.75 + state.charge * 0.2})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const glowR = 6.5 + state.hoverMix * 3 + state.charge * 5;
      const coreGrad = ctx.createRadialGradient(state.tx, state.ty, 0.5, state.tx, state.ty, glowR);
      coreGrad.addColorStop(0, 'rgba(255, 102, 117, 0.95)');
      coreGrad.addColorStop(0.45, `rgba(220, 38, 38, ${0.68 + state.hoverMix * 0.22})`);
      coreGrad.addColorStop(1, 'rgba(255, 51, 71, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(state.tx, state.ty, glowR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = state.hoverMix > 0.5 ? '#FF6675' : '#DC2626';
      ctx.beginPath();
      ctx.arc(state.tx, state.ty, 2.2 + state.hoverMix * 0.6 + state.charge * 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += (sw.maxR - sw.r) * 0.19;
      sw.alpha *= 0.88;
      if (sw.alpha < 0.02) {
        shockwaves.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(255, 51, 71, ${sw.alpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
})();
