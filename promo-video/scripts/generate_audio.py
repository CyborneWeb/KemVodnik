import asyncio
import json
import math
import os
import random
import struct
import wave
from pathlib import Path
import edge_tts

VOICE = "sl-SI-RokNeural"
RATE = "+9%"
PITCH = "+0Hz"

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "audio"
OUT_DIR.mkdir(parents=True, exist_ok=True)

SCENES = [
    {
        "id": "01_intro",
        "text": "KemVodnik. Odprtokodni vodnik za nevarne snovi, zasnovan za slovenske gasilce in prve posredovalce — popolnoma brez internetne povezave.",
        "pad_before": 0.40,
        "pad_after": 0.50,
    },
    {
        "id": "02_home_search",
        "text": "Na začetnem zaslonu vas čaka interaktivna a de er oranžna tabla. Vnesite Kemlerjevo kodo, štirimestno u en številko ali ime snovi — rezultati se prikažejo v manj kot petdesetih milisekundah.",
        "pad_before": 0.35,
        "pad_after": 0.50,
    },
    {
        "id": "03_hazards",
        "text": "Podrobnosti snovi na enem mestu združujejo a de er razred, embalažno skupino, predorsko omejitev, uradne nalepke nevarnosti in razčlenitev Kemlerjeve kode.",
        "pad_before": 0.35,
        "pad_after": 0.50,
    },
    {
        "id": "04_protection_actions",
        "text": "Preverite zahtevano osebno varovalno opremo, metrične razdalje izolacije in evakuacije ter jasne ukrepe za gašenje, razlitje in prvo pomoč z izpostavljenimi opozorili.",
        "pad_before": 0.35,
        "pad_after": 0.50,
    },
    {
        "id": "05_zones_map",
        "text": "Satelitska skica varnostnih con v merilu izriše rdečo, rumeno, zeleno in evakuacijsko cono, upošteva smer vetra ter omogoča takojšnje deljenje skice in poročila za regijski center sto dvanajst.",
        "pad_before": 0.35,
        "pad_after": 0.55,
    },
    {
        "id": "06_tools",
        "text": "V razdelku Orodja so na voljo rokavicam prijazen Kemlerjev dekodirnik, vizualni vodnik vseh a de er nalepk ter takojšen klic na sto dvanajst, policijo in center za zastrupitve.",
        "pad_before": 0.35,
        "pad_after": 0.50,
    },
    {
        "id": "07_themes",
        "text": "Visokokontrastni nočni način varuje oči med nočnimi intervencijami, z enim dotikom pa preklopite na dnevni način za jasno berljivost na močnem soncu.",
        "pad_before": 0.35,
        "pad_after": 0.55,
    },
    {
        "id": "08_outro",
        "text": "KemVodnik. Brezplačen, odprtokoden in vedno pri roki, ko šteje vsaka sekunda. Prenesite aplikacijo na GitHubu.",
        "pad_before": 0.35,
        "pad_after": 1.30,
    },
]


def mp3_duration_seconds(path: Path) -> float:
    """Accurate MPEG1/2 Layer III frame-by-frame duration parser (handles CBR & VBR)."""
    data = path.read_bytes()
    # Skip ID3v2 header if present
    idx = 0
    if data[:3] == b"ID3" and len(data) >= 10:
        size = (
            ((data[6] & 0x7F) << 21)
            | ((data[7] & 0x7F) << 14)
            | ((data[8] & 0x7F) << 7)
            | (data[9] & 0x7F)
        )
        idx = 10 + size

    bitrates_v1_l3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0]
    bitrates_v2_l3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0]
    samplerates_v1 = [44100, 48000, 32000, 0]
    samplerates_v2 = [22050, 24000, 16000, 0]
    samplerates_v25 = [11025, 12000, 8000, 0]

    total_seconds = 0.0
    n = len(data)
    while idx + 4 <= n:
        if data[idx] != 0xFF or (data[idx + 1] & 0xE0) != 0xE0:
            idx += 1
            continue
        b1, b2 = data[idx + 1], data[idx + 2]
        version_bits = (b1 >> 3) & 0x03
        layer_bits = (b1 >> 1) & 0x03
        bitrate_idx = (b2 >> 4) & 0x0F
        sr_idx = (b2 >> 2) & 0x03
        padding = (b2 >> 1) & 0x01

        if version_bits == 1 or layer_bits != 1 or bitrate_idx in (0, 15) or sr_idx == 3:
            idx += 1
            continue

        if version_bits == 3:  # MPEG1
            br = bitrates_v1_l3[bitrate_idx] * 1000
            sr = samplerates_v1[sr_idx]
            samples_per_frame = 1152
            frame_len = (144 * br) // sr + padding
        elif version_bits == 2:  # MPEG2
            br = bitrates_v2_l3[bitrate_idx] * 1000
            sr = samplerates_v2[sr_idx]
            samples_per_frame = 576
            frame_len = (72 * br) // sr + padding
        else:  # MPEG2.5
            br = bitrates_v2_l3[bitrate_idx] * 1000
            sr = samplerates_v25[sr_idx]
            samples_per_frame = 576
            frame_len = (72 * br) // sr + padding

        if frame_len < 4 or idx + frame_len > n:
            break
        total_seconds += samples_per_frame / sr
        idx += frame_len

    return total_seconds


def generate_ambient_bed(out_path: Path, total_duration: float, sr: int = 44100):
    """Synthesize a clean, modern cinematic tech-ambient underscore (D minor / F major)."""
    num_samples = int((total_duration + 1.0) * sr)
    # Warm 4-chord progression (each chord 4 seconds -> 16s loop):
    # Dm9 -> Bbmaj7 -> Fmaj7 -> Csus4/C
    chords = [
        [73.42, 146.83, 220.00, 261.63, 329.63],   # D2, D3, A3, C4, E4
        [58.27, 116.54, 174.61, 220.00, 293.66],   # Bb1, Bb2, F3, A3, D4
        [87.31, 174.61, 220.00, 261.63, 329.63],   # F2, F3, A3, C4, E4
        [65.41, 130.81, 196.00, 261.63, 293.66],   # C2, C3, G3, C4, D4
    ]
    # Soft plucky arpeggio notes per chord (higher octave)
    arp_patterns = [
        [440.00, 523.25, 659.25, 587.33, 440.00, 523.25, 659.25, 523.25],
        [349.23, 440.00, 587.33, 523.25, 349.23, 440.00, 587.33, 440.00],
        [440.00, 523.25, 659.25, 783.99, 659.25, 523.25, 440.00, 523.25],
        [392.00, 523.25, 587.33, 659.25, 587.33, 523.25, 392.00, 523.25],
    ]

    chord_len = 4.0
    step_len = 0.5  # 120 BPM eighth-note feel

    frames = bytearray(num_samples * 4)  # 16-bit stereo
    two_pi = 2.0 * math.pi

    for i in range(num_samples):
        t = i / sr
        # Global fade-in & fade-out
        env = 1.0
        if t < 1.2:
            env = t / 1.2
        elif t > total_duration - 2.2:
            env = max(0.0, (total_duration - t) / 2.2)

        # Chord index with smooth crossfade
        chord_pos = (t / chord_len) % len(chords)
        c_idx = int(chord_pos)
        c_next = (c_idx + 1) % len(chords)
        c_frac = chord_pos - c_idx
        fade = 0.0
        if c_frac > 0.88:
            fade = (c_frac - 0.88) / 0.12

        # Warm pad synthesis (fundamental + soft detuned 2nd harmonic)
        pad_l = 0.0
        pad_r = 0.0
        shimmer = 0.5 + 0.5 * math.sin(two_pi * 0.18 * t)
        for j, freq in enumerate(chords[c_idx]):
            w = 0.34 if j == 0 else (0.18 if j == 1 else 0.11)
            phase = two_pi * freq * t
            detune = 0.35 if j >= 2 else 0.1
            s_l = math.sin(phase) + 0.16 * shimmer * math.sin(2.0 * phase)
            s_r = math.sin(phase + two_pi * detune * t * 0.01) + 0.16 * shimmer * math.sin(2.0 * phase + 0.3)
            pad_l += w * s_l * (1.0 - fade)
            pad_r += w * s_r * (1.0 - fade)

        if fade > 0.0:
            for j, freq in enumerate(chords[c_next]):
                w = 0.34 if j == 0 else (0.18 if j == 1 else 0.11)
                phase = two_pi * freq * t
                pad_l += w * math.sin(phase) * fade
                pad_r += w * math.sin(phase + 0.2) * fade

        # Subtle rhythmic pulse (soft low kick/thump every 1.0s)
        beat_t = t % 1.0
        pulse = 0.0
        if beat_t < 0.18:
            p_env = math.exp(-beat_t * 22.0)
            p_freq = 55.0 + 45.0 * math.exp(-beat_t * 30.0)
            pulse = 0.18 * p_env * math.sin(two_pi * p_freq * beat_t)

        # Gentle glass-bell arpeggio
        step_idx = int((t % chord_len) / step_len) % 8
        step_t = t % step_len
        arp_freq = arp_patterns[c_idx][step_idx]
        arp_env = math.exp(-step_t * 7.5) * (1.0 - math.exp(-step_t * 180.0))
        arp = 0.075 * arp_env * (
            math.sin(two_pi * arp_freq * step_t)
            + 0.25 * math.sin(two_pi * arp_freq * 2.0 * step_t)
        )
        pan = 0.35 * math.sin(two_pi * 0.25 * t)
        arp_l = arp * (1.0 - pan)
        arp_r = arp * (1.0 + pan)

        # Mix & soft-clip
        gain = 0.36 * env
        l_val = max(-0.95, min(0.95, (pad_l + pulse + arp_l) * gain))
        r_val = max(-0.95, min(0.95, (pad_r + pulse + arp_r) * gain))
        struct.pack_into("<hh", frames, i * 4, int(l_val * 32767), int(r_val * 32767))

    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(frames)


def generate_whoosh_sfx(out_path: Path, duration: float = 0.38, sr: int = 44100):
    """Synthesize a clean, subtle modern UI whoosh transition sound."""
    num_samples = int(duration * sr)
    frames = bytearray(num_samples * 4)
    rng = random.Random(42)
    lp1 = 0.0
    lp2 = 0.0
    two_pi = 2.0 * math.pi

    for i in range(num_samples):
        t = i / sr
        u = t / duration
        # Smooth bell envelope peaking at 42%
        env = math.sin(math.pi * (u ** 0.85)) ** 1.8
        # Filtered noise sweeping up then down
        white = rng.uniform(-1.0, 1.0)
        cutoff = 0.03 + 0.22 * math.sin(math.pi * u)
        lp1 += cutoff * (white - lp1)
        lp2 += cutoff * (lp1 - lp2)
        # Subtle tonal chime underneath
        tone_freq = 280.0 + 260.0 * u
        tone = 0.22 * math.sin(two_pi * tone_freq * t) * math.exp(-u * 3.0)
        val = (lp2 * 0.55 + tone) * env * 0.38
        val = max(-0.95, min(0.95, val))
        s = int(val * 32767)
        struct.pack_into("<hh", frames, i * 4, s, s)

    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(frames)


async def main():
    fps = 30
    manifest = []
    cursor_frames = 0
    transition_frames = 15  # 0.5s overlap between scenes

    for idx, scene in enumerate(SCENES):
        mp3_path = OUT_DIR / f"{scene['id']}.mp3"
        print(f"Generating TTS for {scene['id']}...")
        communicate = edge_tts.Communicate(
            scene["text"], voice=VOICE, rate=RATE, pitch=PITCH
        )
        await communicate.save(str(mp3_path))
        dur = mp3_duration_seconds(mp3_path)
        total_sec = scene["pad_before"] + dur + scene["pad_after"]
        dur_frames = max(90, int(math.ceil(total_sec * fps)))
        # Add extra frames on non-last scenes to compensate for transition overlap
        if idx < len(SCENES) - 1:
            dur_frames += transition_frames

        manifest.append(
            {
                "id": scene["id"],
                "audioFile": f"audio/{scene['id']}.mp3",
                "text": scene["text"],
                "speechDurationSec": round(dur, 3),
                "padBeforeFrames": int(round(scene["pad_before"] * fps)),
                "durationFrames": dur_frames,
                "startFrame": cursor_frames,
            }
        )
        cursor_frames += dur_frames - (transition_frames if idx < len(SCENES) - 1 else 0)
        print(f"  -> speech: {dur:.2f}s | scene frames: {dur_frames} ({dur_frames/fps:.2f}s)")

    total_frames = cursor_frames
    total_sec = total_frames / fps
    print(f"\nTotal video duration: {total_sec:.2f}s ({total_frames} frames @ {fps} fps)")

    print("Synthesizing ambient soundtrack...")
    generate_ambient_bed(OUT_DIR / "ambient_bed.wav", total_sec)
    print("Synthesizing transition whoosh SFX...")
    generate_whoosh_sfx(OUT_DIR / "whoosh.wav")

    meta_path = Path(__file__).resolve().parent.parent / "src" / "audioManifest.json"
    meta_path.parent.mkdir(parents=True, exist_ok=True)
    meta_path.write_text(
        json.dumps(
            {
                "fps": fps,
                "transitionFrames": transition_frames,
                "totalFrames": total_frames,
                "totalDurationSec": round(total_sec, 2),
                "scenes": manifest,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Wrote manifest to {meta_path}")


if __name__ == "__main__":
    asyncio.run(main())
