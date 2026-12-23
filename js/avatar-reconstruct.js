(function () {
  'use strict';

  let hasRun = false;

  function createValueNoise2D(seed) {
    const perm = new Uint8Array(512);
    let s = seed >>> 0;
    for (let i = 0; i < 256; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      perm[i] = (s >>> 24) & 255;
      perm[i + 256] = perm[i];
    }

    const fade = (t) => t * t * (3 - 2 * t);
    const lerp = (a, b, t) => a + (b - a) * t;

    return function sample(x, y) {
      const xi = Math.floor(x) & 255;
      const yi = Math.floor(y) & 255;
      const xf = fade(x - Math.floor(x));
      const yf = fade(y - Math.floor(y));

      const aa = perm[perm[xi] + yi] / 255;
      const ab = perm[perm[xi] + yi + 1] / 255;
      const ba = perm[perm[xi + 1] + yi] / 255;
      const bb = perm[perm[xi + 1] + yi + 1] / 255;

      return lerp(lerp(aa, ba, xf), lerp(ab, bb, xf), yf);
    };
  }

  function fbm(noiseFn, x, y) {
    let value = 0;
    let amp = 0.55;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < 3; i++) {
      value += amp * noiseFn(x * freq, y * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.05;
    }
    return value / norm;
  }

  window.startAvatarReconstruction = function startAvatarReconstruction() {
    if (hasRun) return;
    hasRun = true;

    const img = document.getElementById('avatar-img');
    const canvas = document.getElementById('avatar-reconstruct-canvas');

    if (!img || !canvas) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      img.style.opacity = '1';
      canvas.style.display = 'none';
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      img.style.opacity = '1';
      return;
    }

    const beginSequence = () => {
      const rect = canvas.getBoundingClientRect();
      const size = Math.max(168, Math.round(rect.width || 264));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = size * dpr;
      canvas.height = size * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const sharpCanvas = document.createElement('canvas');
      sharpCanvas.width = size;
      sharpCanvas.height = size;
      const sharpCtx = sharpCanvas.getContext('2d');
      sharpCtx.imageSmoothingEnabled = true;
      sharpCtx.imageSmoothingQuality = 'high';

      const softCanvas = document.createElement('canvas');
      softCanvas.width = size;
      softCanvas.height = size;
      const softCtx = softCanvas.getContext('2d');
      softCtx.imageSmoothingEnabled = true;
      softCtx.imageSmoothingQuality = 'high';

      const natW = img.naturalWidth || size;
      const natH = img.naturalHeight || size;
      const imgRatio = natW / natH;
      let drawW = size;
      let drawH = size;
      let offsetX = 0;
      let offsetY = 0;

      if (imgRatio > 1) {
        drawH = size;
        drawW = size * imgRatio;
        offsetX = (size - drawW) / 2;
      } else {
        drawW = size;
        drawH = size / imgRatio;
        offsetY = (size - drawH) / 2;
      }

      sharpCtx.drawImage(img, offsetX, offsetY, drawW, drawH);

      if ('filter' in softCtx) {
        softCtx.filter = 'blur(2px) saturate(0.45) brightness(0.86)';
      }
      softCtx.drawImage(img, offsetX, offsetY, drawW, drawH);
      if ('filter' in softCtx) {
        softCtx.filter = 'none';
      }

      const maskSize = Math.min(size, 176);
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = maskSize;
      maskCanvas.height = maskSize;
      const maskCtx = maskCanvas.getContext('2d');

      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = maskSize;
      sampleCanvas.height = maskSize;
      const sampleCtx = sampleCanvas.getContext('2d');
      sampleCtx.drawImage(sharpCanvas, 0, 0, maskSize, maskSize);
      const srcPixels = sampleCtx.getImageData(0, 0, maskSize, maskSize).data;

      const totalPixels = maskSize * maskSize;
      const thresholds = new Float32Array(totalPixels);
      const noiseFn = createValueNoise2D(4219);
      const noiseScale = 5.5 / maskSize;

      for (let y = 0; y < maskSize; y++) {
        const yNorm = y / maskSize;
        for (let x = 0; x < maskSize; x++) {
          const idx = y * maskSize + x;
          const pIdx = idx * 4;
          const r = srcPixels[pIdx];
          const g = srcPixels[pIdx + 1];
          const b = srcPixels[pIdx + 2];
          const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const n = fbm(noiseFn, x * noiseScale, y * noiseScale);

          const rawThreshold = luma * 0.42 + n * 0.46 + yNorm * 0.12;
          thresholds[idx] = 0.14 + rawThreshold * 0.68;
        }
      }

      const maskImgData = maskCtx.createImageData(maskSize, maskSize);
      const maskBytes = maskImgData.data;
      for (let i = 0; i < totalPixels; i++) {
        const bIdx = i * 4;
        maskBytes[bIdx] = 255;
        maskBytes[bIdx + 1] = 255;
        maskBytes[bIdx + 2] = 255;
        maskBytes[bIdx + 3] = 0;
      }

      const compCanvas = document.createElement('canvas');
      compCanvas.width = size;
      compCanvas.height = size;
      const compCtx = compCanvas.getContext('2d');

      const isMobile = window.matchMedia('(max-width: 767px)').matches;
      const streamCount = isMobile ? 14 : 22;
      const streams = Array.from({ length: streamCount }, (_, i) => ({
        x: ((i + 0.3 + Math.random() * 0.4) / streamCount) * size,
        y: -Math.random() * size * 0.5,
        speed: 0.45 + Math.random() * 0.55,
        len: 4 + Math.floor(Math.random() * 5),
        alpha: 0.14 + Math.random() * 0.14,
        bits: Array.from({ length: 10 }, () => (Math.random() > 0.5 ? '1' : '0')),
        tick: Math.floor(Math.random() * 30)
      }));

      const TOTAL_DURATION = 3200;
      const startTime = performance.now();
      const smoothstep = (t) => t * t * (3 - 2 * t);

      const render = (now) => {
        const elapsed = now - startTime;
        const tSec = Math.min(3.2, elapsed / 1000);
        const progress = Math.min(1, elapsed / TOTAL_DURATION);

        ctx.clearRect(0, 0, size, size);

        ctx.fillStyle = '#090F10';
        ctx.fillRect(0, 0, size, size);

        const ambientTeal = ctx.createRadialGradient(
          size * 0.5, size * 0.45, size * 0.05,
          size * 0.5, size * 0.5, size * 0.55
        );
        ambientTeal.addColorStop(0, `rgba(0, 139, 149, ${0.09 * (1 - progress * 0.8)})`);
        ambientTeal.addColorStop(1, 'rgba(9, 15, 16, 0)');
        ctx.fillStyle = ambientTeal;
        ctx.fillRect(0, 0, size, size);

        let binaryGlobalAlpha = 1;
        if (tSec < 0.35) {
          binaryGlobalAlpha = smoothstep(tSec / 0.35);
        } else if (tSec > 2.2) {
          binaryGlobalAlpha = Math.max(0, 1 - smoothstep((tSec - 2.2) / 0.75));
        }

        if (binaryGlobalAlpha > 0.01) {
          ctx.font = `500 ${isMobile ? 8 : 9}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';

          for (let i = 0; i < streams.length; i++) {
            const st = streams[i];
            st.y += st.speed;
            st.tick += 1;
            if (st.tick % 18 === 0) {
              st.bits[st.tick % st.bits.length] = Math.random() > 0.5 ? '1' : '0';
            }
            if (st.y - st.len * 13 > size) {
              st.y = -12;
            }

            for (let k = 0; k < st.len; k++) {
              const cy = st.y - k * 13;
              if (cy < -10 || cy > size + 10) continue;
              const tailFade = 1 - k / st.len;
              const a = st.alpha * tailFade * binaryGlobalAlpha;
              ctx.fillStyle = k === 0
                ? `rgba(0, 194, 199, ${a * 1.35})`
                : `rgba(156, 174, 176, ${a * 0.75})`;
              ctx.fillText(st.bits[k % st.bits.length], st.x, cy);
            }
          }
        }

        if (tSec >= 0.45) {
          const maskT = Math.min(1, (tSec - 0.45) / 2.25);
          const fadeWidth = 0.2;

          for (let i = 0; i < totalPixels; i++) {
            const raw = (maskT - (thresholds[i] - 0.14)) / fadeWidth;
            let a = 0;
            if (raw >= 1) {
              a = 255;
            } else if (raw > 0) {
              a = Math.round(smoothstep(raw) * 255);
            }
            maskBytes[i * 4 + 3] = a;
          }

          maskCtx.putImageData(maskImgData, 0, 0);

          const colourRestore = smoothstep(Math.max(0, Math.min(1, (tSec - 1.35) / 1.15)));

          compCtx.clearRect(0, 0, size, size);
          compCtx.globalCompositeOperation = 'source-over';
          compCtx.imageSmoothingEnabled = true;
          compCtx.imageSmoothingQuality = 'high';
          compCtx.drawImage(maskCanvas, 0, 0, size, size);

          compCtx.globalCompositeOperation = 'source-in';
          if (colourRestore < 0.99) {
            compCtx.globalAlpha = 1 - colourRestore;
            compCtx.drawImage(softCanvas, 0, 0);
          }
          if (colourRestore > 0.01) {
            compCtx.globalAlpha = colourRestore;
            compCtx.drawImage(sharpCanvas, 0, 0);
          }
          compCtx.globalAlpha = 1;
          compCtx.globalCompositeOperation = 'source-over';

          ctx.drawImage(compCanvas, 0, 0);
        }

        if (tSec >= 0.45 && tSec <= 2.65) {
          const scanNorm = (tSec - 0.45) / 2.2;
          const scanY = scanNorm * size;
          const scanEnv = Math.sin(scanNorm * Math.PI);
          const grad = ctx.createLinearGradient(0, scanY - 8, 0, scanY + 8);
          grad.addColorStop(0, 'rgba(0, 194, 199, 0)');
          grad.addColorStop(0.5, `rgba(0, 194, 199, ${0.18 * scanEnv})`);
          grad.addColorStop(1, 'rgba(0, 194, 199, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, scanY - 8, size, 16);

          ctx.fillStyle = `rgba(0, 194, 199, ${0.38 * scanEnv})`;
          ctx.fillRect(0, scanY, size, 1);
        }

        if (tSec >= 2.55) {
          const handoff = smoothstep(Math.min(1, (tSec - 2.55) / 0.65));
          img.style.opacity = '1';
          canvas.style.opacity = String(1 - handoff);
        }

        if (elapsed < TOTAL_DURATION) {
          requestAnimationFrame(render);
        } else {
          img.style.opacity = '1';
          canvas.style.opacity = '0';
          canvas.style.display = 'none';
        }
      };

      requestAnimationFrame(render);
    };

    const preloadAndStart = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(beginSequence).catch(beginSequence);
      } else {
        beginSequence();
      }
    };

    if (img.complete && img.naturalWidth > 0) {
      preloadAndStart();
    } else {
      img.addEventListener('load', preloadAndStart, { once: true });
      img.addEventListener('error', () => {
        img.style.opacity = '1';
        canvas.style.display = 'none';
      }, { once: true });
    }
  };
})();
