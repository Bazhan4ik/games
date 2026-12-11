const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

/** "C4" for 60. */
export const noteName = (pitch: number) => NAMES[pitch % 12] + (Math.floor(pitch / 12) - 1);

export const isBlackKey = (pitch: number) => NAMES[pitch % 12].length > 1;

/** Equal temperament, A4 = 440 Hz. */
export const frequency = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);
