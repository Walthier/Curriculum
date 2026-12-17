/**
 * <KM/> | Portfolio — Controlador de Navegación, Splash y Fondo Interactivo
 * Optimizado para rendimiento fluido (60 FPS sin lag):
 *  - Animaciones en JS gestionadas con requestAnimationFrame (sin loops duplicados)
 *  - Solo propiedades GPU (transform y opacity) en splash y UI
 *  - IntersectionObserver para nav activa y pausa de animaciones fuera de pantalla
 *  - Pausa automática cuando la pestaña está inactiva y soporte prefers-reduced-motion
 *  - Canvas 2D liviano sin shadowBlur, con geometría cacheada (Path2D) y menos partículas
 */

(function () {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const currentYearEl = document.getElementById('current-year');
  if (currentYearEl) {
    currentYearEl.textContent = String(new Date().getFullYear());
  }

  // Estado compartido para coordinar splash y canvas
  let splashActive = false;
  let onSplashFinished = null;

  // =========================================================================
  // 0. PANTALLA DE ENTRADA PERSONALIZADA (SOLO TRANSFORM / OPACITY + rAF)
  // =========================================================================
  const introSplash = document.getElementById('intro-splash');
  const navWrapper = document.getElementById('navbar-wrapper');
  const heroCard = document.querySelector('.hero-card');
  const progressTrack = document.querySelector('.intro-progress-track');
  const progressFill = document.getElementById('intro-progress-fill');
  const progressHead = document.querySelector('.intro-progress-glow-head');
  const statusPct = document.getElementById('intro-status-pct');

  function revealMainUI(animateHero) {
    if (navWrapper) {
      navWrapper.classList.remove('navbar-hidden');
    }
    if (animateHero && heroCard) {
      heroCard.classList.add('hero-spotlight');
    }
  }

  if (introSplash) {
    splashActive = true;
    document.body.classList.add('splash-active');

    const duration = 1700; // 1.7 segundos
    const holdAfterFull = 100;
    const startTime = performance.now();
    // Medimos el ancho de la pista una sola vez antes del loop para evitar layout thrashing
    const trackWidth = progressTrack && progressTrack.clientWidth > 0 ? progressTrack.clientWidth : 280;
    let lastPct = -1;
    let closed = false;
    let splashRafId = null;

    function applyProgress(ratio) {
      const clamped = Math.max(0, Math.min(1, ratio));
      if (progressFill) {
        progressFill.style.transform = `scaleX(${clamped})`;
      }
      if (progressHead) {
        const headX = clamped * trackWidth - 7;
        progressHead.style.transform = `translate3d(${headX}px, -50%, 0)`;
      }
      const pct = Math.round(clamped * 100);
      if (pct !== lastPct) {
        lastPct = pct;
        if (statusPct) statusPct.textContent = `${pct}%`;
      }
    }

    function closeSplash() {
      if (closed) return;
      closed = true;
      if (splashRafId !== null) {
        cancelAnimationFrame(splashRafId);
        splashRafId = null;
      }

      applyProgress(1);
      introSplash.classList.add('splash-closing');
      document.body.classList.remove('splash-active');
      splashActive = false;

      if (heroCard && !prefersReducedMotion.matches) {
        heroCard.classList.add('hero-spotlight');
      }

      if (typeof onSplashFinished === 'function') {
        onSplashFinished();
      }

      const closeStart = performance.now();
      let navShown = false;

      function finishTransition(now) {
        const elapsed = now - closeStart;
        if (!navShown && elapsed >= 220) {
          navShown = true;
          if (navWrapper) navWrapper.classList.remove('navbar-hidden');
        }
        if (elapsed < 450) {
          requestAnimationFrame(finishTransition);
        } else {
          introSplash.style.display = 'none';
          introSplash.style.willChange = 'auto';
        }
      }
      requestAnimationFrame(finishTransition);
    }

    function stepSplash(now) {
      if (closed) return;
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / duration);
      applyProgress(ratio);

      if (elapsed < duration + holdAfterFull) {
        splashRafId = requestAnimationFrame(stepSplash);
      } else {
        closeSplash();
      }
    }

    splashRafId = requestAnimationFrame(stepSplash);

    // Permite saltar la animación tocando o haciendo clic
    introSplash.addEventListener('click', closeSplash, { once: true });
    introSplash.addEventListener('touchstart', closeSplash, { passive: true, once: true });
  } else {
    revealMainUI(false);
  }

  // =========================================================================
  // 1. NAVBAR FIJO, MENÚ MÓVIL Y NAVEGACIÓN ACTIVA CON INTERSECTION OBSERVER
  // =========================================================================
  const menuBtn = document.getElementById('mobile-toggle');
  const navLinksContainer = document.getElementById('nav-links');
  const navLinks = document.querySelectorAll('.nav-item');
  const sections = document.querySelectorAll('section[id]');

  function closeMenu() {
    if (navLinksContainer && navLinksContainer.classList.contains('open')) {
      navLinksContainer.classList.remove('open');
      if (menuBtn) {
        menuBtn.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      }
    }
  }

  if (menuBtn && navLinksContainer) {
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = navLinksContainer.classList.toggle('open');
      menuBtn.classList.toggle('open', isOpen);
      menuBtn.setAttribute('aria-expanded', String(isOpen));
    });

    document.addEventListener('click', (e) => {
      if (
        navLinksContainer.classList.contains('open') &&
        !navLinksContainer.contains(e.target) &&
        !menuBtn.contains(e.target)
      ) {
        closeMenu();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeMenu();
      }
    });
  }

  // Scroll suave compensando la altura de la navbar fija
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const targetId = link.getAttribute('href');
      if (!targetId || targetId.length <= 1) return;
      const targetSection = document.querySelector(targetId);
      if (!targetSection) return;

      e.preventDefault();
      closeMenu();

      const navOffset = 96;
      const topPos = targetSection.getBoundingClientRect().top + window.scrollY - navOffset;
      window.scrollTo({
        top: Math.max(0, topPos),
        behavior: prefersReducedMotion.matches ? 'auto' : 'smooth',
      });
    });
  });

  // Resaltar sección activa con IntersectionObserver (sin reflows en cada evento scroll)
  function setActiveNav(id) {
    navLinks.forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
    });
  }

  if ('IntersectionObserver' in window && sections.length > 0) {
    const visibleRatios = new Map();
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          visibleRatios.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        });

        let bestId = null;
        let bestRatio = 0;
        visibleRatios.forEach((ratio, id) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = id;
          }
        });

        if (bestId) {
          setActiveNav(bestId);
        }
      },
      {
        rootMargin: '-18% 0px -45% 0px',
        threshold: [0, 0.15, 0.35, 0.6],
      }
    );

    sections.forEach((sec) => sectionObserver.observe(sec));
  }

  // Pausar animaciones CSS decorativas cuando el elemento sale de pantalla
  const observedAnims = document.querySelectorAll('.anim-when-visible');
  if ('IntersectionObserver' in window && observedAnims.length > 0) {
    const animObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle('in-view', entry.isIntersecting);
        });
      },
      { threshold: 0.05 }
    );
    observedAnims.forEach((el) => animObserver.observe(el));
  } else {
    observedAnims.forEach((el) => el.classList.add('in-view'));
  }

  // =========================================================================
  // 1.1 BOTÓN DE COPIAR CORREO AL PORTAPAPELES
  // =========================================================================
  const copyButtons = document.querySelectorAll('.btn-copy');
  copyButtons.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const textToCopy = btn.getAttribute('data-copy');
      if (!textToCopy || btn.classList.contains('copied')) return;

      try {
        await navigator.clipboard.writeText(textToCopy);
        const originalHtml = btn.innerHTML;
        btn.classList.add('copied');
        btn.innerHTML = `
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <span class="copy-label">¡Copiado!</span>
        `;

        window.setTimeout(() => {
          btn.classList.remove('copied');
          btn.innerHTML = originalHtml;
        }, 2000);
      } catch (err) {
        console.error('Error al copiar al portapapeles:', err);
      }
    });
  });

  // =========================================================================
  // 2. FONDO ANIMADO CANVAS 2D (LIVIANO, SIN SHADOWBLUR Y SIN LOOPS DUPLICADOS)
  // =========================================================================
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);
  let isMobile = width < 768;
  let isCalmMode = prefersReducedMotion.matches;
  let canvasInView = true;

  const pointer = {
    x: width / 2,
    y: height / 2,
    targetX: width / 2,
    targetY: height / 2,
    active: false,
  };

  const PALETTE = {
    orange: '#FFA500',
    red: '#780606',
    redBright: '#b01010',
    vintageCream: 'rgba(225, 205, 175, 0.24)',
    orangeCircuit: 'rgba(255, 165, 0, 0.22)',
    redCircuit: 'rgba(176, 16, 16, 0.26)',
    orangeNode: 'rgba(255, 165, 0, 0.65)',
    redNode: '#a80c0c',
  };

  let rubberEyes = [];
  let cyberCircuits = [];
  let vintageGears = [];
  let rubberHoseTubes = [];
  let burstSparks = [];
  let filmDust = [];

  // Pre-renderiza cada engranaje en un canvas offscreen (un solo drawImage por frame)
  function buildGearSprite(r, teeth, color, lineWidth) {
    const pad = 4;
    const size = Math.ceil((r + pad) * 2);
    const half = size * 0.5;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (!octx) return { canvas: off, half };

    octx.translate(half, half);
    const outerR = r;
    const innerR = r * 0.82;
    const steps = teeth * 2;
    octx.beginPath();
    for (let i = 0; i < steps; i++) {
      const radius = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / teeth;
      const gx = Math.cos(angle) * radius;
      const gy = Math.sin(angle) * radius;
      if (i === 0) octx.moveTo(gx, gy);
      else octx.lineTo(gx, gy);
    }
    octx.closePath();
    octx.fillStyle = 'rgba(10, 8, 12, 0.72)';
    octx.strokeStyle = color;
    octx.lineWidth = lineWidth;
    octx.fill();
    octx.stroke();

    octx.beginPath();
    octx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    octx.strokeStyle = 'rgba(255, 165, 0, 0.25)';
    octx.stroke();

    return { canvas: off, half };
  }

  function initScene() {
    isMobile = width < 768;
    isCalmMode = prefersReducedMotion.matches;

    // 1. Ojos estilo años 30 (2 en móvil, 4 simétricos en los márgenes en escritorio)
    const eyePositions = isMobile
      ? [
          { xRatio: 0.08, yRatio: 0.35, radius: 18, phase: 0 },
          { xRatio: 0.92, yRatio: 0.65, radius: 18, phase: Math.PI },
        ]
      : [
          { xRatio: 0.055, yRatio: 0.28, radius: 28, phase: 0 },
          { xRatio: 0.945, yRatio: 0.28, radius: 28, phase: Math.PI },
          { xRatio: 0.055, yRatio: 0.76, radius: 28, phase: 2.2 },
          { xRatio: 0.945, yRatio: 0.76, radius: 28, phase: 5.0 },
        ];

    rubberEyes = eyePositions.map((pos, idx) => ({
      baseX: pos.xRatio * width,
      baseY: pos.yRatio * height,
      r: pos.radius,
      phase: pos.phase,
      isOrange: idx % 2 === 0,
    }));

    // 2. Engranajes retro-cyberpunk con sprite offscreen cacheado
    const gearLine = isMobile ? 1.8 : 2.2;
    const gearSpecs = isMobile
      ? [
          { x: width * 0.05, y: height * 0.14, r: 38, teeth: 10, speed: 0.2, color: PALETTE.red },
          { x: width * 0.95, y: height * 0.88, r: 42, teeth: 10, speed: -0.17, color: 'rgba(255,165,0,0.26)' },
        ]
      : [
          { x: width * 0.04, y: height * 0.14, r: 70, teeth: 12, speed: 0.2, color: PALETTE.red },
          { x: width * 0.96, y: height * 0.14, r: 70, teeth: 12, speed: -0.2, color: PALETTE.red },
          { x: width * 0.04, y: height * 0.9, r: 76, teeth: 14, speed: -0.17, color: 'rgba(255,165,0,0.24)' },
          { x: width * 0.96, y: height * 0.9, r: 76, teeth: 14, speed: 0.17, color: 'rgba(255,165,0,0.24)' },
        ];

    vintageGears = gearSpecs.map((g) => ({
      x: g.x,
      y: g.y,
      speed: g.speed,
      sprite: buildGearSprite(g.r, g.teeth, g.color, gearLine),
    }));

    // 3. Nodos de circuitos (velocidades en px/segundo independientes de los FPS)
    const nodeCount = isMobile ? 6 : isCalmMode ? 10 : 14;
    const baseSpeed = isMobile ? 18 : 26;
    cyberCircuits = [];
    for (let i = 0; i < nodeCount; i++) {
      cyberCircuits.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * baseSpeed,
        vy: (Math.random() - 0.5) * baseSpeed,
        size: Math.random() * 1.5 + 1.8,
        isOrange: i % 2 === 0,
      });
    }

    // 4. Cables ondulados en los laterales
    rubberHoseTubes = [
      { side: -1, xBase: isMobile ? 10 : 38, freq: 0.011, amp: isMobile ? 6 : 16 },
      { side: 1, xBase: width - (isMobile ? 10 : 38), freq: 0.011, amp: isMobile ? 6 : 16 },
    ];

    // 5. Partículas de polvo livianas (color precalculado para evitar strings por frame)
    const dustCount = isMobile ? 6 : isCalmMode ? 8 : 12;
    filmDust = [];
    for (let i = 0; i < dustCount; i++) {
      const alpha = Math.random() * 0.3 + 0.18;
      filmDust.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.6 + 1,
        vy: -(Math.random() * 16 + 8), // px/segundo
        starColor: `rgba(255, 165, 0, ${(alpha * 0.85).toFixed(2)})`,
        isStar: !isMobile && i % 3 === 0,
      });
    }
  }

  function spawnBurst(x, y) {
    if (isCalmMode || splashActive) return;
    const sparkCount = isMobile ? 4 : 8;
    const maxSparks = 16;
    for (let i = 0; i < sparkCount; i++) {
      if (burstSparks.length >= maxSparks) break;
      const angle = (Math.PI * 2 * i) / sparkCount;
      const speed = Math.random() * 120 + 60; // px/segundo
      burstSparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        isOrange: i % 2 === 0,
      });
    }
  }

  // Ojo estilo años 30 sin shadowBlur ni Math.hypot
  function drawRubberHoseEye(eye, time) {
    const bounceY = Math.sin(time * 2.8 + eye.phase) * (isMobile ? 5 : 9);
    const squash = 1 + Math.sin(time * 5.6 + eye.phase) * 0.04;

    const dxMouse = pointer.x - eye.baseX;
    const dyMouse = pointer.y - (eye.baseY + bounceY);
    const dist = Math.sqrt(dxMouse * dxMouse + dyMouse * dyMouse) || 1;
    const pull = dist < 240 ? dist / 240 : 1;

    const cx = eye.baseX + (dxMouse / dist) * pull * 10;
    const cy = eye.baseY + bounceY + (dyMouse / dist) * pull * 10;

    // Cable que une el ojo al borde
    const anchorX = eye.baseX < width * 0.5 ? 0 : width;
    const anchorY = eye.baseY + 26;
    const ctrlX = (anchorX + cx) * 0.5;
    const ctrlY = anchorY + Math.sin(time * 3.0 + eye.phase) * 18;

    ctx.beginPath();
    ctx.moveTo(anchorX, anchorY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, cx, cy);
    ctx.lineWidth = isMobile ? 4 : 6;
    ctx.strokeStyle = '#09090d';
    ctx.stroke();

    ctx.lineWidth = isMobile ? 1.8 : 2.5;
    ctx.strokeStyle = eye.isOrange ? 'rgba(255, 165, 0, 0.55)' : 'rgba(176, 16, 16, 0.7)';
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(squash, 2 - squash);

    ctx.beginPath();
    ctx.arc(0, 0, eye.r, 0, Math.PI * 2);
    ctx.fillStyle = '#0e0b0e';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = eye.isOrange ? 'rgba(255, 165, 0, 0.7)' : '#960a0a';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, eye.r * 0.75, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28, 18, 16, 0.92)';
    ctx.fill();

    const lookAngle = Math.atan2(dyMouse, dxMouse);
    const pupilOffset = eye.r * 0.24;
    const px = Math.cos(lookAngle) * pupilOffset;
    const py = Math.sin(lookAngle) * pupilOffset;
    const pupilRadius = eye.r * 0.42;

    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, pupilRadius, lookAngle + 0.38, lookAngle + Math.PI * 2 - 0.38);
    ctx.closePath();
    ctx.fillStyle = eye.isOrange ? PALETTE.orange : '#cc1414';
    ctx.fill();

    ctx.restore();
  }

  // Engranaje dibujado con un solo drawImage desde sprite pre-renderizado
  function drawGear(gear, time) {
    ctx.save();
    ctx.translate(gear.x, gear.y);
    ctx.rotate(time * gear.speed);
    ctx.drawImage(gear.sprite.canvas, -gear.sprite.half, -gear.sprite.half);
    ctx.restore();
  }

  // Cables laterales simplificados
  function drawRubberHoseCables(time) {
    const stepY = isMobile ? 48 : 32;
    const dotInterval = isMobile ? 280 : 200;

    for (let t = 0; t < rubberHoseTubes.length; t++) {
      const tube = rubberHoseTubes[t];
      ctx.beginPath();
      for (let y = 0; y <= height; y += stepY) {
        const distY = Math.abs(y - pointer.y);
        const mouseWave = distY < 200 ? (1 - distY / 200) * 14 * -tube.side : 0;
        const x = tube.xBase + Math.sin(y * tube.freq + time * 2.0) * tube.amp + mouseWave;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      ctx.lineWidth = isMobile ? 5 : 7;
      ctx.strokeStyle = '#0b090d';
      ctx.stroke();

      ctx.lineWidth = isMobile ? 1.6 : 2.2;
      ctx.strokeStyle = tube.side === -1 ? 'rgba(255, 165, 0, 0.38)' : 'rgba(176, 16, 16, 0.55)';
      ctx.stroke();

      for (let y = 100; y < height; y += dotInterval) {
        const distY = Math.abs(y - pointer.y);
        const mouseWave = distY < 200 ? (1 - distY / 200) * 14 * -tube.side : 0;
        const x = tube.xBase + Math.sin(y * tube.freq + time * 2.0) * tube.amp + mouseWave;
        ctx.beginPath();
        ctx.arc(x, y, isMobile ? 3.5 : 5, 0, Math.PI * 2);
        ctx.fillStyle = '#120d10';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = PALETTE.redBright;
        ctx.stroke();
      }
    }
  }

  // Trazos PCB sin crear objetos Path2D por frame (cero presión de garbage collector)
  function drawCyberpunkCircuits(dt) {
    const maxDist = isMobile ? 130 : 170;
    const maxDistSq = maxDist * maxDist;
    const mouseDistSqMax = (isMobile ? 140 : 185) ** 2;
    const len = cyberCircuits.length;

    for (let i = 0; i < len; i++) {
      const n = cyberCircuits[i];
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      if (n.x < 0) n.x = width;
      else if (n.x > width) n.x = 0;
      if (n.y < 0) n.y = height;
      else if (n.y > height) n.y = 0;
    }

    ctx.lineWidth = isMobile ? 1 : 1.2;

    // 1) Trazos naranjas
    ctx.beginPath();
    for (let i = 0; i < len; i++) {
      const n = cyberCircuits[i];
      if (n.isOrange) {
        for (let j = i + 1; j < len; j++) {
          const m = cyberCircuits[j];
          const dx = m.x - n.x;
          const dy = m.y - n.y;
          if (dx * dx + dy * dy < maxDistSq) {
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, n.y);
            ctx.lineTo(m.x, m.y);
          }
        }
      }
      if (pointer.active) {
        const dxM = pointer.x - n.x;
        const dyM = pointer.y - n.y;
        if (dxM * dxM + dyM * dyM < mouseDistSqMax) {
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(pointer.x, n.y);
          ctx.lineTo(pointer.x, pointer.y);
        }
      }
    }
    ctx.strokeStyle = PALETTE.orangeCircuit;
    ctx.stroke();

    // 2) Trazos rojos
    ctx.beginPath();
    for (let i = 0; i < len; i++) {
      const n = cyberCircuits[i];
      if (n.isOrange) continue;
      for (let j = i + 1; j < len; j++) {
        const m = cyberCircuits[j];
        const dx = m.x - n.x;
        const dy = m.y - n.y;
        if (dx * dx + dy * dy < maxDistSq) {
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(m.x, n.y);
          ctx.lineTo(m.x, m.y);
        }
      }
    }
    ctx.strokeStyle = PALETTE.redCircuit;
    ctx.stroke();

    // 3) Nodos naranjas agrupados
    ctx.beginPath();
    for (let i = 0; i < len; i++) {
      const n = cyberCircuits[i];
      if (!n.isOrange) continue;
      ctx.moveTo(n.x + n.size, n.y);
      ctx.arc(n.x, n.y, n.size, 0, Math.PI * 2);
    }
    ctx.fillStyle = PALETTE.orangeNode;
    ctx.fill();

    // 4) Nodos rojos agrupados
    ctx.beginPath();
    for (let i = 0; i < len; i++) {
      const n = cyberCircuits[i];
      if (n.isOrange) continue;
      ctx.moveTo(n.x + n.size, n.y);
      ctx.arc(n.x, n.y, n.size, 0, Math.PI * 2);
    }
    ctx.fillStyle = PALETTE.redNode;
    ctx.fill();
  }

  // Polvo agrupado en un solo fill() y chispas livianas
  function drawVintageFilmAndSparks(time, dt) {
    ctx.beginPath();
    for (let i = 0; i < filmDust.length; i++) {
      const d = filmDust[i];
      d.y += d.vy * dt;
      if (d.y < -10) {
        d.y = height + 10;
        d.x = Math.random() * width;
      }
      if (!d.isStar) {
        ctx.moveTo(d.x + d.r, d.y);
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      }
    }
    ctx.fillStyle = PALETTE.vintageCream;
    ctx.fill();

    for (let i = 0; i < filmDust.length; i++) {
      const d = filmDust[i];
      if (!d.isStar) continue;
      const twinkle = (Math.sin(time * 3.2 + d.x) + 1) * 0.5;
      const r = (d.r + 3) * (0.65 + twinkle * 0.45);
      const inner = r * 0.35;
      ctx.fillStyle = d.starColor;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y - r);
      ctx.lineTo(d.x + inner, d.y - inner);
      ctx.lineTo(d.x + r, d.y);
      ctx.lineTo(d.x + inner, d.y + inner);
      ctx.lineTo(d.x, d.y + r);
      ctx.lineTo(d.x - inner, d.y + inner);
      ctx.lineTo(d.x - r, d.y);
      ctx.lineTo(d.x - inner, d.y - inner);
      ctx.closePath();
      ctx.fill();
    }

    if (burstSparks.length > 0) {
      const decay = isMobile ? 2.4 : 1.9;
      for (let i = burstSparks.length - 1; i >= 0; i--) {
        const s = burstSparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= decay * dt;
        if (s.life <= 0) {
          burstSparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = s.life;
        ctx.fillStyle = s.isOrange ? PALETTE.orange : '#b81414';
        ctx.beginPath();
        ctx.arc(s.x, s.y, (isMobile ? 2.2 : 2.8) * s.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function renderFrame(time, dt) {
    ctx.clearRect(0, 0, width, height);
    drawCyberpunkCircuits(dt);
    for (let i = 0; i < vintageGears.length; i++) {
      drawGear(vintageGears[i], time);
    }
    drawRubberHoseCables(time);
    for (let i = 0; i < rubberEyes.length; i++) {
      drawRubberHoseEye(rubberEyes[i], time);
    }
    drawVintageFilmAndSparks(time, dt);
  }

  initScene();

  let simTime = 0;
  let lastFrameTime = performance.now();
  let rafId = null;

  function shouldAnimate() {
    return !document.hidden && !splashActive && canvasInView;
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function startLoop() {
    if (rafId !== null || !shouldAnimate()) return;
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(animate);
  }

  function animate(now) {
    rafId = null;
    if (!shouldAnimate()) return;

    // 30 FPS en móvil o modo suave (divisor exacto 2:1 de 60Hz, cero tirones), 60 FPS nativo en PC
    const limit30 = isMobile || isCalmMode;
    const deltaMs = now - lastFrameTime;
    if (limit30 && deltaMs < 32) {
      rafId = requestAnimationFrame(animate);
      return;
    }

    lastFrameTime = now;
    const rawDt = Math.min(0.05, Math.max(0.001, deltaMs * 0.001));
    const dt = isCalmMode ? rawDt * 0.72 : rawDt;
    simTime += dt;

    if (!pointer.active) {
      pointer.targetX = width * 0.5 + Math.cos(simTime * 0.75) * (width * 0.25);
      pointer.targetY = height * 0.5 + Math.sin(simTime * 1.0) * (height * 0.2);
    }

    const follow = 1 - Math.exp(-5 * rawDt);
    pointer.x += (pointer.targetX - pointer.x) * follow;
    pointer.y += (pointer.targetY - pointer.y) * follow;

    renderFrame(simTime, dt);
    rafId = requestAnimationFrame(animate);
  }

  // Arrancar el canvas recién cuando termina el splash para no competir por GPU
  onSplashFinished = startLoop;

  // Pausar si el canvas sale del viewport
  if ('IntersectionObserver' in window) {
    const canvasObserver = new IntersectionObserver(
      (entries) => {
        canvasInView = entries.some((e) => e.isIntersecting);
        if (canvasInView) startLoop();
        else stopLoop();
      },
      { threshold: 0.01 }
    );
    canvasObserver.observe(canvas);
  }

  // Pausar completamente cuando la pestaña está inactiva (sin saltos al volver)
  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('tab-hidden', document.hidden);
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
    }
  });

  // Ajustar modo suave en vivo si cambia prefers-reduced-motion
  prefersReducedMotion.addEventListener('change', () => {
    initScene();
    startLoop();
  });

  // Resize con debounce liviano
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const newWidth = window.innerWidth;
      const newHeight = window.innerHeight;
      if (Math.abs(newWidth - width) > 10 || Math.abs(newHeight - height) > 80) {
        width = canvas.width = newWidth;
        height = canvas.height = newHeight;
        initScene();
        renderFrame(simTime, 0);
      }
    }, 180);
  });

  window.addEventListener(
    'mousemove',
    (e) => {
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.active = true;
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches && e.touches.length > 0) {
        pointer.targetX = e.touches[0].clientX;
        pointer.targetY = e.touches[0].clientY;
        pointer.active = true;
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches && e.touches.length > 0) {
        pointer.targetX = e.touches[0].clientX;
        pointer.targetY = e.touches[0].clientY;
        pointer.active = true;
        spawnBurst(pointer.targetX, pointer.targetY);
      }
    },
    { passive: true }
  );

  window.addEventListener('click', (e) => {
    spawnBurst(e.clientX, e.clientY);
  });

  // Dibujar un primer cuadro inicial (el loop arranca apenas termina el splash)
  renderFrame(0, 0);
  if (!splashActive) {
    startLoop();
  }
})();
