(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI elements
  const scoreEl = document.getElementById("score");
  const highScoreEl = document.getElementById("highScore");
  const levelEl = document.getElementById("level");
  const timerEl = document.getElementById("timer");
  const livesEl = document.getElementById("lives");
  const startOverlay = document.getElementById("startOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const winOverlay = document.getElementById("winOverlay");
  const winFinalScoreEl = document.getElementById("winFinalScore");
  const winHighScoreEl = document.getElementById("winHighScore");
  const winRestartBtn = document.getElementById("winRestartBtn");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const gameOverTitleEl = document.getElementById("gameOverTitle");
  const finalScoreEl = document.getElementById("finalScore");
  const finalHighScoreEl = document.getElementById("finalHighScore");
  const startBtn = document.getElementById("startBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const hudRestartBtn = document.getElementById("hudRestartBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const restartBtn = document.getElementById("restartBtn");
  const touchLeftBtn = document.getElementById("touchLeftBtn");
  const touchRightBtn = document.getElementById("touchRightBtn");

  // Game constants
  const W = canvas.width;
  const H = canvas.height;
  const MAX_LIVES = 3;
  const LEVEL_TIME = 60; // seconds
  const HIGH_SCORE_KEY = "sky_catcher_high_score";

  const ITEM_TYPES = [
    { type: "star", emoji: "⭐", points: 10, radius: 18, speed: 2.6, weight: 30, danger: false },
    { type: "coin", emoji: "🪙", points: 25, radius: 18, speed: 3.1, weight: 18, danger: false },
    { type: "apple", emoji: "🍎", points: 15, radius: 18, speed: 2.8, weight: 14, danger: false },
    { type: "strawberry", emoji: "🍓", points: 20, radius: 17, speed: 3.0, weight: 11, danger: false },
    { type: "orange", emoji: "🍊", points: 15, radius: 18, speed: 2.9, weight: 9, danger: false },
    { type: "gem", emoji: "💎", points: 50, radius: 19, speed: 3.8, weight: 6, danger: false },
    { type: "bomb", emoji: "💣", points: 0, radius: 18, speed: 3.3, weight: 10, danger: true },
    { type: "lightning", emoji: "⚡", points: 0, radius: 18, speed: 3.9, weight: 5, danger: true },
    { type: "fire", emoji: "🔥", points: 0, radius: 18, speed: 3.6, weight: 5, danger: true },
  ];

  // Decorative background clouds (layered for depth)
  const clouds = [
    { x: 50, y: 115, scale: 1.05, speed: 0.22, opacity: 0.85 },
    { x: 310, y: 175, scale: 0.9, speed: 0.16, opacity: 0.78 },
    { x: 165, y: 270, scale: 1.25, speed: 0.12, opacity: 0.65 },
    { x: 390, y: 365, scale: 0.78, speed: 0.2, opacity: 0.72 },
    { x: 90, y: 445, scale: 0.95, speed: 0.14, opacity: 0.55 },
  ];

  // Game state
  let score = 0;
  let highScore = Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0;
  let level = 1;
  let lives = MAX_LIVES;
  let timeLeft = LEVEL_TIME;
  let isRunning = false;
  let isPaused = false;
  let animationId = null;
  let spawnTimer = 0;
  let items = [];
  let floatingTexts = [];
  let basketBounce = 0;
  let dangerFlash = 0;
  let lastTime = 0;

  // Static sky obstacles (deflect falling objects gently)
  const obstacles = [
    { x: 92, y: 260, width: 92, height: 18 },
    { x: 296, y: 390, width: 92, height: 18 },
  ];

  // Player basket character
  const player = {
    width: 104,
    height: 44,
    x: W / 2 - 52,
    y: H - 72,
    speed: 7,
  };

  // Input state
  const keys = { left: false, right: false };

  // --- Sound Effects & Background Music (Web Audio API) ---
  let audioCtx = null;
  let bgMusicInterval = null;
  let bgStep = 0;
  const BG_NOTES = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 698.46];

  function ensureAudio() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioCtx = new AudioCtx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playTone(freq, duration, type = "sine", volume = 0.08, delay = 0) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playCatchSound() {
    ensureAudio();
    playTone(587.33, 0.12, "triangle", 0.12, 0);
    playTone(880.0, 0.18, "triangle", 0.1, 0.06);
  }

  function playDangerSound() {
    ensureAudio();
    playTone(180, 0.22, "sawtooth", 0.11, 0);
    playTone(110, 0.28, "sawtooth", 0.09, 0.08);
  }

  function playGameOverSound() {
    ensureAudio();
    playTone(440, 0.2, "triangle", 0.12, 0);
    playTone(349.23, 0.2, "triangle", 0.12, 0.18);
    playTone(261.63, 0.42, "triangle", 0.14, 0.36);
  }

  function playWinSound() {
    ensureAudio();
    playTone(523.25, 0.14, "triangle", 0.12, 0);
    playTone(659.25, 0.14, "triangle", 0.12, 0.12);
    playTone(783.99, 0.16, "triangle", 0.12, 0.24);
    playTone(1046.5, 0.4, "triangle", 0.15, 0.38);
  }

  function startBgMusic() {
    ensureAudio();
    stopBgMusic();
    bgStep = 0;
    bgMusicInterval = setInterval(() => {
      if (!isRunning) return;
      const freq = BG_NOTES[bgStep % BG_NOTES.length];
      playTone(freq, 0.22, "sine", 0.03);
      bgStep += 1;
    }, 320);
  }

  function stopBgMusic() {
    if (bgMusicInterval) {
      clearInterval(bgMusicInterval);
      bgMusicInterval = null;
    }
  }

  highScoreEl.textContent = highScore;

  // --- Helpers ---
  function updateHUD() {
    scoreEl.textContent = score;
    highScoreEl.textContent = highScore;
    levelEl.textContent = level;
    const secs = Math.max(0, Math.ceil(timeLeft));
    timerEl.textContent = `${secs}s`;
    timerEl.classList.toggle("timer-low", secs <= 10 && isRunning);
    livesEl.textContent = "❤️".repeat(Math.max(0, lives)) + "🖤".repeat(Math.max(0, MAX_LIVES - lives));
  }

  function pickItemType() {
    // Level 1 uses simpler, friendly falling objects with fewer hazards
    const pool =
      level === 1
        ? ITEM_TYPES.filter((it) => ["star", "coin", "apple", "bomb"].includes(it.type))
        : ITEM_TYPES;
    const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
    let r = Math.random() * totalWeight;
    for (const item of pool) {
      if (r < item.weight) return item;
      r -= item.weight;
    }
    return pool[0];
  }

  function getDifficulty(currentLevel) {
    return {
      speedBoost: (currentLevel - 1) * 0.6,
      spawnInterval: Math.max(360, 1020 - (currentLevel - 1) * 95),
      simultaneousCount: currentLevel >= 4 ? 3 : currentLevel >= 2 ? 2 : 1,
      hazardSpeedBoost: Math.max(0, currentLevel - 1) * 0.45,
    };
  }

  function spawnItem(avoidX = null) {
    const base = pickItemType();
    const diff = getDifficulty(level);
    let baseX = base.radius + Math.random() * (W - base.radius * 2);
    // Keep simultaneous Level 2+ spawns separated horizontally
    if (avoidX !== null && Math.abs(baseX - avoidX) < 90) {
      baseX = avoidX < W / 2 ? avoidX + 120 + Math.random() * 80 : avoidX - 120 - Math.random() * 80;
      baseX = Math.max(base.radius, Math.min(W - base.radius, baseX));
    }
    const isMovingHazard = base.danger && level >= 2;
    items.push({
      ...base,
      x: baseX,
      baseX,
      y: -base.radius * 2,
      vy: base.speed + diff.speedBoost + Math.random() * 0.8,
      vx: isMovingHazard
        ? (Math.random() < 0.5 ? -1 : 1) * (1.8 + diff.hazardSpeedBoost + Math.random() * 0.9)
        : 0,
      rotation: 0,
      vr: (Math.random() - 0.5) * 0.05,
      swayAmp: base.danger ? 0 : 6 + Math.random() * 8,
      swaySpeed: 0.02 + Math.random() * 0.02,
      swayPhase: Math.random() * Math.PI * 2,
    });
    return baseX;
  }

  function addFloatingText(text, x, y, color) {
    floatingTexts.push({ text, x, y, color, alpha: 1, vy: -1.4 });
  }

  function clampPlayer() {
    const margin = 6; // Keep the outer basket rim inside the canvas
    if (player.x < margin) player.x = margin;
    if (player.x + player.width > W - margin) player.x = W - margin - player.width;
  }

  // --- Game lifecycle ---
  function startGame() {
    score = 0;
    level = 1;
    lives = MAX_LIVES;
    timeLeft = LEVEL_TIME;
    items = [];
    floatingTexts = [];
    basketBounce = 0;
    dangerFlash = 0;
    spawnTimer = 0;
    player.x = W / 2 - player.width / 2;
    isRunning = true;
    isPaused = false;
    pauseBtn.textContent = "⏸";
    lastTime = performance.now();

    startOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    winOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    updateHUD();
    startBgMusic();

    if (animationId) cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(gameLoop);
  }

  function togglePause() {
    if (!isRunning) return;
    isPaused = !isPaused;
    if (isPaused) {
      pauseOverlay.classList.remove("hidden");
      pauseBtn.textContent = "▶";
      stopBgMusic();
      if (animationId) cancelAnimationFrame(animationId);
    } else {
      pauseOverlay.classList.add("hidden");
      pauseBtn.textContent = "⏸";
      lastTime = performance.now();
      startBgMusic();
      animationId = requestAnimationFrame(gameLoop);
    }
  }

  function winGame() {
    isRunning = false;
    isPaused = false;
    pauseOverlay.classList.add("hidden");
    pauseBtn.textContent = "⏸";
    stopBgMusic();
    playWinSound();
    if (score > highScore) {
      highScore = score;
      localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
    }
    updateHUD();
    winFinalScoreEl.textContent = score;
    winHighScoreEl.textContent = highScore;
    winOverlay.classList.remove("hidden");
  }

  function endGame(reason = "Game Over") {
    isRunning = false;
    isPaused = false;
    pauseOverlay.classList.add("hidden");
    pauseBtn.textContent = "⏸";
    stopBgMusic();
    playGameOverSound();
    if (score > highScore) {
      highScore = score;
      localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
    }
    updateHUD();
    gameOverTitleEl.textContent = reason;
    finalScoreEl.textContent = score;
    finalHighScoreEl.textContent = highScore;
    gameOverOverlay.classList.remove("hidden");
  }

  function isCollidingWithBasket(item) {
    const hitY =
      item.y + item.radius >= player.y &&
      item.y - item.radius <= player.y + player.height;
    const hitX =
      item.x + item.radius * 0.7 >= player.x &&
      item.x - item.radius * 0.7 <= player.x + player.width;
    return hitX && hitY;
  }

  const DANGER_MESSAGES = {
    bomb: "⚠️ Bomb! -1 Life",
    lightning: "⚠️ Lightning! -1 Life",
    fire: "⚠️ Fire! -1 Life",
  };

  function handleCollision(item) {
    if (item.danger) {
      // Dangerous object: lose a life, flash warning, and check for game over
      lives -= 1;
      dangerFlash = 1;
      playDangerSound();
      const msg = DANGER_MESSAGES[item.type] || "⚠️ Danger! -1 Life";
      addFloatingText(msg, Math.max(85, Math.min(W - 85, item.x)), player.y - 16, "#ff4d4d");
      updateHUD();
      if (lives <= 0) {
        endGame("Out of Lives!");
        return true;
      }
      return false;
    }

    // Good object: award points, update best score & level
    score += item.points;
    playCatchSound();
    if (score > highScore) {
      highScore = score;
      localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
    }
    const newLevel = 1 + Math.floor(score / 150);
    if (newLevel > level) {
      level = newLevel;
      addFloatingText(`🎉 Level ${level}! Faster!`, W / 2, H * 0.38, "#ffd166");
    }
    basketBounce = 1;
    addFloatingText(`+${item.points}`, item.x, player.y - 10, "#fff3b0");
    updateHUD();
    scoreEl.classList.remove("score-pop");
    void scoreEl.offsetWidth; // Restart animation on rapid catches
    scoreEl.classList.add("score-pop");
    return false;
  }

  // --- Update & Render ---
  function update(dt) {
    const scale = dt / 16.67;

    // Countdown timer
    timeLeft -= dt / 1000;
    if (timeLeft <= 0) {
      timeLeft = 0;
      winGame();
      return;
    }
    updateHUD();

    // Keyboard movement
    if (keys.left) player.x -= player.speed * scale;
    if (keys.right) player.x += player.speed * scale;
    clampPlayer();

    // Update decorative clouds
    for (const c of clouds) {
      c.x += c.speed * scale;
      if (c.x - 60 * c.scale > W) c.x = -60 * c.scale;
    }

    // Spawn items faster as level increases (scales with getDifficulty)
    const diff = getDifficulty(level);
    spawnTimer += dt;
    if (spawnTimer >= diff.spawnInterval) {
      let lastX = null;
      for (let s = 0; s < diff.simultaneousCount; s++) {
        lastX = spawnItem(lastX);
      }
      spawnTimer = 0;
    }

    // Update falling items
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      item.y += item.vy * scale;
      item.rotation += item.vr * scale;
      if (item.vx) {
        item.x += item.vx * scale;
        if (item.x - item.radius < 0) {
          item.x = item.radius;
          item.vx = Math.abs(item.vx);
        } else if (item.x + item.radius > W) {
          item.x = W - item.radius;
          item.vx = -Math.abs(item.vx);
        }
      } else if (item.swayAmp > 0) {
        item.swayPhase += item.swaySpeed * scale;
        item.x = item.baseX + Math.sin(item.swayPhase) * item.swayAmp;
      }

      // Gentle deflection off static sky obstacles
      for (const obs of obstacles) {
        const withinX = item.x + item.radius * 0.6 > obs.x && item.x - item.radius * 0.6 < obs.x + obs.width;
        const hittingTop =
          item.y + item.radius >= obs.y &&
          item.y + item.radius <= obs.y + obs.height + item.vy * scale;
        if (withinX && hittingTop) {
          const obsCenter = obs.x + obs.width / 2;
          const pushDir = item.x < obsCenter ? -1 : 1;
          item.baseX += pushDir * 24;
          item.x += pushDir * 24;
          item.y = obs.y - item.radius;
        }
      }

      // Check collision with basket
      if (isCollidingWithBasket(item)) {
        const gameEnded = handleCollision(item);
        items.splice(i, 1);
        if (gameEnded) return;
        continue;
      }

      // Remove off-screen items
      if (item.y - item.radius > H) {
        items.splice(i, 1);
      }
    }

    // Decay basket catch bounce & danger flash
    if (basketBounce > 0) {
      basketBounce = Math.max(0, basketBounce - 0.12 * scale);
    }
    if (dangerFlash > 0) {
      dangerFlash = Math.max(0, dangerFlash - 0.06 * scale);
    }

    // Update floating score texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * scale;
      ft.alpha -= 0.025 * scale;
      if (ft.alpha <= 0) floatingTexts.splice(i, 1);
    }
  }

  function drawCloud(x, y, scale, opacity = 0.75) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Soft shadow underside
    ctx.fillStyle = `rgba(173, 216, 240, ${opacity * 0.55})`;
    ctx.beginPath();
    ctx.arc(0, 6, 22, 0, Math.PI * 2);
    ctx.arc(24, 2, 26, 0, Math.PI * 2);
    ctx.arc(50, 6, 21, 0, Math.PI * 2);
    ctx.arc(24, 10, 22, 0, Math.PI * 2);
    ctx.fill();

    // Bright fluffy top
    ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.arc(22, -10, 26, 0, Math.PI * 2);
    ctx.arc(48, -1, 20, 0, Math.PI * 2);
    ctx.arc(22, 4, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSun() {
    const sunX = W - 82;
    const sunY = 108;

    // Outer glow
    const glow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 115);
    glow.addColorStop(0, "rgba(255, 248, 196, 0.95)");
    glow.addColorStop(0.35, "rgba(255, 224, 102, 0.42)");
    glow.addColorStop(1, "rgba(255, 224, 102, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 115, 0, Math.PI * 2);
    ctx.fill();

    // Sun core
    const core = ctx.createRadialGradient(sunX - 6, sunY - 6, 6, sunX, sunY, 34);
    core.addColorStop(0, "#fffdf0");
    core.addColorStop(1, "#ffd166");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHills() {
    // Far soft hill
    ctx.fillStyle = "rgba(116, 198, 157, 0.45)";
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, H - 72);
    ctx.quadraticCurveTo(W * 0.25, H - 120, W * 0.55, H - 75);
    ctx.quadraticCurveTo(W * 0.82, H - 35, W, H - 82);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Near lush hill
    ctx.fillStyle = "rgba(64, 145, 108, 0.55)";
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, H - 42);
    ctx.quadraticCurveTo(W * 0.3, H - 82, W * 0.62, H - 44);
    ctx.quadraticCurveTo(W * 0.85, H - 16, W, H - 48);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawPlayer() {
    const bounceOffset = Math.sin(basketBounce * Math.PI) * 6;
    const x = player.x;
    const y = player.y + bounceOffset;
    const w = player.width;
    const h = player.height;
    const cx = x + w / 2;

    ctx.save();

    // Ground shadow under the basket
    ctx.fillStyle = "rgba(11, 19, 43, 0.28)";
    ctx.beginPath();
    ctx.ellipse(cx, y + h + 4, w * 0.44, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tapered basket body
    const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
    bodyGrad.addColorStop(0, "#f4a261");
    bodyGrad.addColorStop(0.55, "#d68c45");
    bodyGrad.addColorStop(1, "#9c5a2b");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#5c3317";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(x + 2, y + 6);
    ctx.lineTo(x + w - 2, y + 6);
    ctx.lineTo(x + w - 14, y + h);
    ctx.quadraticCurveTo(cx, y + h + 6, x + 14, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Woven crosshatch pattern (clipped to basket body)
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(92, 51, 23, 0.35)";
    ctx.lineWidth = 2;
    for (let i = x; i <= x + w; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, y + 6);
      ctx.lineTo(i - 6, y + h + 4);
      ctx.stroke();
    }
    for (let j = y + 16; j < y + h; j += 10) {
      ctx.beginPath();
      ctx.moveTo(x, j);
      ctx.lineTo(x + w, j);
      ctx.stroke();
    }
    ctx.restore();

    // Thick basket rim
    const rimGrad = ctx.createLinearGradient(x - 6, y - 4, x - 6, y + 10);
    rimGrad.addColorStop(0, "#ffe599");
    rimGrad.addColorStop(0.6, "#e9a95b");
    rimGrad.addColorStop(1, "#b56a2c");
    ctx.fillStyle = rimGrad;
    ctx.strokeStyle = "#5c3317";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x - 6, y - 2, w + 12, 12, 6);
    ctx.fill();
    ctx.stroke();

    // Cute basket character face
    const eyeY = y + h * 0.56;
    ctx.fillStyle = "#2b1810";
    ctx.beginPath();
    ctx.arc(cx - 16, eyeY, 4.2, 0, Math.PI * 2);
    ctx.arc(cx + 16, eyeY, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Eye sparkles
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx - 14.5, eyeY - 1.5, 1.5, 0, Math.PI * 2);
    ctx.arc(cx + 17.5, eyeY - 1.5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Happy smile
    ctx.strokeStyle = "#2b1810";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, eyeY + 2, 9, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Rosy cheeks
    ctx.fillStyle = "rgba(255, 117, 143, 0.55)";
    ctx.beginPath();
    ctx.ellipse(cx - 26, eyeY + 5, 5, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, eyeY + 5, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawObstacles() {
    for (const obs of obstacles) {
      ctx.save();
      // Subtle shadow
      ctx.fillStyle = "rgba(11, 19, 43, 0.22)";
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y + 4, obs.width, obs.height, 9);
      ctx.fill();

      // Static wooden sky ledge
      const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.height);
      grad.addColorStop(0, "#ffe599");
      grad.addColorStop(0.55, "#c98a4b");
      grad.addColorStop(1, "#8d5524");
      ctx.fillStyle = grad;
      ctx.strokeStyle = "#5c3317";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.width, obs.height, 9);
      ctx.fill();
      ctx.stroke();

      // Small end bolts
      ctx.fillStyle = "#fff3b0";
      ctx.beginPath();
      ctx.arc(obs.x + 10, obs.y + obs.height / 2, 2.2, 0, Math.PI * 2);
      ctx.arc(obs.x + obs.width - 10, obs.y + obs.height / 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function draw() {
    // Bright sky background gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#0077b6");
    sky.addColorStop(0.35, "#00b4d8");
    sky.addColorStop(0.72, "#90e0ef");
    sky.addColorStop(1, "#e0fbfc");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Sun & layered clouds
    drawSun();
    for (const c of clouds) {
      drawCloud(c.x, c.y, c.scale, c.opacity);
    }
    drawHills();
    drawObstacles();

    // Items with distinct appearance for good vs. dangerous objects
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.012);
    for (const item of items) {
      ctx.save();
      ctx.translate(item.x, item.y);
      if (item.danger) {
        // Distinct red warning aura + ring
        ctx.beginPath();
        ctx.arc(0, 0, item.radius * (1.2 + pulse * 0.16), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(220, 38, 38, ${0.28 + pulse * 0.18})`;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "rgba(255, 77, 77, 0.9)";
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, item.radius * 1.15, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
        ctx.fill();
      }
      ctx.rotate(item.rotation);
      ctx.font = `${item.radius * 1.9}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
      ctx.fillText(item.emoji, 0, 0);
      ctx.restore();
    }

    // Player basket
    drawPlayer();

    // Red warning flash on dangerous hit
    if (dangerFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(220, 38, 38, ${dangerFlash * 0.28})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Floating score popups
    ctx.font = "700 20px 'Segoe UI', system-ui, sans-serif";
    for (const ft of floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.alpha);
      ctx.fillStyle = ft.color;
      ctx.shadowColor = "rgba(0,0,0,0.4)";
      ctx.shadowBlur = 4;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function gameLoop(now) {
    if (!isRunning || isPaused) return;
    const dt = Math.min(48, now - lastTime);
    lastTime = now;

    update(dt);
    draw();

    if (isRunning) {
      animationId = requestAnimationFrame(gameLoop);
    }
  }

  // --- Controls ---
  window.addEventListener("keydown", (e) => {
    if ((e.key === "p" || e.key === "P" || e.key === "Escape") && isRunning) {
      togglePause();
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
    }
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
  });

  function movePlayerToClientX(clientX) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const x = (clientX - rect.left) * scaleX;
    player.x = x - player.width / 2;
    clampPlayer();
  }

  canvas.addEventListener("mousemove", (e) => {
    if (isRunning) movePlayerToClientX(e.clientX);
  });

  canvas.addEventListener("touchmove", (e) => {
    if (isRunning && e.touches.length > 0) {
      e.preventDefault();
      movePlayerToClientX(e.touches[0].clientX);
    }
  }, { passive: false });

  startBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", togglePause);
  hudRestartBtn.addEventListener("click", startGame);
  resumeBtn.addEventListener("click", togglePause);
  winRestartBtn.addEventListener("click", startGame);
  restartBtn.addEventListener("click", startGame);

  function bindTouchButton(btn, keyName) {
    if (!btn) return;
    const press = (e) => {
      e.preventDefault();
      keys[keyName] = true;
    };
    const release = () => {
      keys[keyName] = false;
    };
    btn.addEventListener("touchstart", press, { passive: false });
    btn.addEventListener("touchend", release);
    btn.addEventListener("touchcancel", release);
    btn.addEventListener("mousedown", press);
    btn.addEventListener("mouseup", release);
    btn.addEventListener("mouseleave", release);
  }

  bindTouchButton(touchLeftBtn, "left");
  bindTouchButton(touchRightBtn, "right");

  // Initial background frame
  draw();
})();
