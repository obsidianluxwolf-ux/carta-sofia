/* ==========================================================================
   PARA SOFIA — MOTOR INTERACTIVO WEBGL (THREE.JS) + GSAP + LENIS + CONFETTI
   100% local, sin backend, sin imágenes externas.
   ========================================================================== */

(function () {
  'use strict';

  /* ========================================================================
     1. CONFIGURACIÓN EDITABLE (WHATSAPP + CONTENIDO + POEMA)
     ======================================================================== */

  const CONFIG = {
    whatsappNumber: '51997021966',
    whatsappText: 'Hola ya vi la página...',
  };

  // Contenido de los nodos 1, 2 y 3
  const CONSTELLATION_NODES = [
    {
      title: 'Gustavo Adolfo Bécquer',
      paragraphs: [
        '¿Qué es poesía?, dices mientras clavas en mi pupila tu pupila azul.',
        '¿Qué es poesía? ¿Y tú me lo preguntas? Poesía… eres tú.',
      ],
      footnote: 'Rima XXI',
    },
    {
      title: 'Amado Nervo',
      paragraphs: [
        'El día que me quieras tendrá más luz que junio; la noche que me quieras será de plenilunio, con notas de Beethoven vibrando en cada rayo sus inefables cosas, y habrá juntas más rosas que en todo el mes de mayo.',
      ],
      footnote: 'El día que me quieras',
    },
    {
      title: 'Mario Benedetti',
      paragraphs: [
        'No hace falta prometer grandes cosas cuando lo mejor que tenemos es lo sencillo, caminar sin apuro, mirarnos con calma y saber que pase lo que pase siempre podemos contar el uno con el otro.',
        'Contigo el tiempo se vuelve más amable, por eso quiero cuidar cada día a tu lado, sin prisas y de verdad.',
      ],
      footnote: 'Inspirado en Mario Benedetti',
    },
  ];

  /* [PEGA AQUÍ TU POEMA DE NERUDA]
     Sustituye `title`, `stanzas` y `note` aquí abajo por el poema exacto
     de Pablo Neruda que elijas en tu copia local. */
  const POEM_CONTENT = {
    title: 'Tu nombre en la noche',
    stanzas: [
      [
        'Todo mi silencio guarda tu nombre,',
        'como guarda la noche el brillo de una sola estrella,',
        'y en medio de todo lo que sobra en el mundo',
        'solo me importa volver a encontrarte en tu mirada.',
      ],
      [
        'No quiero ganar palabras ni defender el orgullo,',
        'quiero tus manos cerca, tu voz tranquila junto a la mía,',
        'quiero quererte de frente, sin sombras ni distancias,',
        'como quien descubre en ti su único hogar posible.',
      ],
    ],
    note: '',
  };

  /* ========================================================================
     2. ESTADO GLOBAL Y PREFERENCIAS DE MOVIMIENTO
     ======================================================================== */

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isReducedMotion = reducedMotionQuery.matches;
  const isFinePointer = window.matchMedia('(pointer: fine)').matches;

  const appState = {
    entered: false,
    lenis: null,
    activeModal: null,
    lastFocusedElement: null,
    envelopeOpen: false,
    sliderCompleted: false,
  };

  // Estado compartido con la escena Three.js
  const sceneState = {
    morphOrbit: 0,
    morphHeart: 0,
    pulse: 0,
    warp: 0,
    cameraZ: 18,
    cameraY: 0,
    cameraFov: 52,
    scrollOrbitY: 0,
    scrollTiltX: 0,
    pointerX: 0,
    pointerY: 0,
    targetPointerX: 0,
    targetPointerY: 0,
  };

  /* ========================================================================
     3. UTILIDADES DE SCROLL (LENIS) Y POINTER
     ======================================================================== */

  function pauseSmoothScroll() {
    if (appState.lenis) {
      appState.lenis.stop();
    }
    document.body.style.overflow = 'hidden';
  }

  function resumeSmoothScroll() {
    if (!appState.entered) return;
    document.body.style.overflow = '';
    if (appState.lenis) {
      appState.lenis.start();
    }
  }

  function safeVibrate(pattern) {
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(pattern);
      }
    } catch (_err) {
      // Ignorar si iOS/Android no soporta o restringe vibración
    }
  }

  function initWhatsAppLink() {
    const waBtn = document.getElementById('whatsapp-btn');
    if (!waBtn) return;
    const encoded = encodeURIComponent(CONFIG.whatsappText);
    waBtn.href = `https://wa.me/${CONFIG.whatsappNumber}?text=${encoded}`;
  }

  function initCursorAura() {
    if (!isFinePointer || isReducedMotion || typeof gsap === 'undefined') return;
    const aura = document.getElementById('cursor-aura');
    if (!aura) return;

    const setX = gsap.quickTo(aura, 'x', { duration: 0.35, ease: 'power3.out' });
    const setY = gsap.quickTo(aura, 'y', { duration: 0.35, ease: 'power3.out' });

    window.addEventListener(
      'pointermove',
      (e) => {
        if (!aura.classList.contains('is-active')) {
          aura.classList.add('is-active');
        }
        setX(e.clientX);
        setY(e.clientY);
      },
      { passive: true }
    );

    const interactiveSelector =
      'button, a, .star-card, .envelope, .slide-track';

    document.addEventListener('pointerover', (e) => {
      if (e.target && e.target.closest(interactiveSelector)) {
        aura.classList.add('is-hovering');
      }
    });

    document.addEventListener('pointerout', (e) => {
      if (e.target && e.target.closest(interactiveSelector)) {
        aura.classList.remove('is-hovering');
      }
    });
  }

  /* ========================================================================
     4. ESCENA THREE.JS — CONSTELACIÓN 3D + MORPHING SHADER (60FPS)
     ======================================================================== */

  function initThreeScene() {
    const canvas = document.getElementById('webgl-canvas');
    if (!canvas || typeof THREE === 'undefined') return null;

    const isMobile = window.innerWidth < 768;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !isMobile,
        alpha: true,
        powerPreference: isMobile ? 'default' : 'high-performance',
      });
    } catch (_err) {
      return null;
    }

    const getSafePixelRatio = () => Math.min(window.devicePixelRatio || 1, 1.5);
    const pixelRatio = getSafePixelRatio();
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x09060c, 1);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x09060c, 0.022);

    const camera = new THREE.PerspectiveCamera(
      sceneState.cameraFov,
      window.innerWidth / window.innerHeight,
      0.1,
      120
    );
    camera.position.set(0, 0, sceneState.cameraZ);

    const PARTICLE_COUNT = isReducedMotion ? 1400 : isMobile ? 1800 : 4800;

    const posChaos = new Float32Array(PARTICLE_COUNT * 3);
    const posOrbit = new Float32Array(PARTICLE_COUNT * 3);
    const posHeart = new Float32Array(PARTICLE_COUNT * 3);
    const scales = new Float32Array(PARTICLE_COUNT);
    const seeds = new Float32Array(PARTICLE_COUNT);
    const colorMix = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;

      // ESTADO 0: Nebulosa cósmica dispersa (Intro)
      const radiusChaos = 3.2 + Math.pow(Math.random(), 0.72) * 18.5;
      const thetaChaos = Math.random() * Math.PI * 2;
      const phiChaos = Math.acos(2 * Math.random() - 1);
      posChaos[i3] = radiusChaos * Math.sin(phiChaos) * Math.cos(thetaChaos);
      posChaos[i3 + 1] = radiusChaos * Math.cos(phiChaos) * 0.72;
      posChaos[i3 + 2] = radiusChaos * Math.sin(phiChaos) * Math.sin(thetaChaos) - 2.0;

      // ESTADO 1: Esfera celeste + anillos orbitales armónicos
      const orbitBranch = Math.random();
      if (orbitBranch < 0.58) {
        const r = 4.6 + (Math.random() - 0.5) * 0.55;
        const u = Math.random();
        const v = Math.random();
        const theta = 2 * Math.PI * u;
        const phi = Math.acos(2 * v - 1);
        posOrbit[i3] = r * Math.sin(phi) * Math.cos(theta);
        posOrbit[i3 + 1] = r * Math.cos(phi);
        posOrbit[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      } else {
        const ringAngle = Math.random() * Math.PI * 2;
        const isOuter = orbitBranch > 0.8;
        const ringR = (isOuter ? 7.4 : 5.9) + (Math.random() - 0.5) * 0.5;
        const tilt = isOuter ? -0.46 : 0.52;
        const rx = Math.cos(ringAngle) * ringR;
        const rz = Math.sin(ringAngle) * ringR;
        const ry = (Math.random() - 0.5) * 0.25;
        posOrbit[i3] = rx;
        posOrbit[i3 + 1] = ry * Math.cos(tilt) - rz * Math.sin(tilt);
        posOrbit[i3 + 2] = ry * Math.sin(tilt) + rz * Math.cos(tilt);
      }

      // ESTADO 2: Corazón 3D paramétrico luminoso
      if (Math.random() < 0.86) {
        const t = Math.random() * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy =
          13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t);

        const shell = 0.62 + 0.38 * Math.pow(Math.random(), 0.45);
        const depthProfile = Math.sqrt(Math.max(0.05, 1.0 - Math.pow(shell - 0.82, 2) * 2.2));
        const hz = (Math.random() - 0.5) * 6.8 * depthProfile * Math.sin(Math.abs(t) * 0.5 + 0.35);

        const heartScale = isMobile ? 0.24 : 0.29;
        posHeart[i3] = hx * heartScale * shell;
        posHeart[i3 + 1] = (hy + 1.6) * heartScale * shell;
        posHeart[i3 + 2] = hz * heartScale * 1.45;
      } else {
        const haloAngle = Math.random() * Math.PI * 2;
        const haloR = 5.8 + Math.random() * 5.2;
        posHeart[i3] = Math.cos(haloAngle) * haloR;
        posHeart[i3 + 1] = (Math.random() - 0.5) * 7.5;
        posHeart[i3 + 2] = Math.sin(haloAngle) * haloR - 2.0;
      }

      scales[i] = 0.55 + Math.pow(Math.random(), 1.8) * 2.2;
      seeds[i] = Math.random() * 100.0;
      colorMix[i] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(posChaos, 3));
    geometry.setAttribute('aPosOrbit', new THREE.BufferAttribute(posOrbit, 3));
    geometry.setAttribute('aPosHeart', new THREE.BufferAttribute(posHeart, 3));
    geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geometry.setAttribute('aColorMix', new THREE.BufferAttribute(colorMix, 1));

    const uniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uMorphOrbit: { value: 0 },
      uMorphHeart: { value: 0 },
      uPulse: { value: 0 },
      uWarp: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uColorRose: { value: new THREE.Color('#e8b4bc') },
      uColorCrimson: { value: new THREE.Color('#d9385a') },
      uColorPearl: { value: new THREE.Color('#fff1f4') },
    };

    const vertexShader = /* glsl */ `
      attribute vec3 aPosOrbit;
      attribute vec3 aPosHeart;
      attribute float aScale;
      attribute float aSeed;
      attribute float aColorMix;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uMorphOrbit;
      uniform float uMorphHeart;
      uniform float uPulse;
      uniform float uWarp;
      uniform vec2 uPointer;

      varying float vColorMix;
      varying float vAlpha;
      varying float vPulse;

      void main() {
        vec3 basePos = mix(position, aPosOrbit, smoothstep(0.0, 1.0, uMorphOrbit));
        basePos = mix(basePos, aPosHeart, smoothstep(0.0, 1.0, uMorphHeart));

        float driftAmp = mix(0.28, 0.11, max(uMorphOrbit, uMorphHeart));
        basePos.x += sin(uTime * 0.42 + aSeed) * driftAmp;
        basePos.y += cos(uTime * 0.36 + aSeed * 1.3) * driftAmp;
        basePos.z += sin(uTime * 0.28 + aSeed * 0.7) * driftAmp;

        float heartbeat = 1.0 + sin(uTime * 2.15) * 0.025 * uMorphHeart;
        basePos *= heartbeat;

        basePos.z += uWarp * (4.5 + mod(aSeed, 5.0));

        if (uPulse > 0.001) {
          vec3 dir = normalize(basePos + vec3(0.0001));
          float wave = sin(uPulse * 3.1415926);
          basePos += dir * wave * (2.6 + mod(aSeed, 2.8));
        }

        basePos.x += uPointer.x * 0.45 * (0.4 + fract(aSeed) * 0.6);
        basePos.y += uPointer.y * 0.35 * (0.4 + fract(aSeed) * 0.6);

        vec4 mvPosition = modelViewMatrix * vec4(basePos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float twinkle = 0.68 + 0.32 * sin(uTime * 1.8 + aSeed * 3.7);
        float sizeBoost = 1.0 + sin(uPulse * 3.1415926) * 0.45;
        float pointSize = aScale * 26.0 * uPixelRatio * twinkle * sizeBoost;
        gl_PointSize = clamp(pointSize / max(1.0, -mvPosition.z), 1.4, 20.0);

        vColorMix = aColorMix;
        vAlpha = (0.48 + 0.52 * twinkle) * smoothstep(46.0, 8.0, -mvPosition.z);
        vPulse = sin(uPulse * 3.1415926);
      }
    `;

    const fragmentShader = /* glsl */ `
      uniform vec3 uColorRose;
      uniform vec3 uColorCrimson;
      uniform vec3 uColorPearl;

      varying float vColorMix;
      varying float vAlpha;
      varying float vPulse;

      void main() {
        vec2 centered = gl_PointCoord - vec2(0.5);
        float dist = length(centered);
        if (dist > 0.5) discard;

        float core = smoothstep(0.5, 0.04, dist);
        float halo = pow(core, 2.1);

        vec3 tone = mix(uColorRose, uColorCrimson, smoothstep(0.28, 0.85, vColorMix));
        tone = mix(tone, uColorPearl, smoothstep(0.82, 1.0, vColorMix) * 0.72 + core * 0.25);
        tone = mix(tone, uColorPearl, vPulse * 0.48);

        gl_FragColor = vec4(tone, halo * vAlpha);
      }
    `;

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    // Capa secundaria de estrellas lejanas
    const BG_STARS = isMobile ? 280 : 750;
    const bgPositions = new Float32Array(BG_STARS * 3);
    for (let i = 0; i < BG_STARS; i++) {
      const i3 = i * 3;
      const r = 18 + Math.random() * 28;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      bgPositions[i3] = r * Math.sin(ph) * Math.cos(th);
      bgPositions[i3 + 1] = r * Math.cos(ph);
      bgPositions[i3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }

    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPositions, 3));
    const bgMat = new THREE.PointsMaterial({
      color: 0xe8b4bc,
      size: 0.08,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const bgPoints = new THREE.Points(bgGeo, bgMat);
    scene.add(bgPoints);

    function updatePointer(clientX, clientY) {
      sceneState.targetPointerX = (clientX / window.innerWidth) * 2 - 1;
      sceneState.targetPointerY = -(clientY / window.innerHeight) * 2 + 1;
    }

    window.addEventListener(
      'pointermove',
      (e) => updatePointer(e.clientX, e.clientY),
      { passive: true }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches && e.touches[0]) {
          updatePointer(e.touches[0].clientX, e.touches[0].clientY);
        }
      },
      { passive: true }
    );

    window.addEventListener('resize', () => {
      if (isContextLost) return;
      const pr = getSafePixelRatio();
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(pr);
      renderer.setSize(window.innerWidth, window.innerHeight);
      uniforms.uPixelRatio.value = pr;
    });

    const clock = new THREE.Clock();
    let rafId = 0;
    let isContextLost = false;

    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        isContextLost = true;
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        canvas.style.opacity = '0';
      },
      false
    );

    canvas.addEventListener(
      'webglcontextrestored',
      () => {
        isContextLost = false;
        const pr = getSafePixelRatio();
        renderer.setPixelRatio(pr);
        renderer.setSize(window.innerWidth, window.innerHeight);
        uniforms.uPixelRatio.value = pr;
        canvas.style.opacity = '1';
        if (!rafId) {
          animate();
        }
      },
      false
    );

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!isContextLost && !rafId) {
        animate();
      }
    });

    function animate() {
      if (isContextLost) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      sceneState.pointerX += (sceneState.targetPointerX - sceneState.pointerX) * 0.05;
      sceneState.pointerY += (sceneState.targetPointerY - sceneState.pointerY) * 0.05;

      uniforms.uTime.value = isReducedMotion ? elapsed * 0.2 : elapsed;
      uniforms.uMorphOrbit.value = sceneState.morphOrbit;
      uniforms.uMorphHeart.value = sceneState.morphHeart;
      uniforms.uPulse.value = sceneState.pulse;
      uniforms.uWarp.value = sceneState.warp;
      uniforms.uPointer.value.set(sceneState.pointerX, sceneState.pointerY);

      const baseSpin = isReducedMotion ? 0 : elapsed * 0.065;
      const heartGentleYaw = Math.sin(elapsed * 0.45) * 0.24;
      const targetRotY =
        THREE.MathUtils.lerp(baseSpin + sceneState.scrollOrbitY, heartGentleYaw, sceneState.morphHeart) +
        sceneState.pointerX * 0.22;
      const targetRotX =
        THREE.MathUtils.lerp(sceneState.scrollTiltX, 0.04, sceneState.morphHeart) -
        sceneState.pointerY * 0.14;

      points.rotation.y += (targetRotY - points.rotation.y) * 0.06;
      points.rotation.x += (targetRotX - points.rotation.x) * 0.06;

      bgPoints.rotation.y = elapsed * 0.012 + sceneState.pointerX * 0.06;
      bgPoints.rotation.x = -sceneState.pointerY * 0.04;

      camera.position.z = sceneState.cameraZ;
      camera.position.y = sceneState.cameraY + sceneState.pointerY * 0.35;
      camera.position.x = sceneState.pointerX * 0.45;
      if (Math.abs(camera.fov - sceneState.cameraFov) > 0.05) {
        camera.fov = sceneState.cameraFov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(0, 0, 0);

      try {
        renderer.render(scene, camera);
      } catch (_err) {
        isContextLost = true;
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        canvas.style.opacity = '0';
      }
    }

    animate();

    return {
      destroy() {
        window.cancelAnimationFrame(rafId);
        renderer.dispose();
      },
    };
  }

  /* ========================================================================
     5. INTRO INMERSIVA (BOTÓN MAGNÉTICO + ANILLO SVG + ZOOM-IN 3D)
     ======================================================================== */

  function initIntro(onEnterComplete) {
    const intro = document.getElementById('intro');
    const holdBtn = document.getElementById('hold-btn');
    const holdRing = document.getElementById('hold-ring');
    const holdLabel = document.getElementById('hold-label');

    if (!intro || !holdBtn || !holdRing || typeof gsap === 'undefined') {
      if (intro) intro.style.display = 'none';
      onEnterComplete();
      return;
    }

    const radius = 82;
    const circumference = 2 * Math.PI * radius;
    holdRing.style.strokeDasharray = `${circumference}`;
    holdRing.style.strokeDashoffset = `${circumference}`;

    gsap
      .timeline({ defaults: { ease: 'power3.out' } })
      .fromTo(
        '.intro__title',
        { opacity: 0, y: 24, filter: isReducedMotion ? 'none' : 'blur(8px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.15, delay: 0.2 }
      )
      .to('.hold-wrap', { opacity: 1, duration: 0.9 }, '-=0.5');

    if (isFinePointer && !isReducedMotion) {
      const moveX = gsap.quickTo(holdBtn, 'x', { duration: 0.4, ease: 'power3.out' });
      const moveY = gsap.quickTo(holdBtn, 'y', { duration: 0.4, ease: 'power3.out' });

      const holdWrap = document.getElementById('hold-wrap');
      if (holdWrap) {
        holdWrap.addEventListener('pointermove', (e) => {
          const rect = holdBtn.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = (e.clientX - cx) * 0.24;
          const dy = (e.clientY - cy) * 0.24;
          moveX(gsap.utils.clamp(-18, 18, dx));
          moveY(gsap.utils.clamp(-18, 18, dy));
        });

        holdWrap.addEventListener('pointerleave', () => {
          moveX(0);
          moveY(0);
        });
      }
    }

    const progressObj = { value: 0 };
    let holdTween = null;
    let entered = false;

    function renderProgress() {
      const p = progressObj.value;
      holdRing.style.strokeDashoffset = `${circumference * (1 - p)}`;
    }

    function completeEntry() {
      if (entered) return;
      entered = true;
      holdBtn.classList.remove('is-holding');
      if (holdLabel) holdLabel.textContent = 'Entrar';

      safeVibrate(25);

      const tl = gsap.timeline({
        onComplete: () => {
          intro.style.display = 'none';
          onEnterComplete();
        },
      });

      if (isReducedMotion) {
        tl.to(intro, { opacity: 0, duration: 0.45, ease: 'power2.out' });
        sceneState.cameraZ = 12.5;
        return;
      }

      tl.to(
        intro.querySelector('.intro__content'),
        {
          scale: 1.08,
          opacity: 0,
          filter: 'blur(8px)',
          duration: 0.85,
          ease: 'power3.in',
        },
        0
      )
        .to(
          sceneState,
          {
            cameraZ: 3.6,
            cameraFov: 74,
            warp: 1,
            duration: 1.05,
            ease: 'power3.in',
          },
          0.05
        )
        .to(
          intro,
          {
            opacity: 0,
            duration: 0.7,
            ease: 'power2.out',
          },
          0.65
        )
        .to(
          sceneState,
          {
            cameraZ: 12.6,
            cameraFov: 50,
            warp: 0,
            duration: 1.15,
            ease: 'power3.out',
          },
          1.1
        );
    }

    function startHold(e) {
      if (entered) return;
      if (e && e.type === 'pointerdown') {
        e.preventDefault();
      }
      holdBtn.classList.add('is-holding');

      if (holdTween) holdTween.kill();
      const remaining = Math.max(0.05, 1 - progressObj.value);
      const totalDuration = isReducedMotion ? 0.35 : 1.35;

      holdTween = gsap.to(progressObj, {
        value: 1,
        duration: totalDuration * remaining,
        ease: 'power1.inOut',
        onUpdate: renderProgress,
        onComplete: completeEntry,
      });

      gsap.to(holdBtn, { scale: 0.95, duration: 0.25, ease: 'power2.out' });
    }

    function cancelHold() {
      if (entered) return;
      holdBtn.classList.remove('is-holding');

      if (holdTween) holdTween.kill();
      holdTween = gsap.to(progressObj, {
        value: 0,
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: renderProgress,
      });

      gsap.to(holdBtn, { scale: 1, duration: 0.35, ease: 'power2.out' });
    }

    holdBtn.addEventListener('pointerdown', startHold);
    window.addEventListener('pointerup', cancelHold);
    window.addEventListener('pointercancel', cancelHold);
    holdBtn.addEventListener('pointerleave', (e) => {
      if (e.buttons === 0) cancelHold();
    });

    let keyHolding = false;
    window.addEventListener('keydown', (e) => {
      if (entered) return;
      if ((e.code === 'Space' || e.code === 'Enter') && !keyHolding) {
        e.preventDefault();
        keyHolding = true;
        startHold();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (entered) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        keyHolding = false;
        cancelHold();
      }
    });
  }

  /* ========================================================================
     6. LENIS SMOOTH SCROLL + SCROLLTRIGGER CINEMATOGRÁFICO
     ======================================================================== */

  function splitQuoteWords() {
    const lines = document.querySelectorAll('.recognition__line');
    lines.forEach((line) => {
      const text = line.textContent.trim();
      const words = text.split(/\s+/);
      line.setAttribute('aria-label', text);
      line.textContent = '';

      words.forEach((word, idx) => {
        const span = document.createElement('span');
        span.className = 'word-reveal';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = word;
        line.appendChild(span);
        if (idx < words.length - 1) {
          line.appendChild(document.createTextNode(' '));
        }
      });
    });
  }

  function initScrollExperience() {
    const experience = document.getElementById('experience');
    const hud = document.getElementById('hud');
    const hudProgress = document.getElementById('hud-progress');

    appState.entered = true;
    document.body.classList.remove('is-locked');

    if (experience) {
      experience.classList.add('is-visible');
      experience.setAttribute('aria-hidden', 'false');
    }

    if (hud) {
      hud.setAttribute('aria-hidden', 'false');
    }

    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') {
      if (experience) experience.style.opacity = '1';
      if (hud) hud.style.opacity = '1';
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    if (!isReducedMotion && typeof Lenis !== 'undefined') {
      const lenis = new Lenis({
        duration: 1.25,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.5,
      });

      appState.lenis = lenis;
      lenis.on('scroll', ScrollTrigger.update);

      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    }

    gsap.to(experience, { opacity: 1, duration: 0.9, ease: 'power2.out' });
    gsap.to(hud, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' });

    ScrollTrigger.create({
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        if (hudProgress) {
          hudProgress.style.transform = `scaleX(${self.progress})`;
        }
      },
    });

    // RECONOCIMIENTO (PINNED + REVELADO LÍNEA POR LÍNEA)
    splitQuoteWords();
    const ch1Lines = document.querySelectorAll('#chapter-1 .recognition__line');
    const line1Words = ch1Lines[0] ? ch1Lines[0].querySelectorAll('.word-reveal') : [];
    const scrollWords = [
      ...(ch1Lines[1] ? ch1Lines[1].querySelectorAll('.word-reveal') : []),
      ...(ch1Lines[2] ? ch1Lines[2].querySelectorAll('.word-reveal') : []),
    ];

    if (isReducedMotion) {
      sceneState.morphOrbit = 0.7;
    } else {
      gsap.set(line1Words, {
        opacity: 0,
        y: 20,
        filter: 'blur(9px)',
        clipPath: 'inset(0% 0% 100% 0%)',
      });

      gsap.set(scrollWords, {
        opacity: 0,
        y: 24,
        filter: 'blur(10px)',
        clipPath: 'inset(0% 0% 100% 0%)',
      });

      gsap.to(line1Words, {
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        clipPath: 'inset(0% 0% 0% 0%)',
        duration: 0.9,
        stagger: 0.055,
        delay: 0.15,
        ease: 'power3.out',
      });

      const ch1Timeline = gsap.timeline({
        scrollTrigger: {
          trigger: '#chapter-1',
          start: 'top top',
          end: '+=185%',
          pin: true,
          scrub: 0.9,
          anticipatePin: 1,
        },
      });

      ch1Timeline
        .to(
          scrollWords,
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            clipPath: 'inset(0% 0% 0% 0%)',
            stagger: 0.055,
            duration: 0.65,
            ease: 'power2.out',
          },
          0.06
        )
        .to(
          sceneState,
          {
            morphOrbit: 1,
            scrollOrbitY: Math.PI * 0.75,
            scrollTiltX: 0.18,
            cameraZ: 11.4,
            duration: 1.8,
            ease: 'none',
          },
          0
        );
    }

    // CONSTELACIÓN INTERACTIVA
    const cards = document.querySelectorAll('.star-card');
    if (!isReducedMotion) {
      gsap.from(cards, {
        opacity: 0,
        y: 36,
        scale: 0.96,
        duration: 0.85,
        stagger: 0.12,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '#constellation-grid',
          start: 'top 80%',
          once: true,
        },
      });

      gsap.to(sceneState, {
        scrollOrbitY: Math.PI * 1.45,
        scrollTiltX: -0.1,
        cameraZ: 12.2,
        ease: 'none',
        scrollTrigger: {
          trigger: '#chapter-2',
          start: 'top bottom',
          end: 'bottom top',
          scrub: 1,
        },
      });
    }

    // MORPHING 3D HACIA EL CORAZÓN PARAMÉTRICO
    gsap.to(sceneState, {
      morphHeart: 1,
      cameraZ: window.innerWidth < 768 ? 14.5 : 12.2,
      cameraY: 0.35,
      ease: 'none',
      scrollTrigger: {
        trigger: '#chapter-3',
        start: 'top 85%',
        end: 'center center',
        scrub: isReducedMotion ? false : 1.1,
      },
    });

    if (!isReducedMotion) {
      gsap.from('#envelope', {
        opacity: 0,
        y: 40,
        scale: 0.92,
        duration: 1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '#envelope-stage',
          start: 'top 82%',
          once: true,
        },
      });
    }

    // CIERRE (excluir #finale-reveal para que GSAP nunca lo deje en opacity: 0)
    if (!isReducedMotion) {
      gsap.from('#chapter-4 .finale > :not(#finale-reveal)', {
        opacity: 0,
        y: 26,
        duration: 0.85,
        stagger: 0.12,
        ease: 'power3.out',
        clearProps: 'opacity,transform',
        scrollTrigger: {
          trigger: '#chapter-4',
          start: 'top 85%',
          once: true,
        },
      });
    }

    ScrollTrigger.refresh();
  }

  /* ========================================================================
     7. CONSTELACIÓN INTERACTIVA (3D TILT + MODALES + POEMA)
     ======================================================================== */

  function initConstellation() {
    const cards = document.querySelectorAll('.star-card');
    const modalBackdrop = document.getElementById('node-modal');
    const modalCard = document.getElementById('node-modal-card');
    const modalTitle = document.getElementById('node-modal-title');
    const modalBody = document.getElementById('node-modal-body');
    const modalFootnote = document.getElementById('node-modal-footnote');
    const modalClose = document.getElementById('node-modal-close');

    const poetryOverlay = document.getElementById('poetry-overlay');
    const poetryTitle = document.getElementById('poetry-title');
    const poetryVerses = document.getElementById('poetry-verses');
    const poetryNote = document.getElementById('poetry-note');
    const poetryClose = document.getElementById('poetry-close');

    if (poetryTitle && poetryVerses) {
      poetryTitle.textContent = POEM_CONTENT.title;
      if (poetryNote) {
        poetryNote.textContent = POEM_CONTENT.note || '';
        const poetryFooter = poetryNote.closest('.poetry-sheet__footer');
        if (poetryFooter) {
          poetryFooter.style.display = POEM_CONTENT.note ? '' : 'none';
        }
      }
      poetryVerses.innerHTML = '';

      POEM_CONTENT.stanzas.forEach((stanza) => {
        const p = document.createElement('p');
        p.className = 'poetry-stanza';
        stanza.forEach((line) => {
          const span = document.createElement('span');
          span.textContent = line;
          p.appendChild(span);
        });
        poetryVerses.appendChild(p);
      });
    }

    if (isFinePointer && !isReducedMotion && typeof gsap !== 'undefined') {
      cards.forEach((card) => {
        card.addEventListener('pointermove', (e) => {
          const rect = card.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const px = x / rect.width - 0.5;
          const py = y / rect.height - 0.5;

          card.style.setProperty('--mx', `${x}px`);
          card.style.setProperty('--my', `${y}px`);

          gsap.to(card, {
            rotateY: px * 12,
            rotateX: -py * 10,
            y: -4,
            duration: 0.35,
            ease: 'power2.out',
            transformPerspective: 1000,
          });
        });

        card.addEventListener('pointerleave', () => {
          gsap.to(card, {
            rotateY: 0,
            rotateX: 0,
            y: 0,
            duration: 0.55,
            ease: 'power3.out',
          });
        });
      });
    }

    function openNodeModal(index, triggerCard) {
      const data = CONSTELLATION_NODES[index];
      if (!data || !modalBackdrop || !modalCard) return;

      appState.activeModal = 'node';
      appState.lastFocusedElement = triggerCard;
      pauseSmoothScroll();

      modalTitle.textContent = data.title;
      modalFootnote.textContent = data.footnote;
      modalBody.innerHTML = '';

      data.paragraphs.forEach((text) => {
        const p = document.createElement('p');
        p.textContent = text;
        modalBody.appendChild(p);
      });

      modalBackdrop.classList.add('is-open');
      modalBackdrop.setAttribute('aria-hidden', 'false');

      if (typeof gsap !== 'undefined' && !isReducedMotion && triggerCard) {
        const cardRect = triggerCard.getBoundingClientRect();
        const modalRect = modalCard.getBoundingClientRect();
        const fromX = cardRect.left + cardRect.width / 2 - (modalRect.left + modalRect.width / 2);
        const fromY = cardRect.top + cardRect.height / 2 - (modalRect.top + modalRect.height / 2);

        gsap.killTweensOf([modalBackdrop, modalCard]);
        gsap.fromTo(modalBackdrop, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'power2.out' });
        gsap.fromTo(
          modalCard,
          { x: fromX * 0.35, y: fromY * 0.35, scale: 0.86, opacity: 0 },
          {
            x: 0,
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.52,
            ease: 'power3.out',
            onComplete: () => modalClose && modalClose.focus(),
          }
        );
      } else {
        modalBackdrop.style.opacity = '1';
        if (modalClose) modalClose.focus();
      }
    }

    function closeNodeModal() {
      if (appState.activeModal !== 'node' || !modalBackdrop || !modalCard) return;
      appState.activeModal = null;

      const finish = () => {
        modalBackdrop.classList.remove('is-open');
        modalBackdrop.setAttribute('aria-hidden', 'true');
        resumeSmoothScroll();
        if (appState.lastFocusedElement) {
          appState.lastFocusedElement.focus();
        }
      };

      if (typeof gsap !== 'undefined' && !isReducedMotion) {
        gsap.to(modalCard, { scale: 0.92, y: 14, opacity: 0, duration: 0.25, ease: 'power2.in' });
        gsap.to(modalBackdrop, { opacity: 0, duration: 0.28, ease: 'power2.in', onComplete: finish });
      } else {
        finish();
      }
    }

    function openPoetryOverlay(triggerCard) {
      if (!poetryOverlay) return;

      appState.activeModal = 'poetry';
      appState.lastFocusedElement = triggerCard;
      pauseSmoothScroll();

      poetryOverlay.classList.add('is-open');
      poetryOverlay.setAttribute('aria-hidden', 'false');

      const stanzas = poetryOverlay.querySelectorAll('.poetry-stanza');
      const footer = poetryOverlay.querySelector('.poetry-sheet__footer');

      if (typeof gsap !== 'undefined' && !isReducedMotion) {
        gsap.killTweensOf([poetryOverlay, poetryTitle, stanzas, footer]);
        gsap
          .timeline({
            onComplete: () => poetryClose && poetryClose.focus(),
          })
          .fromTo(poetryOverlay, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power2.out' })
          .fromTo(
            poetryTitle,
            { opacity: 0, y: 24, filter: 'blur(6px)' },
            { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.75, ease: 'power3.out' },
            '-=0.2'
          )
          .fromTo(
            stanzas,
            { opacity: 0, y: 22, filter: 'blur(5px)' },
            { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.8, stagger: 0.22, ease: 'power3.out' },
            '-=0.35'
          )
          .fromTo(
            footer,
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' },
            '-=0.35'
          );
      } else {
        poetryOverlay.style.opacity = '1';
        if (poetryClose) poetryClose.focus();
      }
    }

    function closePoetryOverlay() {
      if (appState.activeModal !== 'poetry' || !poetryOverlay) return;
      appState.activeModal = null;

      const finish = () => {
        poetryOverlay.classList.remove('is-open');
        poetryOverlay.setAttribute('aria-hidden', 'true');
        resumeSmoothScroll();
        if (appState.lastFocusedElement) {
          appState.lastFocusedElement.focus();
        }
      };

      if (typeof gsap !== 'undefined' && !isReducedMotion) {
        gsap.to(poetryOverlay, { opacity: 0, duration: 0.32, ease: 'power2.in', onComplete: finish });
      } else {
        finish();
      }
    }

    cards.forEach((card) => {
      const activate = () => {
        const nodeIdx = Number(card.dataset.node);
        if (nodeIdx === 3) {
          openPoetryOverlay(card);
        } else {
          openNodeModal(nodeIdx, card);
        }
      };

      card.addEventListener('click', activate);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });

    if (modalClose) modalClose.addEventListener('click', closeNodeModal);
    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', (e) => {
        if (e.target === modalBackdrop) closeNodeModal();
      });
    }

    if (poetryClose) poetryClose.addEventListener('click', closePoetryOverlay);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (appState.activeModal === 'node') closeNodeModal();
        if (appState.activeModal === 'poetry') closePoetryOverlay();
      }
    });
  }

  /* ========================================================================
     8. SOBRE CSS 3D INTERACTIVO + ELEVACIÓN DE LA CARTA (GSAP)
     ======================================================================== */

  function initEnvelope() {
    const envelope = document.getElementById('envelope');
    const flap = document.getElementById('envelope-flap');
    const seal = document.getElementById('envelope-seal');
    const sheetPreview = document.getElementById('envelope-sheet-preview');
    const letterPaper = document.getElementById('letter-paper');
    const closeBtn = document.getElementById('letter-close-btn');
    const openLabel = document.getElementById('envelope-open-label');

    if (!envelope || !flap || !seal || !letterPaper) return;

    let isAnimating = false;

    function openEnvelope() {
      if (appState.envelopeOpen || isAnimating) return;
      isAnimating = true;
      appState.envelopeOpen = true;

      envelope.classList.add('is-open');
      envelope.setAttribute('aria-expanded', 'true');
      letterPaper.classList.add('is-visible');
      letterPaper.setAttribute('aria-hidden', 'false');

      if (openLabel) {
        openLabel.classList.add('is-hidden');
      }

      const paragraphs = letterPaper.querySelectorAll('.letter-paper__p, .letter-paper__footer');

      if (typeof gsap === 'undefined' || isReducedMotion) {
        flap.style.transform = 'rotateX(-180deg)';
        flap.style.zIndex = '1';
        seal.style.opacity = '0';
        letterPaper.style.opacity = '1';
        isAnimating = false;
        if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
        return;
      }

      gsap.set(letterPaper, { opacity: 0, y: 28, scale: 0.96 });
      gsap.set(paragraphs, { opacity: 0, y: 14 });

      const tl = gsap.timeline({
        onComplete: () => {
          isAnimating = false;
          if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
        },
      });

      tl.to(seal, {
        scale: 1.2,
        opacity: 0,
        duration: 0.35,
        ease: 'power2.in',
      })
        .to(
          flap,
          {
            rotateX: -180,
            duration: 0.85,
            ease: 'power3.inOut',
            onUpdate: function () {
              flap.style.zIndex = this.progress() > 0.45 ? '1' : '4';
            },
          },
          '-=0.12'
        )
        .to(
          sheetPreview,
          {
            y: -62,
            duration: 0.72,
            ease: 'power3.out',
          },
          '-=0.32'
        )
        .to(
          letterPaper,
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.78,
            ease: 'power3.out',
          },
          '-=0.36'
        )
        .to(
          paragraphs,
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.16,
            ease: 'power2.out',
          },
          '-=0.45'
        );
    }

    function closeEnvelope() {
      if (!appState.envelopeOpen || isAnimating) return;
      isAnimating = true;
      appState.envelopeOpen = false;

      envelope.classList.remove('is-open');
      envelope.setAttribute('aria-expanded', 'false');
      if (openLabel) {
        openLabel.classList.remove('is-hidden');
      }

      if (typeof gsap === 'undefined' || isReducedMotion) {
        letterPaper.classList.remove('is-visible');
        letterPaper.setAttribute('aria-hidden', 'true');
        flap.style.transform = 'rotateX(0deg)';
        flap.style.zIndex = '4';
        seal.style.opacity = '1';
        isAnimating = false;
        if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
        return;
      }

      gsap
        .timeline({
          onComplete: () => {
            letterPaper.classList.remove('is-visible');
            letterPaper.setAttribute('aria-hidden', 'true');
            isAnimating = false;
            if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
          },
        })
        .to(letterPaper, { opacity: 0, y: 18, scale: 0.97, duration: 0.35, ease: 'power2.in' })
        .to(sheetPreview, { y: 0, duration: 0.45, ease: 'power2.inOut' }, '-=0.15')
        .to(
          flap,
          {
            rotateX: 0,
            duration: 0.65,
            ease: 'power3.inOut',
            onUpdate: function () {
              flap.style.zIndex = this.progress() > 0.5 ? '4' : '1';
            },
          },
          '-=0.2'
        )
        .to(seal, { scale: 1, opacity: 1, duration: 0.35, ease: 'power2.out' }, '-=0.18');
    }

    envelope.addEventListener('click', () => {
      if (!appState.envelopeOpen) openEnvelope();
    });

    envelope.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !appState.envelopeOpen) {
        e.preventDefault();
        openEnvelope();
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeEnvelope();
      });
    }
  }

  /* ========================================================================
     9. CIERRE INTERACTIVO — SLIDER TÁCTIL + PULSO 3D + CONFETTI + VIBRATE
     ======================================================================== */

  let sharedAudioCtx = null;

  function ensureAudioContext() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!sharedAudioCtx) {
        sharedAudioCtx = new AudioCtx();
      }
      if (sharedAudioCtx.state === 'suspended') {
        const resumePromise = sharedAudioCtx.resume();
        if (resumePromise && typeof resumePromise.catch === 'function') {
          resumePromise.catch(() => {});
        }
      }
      return sharedAudioCtx;
    } catch (_err) {
      return null;
    }
  }

  function playSliderChime() {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.16, now);
      master.connect(ctx.destination);

      // Arpegio cálido tipo celesta / campanilla suave (Do mayor 9)
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.085;
        const duration = 1.65;

        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();
        const overtoneGain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, start);
        overtoneGain.gain.setValueAtTime(0.12, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.28 / (1 + idx * 0.14), start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

        osc.connect(gain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(master);

        osc.start(start);
        overtone.start(start);
        osc.stop(start + duration + 0.05);
        overtone.stop(start + duration + 0.05);
      });
    } catch (_err) {
      // Ignorar si el navegador restringe el audio
    }
  }

  function fireCelebrationConfetti() {
    if (isReducedMotion) return;
    if (typeof confetti !== 'function') return;

    const isMobile = window.innerWidth < 768;
    const palette = ['#e8b4bc', '#f4d4a4', '#d9385a', '#fff5f7'];

    try {
      confetti({
        particleCount: isMobile ? 28 : 48,
        spread: isMobile ? 58 : 68,
        startVelocity: isMobile ? 26 : 32,
        gravity: 0.78,
        ticks: isMobile ? 160 : 220,
        scalar: isMobile ? 0.8 : 0.85,
        origin: { x: 0.5, y: 0.68 },
        colors: palette,
        disableForReducedMotion: true,
        useWorker: false,
        zIndex: 40,
      });
    } catch (_err) {
      // Ignorar errores de canvas-confetti en iOS/Android
    }
  }

  function initFinaleSlider() {
    const track = document.getElementById('slide-track');
    const thumb = document.getElementById('slide-thumb');
    const fill = document.getElementById('slide-fill');
    const text = document.getElementById('slide-text');
    const reveal = document.getElementById('finale-reveal');

    if (!track || !thumb || !fill || !reveal) return;

    let dragging = false;
    let activePointerId = null;
    let currentRatio = 0;

    function getMaxTravel() {
      const padding = 10;
      return Math.max(1, track.clientWidth - thumb.offsetWidth - padding);
    }

    function releaseCapture(pointerId) {
      if (pointerId == null || typeof track.releasePointerCapture !== 'function') return;
      try {
        if (typeof track.hasPointerCapture !== 'function' || track.hasPointerCapture(pointerId)) {
          track.releasePointerCapture(pointerId);
        }
      } catch (_err) {
        // Ignorar
      }
    }

    function applyRatio(ratio) {
      const clamped = Math.max(0, Math.min(1, ratio));
      currentRatio = clamped;
      const maxX = getMaxTravel();
      thumb.style.transform = `translate3d(${clamped * maxX}px, 0, 0)`;
      fill.style.width = `${Math.min(100, clamped * 100 + 14)}%`;
      if (text) {
        text.style.opacity = `${Math.max(0, 1 - clamped * 1.45)}`;
      }
      track.setAttribute('aria-valuenow', String(Math.round(clamped * 100)));
    }

    function triggerComplete() {
      if (appState.sliderCompleted) return;
      appState.sliderCompleted = true;
      dragging = false;
      releaseCapture(activePointerId);
      activePointerId = null;

      applyRatio(1);
      track.classList.add('is-complete');

      // Asegurar visibilidad del contenedor final + botón WhatsApp antes de efectos secundarios
      reveal.classList.add('is-visible');
      reveal.setAttribute('aria-hidden', 'false');
      reveal.style.visibility = 'visible';

      if (typeof gsap !== 'undefined' && !isReducedMotion) {
        try {
          gsap.killTweensOf(reveal);
          gsap.fromTo(
            reveal,
            { opacity: 0, y: 20 },
            {
              opacity: 1,
              y: 0,
              duration: 0.75,
              ease: 'power3.out',
              clearProps: 'transform',
              onComplete: () => {
                reveal.style.opacity = '1';
                try {
                  if (appState.lenis && typeof appState.lenis.resize === 'function') {
                    appState.lenis.resize();
                  }
                } catch (_err) {
                  // Ignorar
                }
              },
            }
          );
        } catch (_err) {
          reveal.style.opacity = '1';
          reveal.style.transform = 'none';
        }
      } else {
        reveal.style.opacity = '1';
        reveal.style.transform = 'none';
      }

      safeVibrate(50);

      if (typeof gsap !== 'undefined' && !isReducedMotion) {
        try {
          gsap.fromTo(
            sceneState,
            { pulse: 0 },
            {
              pulse: window.innerWidth < 768 ? 0.65 : 1,
              duration: 1.55,
              ease: 'power2.out',
              onComplete: () => {
                sceneState.pulse = 0;
              },
            }
          );
        } catch (_err) {
          sceneState.pulse = 0;
        }
      }

      playSliderChime();
      fireCelebrationConfetti();

      try {
        if (appState.lenis && typeof appState.lenis.resize === 'function') {
          appState.lenis.resize();
        }
      } catch (_err) {
        // Ignorar
      }
    }

    function resetSlider() {
      if (appState.sliderCompleted) return;
      if (typeof gsap !== 'undefined' && !isReducedMotion) {
        const state = { r: currentRatio };
        gsap.to(state, {
          r: 0,
          duration: 0.5,
          ease: 'elastic.out(1, 0.72)',
          onUpdate: () => applyRatio(state.r),
        });
      } else {
        applyRatio(0);
      }
    }

    function ratioFromClientX(clientX) {
      const rect = track.getBoundingClientRect();
      const thumbHalf = thumb.offsetWidth / 2;
      const offset = clientX - rect.left - thumbHalf - 5;
      return offset / getMaxTravel();
    }

    track.addEventListener('pointerdown', (e) => {
      if (appState.sliderCompleted) return;
      ensureAudioContext();
      dragging = true;
      activePointerId = e.pointerId;
      if (typeof track.setPointerCapture === 'function') {
        try {
          track.setPointerCapture(e.pointerId);
        } catch (_err) {
          // Ignorar
        }
      }
      applyRatio(ratioFromClientX(e.clientX));
    });

    track.addEventListener('pointermove', (e) => {
      if (!dragging || appState.sliderCompleted) return;
      if (activePointerId != null && e.pointerId !== activePointerId) return;
      if (e.cancelable) e.preventDefault();
      const r = ratioFromClientX(e.clientX);
      applyRatio(r);
      if (r >= 0.88) {
        triggerComplete();
      }
    });

    track.addEventListener(
      'touchmove',
      (e) => {
        if (!dragging || appState.sliderCompleted) return;
        if (e.cancelable) e.preventDefault();
        if (e.touches && e.touches[0]) {
          const r = ratioFromClientX(e.touches[0].clientX);
          applyRatio(r);
          if (r >= 0.88) {
            triggerComplete();
          }
        }
      },
      { passive: false }
    );

    function endDrag(e) {
      if (!dragging || appState.sliderCompleted) return;
      if (e && e.pointerId != null && activePointerId != null && e.pointerId !== activePointerId) {
        return;
      }
      dragging = false;
      releaseCapture(activePointerId);
      activePointerId = null;
      if (currentRatio >= 0.86) {
        triggerComplete();
      } else {
        resetSlider();
      }
    }

    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    track.addEventListener('touchend', endDrag, { passive: true });
    track.addEventListener('touchcancel', endDrag, { passive: true });

    track.addEventListener('keydown', (e) => {
      if (appState.sliderCompleted) return;
      ensureAudioContext();
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const anim = { r: currentRatio };
        if (typeof gsap !== 'undefined' && !isReducedMotion) {
          gsap.to(anim, {
            r: 1,
            duration: 0.55,
            ease: 'power2.inOut',
            onUpdate: () => applyRatio(anim.r),
            onComplete: triggerComplete,
          });
        } else {
          triggerComplete();
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = Math.min(1, currentRatio + 0.2);
        applyRatio(next);
        if (next >= 0.88) triggerComplete();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        applyRatio(Math.max(0, currentRatio - 0.2));
      }
    });

    window.addEventListener('resize', () => {
      if (appState.sliderCompleted) {
        applyRatio(1);
      } else {
        applyRatio(currentRatio);
      }
    });
  }

  /* ========================================================================
     10. INICIALIZACIÓN PRINCIPAL
     ======================================================================== */

  function boot() {
    initWhatsAppLink();
    initCursorAura();
    initThreeScene();
    initConstellation();
    initEnvelope();
    initFinaleSlider();
    initIntro(() => {
      initScrollExperience();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
