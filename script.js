(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI elements
  const scoreEl = document.getElementById("score");
  const highScoreEl = document.getElementById("highScore");
  const levelEl = document.getElementById("level");
  const livesEl = document.getElementById("lives");
  const startOverlay = document.getElementById("startOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const finalScoreEl = document.getElementById("finalScore");
  const finalHighScoreEl = document.getElementById("finalHighScore");
  const startBtn = document.getElementById("startBtn");
  const restartBtn = document.getElementById("restartBtn");

  // Game constants
  const W = canvas.width;
  const H = canvas.height;
  const MAX_LIVES = 3;
  const HIGH_SCORE_KEY = "sky_catcher_high_score";

  const ITEM_TYPES = [
    { type: "star", emoji: "⭐", points: 10, radius: 18, speed: 2.6, weight: 50 },
    { type: "coin", emoji: "🪙", points: 25, radius: 18, speed: 3.1, weight: 25 },
    { type: "gem", emoji: "💎", points: 50, radius: 19, speed: 3.8, weight: 10 },
    { type: "bomb", emoji: "💣", points: 0, radius: 18, speed: 3.3, weight: 15 },
  ];

  // Decorative background clouds
  const clouds = [
    { x: 60, y: 120, scale: 1.0, speed: 0.2 },
    { x: 320, y: 200, scale: 0.85, speed: 0.15 },
    { x: 180, y: 340, scale: 1.2, speed: 0.1 },
    { x: 410, y: 460, scale: 0.75, speed: 0.18 },
  ];

  // Game state
  let score = 0;
  let highScore = Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0;
  let level = 1;
  let lives = MAX_LIVES;
  let isRunning = false;
  let animationId = null;
  let spawnTimer = 0;
  let items = [];
  let floatingTexts = [];
  let lastTime = 0;

  // Player basket
  const player = {
    width: 96,
    height: 24,
    x: W / 2 - 48,
    y: H - 64,
    speed: 7,
  };

  // Input state
  const keys = { left: false, right: false };

  highScoreEl.textContent = highScore;

  // --- Helpers ---
  function updateHUD() {
    scoreEl.textContent = score;
    highScoreEl.textContent = highScore;
    levelEl.textContent = level;
    livesEl.textContent = "❤️".repeat(Math.max(0, lives)) + "🖤".repeat(Math.max(0, MAX_LIVES - lives));
  }

  function pickItemType() {
    const totalWeight = ITEM_TYPES.reduce((sum, item) => sum + item.weight, 0);
    let r = Math.random() * totalWeight;
    for (const item of ITEM_TYPES) {
      if (r < item.weight) return item;
      r -= item.weight;
    }
    return ITEM_TYPES[0];
  }

  function spawnItem() {
    const base = pickItemType();
    const speedBoost = (level - 1) * 0.45;
    items.push({
      ...base,
      x: base.radius + Math.random() * (W - base.radius * 2),
      y: -base.radius * 2,
      vy: base.speed + speedBoost + Math.random() * 0.8,
      rotation: 0,
      vr: (Math.random() - 0.5) * 0.05,
    });
  }

  function addFloatingText(text, x, y, color) {
    floatingTexts.push({ text, x, y, color, alpha: 1, vy: -1.4 });
  }

  function clampPlayer() {
    if (player.x < 0) player.x = 0;
    if (player.x + player.width > W) player.x = W - player.width;
  }

  // --- Game lifecycle ---
  function startGame() {
    score = 0;
    level = 1;
    lives = MAX_LIVES;
    items = [];
    floatingTexts = [];
    spawnTimer = 0;
    player.x = W / 2 - player.width / 2;
    isRunning = true;
    lastTime = performance.now();

    startOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    updateHUD();

    if (animationId) cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(gameLoop);
  }

  function endGame() {
    isRunning = false;
    if (score > highScore) {
      highScore = score;
      localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
    }
    updateHUD();
    finalScoreEl.textContent = score;
    finalHighScoreEl.textContent = highScore;
    gameOverOverlay.classList.remove("hidden");
  }

  // --- Update & Render ---
  function update(dt) {
    const scale = dt / 16.67;

    // Keyboard movement
    if (keys.left) player.x -= player.speed * scale;
    if (keys.right) player.x += player.speed * scale;
    clampPlayer();

    // Update decorative clouds
    for (const c of clouds) {
      c.x += c.speed * scale;
      if (c.x - 60 * c.scale > W) c.x = -60 * c.scale;
    }

    // Spawn items faster as level increases
    const spawnInterval = Math.max(380, 1000 - (level - 1) * 75);
    spawnTimer += dt;
    if (spawnTimer >= spawnInterval) {
      spawnItem();
      spawnTimer = 0;
    }

    // Update falling items
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      item.y += item.vy * scale;
      item.rotation += item.vr * scale;

      // Check collision with basket
      const hitY = item.y + item.radius >= player.y && item.y - item.radius <= player.y + player.height;
      const hitX = item.x + item.radius * 0.7 >= player.x && item.x - item.radius * 0.7 <= player.x + player.width;

      if (hitX && hitY) {
        if (item.type === "bomb") {
          lives -= 1;
          addFloatingText("-1 ❤️", item.x, player.y - 10, "#ff6b6b");
          updateHUD();
          if (lives <= 0) {
            items.splice(i, 1);
            endGame();
            return;
          }
        } else {
          score += item.points;
          level = 1 + Math.floor(score / 150);
          addFloatingText(`+${item.points}`, item.x, player.y - 10, "#fff3b0");
          updateHUD();
        }
        items.splice(i, 1);
        continue;
      }

      // Remove off-screen items
      if (item.y - item.radius > H) {
        items.splice(i, 1);
      }
    }

    // Update floating score texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * scale;
      ft.alpha -= 0.025 * scale;
      if (ft.alpha <= 0) floatingTexts.splice(i, 1);
    }
  }

  function drawCloud(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.arc(22, -8, 26, 0, Math.PI * 2);
    ctx.arc(48, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    ctx.save();
    // Basket body
    const grad = ctx.createLinearGradient(player.x, player.y, player.x, player.y + player.height);
    grad.addColorStop(0, "#ffd166");
    grad.addColorStop(1, "#e07a5f");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(player.x, player.y, player.width, player.height, [6, 6, 14, 14]);
    ctx.fill();

    // Basket rim
    ctx.fillStyle = "#fff3b0";
    ctx.beginPath();
    ctx.roundRect(player.x - 4, player.y - 5, player.width + 8, 8, 4);
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    // Sky background
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#1d4e89");
    sky.addColorStop(0.55, "#3a86ff");
    sky.addColorStop(1, "#90e0ef");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Clouds
    for (const c of clouds) {
      drawCloud(c.x, c.y, c.scale);
    }

    // Items
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const item of items) {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.rotation);
      ctx.font = `${item.radius * 1.9}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
      ctx.fillText(item.emoji, 0, 0);
      ctx.restore();
    }

    // Player basket
    drawPlayer();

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
    if (!isRunning) return;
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
  restartBtn.addEventListener("click", startGame);

  // Initial background frame
  draw();
})();
