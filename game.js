/**
 * Cloud Balancer — Visual Foundation & Screen Controller
 * Manages screen states, canvas initialization, and ambient background visuals.
 */

const STORAGE_KEY = "cloud_balancer_progress_v1";

const GAME_STATES = {
  MENU: "menu",
  LEVELMAP: "levelmap",
  HOWTO: "howto",
  PLAYING: "playing",
  PAUSED: "paused",
  VICTORY: "victory",
  GAMEOVER: "gameover",
};

class CloudBalancerApp {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");

    this.screens = {
      [GAME_STATES.MENU]: document.getElementById("screen-menu"),
      [GAME_STATES.LEVELMAP]: document.getElementById("screen-levelmap"),
      [GAME_STATES.HOWTO]: document.getElementById("screen-howto"),
      [GAME_STATES.PAUSED]: document.getElementById("screen-pause"),
      [GAME_STATES.VICTORY]: document.getElementById("screen-victory"),
      [GAME_STATES.GAMEOVER]: document.getElementById("screen-gameover"),
    };

    this.canvasControls = document.getElementById("canvas-controls");
    this.hudScore = document.getElementById("hud-score");
    this.hudLoad = document.getElementById("hud-load");
    this.hudTimer = document.getElementById("hud-timer");
    this.finalScore = document.getElementById("final-score");
    this.victoryScore = document.getElementById("victory-score");
    this.victoryTitle = document.getElementById("victory-title");
    this.btnVictoryPrev = document.getElementById("btn-victory-prev");
    this.btnVictoryReplay = document.getElementById("btn-victory-replay");
    this.btnVictoryNext = document.getElementById("btn-victory-next");
    this.victoryCard = document.querySelector(".victory-card");
    this.btnNavPrev = document.getElementById("btn-nav-prev");
    this.btnNavNext = document.getElementById("btn-nav-next");

    this.state = GAME_STATES.MENU;
    this.previousState = GAME_STATES.MENU;
    this.currentLevel = 1;
    this.progress = this.loadProgress();
    this.soundEnabled = true;
    this.audioCtx = null;
    this.score = 0;
    this.load = 0;
    this.timeLeft = 45;
    this.lastTime = 0;
    this.elapsed = 0;
    this.gridOffset = 0;

    this.servers = [];
    this.packets = [];
    this.effects = [];
    this.level2Links = [];
    this.level2Pulses = [];
    this.spawnTimer = 0;
    this.nextPacketId = 1;
    this.draggingPacket = null;
    this.dragOffset = { x: 0, y: 0 };
    this.statusMessage = "";
    this.levelWon = false;

    this.clouds = [
      { x: 140, y: 115, scale: 1.0, speed: 8, alpha: 0.16 },
      { x: 480, y: 85, scale: 1.25, speed: 6, alpha: 0.12 },
      { x: 780, y: 135, scale: 0.9, speed: 10, alpha: 0.14 },
    ];

    this.networkLinks = [
      { x1: 71, y1: 420, x2: 240, y2: 465 },
      { x1: 240, y1: 465, x2: 480, y2: 445 },
      { x1: 480, y1: 445, x2: 720, y2: 465 },
      { x1: 720, y1: 465, x2: 889, y2: 410 },
    ];

    this.dataParticles = this.networkLinks.map((link, index) => ({
      linkIndex: index,
      t: index * 0.25,
      speed: 0.32 + (index % 2) * 0.14,
    }));

    this.bindEvents();
    this.syncLevelMapUI();
    this.setState(GAME_STATES.MENU);
    requestAnimationFrame((timestamp) => this.loop(timestamp));
  }

  bindEvents() {
    document.getElementById("btn-sound").addEventListener("click", (e) => {
      this.soundEnabled = !this.soundEnabled;
      e.currentTarget.textContent = this.soundEnabled ? "Sound: ON" : "Sound: OFF";
      e.currentTarget.setAttribute("aria-pressed", String(this.soundEnabled));
    });

    document.getElementById("btn-start").addEventListener("click", () => {
      this.setState(GAME_STATES.LEVELMAP);
    });

    document.getElementById("btn-level-map").addEventListener("click", () => {
      this.setState(GAME_STATES.LEVELMAP);
    });

    document.getElementById("btn-levelmap-back").addEventListener("click", () => {
      this.setState(GAME_STATES.MENU);
    });

    document.getElementById("btn-levelmap-close").addEventListener("click", () => {
      this.setState(GAME_STATES.MENU);
    });

    document.querySelectorAll(".level-node").forEach((node) => {
      node.addEventListener("click", () => {
        const level = Number(node.dataset.level);
        if (!this.isLevelUnlocked(level)) {
          node.classList.remove("shake");
          void node.offsetWidth;
          node.classList.add("shake");
          return;
        }

        node.classList.add("selecting");
        setTimeout(() => {
          node.classList.remove("selecting");
          this.startNewGame(level);
        }, 260);
      });
    });

    document.getElementById("btn-how-to").addEventListener("click", () => {
      this.setState(GAME_STATES.HOWTO);
    });

    document.getElementById("btn-howto-back").addEventListener("click", () => {
      this.goBack();
    });

    document.getElementById("btn-howto-close").addEventListener("click", () => {
      this.goBack();
    });

    document.getElementById("btn-pause").addEventListener("click", () => {
      if (this.state === GAME_STATES.PLAYING) {
        this.setState(GAME_STATES.PAUSED);
      }
    });

    document.getElementById("btn-nav-home").addEventListener("click", () => {
      this.setState(GAME_STATES.MENU);
    });

    document.getElementById("btn-nav-map").addEventListener("click", () => {
      this.setState(GAME_STATES.LEVELMAP);
    });

    document.getElementById("btn-nav-prev").addEventListener("click", () => {
      if (this.currentLevel > 1) {
        this.startNewGame(this.currentLevel - 1);
      }
    });

    document.getElementById("btn-nav-next").addEventListener("click", () => {
      const nextLevel = this.currentLevel + 1;
      if (nextLevel <= 3 && this.isLevelUnlocked(nextLevel)) {
        this.startNewGame(nextLevel);
      }
    });

    document.getElementById("btn-nav-restart").addEventListener("click", () => {
      this.startNewGame(this.currentLevel);
    });

    document.getElementById("btn-resume").addEventListener("click", () => {
      this.setState(GAME_STATES.PLAYING);
    });

    document.getElementById("btn-quit").addEventListener("click", () => {
      this.setState(GAME_STATES.MENU);
    });

    document.getElementById("btn-restart").addEventListener("click", () => {
      this.startNewGame(this.currentLevel);
    });

    document.getElementById("btn-gameover-menu").addEventListener("click", () => {
      this.setState(GAME_STATES.MENU);
    });

    document.getElementById("btn-victory-prev").addEventListener("click", () => {
      if (this.currentLevel > 1) {
        this.startNewGame(this.currentLevel - 1);
      }
    });

    document.getElementById("btn-victory-replay").addEventListener("click", () => {
      this.startNewGame(this.currentLevel);
    });

    document.getElementById("btn-victory-map").addEventListener("click", () => {
      this.setState(GAME_STATES.LEVELMAP);
    });

    document.getElementById("btn-victory-next").addEventListener("click", () => {
      const nextLevel = this.currentLevel + 1;
      if (nextLevel <= 3 && this.isLevelUnlocked(nextLevel)) {
        this.startNewGame(nextLevel);
      } else {
        this.setState(GAME_STATES.LEVELMAP);
      }
    });

    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (this.state === GAME_STATES.PLAYING) {
          this.setState(GAME_STATES.PAUSED);
        } else if (this.state === GAME_STATES.PAUSED) {
          this.setState(GAME_STATES.PLAYING);
        }
      }
    });

    this.canvas.addEventListener("pointerdown", (e) => this.onPointerDown(e));
    window.addEventListener("pointermove", (e) => this.onPointerMove(e));
    window.addEventListener("pointerup", (e) => this.onPointerUp(e));
    window.addEventListener("pointercancel", (e) => this.onPointerUp(e));
  }

  goBack() {
    const target = this.previousState && this.previousState !== this.state
      ? this.previousState
      : GAME_STATES.MENU;
    this.setState(target);
  }

  setState(nextState) {
    if (this.state !== nextState) {
      this.previousState = this.state;
    }
    this.state = nextState;

    Object.entries(this.screens).forEach(([key, element]) => {
      element.classList.toggle("active", key === nextState);
    });

    const isPlaying = nextState === GAME_STATES.PLAYING;
    this.canvasControls.classList.toggle("hidden", !isPlaying);
    if (isPlaying) {
      this.syncNavButtons();
    } else if (nextState === GAME_STATES.LEVELMAP) {
      this.syncLevelMapUI();
    }

    if (nextState === GAME_STATES.GAMEOVER) {
      this.finalScore.textContent = String(this.score);
    } else if (nextState === GAME_STATES.VICTORY) {
      this.playSound("victory");
      const isFinalLevel = this.currentLevel === 3;
      if (this.victoryScore) {
        this.victoryScore.textContent = String(this.score);
      }
      if (this.victoryTitle) {
        this.victoryTitle.textContent = isFinalLevel
          ? "CLOUD NETWORK BALANCED!"
          : `CONGRATULATIONS! Level ${this.currentLevel} Completed`;
      }
      if (this.victoryCard) {
        this.victoryCard.classList.toggle("grand-victory", isFinalLevel);
      }
      if (this.btnVictoryReplay) {
        this.btnVictoryReplay.textContent = isFinalLevel ? "Replay Game" : "Replay";
      }
      if (this.btnVictoryPrev) {
        this.btnVictoryPrev.classList.toggle("hidden", this.currentLevel <= 1 || isFinalLevel);
      }
      if (this.btnVictoryNext) {
        this.btnVictoryNext.classList.toggle("hidden", isFinalLevel);
      }
    }
  }

  loadProgress() {
    const fallback = { unlockedLevels: [1], completedLevels: [] };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      const unlocked = Array.isArray(parsed.unlockedLevels) ? parsed.unlockedLevels : [1];
      const completed = Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [];
      if (!unlocked.includes(1)) unlocked.unshift(1);
      return { unlockedLevels: unlocked, completedLevels: completed };
    } catch {
      return fallback;
    }
  }

  saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
    } catch {
      // Ignore storage quota/privacy mode errors
    }
  }

  isLevelUnlocked(level) {
    return this.progress.unlockedLevels.includes(level);
  }

  isLevelCompleted(level) {
    return this.progress.completedLevels.includes(level);
  }

  completeCurrentLevel() {
    const level = this.currentLevel;
    if (!this.progress.completedLevels.includes(level)) {
      this.progress.completedLevels.push(level);
    }
    const nextLevel = level + 1;
    if (nextLevel <= 3 && !this.progress.unlockedLevels.includes(nextLevel)) {
      this.progress.unlockedLevels.push(nextLevel);
    }
    this.saveProgress();
    this.syncLevelMapUI();
  }

  syncLevelMapUI() {
    document.querySelectorAll(".level-slot").forEach((slot) => {
      const node = slot.querySelector(".level-node");
      const statusEl = slot.querySelector(".level-status");
      const lockPill = slot.querySelector(".lock-pill");
      if (!node || !statusEl) return;

      const level = Number(node.dataset.level);
      const unlocked = this.isLevelUnlocked(level);
      const completed = this.isLevelCompleted(level);

      node.classList.toggle("unlocked", unlocked);
      node.classList.toggle("locked", !unlocked);
      node.setAttribute("aria-disabled", String(!unlocked));

      if (lockPill) {
        lockPill.classList.toggle("hidden", unlocked);
      }

      statusEl.classList.toggle("status-unlocked", unlocked);
      statusEl.classList.toggle("status-locked", !unlocked);
      statusEl.textContent = completed ? "COMPLETED" : unlocked ? "UNLOCKED" : "LOCKED";
    });
  }

  syncNavButtons() {
    if (this.btnNavPrev) {
      this.btnNavPrev.disabled = this.currentLevel <= 1;
    }
    if (this.btnNavNext) {
      const nextLevel = this.currentLevel + 1;
      this.btnNavNext.disabled = nextLevel > 3 || !this.isLevelUnlocked(nextLevel);
    }
  }

  startNewGame(level = 1) {
    if (!this.isLevelUnlocked(level)) {
      return;
    }
    this.currentLevel = level;
    this.score = 0;
    this.load = 0;
    this.timeLeft = level === 3 ? 60 : level === 2 ? 60 : 45;
    this.levelWon = false;
    this.draggingPacket = null;
    this.effects = [];

    if (level === 3) {
      this.timeLeft = 60;
      this.statusMessage = "Rescue the cluster! Drag from the moving queue or between servers (Max 8)";
      this.initLevel3();
    } else if (level === 2) {
      this.statusMessage = "Balance weighted packets across 4 servers (Max 6 each)";
      this.initLevel2();
    } else {
      this.statusMessage = "Drag all 5 packets onto servers (Max 5 per server)";
      this.initLevel1();
    }

    this.updateHud();
    this.setState(GAME_STATES.PLAYING);
  }

  initLevel1() {
    this.level2Links = [];
    this.level2Pulses = [];
    this.servers = [
      { id: "A", label: "Server A", x: 145, y: 120, w: 150, h: 220, capacity: 5, load: 0, flash: 0 },
      { id: "B", label: "Server B", x: 405, y: 120, w: 150, h: 220, capacity: 5, load: 0, flash: 0 },
      { id: "C", label: "Server C", x: 665, y: 120, w: 150, h: 220, capacity: 5, load: 0, flash: 0 },
    ];

    const packetColors = ["#5ce1e6", "#9d5cff", "#5b8cff", "#f472b6", "#34d399"];
    this.packets = packetColors.map((color, idx) => {
      const homeX = 240 + idx * 120;
      const homeY = 445;
      return {
        id: idx + 1,
        num: idx + 1,
        value: 1,
        color,
        x: homeX,
        y: homeY,
        homeX,
        homeY,
        radius: 24,
        placed: false,
      };
    });
  }

  initLevel2() {
    this.servers = [
      { id: "A", label: "Server A", x: 95, y: 120, w: 140, h: 215, capacity: 6, load: 0, flash: 0 },
      { id: "B", label: "Server B", x: 305, y: 120, w: 140, h: 215, capacity: 6, load: 0, flash: 0 },
      { id: "C", label: "Server C", x: 515, y: 120, w: 140, h: 215, capacity: 6, load: 0, flash: 0 },
      { id: "D", label: "Server D", x: 725, y: 120, w: 140, h: 215, capacity: 6, load: 0, flash: 0 },
    ];

    this.level2Links = [
      { x1: 235, y1: 225, x2: 305, y2: 225 },
      { x1: 445, y1: 225, x2: 515, y2: 225 },
      { x1: 655, y1: 225, x2: 725, y2: 225 },
    ];

    this.level2Pulses = this.level2Links.map((_, idx) => ({
      linkIndex: idx,
      t: idx * 0.3,
      speed: 0.55,
    }));

    const specs = [
      { value: 3, color: "#9d5cff" },
      { value: 2, color: "#5ce1e6" },
      { value: 1, color: "#34d399" },
      { value: 3, color: "#f472b6" },
      { value: 2, color: "#5b8cff" },
      { value: 1, color: "#fbbf24" },
    ];

    this.packets = specs.map((spec, idx) => {
      const homeX = 180 + idx * 120;
      const homeY = 445;
      return {
        id: idx + 1,
        num: spec.value,
        value: spec.value,
        color: spec.color,
        x: homeX,
        y: homeY,
        homeX,
        homeY,
        radius: 24,
        placed: false,
      };
    });
  }

  initLevel3() {
    this.level2Links = [];
    this.level2Pulses = [];
    this.spawnTimer = 0;
    this.nextPacketId = 1;

    this.servers = [
      { id: "A", label: "Server A", x: 95, y: 120, w: 140, h: 215, capacity: 8, load: 2, flash: 0 },
      { id: "B", label: "Server B", x: 305, y: 120, w: 140, h: 215, capacity: 8, load: 1, flash: 0 },
      { id: "C", label: "Server C", x: 515, y: 120, w: 140, h: 215, capacity: 8, load: 0, flash: 0 },
      { id: "D", label: "Server D", x: 725, y: 120, w: 140, h: 215, capacity: 8, load: 0, flash: 0 },
    ];

    this.packets = [];
    this.spawnQueuePacket(560);
    this.spawnQueuePacket(740);
  }

  spawnQueuePacket(startX = 910) {
    const palette = [
      { value: 1, color: "#34d399" },
      { value: 2, color: "#5ce1e6" },
      { value: 3, color: "#9d5cff" },
    ];
    const pick = palette[this.nextPacketId % palette.length];
    this.packets.push({
      id: this.nextPacketId++,
      num: pick.value,
      value: pick.value,
      color: pick.color,
      x: startX,
      y: 445,
      homeX: startX,
      homeY: 445,
      radius: 23,
      placed: false,
      fromServer: null,
    });
  }

  getCanvasPoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  onPointerDown(event) {
    if (this.state !== GAME_STATES.PLAYING || this.levelWon) return;
    const pt = this.getCanvasPoint(event);

    for (let i = this.packets.length - 1; i >= 0; i--) {
      const pkt = this.packets[i];
      if (pkt.placed) continue;
      const dist = Math.hypot(pt.x - pkt.x, pt.y - pkt.y);
      if (dist <= pkt.radius + 6) {
        this.draggingPacket = pkt;
        this.dragOffset = { x: pt.x - pkt.x, y: pt.y - pkt.y };
        return;
      }
    }

    // Level 3: allow dragging a 1-unit workload between servers to rebalance
    if (this.currentLevel === 3) {
      const sourceServer = this.servers.find(
        (s) => s.load > 0 && pt.x >= s.x && pt.x <= s.x + s.w && pt.y >= s.y && pt.y <= s.y + s.h
      );
      if (sourceServer) {
        sourceServer.load -= 1;
        const transferPkt = {
          id: this.nextPacketId++,
          num: 1,
          value: 1,
          color: "#5ce1e6",
          x: pt.x,
          y: pt.y,
          homeX: sourceServer.x + sourceServer.w / 2,
          homeY: sourceServer.y + sourceServer.h / 2,
          radius: 20,
          placed: false,
          fromServer: sourceServer,
        };
        this.packets.push(transferPkt);
        this.draggingPacket = transferPkt;
        this.dragOffset = { x: 0, y: 0 };
      }
    }
  }

  onPointerMove(event) {
    if (!this.draggingPacket || this.state !== GAME_STATES.PLAYING) return;
    const pt = this.getCanvasPoint(event);
    this.draggingPacket.x = pt.x - this.dragOffset.x;
    this.draggingPacket.y = pt.y - this.dragOffset.y;
  }

  onPointerUp() {
    if (!this.draggingPacket) return;
    const pkt = this.draggingPacket;
    this.draggingPacket = null;

    const targetServer = this.servers.find(
      (s) => pkt.x >= s.x && pkt.x <= s.x + s.w && pkt.y >= s.y && pkt.y <= s.y + s.h
    );

    if (targetServer) {
      const pktValue = pkt.value || 1;
      if (targetServer.load + pktValue <= targetServer.capacity) {
        targetServer.load += pktValue;
        targetServer.flash = 0.4;
        this.playSound("place");
        this.spawnEffect(
          targetServer.x + targetServer.w / 2,
          targetServer.y + targetServer.h / 2,
          "#5ce1e6"
        );
        pkt.placed = true;
        this.score += 100 * pktValue;
        this.statusMessage = `Packet (+${pktValue}) routed to ${targetServer.label}`;

        const totalLoad = this.servers.reduce((sum, s) => sum + s.load, 0);
        const totalCap = this.servers.reduce((sum, s) => sum + s.capacity, 0);
        this.load = Math.round((totalLoad / totalCap) * 100);
        this.updateHud();

        if (this.currentLevel !== 3 && this.packets.every((p) => p.placed)) {
          this.levelWon = true;
          this.score += Math.ceil(this.timeLeft) * 10;
          this.updateHud();
          this.completeCurrentLevel();
          this.statusMessage = "All packets balanced! Level Complete!";
          setTimeout(() => {
            if (this.state === GAME_STATES.PLAYING) {
              this.setState(GAME_STATES.VICTORY);
            }
          }, 350);
        }
        return;
      } else {
        targetServer.flash = 0.5;
        targetServer.warning = 0.6;
        this.playSound("warning");
        this.spawnEffect(
          targetServer.x + targetServer.w / 2,
          targetServer.y + targetServer.h / 2,
          "#f43f5e"
        );
        this.statusMessage = `${targetServer.label} would overload (Max ${targetServer.capacity})!`;
      }
    }

    if (pkt.fromServer) {
      pkt.fromServer.load += pkt.value || 1;
      pkt.placed = true;
      return;
    }

    pkt.x = pkt.homeX;
    pkt.y = pkt.homeY;
  }

  updateHud() {
    this.hudScore.textContent = String(this.score);
    this.hudLoad.textContent = `${this.load}%`;
    if (this.hudTimer) {
      this.hudTimer.textContent = `${Math.max(0, Math.ceil(this.timeLeft))}s`;
    }
  }

  update(deltaSeconds) {
    this.elapsed += deltaSeconds;
    this.gridOffset = (this.gridOffset + deltaSeconds * 16) % 48;

    for (const cloud of this.clouds) {
      cloud.x += cloud.speed * deltaSeconds;
      if (cloud.x > this.canvas.width + 160) {
        cloud.x = -160;
      }
    }

    for (const particle of this.dataParticles) {
      particle.t = (particle.t + particle.speed * deltaSeconds) % 1;
    }

    if (this.state === GAME_STATES.PLAYING && !this.levelWon) {
      this.timeLeft -= deltaSeconds;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.updateHud();
        if (this.currentLevel === 3) {
          this.levelWon = true;
          this.score += 300;
          this.updateHud();
          this.completeCurrentLevel();
          this.setState(GAME_STATES.VICTORY);
        } else {
          this.setState(GAME_STATES.GAMEOVER);
        }
        return;
      }

      if (this.currentLevel === 3) {
        this.spawnTimer += deltaSeconds;
        if (this.spawnTimer >= 2.6) {
          this.spawnTimer = 0;
          this.spawnQueuePacket(910);
        }

        for (const pkt of this.packets) {
          if (pkt.placed || pkt === this.draggingPacket || pkt.fromServer) continue;
          pkt.x -= 36 * deltaSeconds;
          pkt.homeX = pkt.x;
          if (pkt.x < 75) {
            pkt.placed = true;
            const least = [...this.servers].sort((a, b) => a.load - b.load)[0];
            if (least && least.load + pkt.value <= least.capacity) {
              least.load += pkt.value;
              least.flash = 0.35;
              this.statusMessage = `Auto-routed (+${pkt.value}) to ${least.label}`;
            } else {
              this.setState(GAME_STATES.GAMEOVER);
              return;
            }
          }
        }
      }

      this.updateHud();
    }

    for (const pulse of this.level2Pulses) {
      pulse.t = (pulse.t + pulse.speed * deltaSeconds) % 1;
    }

    for (const server of this.servers) {
      if (server.flash > 0) {
        server.flash = Math.max(0, server.flash - deltaSeconds);
      }
      if (server.warning > 0) {
        server.warning = Math.max(0, server.warning - deltaSeconds);
      }
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.life -= deltaSeconds;
      fx.radius += 90 * deltaSeconds;
      if (fx.life <= 0) {
        this.effects.splice(i, 1);
      }
    }
  }

  spawnEffect(x, y, color) {
    this.effects.push({ x, y, color, radius: 18, life: 0.45, maxLife: 0.45 });
  }

  playSound(type) {
    if (!this.soundEnabled) return;
    try {
      if (!this.audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === "suspended") {
        this.audioCtx.resume();
      }

      const now = this.audioCtx.currentTime;
      const playTone = (freq, start, duration, wave = "sine", gainVal = 0.08) => {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(gainVal, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };

      if (type === "place") {
        playTone(523.25, now, 0.12, "sine", 0.07);
        playTone(659.25, now + 0.06, 0.14, "sine", 0.07);
      } else if (type === "warning") {
        playTone(220, now, 0.14, "triangle", 0.09);
        playTone(165, now + 0.08, 0.18, "triangle", 0.08);
      } else if (type === "victory") {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          playTone(freq, now + i * 0.09, 0.22, "sine", 0.08);
        });
      }
    } catch {
      // Ignore audio errors on restricted browsers
    }
  }

  drawBackground(ctx, width, height) {
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, "#050814");
    bgGrad.addColorStop(0.55, "#0a1026");
    bgGrad.addColorStop(1, "#12132e");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Soft purple & slate-gray neon ambient glows
    const purpleGlow = ctx.createRadialGradient(width * 0.2, height * 0.25, 10, width * 0.2, height * 0.25, 320);
    purpleGlow.addColorStop(0, "rgba(157, 92, 255, 0.16)");
    purpleGlow.addColorStop(1, "rgba(157, 92, 255, 0)");
    ctx.fillStyle = purpleGlow;
    ctx.fillRect(0, 0, width, height);

    const grayGlow = ctx.createRadialGradient(width * 0.82, height * 0.72, 10, width * 0.82, height * 0.72, 300);
    grayGlow.addColorStop(0, "rgba(148, 163, 184, 0.12)");
    grayGlow.addColorStop(1, "rgba(148, 163, 184, 0)");
    ctx.fillStyle = grayGlow;
    ctx.fillRect(0, 0, width, height);
  }

  drawGrid(ctx, width, height) {
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;

    for (let x = this.gridOffset; x < width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    for (let y = 0; y < height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  drawGlowingCloud(ctx, cloud) {
    const bobY = Math.sin(this.elapsed * 0.9 + cloud.x * 0.01) * 4;
    ctx.save();
    ctx.translate(cloud.x, cloud.y + bobY);
    ctx.scale(cloud.scale, cloud.scale);

    ctx.shadowColor = "rgba(157, 92, 255, 0.45)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = `rgba(180, 196, 230, ${cloud.alpha})`;

    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.arc(28, -10, 34, 0, Math.PI * 2);
    ctx.arc(60, -2, 26, 0, Math.PI * 2);
    ctx.arc(32, 12, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawServerDecorations(ctx, width, height) {
    // Glowing connection lines between server towers
    ctx.save();
    ctx.strokeStyle = "rgba(91, 140, 255, 0.28)";
    ctx.lineWidth = 1.5;
    for (const link of this.networkLinks) {
      ctx.beginPath();
      ctx.moveTo(link.x1, link.y1);
      ctx.lineTo(link.x2, link.y2);
      ctx.stroke();
    }

    // Moving data particles along network links
    for (const particle of this.dataParticles) {
      const link = this.networkLinks[particle.linkIndex];
      const px = link.x1 + (link.x2 - link.x1) * particle.t;
      const py = link.y1 + (link.y2 - link.y1) * particle.t;

      ctx.shadowColor = "rgba(92, 225, 230, 0.9)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#5ce1e6";
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const racks = [
      { x: 44, y: height - 150, w: 54, h: 122 },
      { x: 218, y: height - 96, w: 44, h: 72 },
      { x: 458, y: height - 116, w: 44, h: 92 },
      { x: 698, y: height - 96, w: 44, h: 72 },
      { x: width - 98, y: height - 166, w: 54, h: 138 },
    ];

    racks.forEach((rack, rackIndex) => {
      ctx.save();
      ctx.fillStyle = "rgba(14, 20, 44, 0.82)";
      ctx.strokeStyle = "rgba(157, 92, 255, 0.35)";
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.roundRect(rack.x, rack.y, rack.w, rack.h, 8);
      ctx.fill();
      ctx.stroke();

      // Server blade slots & pulsing status LEDs
      const slots = 4;
      for (let i = 0; i < slots; i++) {
        const slotY = rack.y + 14 + i * 24;
        ctx.fillStyle = "rgba(148, 163, 184, 0.14)";
        ctx.fillRect(rack.x + 8, slotY, rack.w - 16, 12);

        const pulse = 0.45 + 0.55 * Math.sin(this.elapsed * 2.5 + i + rackIndex);
        ctx.fillStyle = i % 2 === 0
          ? `rgba(157, 92, 255, ${pulse})`
          : `rgba(92, 225, 230, ${pulse})`;
        ctx.beginPath();
        ctx.arc(rack.x + 14, slotY + 6, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    });
  }

  render() {
    const { width, height } = this.canvas;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, width, height);

    this.drawBackground(ctx, width, height);
    this.drawGrid(ctx, width, height);

    for (const cloud of this.clouds) {
      this.drawGlowingCloud(ctx, cloud);
    }

    this.drawServerDecorations(ctx, width, height);

    if (this.state === GAME_STATES.PLAYING) {
      this.drawLevel1Gameplay(ctx, width);
    }
  }

  drawLevel1Gameplay(ctx, width) {
    // Level title & live instruction banner
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "700 18px Inter, Segoe UI, sans-serif";
    const levelTitle =
      this.currentLevel === 3
        ? "LEVEL 3: CLOUD RESCUE"
        : this.currentLevel === 2
          ? "LEVEL 2: CLOUD TRAFFIC"
          : "LEVEL 1: SERVER SETUP";
    ctx.fillText(levelTitle, width / 2, 42);

    ctx.fillStyle = "#5ce1e6";
    ctx.font = "600 13px Inter, Segoe UI, sans-serif";
    ctx.fillText(this.statusMessage, width / 2, 66);

    // Animated data movement between servers (Level 2)
    if (this.level2Links.length > 0) {
      ctx.strokeStyle = "rgba(92, 225, 230, 0.35)";
      ctx.lineWidth = 2;
      for (const link of this.level2Links) {
        ctx.beginPath();
        ctx.moveTo(link.x1, link.y1);
        ctx.lineTo(link.x2, link.y2);
        ctx.stroke();
      }
      for (const pulse of this.level2Pulses) {
        const link = this.level2Links[pulse.linkIndex];
        const px = link.x1 + (link.x2 - link.x1) * pulse.t;
        const py = link.y1 + (link.y2 - link.y1) * pulse.t;
        ctx.fillStyle = "#5ce1e6";
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw Server Towers
    for (const s of this.servers) {
      const ratio = s.load / s.capacity;
      const isFull = s.load >= s.capacity;
      const isHovered =
        this.draggingPacket &&
        this.draggingPacket.x >= s.x &&
        this.draggingPacket.x <= s.x + s.w &&
        this.draggingPacket.y >= s.y &&
        this.draggingPacket.y <= s.y + s.h;

      const shakeX = s.warning > 0 ? Math.sin(this.elapsed * 45) * 3 : 0;

      ctx.save();
      ctx.translate(shakeX, 0);
      ctx.shadowColor = isFull || s.warning > 0
        ? "rgba(244, 63, 94, 0.55)"
        : isHovered
          ? "rgba(92, 225, 230, 0.65)"
          : "rgba(157, 92, 255, 0.35)";
      ctx.shadowBlur = isHovered || s.flash > 0 ? 22 : 12;

      ctx.fillStyle = "rgba(14, 20, 44, 0.9)";
      ctx.strokeStyle = isFull || s.warning > 0
        ? "#f43f5e"
        : isHovered || s.flash > 0
          ? "#5ce1e6"
          : "rgba(157, 92, 255, 0.65)";
      ctx.lineWidth = isHovered || s.flash > 0 ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(s.x, s.y, s.w, s.h, 14);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Server label & status LED
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 15px Inter, Segoe UI, sans-serif";
      ctx.fillText(s.label, s.x + s.w / 2, s.y + 28);

      ctx.fillStyle = isFull ? "#f43f5e" : "#5ce1e6";
      ctx.beginPath();
      ctx.arc(s.x + 18, s.y + 23, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Load bar background
      const barX = s.x + 22;
      const barY = s.y + 46;
      const barW = s.w - 44;
      const barH = 128;
      ctx.fillStyle = "rgba(5, 8, 20, 0.85)";
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 8);
      ctx.fill();

      // Subtle server blade lines
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      for (let by = barY + 24; by < barY + barH - 8; by += 24) {
        ctx.beginPath();
        ctx.moveTo(barX + 6, by);
        ctx.lineTo(barX + barW - 6, by);
        ctx.stroke();
      }

      // Live load fill
      if (ratio > 0) {
        const fillH = barH * ratio;
        ctx.fillStyle = isFull ? "#f43f5e" : ratio >= 0.8 ? "#a855f7" : "#5ce1e6";
        ctx.beginPath();
        ctx.roundRect(barX, barY + barH - fillH, barW, fillH, 8);
        ctx.fill();
      }

      // Capacity text
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "700 14px Consolas, monospace";
      ctx.fillText(`${s.load} / ${s.capacity}`, s.x + s.w / 2, s.y + s.h - 18);
    }

    // Draw Data Packets
    for (const pkt of this.packets) {
      if (pkt.placed) continue;
      const isDragging = this.draggingPacket === pkt;
      const pulse = isDragging ? 1.12 : 1 + Math.sin(this.elapsed * 3.5 + pkt.id) * 0.04;
      ctx.save();
      ctx.translate(pkt.x, pkt.y);
      ctx.scale(pulse, pulse);
      ctx.shadowColor = pkt.color;
      ctx.shadowBlur = isDragging ? 24 : 14;
      ctx.fillStyle = pkt.color;
      ctx.beginPath();
      ctx.arc(0, 0, pkt.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#050814";
      ctx.font = "800 16px Inter, Segoe UI, sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText(String(pkt.num), 0, 1);
      ctx.restore();
    }

    // Success & Warning ring effects
    for (const fx of this.effects) {
      const alpha = Math.max(0, fx.life / fx.maxLife);
      ctx.save();
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  loop(timestamp) {
    const deltaSeconds = Math.min((timestamp - this.lastTime) / 1000 || 0, 0.1);
    this.lastTime = timestamp;

    this.update(deltaSeconds);
    this.render();

    requestAnimationFrame((nextTimestamp) => this.loop(nextTimestamp));
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new CloudBalancerApp();
});
