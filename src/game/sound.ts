/** Petits sons synthétisés en WebAudio (aucun fichier audio à livrer). */

let context: AudioContext | null = null;

function ctx(): AudioContext | null {
  try {
    if (!context) context = new AudioContext();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return null;
  }
}

function tone(frequency: number, durationMs: number, type: OscillatorType = "sine", gain = 0.05) {
  const audio = ctx();
  if (!audio) return;
  const oscillator = audio.createOscillator();
  const amplifier = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  amplifier.gain.setValueAtTime(gain, audio.currentTime);
  amplifier.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + durationMs / 1000);
  oscillator.connect(amplifier).connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + durationMs / 1000);
}

export type SoundName = "click" | "beep" | "solder" | "success" | "error";

export function playSound(name: SoundName, enabled: boolean): void {
  if (!enabled) return;
  switch (name) {
    case "click":
      tone(660, 60, "triangle", 0.03);
      break;
    case "beep":
      tone(1568, 220, "square", 0.025);
      break;
    case "solder":
      tone(220, 180, "sawtooth", 0.015);
      break;
    case "success":
      tone(523, 140, "triangle", 0.05);
      setTimeout(() => tone(784, 200, "triangle", 0.05), 130);
      break;
    case "error":
      tone(196, 200, "triangle", 0.05);
      break;
  }
}
