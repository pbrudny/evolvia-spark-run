// Turns what the player is holding into the input the rules read. No DOM here, so tests can use it.
// keys: Set of held keyboard keys. pad: Set of held on-screen D-pad directions ("up", "down", "left", "right").
// Keys and pad buttons are kept apart, so letting go of a pad button never cancels a key that is still held.

// Each D-pad button acts exactly like its arrow key.
export const DPAD_KEYS = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" };

export function readInput(keys, pad = new Set()) {
  const held = (dir, letter) => keys.has(DPAD_KEYS[dir]) || keys.has(letter) || pad.has(dir);
  return {
    dx: (held("right", "d") ? 1 : 0) - (held("left", "a") ? 1 : 0),
    dy: (held("down", "s") ? 1 : 0) - (held("up", "w") ? 1 : 0),
  };
}

export const pressPad = (pad, dir) => { if (Object.hasOwn(DPAD_KEYS, dir)) pad.add(dir); };
export const releasePad = (pad, dir) => { pad.delete(dir); };
