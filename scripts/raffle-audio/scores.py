"""Original lead sheets. Pitches are concert pitch; durations are quarter notes."""
from dataclasses import dataclass

from winter_score import BEATS_PER_BAR as WINTER_METER, BPM as WINTER_BPM, DURATION_BEATS as WINTER_BEATS, PIANO_LEAD


@dataclass(frozen=True)
class Score:
    title: str
    style: str
    bpm: int
    meter: int
    bars: int
    programs: tuple[int, int, int, int, int]
    harmony: str
    verse: tuple[str, ...]
    bridge: tuple[str, ...]
    signal: str
    victory: str
    effect: str
    kit: int = 0
    swing: float = 0
    preview_bar: int = 2
    revision: str = ""
    motion_bars: int = 4


# Programs are lead, accompaniment, answer, bass and sustained color (zero-based GM).
SCORES = {
    "classic": Score(
        "Umbral de oro", "Piano, cuerdas de cámara y campanas de cristal", 104, 4, 24, (0, 46, 8, 42, 49),
        "D3:m9 Bb2:maj7 F3:add9 C3:sus4 G2:m9 Bb2:maj7 A2:7 D3:m9 | G2:m9 C3:9 F3:maj7 A2:7 D3:m9 Bb2:maj7 G2:m7 A2:7",
        ("-:.5 A4:.75 C5:.25 E5:1 D5:1.5", "F5:1 A5:.5 G5:.5 D5:1.25 -:.75",
         "C5:.75 A4:.25 G4:.5 A4:.5 C5:1 F5:1", "G5:1.5 D5:.5 C5:1 -:1",
         "Bb4:.75 D5:.25 F5:1 A5:.75 G5:.25 F5:1", "D5:1.5 A4:.5 C5:1 F5:1",
         "E5:.75 Db5:.25 A4:1 B4:.5 Db5:.5 E5:1", "F5:1 E5:.5 C5:.5 D5:1.5 -:.5"),
        ("Bb4:1 D5:1 G5:.5 A5:.5 Bb5:1", "G5:.5 E5:.5 D5:1 G5:1.5 -:.5",
         "A5:.75 G5:.25 F5:1 E5:.5 C5:.5 A4:1", "E5:1.5 Db5:.5 A4:1 -:1",
         "D5:1 F5:1 C6:.5 A5:.5 E5:1", "D5:.5 F5:.5 A5:1 G5:.5 F5:.5 D5:1",
         "Bb4:1 D5:.5 G5:.5 F5:1 D5:1", "Db5:.75 E5:.25 G5:1 A5:1 -:1"),
        "A4:.16 D5:.18 E5:.48", "D4:.35 F4:.3 A4:.3 C5:.28 E5:.42 F5:.36 A5:1.1", "crystal", 48),
    "christmas": Score(
        "Coro de invierno", "Piano en Do mayor, cuerdas, arpa y campanas tubulares",
        WINTER_BPM, WINTER_METER, WINTER_BEATS // WINTER_METER, (0, 46, 14, 42, 49),
        "", *PIANO_LEAD,
        "G4:.18 C5:.22 E5:.22 G5:.43",
        "G4:.25 C5:.22 E5:.22 G5:.40 F5:.30 D5:.28 B4:.34 D5:.28 E5:.29 G5:.28 C6:.82",
        "winter-piano", preview_bar=0, revision="christmas-piano-3", motion_bars=5),
    "halloween": Score(
        "El baile de las sombras", "Órgano, theremín, pizzicato y campanas", 102, 3, 32, (19, 45, 14, 43, 91),
        "E3:madd9 F3:maj Db3:dim B2:7b9 E3:madd9 G3:m6 F3:maj B2:7b9 | A2:m6 C3:dim E3:m F3:maj Db3:dim G3:m6 F3:maj B2:7b9",
        ("E4:.75 B4:.25 Bb4:.5 G4:1 -:.5", "F4:.5 C5:.5 Db5:.75 C5:.25 F4:1",
         "Db4:.5 E4:.5 G4:.5 Bb4:.5 E5:1", "D#5:.5 C5:.5 B4:.5 F#4:.5 -:1",
         "E4:.5 G4:.5 B4:.75 C5:.25 B4:1", "G4:.5 Bb4:.5 Db5:1 E5:.5 Db5:.5",
         "C5:.5 Ab4:.5 A4:.75 F4:.25 C5:1", "D#5:.75 C5:.25 A4:.5 F#4:.5 B4:1"),
        ("A4:1 E5:.5 F#5:.5 G5:1", "C5:.5 Eb5:.5 F#5:.5 A5:.5 C6:1",
         "B5:.5 G5:.5 E5:1 D#5:.5 E5:.5", "F5:1 C5:.5 A4:.5 F4:1",
         "Ab4:.5 Bb4:.5 Db5:1 G5:.5 E5:.5", "Bb4:.5 Db5:.5 E5:1 Bb5:1",
         "A5:.75 F5:.25 C5:1 A4:1", "B4:.5 D#5:.5 F#5:.5 C6:.5 B5:1"),
        "E4:.19 Bb4:.19 B4:.51", "E4:.3 G4:.27 Bb4:.22 B4:.29 E5:.46 C6:.34 B5:.25 E6:1.17", "ghost", 48),
    "confetti": Score(
        "Luces en la pista", "Dance pop, palmas, sintetizadores y bajo sidechain", 132, 4, 32, (81, 62, 98, 38, 89),
        "A2:maj6 E3:maj B2:maj Db3:m7 A2:maj6 E3:maj Ab2:7 Db3:m7 | F#2:m7 A2:maj6 E3:maj B2:maj F#2:m7 A2:maj6 Ab2:7 Db3:m7",
        ("-:.5 E5:.5 A5:.75 B5:.25 Db6:.5 A5:.5 E5:1", "B4:.5 E5:.5 Ab5:1 B5:.5 Ab5:.5 E5:1",
         "-:.5 F#5:.5 B5:.5 Db6:.5 B5:.75 F#5:.25 D#5:1", "E5:.5 Ab5:.5 E6:.75 Db6:.25 Ab5:1 E5:1",
         "A5:.5 A5:.5 Db6:.5 E6:.5 Db6:.75 A5:.25 E5:1", "Ab5:1 E5:.5 B5:.5 Ab5:1 E5:1",
         "C5:.25 Db5:.25 Eb5:.5 Gb5:.75 C6:.25 Eb6:.5 C6:.5 Gb5:1", "E5:.5 Ab5:.5 B5:.5 Db6:.5 E6:1 Db6:1"),
        ("A4:.5 Db5:.5 F#5:1 A5:.75 Ab5:.25 F#5:1", "E5:.5 A5:.5 Db6:1 A5:1 E5:1",
         "B4:.5 E5:.5 Ab5:.5 B5:.5 E6:1 B5:1", "D#5:1 F#5:.5 B5:.5 D#6:1 B5:1",
         "Db5:.5 F#5:.5 A5:1 Db6:.5 F#6:.5 E6:1", "Db6:.5 A5:.5 E5:1 Db5:.5 E5:.5 A5:1",
         "Eb5:.5 Gb5:.5 C6:1 Eb6:.75 C6:.25 Bb5:1", "Ab5:.5 E5:.5 Db5:.5 E5:.5 Ab5:1 E6:1"),
        "E5:.12 B5:.14 Db6:.13 E6:.42", "E5:.18 Ab5:.16 B5:.17 Db6:.19 E6:.28 Db6:.24 Ab5:.26 E6:1.3", "drop", 25),
    "casino": Score(
        "Un as en el bolsillo", "Trompeta, saxo, piano de jazz y contrabajo swing", 138, 4, 32, (56, 0, 65, 32, 26),
        "Bb2:9 Eb3:9 Bb2:9 G2:7b9 C3:m7 F3:13 D3:m7 G2:7b9 | Eb3:maj7 E3:dim Bb2:9 G2:7b9 C3:m9 F3:13 Bb2:9 F3:13",
        ("-:.5 F5:.5 Ab5:.5 Bb5:1 D6:.5 C6:.5 Bb5:.5", "G5:.5 Bb5:.5 Db6:.75 C6:.25 Bb5:.5 G5:.5 Eb5:1",
         "F5:.75 D5:.25 Db5:.5 D5:.5 F5:.5 Ab5:.5 C6:1", "B5:.5 Ab5:.5 F5:1 D5:.5 B4:.5 G4:1",
         "C5:.5 Eb5:.5 G5:.5 Bb5:.5 D6:.75 C6:.25 G5:1", "A5:.5 C6:.5 Eb6:.5 D6:.5 C6:.75 A5:.25 F5:1",
         "F5:.5 A5:.5 C6:.75 D6:.25 C6:.5 A5:.5 F5:1", "Ab5:.5 G5:.5 F5:.5 D5:.5 B4:.5 D5:.5 F5:1"),
        ("G5:.5 Bb5:.5 D6:.75 F6:.25 Eb6:.5 D6:.5 Bb5:1", "G5:.5 Bb5:.5 Db6:.75 E6:.25 G6:.5 E6:.5 Db6:1",
         "D6:.5 C6:.5 Bb5:1 F5:.5 Ab5:.5 Bb5:1", "B5:.5 Ab5:.5 G5:1 F5:.5 D5:.5 B4:1",
         "C5:.5 Eb5:.5 G5:1 Bb5:.75 D6:.25 Eb6:1", "D6:.5 C6:.5 A5:1 F5:.5 Eb5:.5 A5:1",
         "Bb5:.5 D6:.5 F6:1 D6:1 Bb5:1", "A5:.5 C6:.5 Eb6:.5 D6:.5 C6:1 A5:1"),
        "F5:.13 Ab5:.12 Bb5:.22 D6:.38", "F4:.22 Ab4:.25 Bb4:.24 D5:.22 F5:.25 Ab5:.24 C6:.34 Bb5:1.27", "jackpot", 32, .66),
    "neon": Score(
        "Carrera ultravioleta", "Bajo analógico, arpegios y batería retro arcade", 122, 4, 24, (81, 80, 87, 39, 89),
        "F#2:m9 D3:maj7 A2:add9 E3:6 F#2:m9 B2:m7 D3:maj7 Db3:7 | B2:m7 Db3:7 F#2:m9 E3:6 D3:maj7 A2:add9 B2:m7 Db3:7",
        ("F#4:.5 A4:.5 Db5:.5 E5:.5 F#5:1 E5:.5 Db5:.5", "A4:.75 Db5:.25 D5:.5 F#5:.5 A5:1 F#5:1",
         "E5:.5 B4:.5 Db5:.5 E5:.5 B5:.75 A5:.25 Db5:1", "Ab4:.5 B4:.5 E5:1 Db5:.5 B4:.5 Ab4:1",
         "Db5:.5 F#5:.5 Ab5:.5 A5:.5 Db6:.75 A5:.25 F#5:1", "D5:.5 F#5:.5 A5:1 B5:.5 A5:.5 F#5:1",
         "A4:.5 D5:.5 F#5:.5 A5:.5 D6:1 A5:1", "F5:.5 Ab5:.5 B5:.5 Db6:.5 Eb6:.75 Db6:.25 Ab5:1"),
        ("B4:.5 D5:.5 F#5:1 A5:.75 F#5:.25 D5:1", "Db5:.5 F5:.5 Ab5:.5 B5:.5 Db6:1 B5:1",
         "A5:.5 Ab5:.5 F#5:1 Db5:.5 E5:.5 F#5:1", "E5:.5 Ab5:.5 Db6:1 B5:1 Ab5:1",
         "F#5:.5 A5:.5 Db6:1 D6:.75 Db6:.25 A5:1", "Db6:.5 B5:.5 A5:.5 E5:.5 Db5:1 E5:1",
         "F#5:.5 A5:.5 B5:.5 D6:.5 F#6:1 D6:1", "F5:.5 Ab5:.5 B5:.5 Db6:.5 F6:1 Db6:1"),
        "F#4:.12 Db5:.12 Ab5:.13 F#5:.4", "F#4:.2 A4:.2 Db5:.2 E5:.24 F#5:.25 A5:.27 Db6:.39 F#6:1.3", "arcade", 25),
    "aloha": Score(
        "Una ola de mango", "Ukelele, guitarra hawaiana, steel drums y congas", 108, 4, 24, (114, 24, 27, 33, 46),
        "C3:6 A2:m7 D3:m9 G2:13 C3:6 E3:m7 F3:maj7 G2:13 | F3:maj7 G2:13 E3:m7 A2:m7 D3:m9 G2:13 C3:6 G2:13",
        ("-:.5 E5:.5 G5:.75 A5:.25 C6:.5 A5:.5 G5:1", "E5:.75 A5:.25 C6:.5 B5:.5 A5:1 E5:1",
         "F5:.5 A5:.75 C6:.25 E6:.5 D6:.5 A5:1.5", "B5:.75 A5:.25 G5:.5 E5:.5 F5:.5 D5:.5 G5:1",
         "E5:.5 G5:.5 A5:.5 C6:.75 E6:.25 C6:.5 G5:1", "B5:.5 G5:.5 E5:1 G5:.5 B5:.5 E6:1",
         "A5:.5 C6:.5 E6:.5 F6:.5 E6:.75 C6:.25 A5:1", "G5:.5 B5:.5 A5:.75 E5:.25 F5:1 D5:1"),
        ("A4:.5 C5:.5 F5:.75 G5:.25 A5:1 C6:1", "D6:.75 B5:.25 G5:.5 A5:.5 G5:.5 E5:.5 D5:1",
         "G5:.5 B5:.5 E6:.75 D6:.25 B5:.5 G5:.5 E5:1", "A5:.5 C6:.5 E6:.5 D6:.5 B5:.75 A5:.25 E5:1",
         "F5:.5 A5:.5 E6:.5 D6:.5 C6:1 A5:1", "D5:.5 G5:.5 B5:.75 D6:.25 B5:.5 A5:.5 G5:1",
         "C6:.75 A5:.25 G5:.5 E5:.5 C5:1 E5:1", "D5:.5 F5:.5 A5:.75 B5:.25 D6:1 G5:1"),
        "E5:.14 G5:.15 A5:.15 C6:.45", "G4:.2 A4:.19 C5:.24 E5:.25 G5:.26 A5:.21 E5:.21 C6:1.26", "island", 0),
    "galaxy": Score(
        "Cartografía de estrellas", "Pads espaciales, arpegios y percusión cinematográfica", 100, 4, 24, (98, 99, 100, 38, 94),
        "D3:m9 F3:maj7 C3:add9 G2:sus4 D3:m9 Bb2:maj7 Ab2:maj7 A2:sus4 | Bb2:maj7 C3:add9 D3:m9 F3:maj7 Ab2:maj7 G2:m9 Eb3:maj7 A2:sus4",
        ("A4:.5 C5:.5 E5:1.5 D5:.5 A4:1", "G5:1.5 E5:.5 A5:1 C6:1",
         "G5:1 E5:.5 D5:.5 B4:1 C5:1", "D5:1 A5:.5 G5:.5 C6:1 D6:1",
         "E5:.5 F5:.5 A5:1 C6:.5 A5:.5 E6:1", "F5:1.5 D5:.5 A5:1 Bb5:1",
         "Eb5:1 G5:.5 C6:.5 Eb6:1 Ab5:1", "E5:.5 A5:.5 B5:1 D6:1 E6:1"),
        ("F5:1 A5:1 C6:.5 Bb5:.5 D6:1", "G5:.5 C6:.5 E6:1 D6:1 G6:1",
         "A5:1 F5:.5 E5:.5 C6:.5 D6:.5 A5:1", "G5:1 A5:.5 C6:.5 E6:1 F6:1",
         "C6:1 Eb6:1 G6:.5 F6:.5 Eb6:1", "D6:.5 Bb5:.5 A5:1 F5:1 G5:1",
         "G5:.5 Bb5:.5 F6:1 G6:1 D6:1", "E6:.5 D6:.5 B5:1 A5:1 E5:1"),
        "D4:.14 A4:.16 E5:.24 C6:.54", "D4:.3 A4:.27 C5:.26 E5:.3 A5:.38 D6:.45 E6:1.32", "nebula", 48),
    "spring": Score(
        "Sendero de jacarandas", "Flauta, guitarra, piano, glockenspiel y aves", 112, 3, 32, (73, 25, 9, 32, 48),
        "D3:maj6 G2:maj7 E3:m7 A2:7 D3:maj6 B2:m7 G2:maj7 A2:7 | G2:maj6 A2:7 F#3:m7 B2:m7 E3:m7 G2:maj7 D3:maj6 A2:7",
        ("F#5:.5 A5:.5 B5:.75 A5:.25 F#5:1", "G5:.5 B5:.5 D6:.5 B5:.5 A5:.5 G5:.5",
         "E5:.75 G5:.25 B5:.5 D6:.5 B5:1", "A5:.5 C#6:.5 E6:.75 D6:.25 C#6:1",
         "D5:.5 F#5:.5 A5:.75 B5:.25 D6:1", "F#5:.5 B5:.5 A5:.5 F#5:.5 D5:1",
         "G5:.5 B5:.5 F#6:.75 D6:.25 B5:1", "E5:.5 A5:.5 C#6:.5 B5:.5 A5:1"),
        ("B4:.5 D5:.5 G5:.75 A5:.25 B5:1", "C#6:.5 E6:.5 G6:.5 F#6:.5 E6:1",
         "F#5:.5 A5:.5 E6:1 C#6:.5 A5:.5", "B5:.75 F#5:.25 D5:.5 F#5:.5 B5:1",
         "G5:.5 B5:.5 D6:.5 E6:.5 G6:1", "F#6:.5 D6:.5 B5:1 G5:.5 B5:.5",
         "A5:.5 F#5:.5 D5:.75 F#5:.25 A5:1", "G5:.5 E5:.5 A5:.5 C#6:.5 E6:1"),
        "D5:.15 F#5:.15 A5:.17 B5:.45", "D5:.22 F#5:.21 G5:.2 A5:.25 B5:.24 D6:.32 F#6:.37 D6:1.22", "birds", 0),
    "ice": Score(
        "El palacio de escarcha", "Celesta, arpa, cristal y cuerdas ambientales", 92, 3, 28, (8, 46, 14, 35, 49),
        "Eb3:m9 B2:maj7 Gb3:add9 Db3:6 Eb3:m9 Ab2:m9 B2:maj7 Bb2:7b9 | Ab2:m9 Db3:6 Gb3:maj7 B2:maj7 Eb3:m9 Gb3:add9 Ab2:m9 Bb2:7b9",
        ("Bb5:.6 F5:.4 Gb5:1 Eb5:1", "D#5:.5 F#5:.5 B5:1 C#6:.5 F#5:.5",
         "Ab5:1 Gb5:.5 Db5:.5 Bb4:1", "F5:.5 Ab5:.5 Bb5:1 Db6:1",
         "F6:.5 Eb6:.5 Bb5:.75 Ab5:.25 Gb5:1", "Cb6:.5 Ab5:.5 Bb5:1 Eb5:1",
         "F#5:.5 D#5:.5 B4:.5 C#5:.5 F#5:1", "D5:.5 F5:.5 Ab5:1 B5:.5 D6:.5"),
        ("Eb5:.5 Ab5:.5 Cb6:1 Bb5:.5 Ab5:.5", "Ab5:.5 Db6:.5 Eb6:1 F6:1",
         "Gb6:1 Db6:.5 Bb5:.5 Ab5:1", "B5:.5 F#5:.5 D#5:1 C#5:.5 B4:.5",
         "Eb5:.5 Gb5:.5 F6:1 Eb6:1", "Db6:.5 Bb5:.5 Ab5:1 Gb5:1",
         "Eb5:.5 Ab5:.5 Cb6:.5 Eb6:.5 Gb6:1", "F6:.5 D6:.5 B5:1 Bb5:1"),
        "Eb5:.18 Bb5:.16 F6:.58", "Eb5:.27 Gb5:.25 Bb5:.27 F6:.29 Eb6:.37 Gb6:.38 Bb6:1.35", "frost", 48),
    "romance": Score(
        "Una carta entre valses", "Piano romántico, violines, guitarra y arpa", 86, 3, 28, (0, 24, 40, 42, 46),
        "Ab2:maj7 F3:m9 Db3:maj7 Eb3:sus4 Ab2:maj7 C3:m7 Db3:maj7 Eb3:7 | F3:m9 Db3:maj7 Ab2:maj7 Eb3:sus4 B2:maj7 Gb3:add9 Db3:maj7 Eb3:7",
        ("C5:1 Eb5:.5 G5:.5 Ab5:1", "G5:1 F5:.5 C5:.5 Ab4:1",
         "F5:.75 Eb5:.25 Db5:.5 F5:.5 Ab5:1", "Bb5:1 Ab5:.5 Eb5:.5 F5:1",
         "Eb5:.5 Ab5:.5 C6:1 Bb5:.75 Ab5:.25", "G5:.5 Bb5:.5 Eb6:1 C6:1",
         "Ab5:.5 F5:.5 C6:1 Db6:1", "Bb5:1.5 Ab5:.5 G5:1"),
        ("C5:.75 F5:.25 Ab5:1 C6:1", "Db6:1 C6:.5 Ab5:.5 F5:1",
         "Eb5:.75 G5:.25 Bb5:.5 Ab5:.5 C6:1", "Bb5:1 Eb6:1 F6:1",
         "F#6:.75 D#6:.25 B5:1 A#5:1", "Bb5:1 Ab5:.5 Gb5:.5 Db5:1",
         "F5:.5 Ab5:.5 C6:.5 Db6:.5 F6:1", "Eb6:1 Bb5:.5 Ab5:.5 G5:1"),
        "Ab4:.2 C5:.2 Eb5:.5", "Ab4:.33 C5:.32 Eb5:.37 G5:.34 Ab5:.42 C6:.44 Ab5:1.12", "rose", 0),
    "midnight": Score(
        "Azul después de las doce", "Piano eléctrico, saxofón tenor y batería lounge", 96, 4, 24, (66, 4, 26, 35, 89),
        "F3:m9 Bb2:13 Eb3:maj7 Ab2:maj7 D3:dim G2:7b9 C3:m9 C3:7 | Db3:maj7 C3:m9 B2:9 Bb2:13 Eb3:maj7 Ab2:maj7 G2:7b9 C3:m9",
        ("-:.5 Ab4:.75 C5:.25 Eb5:1 G5:.5 Eb5:.5 C5:.5", "D5:.75 F5:.25 Ab5:1 G5:.5 F5:.5 D5:1",
         "G4:.5 Bb4:.5 D5:.75 F5:.25 G5:1 D5:1", "C5:.75 Eb5:.25 G5:1 Bb5:.5 G5:.5 Eb5:1",
         "F4:.5 Ab4:.5 B4:.5 D5:.5 F5:1 Ab5:1", "Ab5:.75 G5:.25 F5:.5 D5:.5 B4:.5 Ab4:.5 G4:1",
         "Eb5:.5 G5:.5 Bb5:.75 D6:.25 C6:.5 G5:.5 Eb5:1", "E5:.5 G5:.5 Bb5:.5 C6:.5 D6:1 G5:1"),
        ("F5:.5 Ab5:.5 C6:1 Ab5:.5 F5:.5 Eb5:1", "Eb5:.5 G5:.5 D6:1 Bb5:.75 G5:.25 Eb5:1",
         "D#5:.5 F#5:.5 A5:1 C#6:.5 A5:.5 F#5:1", "D5:.5 F5:.5 G5:.75 Ab5:.25 G5:1 D5:1",
         "G5:.5 Bb5:.5 D6:.5 F6:.5 Eb6:1 Bb5:1", "C6:.75 Bb5:.25 G5:.5 Eb5:.5 C5:1 Eb5:1",
         "B4:.5 D5:.5 F5:.5 Ab5:.5 B5:.75 Ab5:.25 F5:1", "G5:.5 Eb5:.5 C5:1 D5:.5 Eb5:.5 G5:1"),
        "C5:.16 Eb5:.15 Bb5:.38", "C5:.28 Eb5:.23 G5:.24 Bb5:.32 D6:.35 G5:.33 C6:1.3", "lounge", 40, .58),
}
