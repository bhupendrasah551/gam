import { Renderer } from "./engine/Renderer.js";
import { GameManager } from "./game/GameManager.js";
import { AudioManager } from "./systems/AudioManager.js";
import { SaveSystem } from "./systems/SaveSystem.js";
import { UIManager } from "./ui/UIManager.js";

window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  const saveSystem = new SaveSystem();
  const audio = new AudioManager(saveSystem);

  let renderer;
  try {
    renderer = new Renderer(canvas, saveSystem.data.settings);
  } catch (err) {
    document.body.innerHTML = `<div style="padding:32px;color:#fff;font-family:sans-serif">
      <h2>WebGL2 Initialization Failed</h2>
      <p>${err.message}</p>
    </div>`;
    return;
  }

  const ui = new UIManager(saveSystem, audio, renderer);
  const gm = new GameManager(renderer, saveSystem, audio, ui);
  ui.attachGameManager(gm);

  // Unlock Web Audio cleanly on first user interaction
  const unlockOnce = () => {
    audio.unlock();
    if (!audio.isPlayingMusic) audio.startMusic("menu");
    window.removeEventListener("pointerdown", unlockOnce);
    window.removeEventListener("keydown", unlockOnce);
  };
  window.addEventListener("pointerdown", unlockOnce);
  window.addEventListener("keydown", unlockOnce);

  // Auto-pause if browser tab loses visibility during a run
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && gm.state === "playing") gm.pauseRun();
  });

  // Expose debug handle for automated verification & telemetry inspection
  window.__SHADOW_CHASE__ = { gm, saveSystem, renderer, ui };

  requestAnimationFrame((t) => gm.tick(t));
});
