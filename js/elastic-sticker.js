(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouchDevice = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  if (prefersReducedMotion || isTouchDevice || typeof window.gsap === 'undefined') return;

  const gsap = window.gsap;
  let audioCtx = null;

  function playStickerSound(type) {
    if (window.DEV_AUDIO_MUTED === true) return;
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return;
    try {
      if (!audioCtx) audioCtx = new AudioContextCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      if (type === 'peel') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);
        gain.gain.setValueAtTime(0.015, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
        gain.gain.setValueAtTime(0.022, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.17);
      }
    } catch (_e) {}
  }

  function initElasticStickers() {
    const wraps = document.querySelectorAll('.project-thumb-wrap');

    wraps.forEach((wrap) => {
      const img = wrap.querySelector('.project-thumb');
      const sheen = wrap.querySelector('.project-thumb-sheen');
      const badge = wrap.querySelector('.project-thumb-badge');
      if (!img) return;

      const underShadow = document.createElement('div');
      underShadow.className = 'sticker-under-shadow';
      underShadow.setAttribute('aria-hidden', 'true');

      const body = document.createElement('div');
      body.className = 'sticker-body';

      const peelCorner = document.createElement('div');
      peelCorner.className = 'sticker-peel-corner';
      peelCorner.setAttribute('aria-hidden', 'true');

      wrap.insertBefore(underShadow, img);
      wrap.insertBefore(body, img);
      body.appendChild(img);
      if (sheen) body.appendChild(sheen);
      if (badge) body.appendChild(badge);
      body.appendChild(peelCorner);

      let isDragging = false;
      let startX = 0;
      let startY = 0;
      let hasPeeled = false;

      wrap.addEventListener('pointerenter', () => {
        if (isDragging) return;
        gsap.to(body, {
          rotateX: 2.5,
          rotateY: -2.5,
          duration: 0.28,
          ease: 'power2.out',
          overwrite: 'auto'
        });
      });

      wrap.addEventListener('pointerleave', () => {
        if (isDragging) return;
        gsap.to(body, {
          rotateX: 0,
          rotateY: 0,
          duration: 0.35,
          ease: 'power2.out',
          overwrite: 'auto'
        });
      });

      wrap.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        isDragging = true;
        hasPeeled = false;
        wrap.dataset.stickerDragged = 'false';
        startX = e.clientX;
        startY = e.clientY;
        wrap.setPointerCapture(e.pointerId);
      });

      wrap.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const dist = Math.hypot(dx, dy);

        if (dist > 6 && !hasPeeled) {
          hasPeeled = true;
          wrap.dataset.stickerDragged = 'true';
          wrap.classList.add('is-peeling');
          playStickerSound('peel');
        }

        if (!hasPeeled) return;

        const clampedX = Math.max(-42, Math.min(42, dx * 0.45));
        const clampedY = Math.max(-34, Math.min(34, dy * 0.45));
        const skewX = Math.max(-6, Math.min(6, dx * 0.08));
        const skewY = Math.max(-4, Math.min(4, dy * 0.06));
        const rot = Math.max(-4.5, Math.min(4.5, dx * 0.05));
        const scaleX = 1 + Math.min(0.04, Math.abs(dx) * 0.0005);
        const scaleY = 1 - Math.min(0.03, Math.abs(dy) * 0.0004);

        gsap.to(body, {
          x: clampedX,
          y: clampedY,
          skewX,
          skewY,
          rotation: rot,
          scaleX,
          scaleY,
          duration: 0.14,
          ease: 'power2.out',
          overwrite: 'auto'
        });

        const cornerSize = Math.min(42, 26 + dist * 0.16);
        peelCorner.style.borderWidth = `0 0 ${cornerSize}px ${cornerSize}px`;
      });

      const endDrag = (e) => {
        if (!isDragging) return;
        isDragging = false;
        try {
          if (wrap.hasPointerCapture(e.pointerId)) {
            wrap.releasePointerCapture(e.pointerId);
          }
        } catch (_err) {}

        wrap.classList.remove('is-peeling');
        peelCorner.style.borderWidth = '';

        if (hasPeeled) {
          playStickerSound('snap');
          gsap.to(body, {
            x: 0,
            y: 0,
            skewX: 0,
            skewY: 0,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            rotateX: 0,
            rotateY: 0,
            duration: 0.72,
            ease: 'elastic.out(1, 0.42)',
            overwrite: 'auto'
          });
          setTimeout(() => {
            wrap.dataset.stickerDragged = 'false';
          }, 80);
        }
      };

      wrap.addEventListener('pointerup', endDrag);
      wrap.addEventListener('pointercancel', endDrag);
    });
  }

  document.addEventListener('DOMContentLoaded', initElasticStickers);
})();
