/**
 * Cloud Balancer — Visual Foundation & Screen Controller
 * Manages screen states, canvas initialization, and ambient background visuals.
 */

const GAME_STATES = {
  MENU: "menu",
  HOWTO: "howto",
  PLAYING: "playing",
  PAUSED: "paused",
  GAMEOVER: "gameover",
};

class CloudBalancerApp {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");

    this.screens = {
      [GAME_STATES.MENU]: document.getElementById("screen-menu"),
      [GAME_STATES.HOWTO]: document.getElementById("screen-howto"),
      [GAME_STATES.PAUSED]: document.getElementById("screen-pause"),
      [GAME_STATES.GAMEOVER]: document.getElementById("screen-gameover"),
    };

    this.canvasControls = document.getElementById("canvas-controls");
    this.hudScore = document.getElementById("hud-score");
    this.hudLoad = document.getElementById("hud-load");
    this.finalScore = document.getElementById("final-score");

    this.state = GAME_STATES.MENU;
    this.score = 0;
    this.load = 0;
    this.lastTime = 0;
    this.elapsed = 0;
    this.gridOffset = 0;

    this.clouds = [
      { x: 140, y: 115, scale: 1.0, speed: 8, alpha: 0.16 },
      { x: 480, y: 85, scale: 1.25, speed: 6, alpha: 0.12 },
      { x: 780, y: 135, scale: 0.9, speed: 10, alpha: 0.14 },
    ];

    this.bindEvents();
    this.setState(GAME_STATES.MENU);
    requestAnimationFrame((timestamp) => this.loop(timestamp));
  }

  bindEvents() {
    document.getElementById("btn-start").addEventListener("click", () => {
      this.startNewGame();
    });

    document.getElementById("btn-how-to").addEventListener("click", () => {
      this.setState(GAME_STATES.HOWTO);
    });

    document.getElementById("btn-howto-back").addEventListener("click", () => {
      this.setState(GAME_STATES.MENU);
    });

    document.getElementById("btn-pause").addEventListener("click", () => {
      if (this.state === GAME_STATES.PLAYING) {
        this.setState(GAME_STATES.PAUSED);
      }
    });

    document.getElementById("btn-resume").addEventListener("click", () => {
      this.setState(GAME_STATES.PLAYING);
    });

    document.getElementById("btn-quit").addEventListener("click", () => {
      this.setState(GAME_STATES.MENU);
    });

    document.getElementById("btn-restart").addEventListener("click", () => {
      this.startNewGame();
    });

    document.getElementById("btn-gameover-menu").addEventListener("click", () => {
      this.setState(GAME_STATES.MENU);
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
  }

  setState(nextState) {
    this.state = nextState;

    Object.entries(this.screens).forEach(([key, element]) => {
      element.classList.toggle("active", key === nextState);
    });

    const isPlaying = nextState === GAME_STATES.PLAYING;
    this.canvasControls.classList.toggle("hidden", !isPlaying);

    if (nextState === GAME_STATES.GAMEOVER) {
      this.finalScore.textContent = String(this.score);
    }
  }

  startNewGame() {
    this.score = 0;
    this.load = 0;
    this.updateHud();
    this.setState(GAME_STATES.PLAYING);
  }

  updateHud() {
    this.hudScore.textContent = String(this.score);
    this.hudLoad.textContent = `${this.load}%`;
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
    ctx.save();
    ctx.translate(cloud.x, cloud.y);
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
    const racks = [
      { x: 44, y: height - 150, w: 54, h: 122 },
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
      ctx.fillStyle = "rgba(226, 232, 240, 0.82)";
      ctx.font = "600 16px Inter, Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "Visual Foundation Ready — Gameplay Coming Next",
        width / 2,
        height / 2
      );
    }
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
