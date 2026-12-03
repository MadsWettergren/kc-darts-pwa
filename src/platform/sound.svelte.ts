// Sound: a click on every button, and a fanfare when a game is won.
//
// The sounds are decoded once into memory and played through the browser's audio engine,
// so a click lands right with the tap. A phone only allows sound after the first touch on
// the page, so the first touch unlocks it.

type Name = 'click' | 'fanfare';

// Change the volume of a sound here, from 0 (silent) to 1 (as recorded).
const FILES: Record<Name, { url: string; volume: number }> = {
  click: { url: import.meta.env.BASE_URL + 'sounds/click.wav', volume: 0.7 },
  fanfare: { url: import.meta.env.BASE_URL + 'sounds/fanfare.flac', volume: 1 },
};

const STORAGE_KEY = 'kc-darts-muted';

function readMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false; // storage can be blocked, and then sound is simply on
  }
}

let muted = $state(readMuted());
let context: AudioContext | undefined;
const buffers = new Map<Name, AudioBuffer>();
let started = false;

export const sound = {
  get muted() {
    return muted;
  },
};

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
  } catch {
    // The setting then lasts until the page is closed, which is fine.
  }
}

// Called once when the app starts.
export function initSound() {
  if (started) return;
  started = true;

  let ctx: AudioContext;
  try {
    ctx = new AudioContext();
  } catch {
    return; // no audio in this browser, so the app stays silent
  }
  context = ctx;

  for (const name of Object.keys(FILES) as Name[]) void load(ctx, name);

  // One listener covers every button in the app. Playing on the press, not the release,
  // is what makes the click feel instant.
  document.addEventListener('pointerdown', onPress, true);
  // Browsers only start audio after a touch, a click or a key press.
  for (const type of ['pointerup', 'click', 'keydown'] as const) {
    document.addEventListener(type, unlock, true);
  }
}

async function load(ctx: AudioContext, name: Name) {
  try {
    const response = await fetch(FILES[name].url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    buffers.set(name, await ctx.decodeAudioData(await response.arrayBuffer()));
  } catch (error) {
    console.warn(`Could not load the ${name} sound`, error);
  }
}

function unlock() {
  if (context && context.state === 'suspended') void context.resume();
}

function onPress(event: PointerEvent) {
  if (event.button !== 0) return;
  const button = (event.target as Element | null)?.closest('button');
  if (!button || button.disabled) return;
  unlock();
  play('click');
}

function play(name: Name) {
  if (muted || !context) return;
  const buffer = buffers.get(name);
  if (!buffer) return;

  const source = context.createBufferSource();
  source.buffer = buffer;
  const gain = context.createGain();
  gain.gain.value = FILES[name].volume;
  source.connect(gain);
  gain.connect(context.destination);
  source.start();
}

export function playFanfare() {
  play('fanfare');
}