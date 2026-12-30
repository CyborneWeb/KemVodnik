import json
import math
import random
import struct
import wave
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "audio"
OUT_DIR.mkdir(parents=True, exist_ok=True)

FPS = 30
TRANSITION_FRAMES = 15  # 0.5s

# Clean, punchy pacing optimized for silent / text-driven reading (~56s total)
SCENES = [
    {"id": "01_intro", "durationSec": 5.5},
    {"id": "02_home_search", "durationSec": 8.0},
    {"id": "03_hazards", "durationSec": 7.0},
    {"id": "04_protection_actions", "durationSec": 8.0},
    {"id": "05_zones_map", "durationSec": 8.5},
    {"id": "06_tools", "durationSec": 8.5},
    {"id": "07_themes", "durationSec": 7.5},
    {"id": "08_outro", "durationSec": 6.5},
]


def generate_music_track(out_path: Path, total_duration: float, sr: int = 44100):
    """
    Synthesize a modern, uplifting cinematic-tech instrumental underscore
    suitable as a standalone soundtrack (no voiceover).
    116 BPM, D minor / F major progression: Dm9 -> Bbmaj7 -> Fmaj7 -> Csus4/C
    """
    num_samples = int((total_duration + 0.8) * sr)
    bpm = 116.0
    beat_sec = 60.0 / bpm          # ~0.5172s per quarter note
    eighth_sec = beat_sec / 2.0    # ~0.2586s per eighth note
    bar_sec = beat_sec * 4.0       # ~2.069s per bar
    chord_len = bar_sec * 2.0      # 2 bars per chord (~4.138s)

    chords = [
        # [bass, pad1, pad2, pad3, pad4]
        [73.42, 146.83, 220.00, 261.63, 329.63],  # Dm9
        [58.27, 116.54, 174.61, 220.00, 293.66],  # Bbmaj7
        [87.31, 174.61, 220.00, 261.63, 329.63],  # Fmaj7
        [65.41, 130.81, 196.00, 261.63, 293.66],  # Csus4/C
    ]

    # Plucky melodic arpeggio (16 eighth-notes per 2-bar chord)
    arp_notes = [
        [293.66, 440.00, 523.25, 659.25, 587.33, 523.25, 440.00, 523.25,
         293.66, 440.00, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25],
        [233.08, 349.23, 440.00, 587.33, 523.25, 440.00, 349.23, 440.00,
         233.08, 349.23, 440.00, 587.33, 659.25, 587.33, 523.25, 440.00],
        [349.23, 440.00, 523.25, 659.25, 783.99, 659.25, 523.25, 440.00,
         349.23, 440.00, 523.25, 659.25, 880.00, 783.99, 659.25, 523.25],
        [261.63, 392.00, 523.25, 587.33, 659.25, 587.33, 523.25, 392.00,
         261.63, 392.00, 523.25, 587.33, 659.25, 587.33, 523.25, 440.00],
    ]

    # Simple subtle lead melody notes (every 2 beats) that enters after intro
    lead_notes = [
        [659.25, 587.33, 523.25, 440.00],
        [587.33, 523.25, 440.00, 349.23],
        [523.25, 659.25, 783.99, 659.25],
        [587.33, 523.25, 440.00, 392.00],
    ]

    frames = bytearray(num_samples * 4)
    two_pi = 2.0 * math.pi
    rng = random.Random(101)
    hat_hp = 0.0
    prev_noise = 0.0

    for i in range(num_samples):
        t = i / sr

        # Smooth fade-in and gentle ending fade-out
        env = 1.0
        if t < 1.2:
            env = t / 1.2
        elif t > total_duration - 2.6:
            env = max(0.0, (total_duration - t) / 2.6)

        # Energy arc: gentle intro -> full groove -> warm outro
        groove_mix = min(1.0, max(0.0, (t - 2.5) / 3.0))
        if t > total_duration - 6.0:
            groove_mix *= max(0.25, (total_duration - t) / 6.0)

        chord_pos = (t / chord_len) % len(chords)
        c_idx = int(chord_pos)
        c_next = (c_idx + 1) % len(chords)
        c_frac = chord_pos - c_idx
        xfade = (c_frac - 0.90) / 0.10 if c_frac > 0.90 else 0.0

        # Sidechain pump synced to quarter-note beat for modern polish
        beat_t = t % beat_sec
        sidechain = 1.0 - 0.22 * groove_mix * math.exp(-beat_t * 14.0)

        # 1. Warm Stereo Pad
        pad_l = 0.0
        pad_r = 0.0
        lfo = 0.5 + 0.5 * math.sin(two_pi * 0.22 * t)
        for j, f in enumerate(chords[c_idx]):
            w = 0.26 if j == 0 else (0.16 if j == 1 else 0.105)
            ph = two_pi * f * t
            det = 0.45 if j >= 2 else 0.12
            s_l = math.sin(ph) + (0.18 * lfo) * math.sin(2.0 * ph)
            s_r = math.sin(ph + two_pi * det * 0.015 * t + 0.25) + (0.18 * lfo) * math.sin(2.0 * ph + 0.4)
            pad_l += w * s_l * (1.0 - xfade)
            pad_r += w * s_r * (1.0 - xfade)
        if xfade > 0.0:
            for j, f in enumerate(chords[c_next]):
                w = 0.26 if j == 0 else (0.16 if j == 1 else 0.105)
                ph = two_pi * f * t
                pad_l += w * math.sin(ph) * xfade
                pad_r += w * math.sin(ph + 0.25) * xfade

        pad_l *= sidechain
        pad_r *= sidechain

        # 2. Rhythmic Synth Bass pulse on eighth notes
        eighth_idx = int((t % chord_len) / eighth_sec) % 16
        eighth_t = t % eighth_sec
        bass_freq = chords[c_idx][0]
        bass_vel = 1.0 if (eighth_idx % 2 == 0) else 0.55
        bass_env = math.exp(-eighth_t * 10.0) * (1.0 - math.exp(-eighth_t * 220.0))
        bass = (
            0.22
            * groove_mix
            * bass_vel
            * bass_env
            * (math.sin(two_pi * bass_freq * t) + 0.35 * math.sin(two_pi * bass_freq * 2.0 * t))
        )

        # 3. Clean Soft Kick Drum on every beat (beats 0, 1, 2, 3)
        kick = 0.0
        if beat_t < 0.16 and groove_mix > 0.05:
            k_env = math.exp(-beat_t * 26.0)
            k_freq = 48.0 + 75.0 * math.exp(-beat_t * 38.0)
            kick = 0.28 * groove_mix * k_env * math.sin(two_pi * k_freq * beat_t)

        # 4. Crisp Subtle Hi-hat tick on off-beats
        noise = rng.uniform(-1.0, 1.0)
        hat_hp = 0.85 * (hat_hp + noise - prev_noise)
        prev_noise = noise
        hat = 0.0
        if eighth_idx % 2 == 1 and eighth_t < 0.045 and groove_mix > 0.1:
            hat = 0.045 * groove_mix * math.exp(-eighth_t * 85.0) * hat_hp

        # 5. Glassy Pluck Arpeggio (panned gently left/right)
        arp_f = arp_notes[c_idx][eighth_idx]
        arp_env = math.exp(-eighth_t * 9.5) * (1.0 - math.exp(-eighth_t * 260.0))
        arp = (
            0.135
            * arp_env
            * (
                math.sin(two_pi * arp_f * eighth_t)
                + 0.30 * math.sin(two_pi * arp_f * 2.0 * eighth_t) * math.exp(-eighth_t * 16.0)
            )
        )
        pan = 0.38 * math.sin(two_pi * 0.28 * t)
        arp_l = arp * (1.0 - pan)
        arp_r = arp * (1.0 + pan)

        # 6. Warm Bell Lead Melody (every 2 beats, enters mid-video)
        lead_mix = min(1.0, max(0.0, (t - 8.0) / 4.0))
        if t > total_duration - 8.0:
            lead_mix *= max(0.0, (total_duration - 3.0 - t) / 5.0)
        half_bar_sec = beat_sec * 2.0
        lead_idx = int((t % chord_len) / half_bar_sec) % 4
        lead_t = t % half_bar_sec
        lead_f = lead_notes[c_idx][lead_idx]
        lead_env = math.exp(-lead_t * 3.8) * (1.0 - math.exp(-lead_t * 90.0))
        lead = (
            0.105
            * lead_mix
            * lead_env
            * (
                math.sin(two_pi * lead_f * lead_t)
                + 0.18 * math.sin(two_pi * lead_f * 2.0 * lead_t)
            )
        )

        # Combine & soft saturate
        gain = 0.56 * env
        raw_l = (pad_l + bass + kick + hat + arp_l + lead * 0.92) * gain
        raw_r = (pad_r + bass + kick + hat + arp_r + lead * 1.08) * gain
        l_val = math.tanh(raw_l) * 0.92
        r_val = math.tanh(raw_r) * 0.92
        struct.pack_into("<hh", frames, i * 4, int(l_val * 32767), int(r_val * 32767))

    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(frames)


def generate_whoosh_sfx(out_path: Path, duration: float = 0.36, sr: int = 44100):
    num_samples = int(duration * sr)
    frames = bytearray(num_samples * 4)
    rng = random.Random(42)
    lp1 = 0.0
    lp2 = 0.0
    two_pi = 2.0 * math.pi

    for i in range(num_samples):
        t = i / sr
        u = t / duration
        env = math.sin(math.pi * (u ** 0.85)) ** 1.8
        white = rng.uniform(-1.0, 1.0)
        cutoff = 0.03 + 0.22 * math.sin(math.pi * u)
        lp1 += cutoff * (white - lp1)
        lp2 += cutoff * (lp1 - lp2)
        tone_freq = 280.0 + 260.0 * u
        tone = 0.22 * math.sin(two_pi * tone_freq * t) * math.exp(-u * 3.0)
        val = max(-0.95, min(0.95, (lp2 * 0.52 + tone) * env * 0.36))
        s = int(val * 32767)
        struct.pack_into("<hh", frames, i * 4, s, s)

    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(frames)


def main():
    manifest = []
    cursor_frames = 0

    for idx, sc in enumerate(SCENES):
        dur_frames = int(round(sc["durationSec"] * FPS))
        if idx < len(SCENES) - 1:
            dur_frames += TRANSITION_FRAMES
        manifest.append(
            {
                "id": sc["id"],
                "durationFrames": dur_frames,
                "startFrame": cursor_frames,
            }
        )
        cursor_frames += dur_frames - (TRANSITION_FRAMES if idx < len(SCENES) - 1 else 0)

    total_frames = cursor_frames
    total_sec = total_frames / FPS
    print(f"Timeline: {total_sec:.2f}s ({total_frames} frames @ {FPS} fps)")

    print("Synthesizing standalone background music...")
    generate_music_track(OUT_DIR / "ambient_music.wav", total_sec)
    print("Synthesizing transition SFX...")
    generate_whoosh_sfx(OUT_DIR / "whoosh.wav")

    meta_path = Path(__file__).resolve().parent.parent / "src" / "audioManifest.json"
    meta_path.write_text(
        json.dumps(
            {
                "fps": FPS,
                "transitionFrames": TRANSITION_FRAMES,
                "totalFrames": total_frames,
                "totalDurationSec": round(total_sec, 2),
                "scenes": manifest,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Wrote {meta_path}")


if __name__ == "__main__":
    main()
