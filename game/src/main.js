// Boot and the one loop: input is read every frame, the game advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play, paused, game over and win screens.
//
// ?seed=N fixes the world. ?shot=day|night|build|rain (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { VIEW_WIDTH, VIEW_HEIGHT, RECIPES } from './config.js';
import { createGame, stepGame, clickAt, selectRecipe } from './game.js';
import { createInput, moveDirection, takeActions, takePressedKeys, ACTION_CONFIRM, ACTION_PAUSE, ACTION_SWING, ACTION_EAT } from './input.js';
import { createRenderer, drawGame, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_WIN } from './render.js';
import { createAudio, unlockAudio, setMuted, playEffect, stepMusic } from './audio.js';
import { stageShot } from './shots.js';
import { stepWorld } from './world.js';
import { placementOk } from './crafting.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function fitCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const staged = stageShot(name, seed);
  const game = staged.game;
  window.__game = game;
  let painted = 0;
  function paint() {
    drawGame(renderer, game, staged.screen, game.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const game = createGame(seed);
  window.__game = game;
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function sfx(name) {
    playEffect(audio, name);
  }

  function startGame() {
    const fresh = createGame(seed);
    game.world = fresh.world;
    game.player = fresh.player;
    game.wisps = fresh.wisps;
    game.time = 0;
    game.selectedRecipe = null;
    game.buildMode = false;
    game.won = false;
    game.over = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone before dark.');
  }

  function endGame() {
    screen = game.won ? SCREEN_WIN : SCREEN_OVER;
    announce(game.won
      ? `You survived the Hollow! Score ${game.player.score}.`
      : `Game over. Score ${game.player.score}. You survived ${game.player.daysSurvived} nights.`);
  }

  function handleActions() {
    const actions = takeActions(input);
    const pressed = takePressedKeys(input);
    if (input.mouseClicked && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      input.mouseClicked = false;
      unlockAudio(audio);
      startGame();
      return;
    }
    if (pressed.has('m')) {
      game.muted = !game.muted;
      setMuted(audio, game.muted);
      announce(game.muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      unlockAudio(audio);
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_SWING) {
        stepGame(game, { dx: 0, dy: 0, swing: true }, 0, sfx);
      }
      if (actions & ACTION_EAT) {
        stepGame(game, { dx: 0, dy: 0, eat: true }, 0, sfx);
      }
      for (const key of pressed) {
        const recipe = Object.entries(RECIPES).find(([, r]) => r.key === key);
        if (recipe) {
          if (recipe[1].place) {
            selectRecipe(game, recipe[0]);
            sfx('click');
          } else {
            stepGame(game, { dx: 0, dy: 0, recipe: recipe[0] }, 0, sfx);
          }
        }
      }
      if (pressed.has('escape')) {
        game.selectedRecipe = null;
        game.buildMode = false;
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += frameDt;
    last = now;

    // Mouse position in world coordinates, for building and hovering.
    const camX = Math.max(0, Math.min(game.player.x - VIEW_WIDTH / 2, 2600 - VIEW_WIDTH));
    const camY = Math.max(0, Math.min(game.player.y - VIEW_HEIGHT / 2, 1800 - VIEW_HEIGHT));
    game.mouseWorldX = input.mouseX + camX;
    game.mouseWorldY = input.mouseY + camY;
    game.placementOk = game.selectedRecipe
      ? placementOk(game.world, game.selectedRecipe, game.mouseWorldX, game.mouseWorldY)
      : false;

    handleActions();
    if (screen === SCREEN_TITLE) {
      // The title idles on a living world: clouds drift, the clock stays
      // in the morning, and nothing drains — the run starts fresh.
      stepWorld(game.world, STEP);
      game.world.timeOfDay = 0.12;
    } else if (screen === SCREEN_PLAY) {
      const dir = moveDirection(input);
      let clicked = input.mouseClicked;
      input.mouseClicked = false;
      while (accumulator >= STEP) {
        const cmd = { dx: dir.dx, dy: dir.dy };
        if (clicked) {
          cmd.click = { x: game.mouseWorldX, y: game.mouseWorldY };
          clicked = false;
        }
        stepGame(game, cmd, STEP, sfx);
        accumulator -= STEP;
        if (game.player.dead || game.won) break;
      }
      stepMusic(audio, game.world, frameDt);
      if (game.player.dead || game.won) endGame();
    } else {
      accumulator = 0;
    }
    drawGame(renderer, game, screen, game.time);
  }

  // Leaving the tab pauses a running game rather than letting night fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  canvas.addEventListener('mousedown', () => unlockAudio(audio));
  window.addEventListener('keydown', () => unlockAudio(audio), { once: true });
  announce('Emberlight Hollow. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
