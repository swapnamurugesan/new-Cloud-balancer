/**
 * Cloud Balancer — Initial Project Setup
 * Manages screen states, canvas initialization, and the core animation loop.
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
    this.gridOffset = 0;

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
    if (this.state !== GAME_STATES.PLAYING) {
      return;
    }

    // Placeholder animation for the background grid until gameplay entities are added.
    this.gridOffset = (this.gridOffset + deltaSeconds * 24) % 40;
  }

  render() {
    const { width, height } = this.canvas;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, width, height);

    // Dark navy base
    ctx.fillStyle = "#050814";
    ctx.fillRect(0, 0, width, height);

    // Subtle neon computing grid
    ctx.strokeStyle = "rgba(79, 140, 255, 0.14)";
    ctx.lineWidth = 1;

    for (let x = this.gridOffset; x < width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    for (let y = 0; y < height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    if (this.state === GAME_STATES.PLAYING) {
      ctx.fillStyle = "rgba(56, 232, 255, 0.85)";
      ctx.font = "600 16px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "Cloud Balancer Canvas Ready — Gameplay Modules Go Here",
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
