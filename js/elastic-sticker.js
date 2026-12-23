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
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);
        gain.gain.setValueAtTime(0.016, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(135, now + 0.16);
        gain.gain.setValueAtTime(0.024, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.19);
      }
    } catch (_e) {}
  }

  function reflectPoint(px, py, x1, y1, x2, y2) {
    const ux = x2 - x1;
    const uy = y2 - y1;
    const lenSq = ux * ux + uy * uy;
    if (lenSq < 0.0001) return { x: px, y: py };
    const vx = px - x1;
    const vy = py - y1;
    const dot = (vx * ux + vy * uy) / lenSq;
    return {
      x: x1 + 2 * dot * ux - vx,
      y: y1 + 2 * dot * uy - vy
    };
  }

  function buildPeelGeometry(corner, a, b, w, h) {
    const clampedA = Math.max(0, Math.min(w * 0.9, a));
    const clampedB = Math.max(0, Math.min(h * 0.9, b));

    if (clampedA < 1 && clampedB < 1) {
      return {
        frontClip: 'none',
        flapClip: 'polygon(0 0, 0 0, 0 0)',
        flapOpacity: 0
      };
    }

    let cx = w;
    let cy = h;
    let p1x = w - clampedA;
    let p1y = h;
    let p2x = w;
    let p2y = h - clampedB;
    let frontPoly = '';

    if (corner === 'br') {
      cx = w;
      cy = h;
      p1x = w - clampedA;
      p1y = h;
      p2x = w;
      p2y = h - clampedB;
      frontPoly = `polygon(0px 0px, ${w}px 0px, ${p2x}px ${p2y}px, ${p1x}px ${p1y}px, 0px ${h}px)`;
    } else if (corner === 'bl') {
      cx = 0;
      cy = h;
      p1x = clampedA;
      p1y = h;
      p2x = 0;
      p2y = h - clampedB;
      frontPoly = `polygon(0px 0px, ${w}px 0px, ${w}px ${h}px, ${p1x}px ${p1y}px, ${p2x}px ${p2y}px)`;
    } else if (corner === 'tr') {
      cx = w;
      cy = 0;
      p1x = w - clampedA;
      p1y = 0;
      p2x = w;
      p2y = clampedB;
      frontPoly = `polygon(0px 0px, ${p1x}px ${p1y}px, ${p2x}px ${p2y}px, ${w}px ${h}px, 0px ${h}px)`;
    } else {
      cx = 0;
      cy = 0;
      p1x = clampedA;
      p1y = 0;
      p2x = 0;
      p2y = clampedB;
      frontPoly = `polygon(${p1x}px ${p1y}px, ${w}px 0px, ${w}px ${h}px, 0px ${h}px, ${p2x}px ${p2y}px)`;
    }

    const ref = reflectPoint(cx, cy, p1x, p1y, p2x, p2y);
    const flapPoly = `polygon(${p1x.toFixed(1)}px ${p1y.toFixed(1)}px, ${p2x.toFixed(1)}px ${p2y.toFixed(1)}px, ${ref.x.toFixed(1)}px ${ref.y.toFixed(1)}px)`;

    return {
      frontClip: frontPoly,
      flapClip: flapPoly,
      flapOpacity: Math.min(1, Math.max(clampedA, clampedB) / 14)
    };
  }

  function pickClosestCorner(relX, relY, w, h) {
    const corners = [
      { id: 'tl', x: 0, y: 0 },
      { id: 'tr', x: w, y: 0 },
      { id: 'bl', x: 0, y: h },
      { id: 'br', x: w, y: h }
    ];
    let best = corners[3];
    let bestDist = Infinity;
    for (let i = 0; i < corners.length; i++) {
      const d = Math.hypot(relX - corners[i].x, relY - corners[i].y);
      if (d < bestDist) {
        bestDist = d;
        best = corners[i];
      }
    }
    return { id: best.id, dist: bestDist };
  }

  function initElasticStickers() {
    const wraps = document.querySelectorAll('.project-thumb-wrap');

    wraps.forEach((wrap) => {
      const img = wrap.querySelector('.project-thumb');
      const sheen = wrap.querySelector('.project-thumb-sheen');
      const badge = wrap.querySelector('.project-thumb-badge');
      if (!img) return;

      wrap.classList.add('sticker-mounted');

      const backing = document.createElement('div');
      backing.className = 'sticker-backing';
      backing.setAttribute('aria-hidden', 'true');

      const liftShadow = document.createElement('div');
      liftShadow.className = 'sticker-lift-shadow';
      liftShadow.setAttribute('aria-hidden', 'true');

      const body = document.createElement('div');
      body.className = 'sticker-body';

      const front = document.createElement('div');
      front.className = 'sticker-front';

      const flap = document.createElement('div');
      flap.className = 'sticker-flap';
      flap.setAttribute('aria-hidden', 'true');

      const flapImg = document.createElement('img');
      flapImg.src = img.getAttribute('src') || '';
      flapImg.alt = '';
      flapImg.className = 'sticker-flap-img';
      flapImg.draggable = false;

      const flapGloss = document.createElement('div');
      flapGloss.className = 'sticker-flap-gloss';

      flap.appendChild(flapImg);
      flap.appendChild(flapGloss);

      wrap.insertBefore(backing, img);
      wrap.insertBefore(liftShadow, img);
      wrap.insertBefore(body, img);

      front.appendChild(img);
      if (sheen) front.appendChild(sheen);
      if (badge) front.appendChild(badge);
      body.appendChild(front);
      body.appendChild(flap);

      img.draggable = false;

      const state = {
        a: 0,
        b: 0,
        tx: 0,
        ty: 0,
        skewX: 0,
        skewY: 0,
        rot: 0,
        rx: 0,
        ry: 0,
        shadowOpacity: 0,
        corner: 'br'
      };

      let isDragging = false;
      let hasPeeled = false;
      let startX = 0;
      let startY = 0;
      let dragCorner = 'br';
      let activeTween = null;

      function applyRender() {
        const w = wrap.clientWidth || 320;
        const h = wrap.clientHeight || 192;
        const geom = buildPeelGeometry(state.corner, state.a, state.b, w, h);

        front.style.clipPath = geom.frontClip;
        front.style.webkitClipPath = geom.frontClip;

        flap.style.clipPath = geom.flapClip;
        flap.style.webkitClipPath = geom.flapClip;
        flap.style.opacity = String(geom.flapOpacity);

        if (state.corner === 'br' || state.corner === 'tl') {
          flapImg.style.transform = 'scale(-1, -1)';
        } else {
          flapImg.style.transform = 'scale(-1, 1)';
        }

        liftShadow.style.opacity = String(state.shadowOpacity);
        liftShadow.style.transform = `translate3d(${(state.tx * 0.35).toFixed(1)}px, ${(state.ty * 0.35 + 6).toFixed(1)}px, 0)`;

        gsap.set(body, {
          x: state.tx,
          y: state.ty,
          skewX: state.skewX,
          skewY: state.skewY,
          rotation: state.rot,
          rotateX: state.rx,
          rotateY: state.ry,
          transformPerspective: 900
        });
      }

      function tweenTo(targets, duration, ease, onComplete) {
        if (activeTween) activeTween.kill();
        activeTween = gsap.to(state, {
          ...targets,
          duration,
          ease,
          onUpdate: applyRender,
          onComplete
        });
      }

      wrap.addEventListener('pointermove', (e) => {
        const rect = wrap.getBoundingClientRect();
        const w = rect.width || 320;
        const h = rect.height || 192;

        if (!isDragging) {
          const relX = e.clientX - rect.left;
          const relY = e.clientY - rect.top;
          const nearest = pickClosestCorner(relX, relY, w, h);
          const proximity = Math.max(0, 1 - nearest.dist / 150);
          const basePeel = 22 + proximity * 42;

          state.corner = nearest.id;
          tweenTo(
            {
              a: basePeel,
              b: basePeel * 0.92,
              tx: 0,
              ty: -2 * proximity,
              skewX: 0,
              skewY: 0,
              rot: 0,
              rx: (nearest.id.startsWith('b') ? 1 : -1) * (1.8 + proximity * 2.5),
              ry: (nearest.id.endsWith('r') ? -1 : 1) * (1.8 + proximity * 2.5),
              shadowOpacity: 0.35 + proximity * 0.35
            },
            0.22,
            'power2.out'
          );
          return;
        }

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

        state.corner = dragCorner;
        const sx = dragCorner.endsWith('r') ? -1 : 1;
        const sy = dragCorner.startsWith('b') ? -1 : 1;
        const inwardX = Math.max(0, dx * sx);
        const inwardY = Math.max(0, dy * sy);

        const targetA = Math.min(w * 0.82, 46 + inwardX * 0.95 + dist * 0.42);
        const targetB = Math.min(h * 0.82, 42 + inwardY * 0.95 + dist * 0.38);

        const clampedTx = Math.max(-52, Math.min(52, dx * 0.34));
        const clampedTy = Math.max(-44, Math.min(44, dy * 0.34));

        tweenTo(
          {
            a: targetA,
            b: targetB,
            tx: clampedTx,
            ty: clampedTy,
            skewX: Math.max(-8, Math.min(8, dx * 0.065)),
            skewY: Math.max(-6, Math.min(6, dy * 0.055)),
            rot: Math.max(-5, Math.min(5, dx * 0.04)),
            rx: Math.max(-8, Math.min(8, -dy * 0.06)),
            ry: Math.max(-8, Math.min(8, dx * 0.06)),
            shadowOpacity: 0.92
          },
          0.12,
          'power2.out'
        );
      });

      wrap.addEventListener('pointerleave', () => {
        if (isDragging) return;
        tweenTo(
          {
            a: 0,
            b: 0,
            tx: 0,
            ty: 0,
            skewX: 0,
            skewY: 0,
            rot: 0,
            rx: 0,
            ry: 0,
            shadowOpacity: 0
          },
          0.45,
          'power3.out'
        );
      });

      wrap.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const rect = wrap.getBoundingClientRect();
        const nearest = pickClosestCorner(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
        dragCorner = nearest.id;
        state.corner = dragCorner;
        isDragging = true;
        hasPeeled = false;
        wrap.dataset.stickerDragged = 'false';
        startX = e.clientX;
        startY = e.clientY;
        wrap.setPointerCapture(e.pointerId);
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

        if (hasPeeled) {
          playStickerSound('snap');
          tweenTo(
            {
              a: 0,
              b: 0,
              tx: 0,
              ty: 0,
              skewX: 0,
              skewY: 0,
              rot: 0,
              rx: 0,
              ry: 0,
              shadowOpacity: 0
            },
            0.82,
            'elastic.out(1.05, 0.38)',
            () => {
              wrap.dataset.stickerDragged = 'false';
            }
          );
          setTimeout(() => {
            wrap.dataset.stickerDragged = 'false';
          }, 120);
        }
      };

      wrap.addEventListener('pointerup', endDrag);
      wrap.addEventListener('pointercancel', endDrag);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initElasticStickers);
  } else {
    initElasticStickers();
  }
})();
