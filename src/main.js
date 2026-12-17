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
    if (prefersReducedMotion.matches) {
      introSplash.style.display = 'none';
      document.body.classList.remove('splash-active');
      revealMainUI(false);
    } else {
      splashActive = true;
      document.body.classList.add('splash-active');

      const duration = 1700; // 1.7 segundos
      const holdAfterFull = 100;
      const startTime = performance.now();
      // Medimos el ancho de la pista una sola vez antes del loop para evitar layout thrashing
      const trackWidth = progressTrack ? progressTrack.clientWidth : 280;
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

        if (heroCard) {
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
    }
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
  };

  let rubberEyes = [];
  let cyberCircuits = [];
  let vintageGears = [];
  let rubberHoseTubes = [];
  let burstSparks = [];
  let filmDust = [];

  // Precomputa un Path2D para cada engranaje (evita recalcular senos/cosenos cada frame)
  function buildGearPath(r, teeth) {
    const path = new Path2D();
    const outerR = r;
    const innerR = r * 0.82;
    const steps = teeth * 2;
    for (let i = 0; i < steps; i++) {
      const radius = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / teeth;
      const gx = Math.cos(angle) * radius;
      const gy = Math.sin(angle) * radius;
      if (i === 0) path.moveTo(gx, gy);
      else path.lineTo(gx, gy);
    }
    path.closePath();
    return path;
  }

  function initScene() {
    isMobile = width < 768;

    // 1. Ojos estilo años 30 (2 en móvil, 4 simétricos en escritorio)
    const eyePositions = isMobile
      ? [
          { xRatio: 0.08, yRatio: 0.35, radius: 18, phase: 0 },
          { xRatio: 0.92, yRatio: 0.65, radius: 18, phase: Math.PI },
        ]
      : [
          { xRatio: 0.06, yRatio: 0.28, radius: 28, phase: 0 },
          { xRatio: 0.94, yRatio: 0.28, radius: 28, phase: Math.PI },
          { xRatio: 0.06, yRatio: 0.76, radius: 28, phase: 2.2 },
          { xRatio: 0.94, yRatio: 0.76, radius: 28, phase: 5.0 },
        ];

    rubberEyes = eyePositions.map((pos, idx) => ({
      baseX: pos.xRatio * width,
      baseY: pos.yRatio * height,
      r: pos.radius,
      phase: pos.phase,
      isOrange: idx % 2 === 0,
    }));

    // 2. Engranajes retro-cyberpunk con Path2D cacheado (corregido bug teeth/speed)
    const gearSpecs = isMobile
      ? [
          { x: width * 0.05, y: height * 0.14, r: 38, teeth: 10, speed: 0.004, color: PALETTE.red },
          { x: width * 0.95, y: height * 0.88, r: 42, teeth: 10, speed: -0.0035, color: 'rgba(255,165,0,0.24)' },
        ]
      : [
          { x: width * 0.04, y: height * 0.14, r: 70, teeth: 12, speed: 0.004, color: PALETTE.red },
          { x: width * 0.96, y: height * 0.14, r: 70, teeth: 12, speed: -0.004, color: PALETTE.red },
          { x: width * 0.04, y: height * 0.9, r: 76, teeth: 14, speed: -0.0035, color: 'rgba(255,165,0,0.22)' },
          { x: width * 0.96, y: height * 0.9, r: 76, teeth: 14, speed: 0.0035, color: 'rgba(255,165,0,0.22)' },
        ];

    vintageGears = gearSpecs.map((g) => ({
      ...g,
      path: buildGearPath(g.r, g.teeth),
    }));

    // 3. Nodos de circuitos reducidos (6 en móvil, 14 en escritorio: -75% cálculos O(n²))
    const nodeCount = isMobile ? 6 : 14;
    cyberCircuits = [];
    for (let i = 0; i < nodeCount; i++) {
      cyberCircuits.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * (isMobile ? 0.35 : 0.48),
        vy: (Math.random() - 0.5) * (isMobile ? 0.35 : 0.48),
        size: Math.random() * 1.6 + 1.8,
        isOrange: i % 2 === 0,
      });
    }

    // 4. Cables ondulados en los laterales
    rubberHoseTubes = [
      { side: -1, xBase: isMobile ? 10 : 38, freq: 0.011, amp: isMobile ? 6 : 16 },
      { side: 1, xBase: width - (isMobile ? 10 : 38), freq: 0.011, amp: isMobile ? 6 : 16 },
    ];

    // 5. Partículas de polvo livianas (6 en móvil, 12 en escritorio)
    const dustCount = isMobile ? 6 : 12;
    filmDust = [];
    for (let i = 0; i < dustCount; i++) {
      filmDust.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.6 + 1,
        vy: -(Math.random() * 0.3 + 0.14),
        alpha: Math.random() * 0.3 + 0.16,
        isStar: !isMobile && i % 3 === 0,
      });
    }
  }

  function spawnBurst(x, y) {
    if (prefersReducedMotion.matches || splashActive) return;
    const sparkCount = isMobile ? 4 : 8;
    const maxSparks = 16;
    for (let i = 0; i < sparkCount; i++) {
      if (burstSparks.length >= maxSparks) break;
      const angle = (Math.PI * 2 * i) / sparkCount;
      const speed = Math.random() * 2.4 + 1.1;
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

  // Ojo estilo años 30 sin shadowBlur (contornos nítidos de tinta)
  function drawRubberHoseEye(eye, time) {
    const bounceY = Math.sin(time * 2.8 + eye.phase) * (isMobile ? 5 : 9);
    const squash = 1 + Math.sin(time * 5.6 + eye.phase) * 0.04;

    const dxMouse = pointer.x - eye.baseX;
    const dyMouse = pointer.y - (eye.baseY + bounceY);
    const dist = Math.hypot(dxMouse, dyMouse) || 1;
    const pull = Math.min(dist, 240) / 240;

    const cx = eye.baseX + (dxMouse / dist) * pull * 10;
    const cy = eye.baseY + bounceY + (dyMouse / dist) * pull * 10;

    // Cable que une el ojo al borde
    const anchorX = eye.baseX < width / 2 ? 0 : width;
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

    // Aro exterior
    ctx.beginPath();
    ctx.arc(0, 0, eye.r, 0, Math.PI * 2);
    ctx.fillStyle = '#0e0b0e';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = eye.isOrange ? 'rgba(255, 165, 0, 0.7)' : '#960a0a';
    ctx.stroke();

    // Esclera vintage
    ctx.beginPath();
    ctx.arc(0, 0, eye.r * 0.75, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28, 18, 16, 0.92)';
    ctx.fill();

    // Pupila estilo pie-cut siguiendo el puntero
    const lookAngle = Math.atan2(dyMouse, dxMouse);
    const pupilOffset = eye.r * 0.24;
    const px = Math.cos(lookAngle) * pupilOffset;
    const py = Math.sin(lookAngle) * pupilOffset;
    const pupilRadius = eye.r * 0.42;
    const pieOpen = 0.38;

    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, pupilRadius, lookAngle + pieOpen, lookAngle + Math.PI * 2 - pieOpen);
    ctx.closePath();
    ctx.fillStyle = eye.isOrange ? PALETTE.orange : '#cc1414';
    ctx.fill();

    ctx.restore();
  }

  // Engranaje con Path2D precalculado
  function drawGear(gear, time) {
    ctx.save();
    ctx.translate(gear.x, gear.y);
    ctx.rotate(time * 42 * gear.speed);

    ctx.fillStyle = 'rgba(10, 8, 12, 0.72)';
    ctx.strokeStyle = gear.color;
    ctx.lineWidth = isMobile ? 1.8 : 2.2;
    ctx.fill(gear.path);
    ctx.stroke(gear.path);

    ctx.beginPath();
    ctx.arc(0, 0, gear.r * 0.42, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 165, 0, 0.25)';
    ctx.stroke();

    ctx.restore();
  }

  // Cables laterales simplificados (paso Y amplio para menor costo)
  function drawRubberHoseCables(time) {
    const stepY = isMobile ? 44 : 28;
    const dotInterval = isMobile ? 280 : 200;

    for (let t = 0; t < rubberHoseTubes.length; t++) {
      const tube = rubberHoseTubes[t];
      ctx.beginPath();
      for (let y = 0; y <= height; y += stepY) {
        const distY = Math.abs(y - pointer.y);
        const mouseWave = Math.max(0, 1 - distY / 200) * 14 * -tube.side;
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
        const mouseWave = Math.max(0, 1 - distY / 200) * 14 * -tube.side;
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

  // Trazos PCB agrupados en Path2D (solo 2 stroke + 2 fill por cuadro)
  function drawCyberpunkCircuits() {
    const maxDist = isMobile ? 130 : 165;
    const maxDistSq = maxDist * maxDist;
    const mouseDistSqMax = (isMobile ? 140 : 180) ** 2;

    for (let i = 0; i < cyberCircuits.length; i++) {
      const n = cyberCircuits[i];
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0) n.x = width;
      else if (n.x > width) n.x = 0;
      if (n.y < 0) n.y = height;
      else if (n.y > height) n.y = 0;
    }

    const orangeCircuitPath = new Path2D();
    const redCircuitPath = new Path2D();
    const orangeNodesPath = new Path2D();
    const redNodesPath = new Path2D();

    for (let i = 0; i < cyberCircuits.length; i++) {
      const n = cyberCircuits[i];
      for (let j = i + 1; j < cyberCircuits.length; j++) {
        const m = cyberCircuits[j];
        const dx = m.x - n.x;
        const dy = m.y - n.y;
        if (dx * dx + dy * dy < maxDistSq) {
          const path = n.isOrange ? orangeCircuitPath : redCircuitPath;
          path.moveTo(n.x, n.y);
          path.lineTo(m.x, n.y);
          path.lineTo(m.x, m.y);
        }
      }

      if (pointer.active) {
        const dxM = pointer.x - n.x;
        const dyM = pointer.y - n.y;
        if (dxM * dxM + dyM * dyM < mouseDistSqMax) {
          orangeCircuitPath.moveTo(n.x, n.y);
          orangeCircuitPath.lineTo(pointer.x, n.y);
          orangeCircuitPath.lineTo(pointer.x, pointer.y);
        }
      }

      const nodePath = n.isOrange ? orangeNodesPath : redNodesPath;
      nodePath.moveTo(n.x + n.size, n.y);
      nodePath.arc(n.x, n.y, n.size, 0, Math.PI * 2);
    }

    ctx.lineWidth = isMobile ? 1 : 1.2;
    ctx.strokeStyle = 'rgba(255, 165, 0, 0.2)';
    ctx.stroke(orangeCircuitPath);

    ctx.strokeStyle = 'rgba(176, 16, 16, 0.24)';
    ctx.stroke(redCircuitPath);

    ctx.fillStyle = 'rgba(255, 165, 0, 0.6)';
    ctx.fill(orangeNodesPath);

    ctx.fillStyle = '#a80c0c';
    ctx.fill(redNodesPath);
  }

  function drawVintageFilmAndSparks(time) {
    for (let i = 0; i < filmDust.length; i++) {
      const d = filmDust[i];
      d.y += d.vy;
      if (d.y < -10) {
        d.y = height + 10;
        d.x = Math.random() * width;
      }

      if (d.isStar) {
        const twinkle = (Math.sin(time * 3.5 + d.x) + 1) * 0.5;
        const r = (d.r + 3) * (0.65 + twinkle * 0.45);
        ctx.fillStyle = `rgba(255, 165, 0, ${d.alpha * 0.85})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y - r);
        ctx.lineTo(d.x + r * 0.35, d.y - r * 0.35);
        ctx.lineTo(d.x + r, d.y);
        ctx.lineTo(d.x + r * 0.35, d.y + r * 0.35);
        ctx.lineTo(d.x, d.y + r);
        ctx.lineTo(d.x - r * 0.35, d.y + r * 0.35);
        ctx.lineTo(d.x - r, d.y);
        ctx.lineTo(d.x - r * 0.35, d.y - r * 0.35);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = PALETTE.vintageCream;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = burstSparks.length - 1; i >= 0; i--) {
      const s = burstSparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life -= isMobile ? 0.05 : 0.035;
      if (s.life <= 0) {
        burstSparks.splice(i, 1);
        continue;
      }
      ctx.fillStyle = s.isOrange
        ? `rgba(255, 165, 0, ${s.life})`
        : `rgba(184, 20, 20, ${s.life})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, (isMobile ? 2.2 : 2.8) * s.life, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderFrame(time) {
    ctx.clearRect(0, 0, width, height);
    drawCyberpunkCircuits();
    for (let i = 0; i < vintageGears.length; i++) {
      drawGear(vintageGears[i], time);
    }
    drawRubberHoseCables(time);
    for (let i = 0; i < rubberEyes.length; i++) {
      drawRubberHoseEye(rubberEyes[i], time);
    }
    drawVintageFilmAndSparks(time);
  }

  initScene();

  let startTime = performance.now();
  let lastFrameTime = performance.now();
  let rafId = null;

  function shouldAnimate() {
    return (
      !document.hidden &&
      !splashActive &&
      canvasInView &&
      !prefersReducedMotion.matches
    );
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function startLoop() {
    if (rafId !== null) return;
    if (prefersReducedMotion.matches) {
      renderFrame(0);
      return;
    }
    if (!shouldAnimate()) return;
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(animate);
  }

  function animate(now) {
    rafId = null;
    if (!shouldAnimate()) return;

    const targetFPS = isMobile ? 30 : 48;
    const interval = 1000 / targetFPS;
    const delta = now - lastFrameTime;

    if (delta >= interval) {
      lastFrameTime = now - (delta % interval);
      const time = (now - startTime) * 0.001;

      if (!pointer.active) {
        pointer.targetX = width * 0.5 + Math.cos(time * 0.75) * (width * 0.25);
        pointer.targetY = height * 0.5 + Math.sin(time * 1.0) * (height * 0.2);
      }

      pointer.x += (pointer.targetX - pointer.x) * (isMobile ? 0.12 : 0.08);
      pointer.y += (pointer.targetY - pointer.y) * (isMobile ? 0.12 : 0.08);

      renderFrame(time);
    }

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

  // Pausar completamente cuando la pestaña está inactiva
  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('tab-hidden', document.hidden);
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
    }
  });

  // Escuchar cambios en prefers-reduced-motion en vivo
  prefersReducedMotion.addEventListener('change', () => {
    if (prefersReducedMotion.matches) {
      stopLoop();
      renderFrame(0);
    } else {
      startLoop();
    }
  });

  // Resize con debounce vía rAF / timer liviano
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const newWidth = window.innerWidth;
      const newHeight = window.innerHeight;
      if (Math.abs(newWidth - width) > 10 || Math.abs(newHeight - height) > 80) {
        width = canvas.width = newWidth;
        height = canvas.height = newHeight;
        isMobile = width < 768;
        initScene();
        if (prefersReducedMotion.matches) {
          renderFrame(0);
        }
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

  // Dibujar un primer cuadro estático inmediatamente (o iniciar loop si no hay splash)
  renderFrame(0);
  if (!splashActive) {
    startLoop();
  }
})();
