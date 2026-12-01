# Adding a real-source excerpt

Each piece is one `.txt` file in this folder. The site reads every file here
automatically; you don't need to touch any code. Put images in
`public/sources/` and refer to them as `/sources/your-file.png` (or use an
IIIF / Gallica image URL).

```
title: Douce dame jolie
composer: Guillaume de Machaut
genre: Virelai
source: Kansas City, Ferrell MS 1 (Machaut MS Vg), f. 322v
mensuration: C.        # O, C, O. (⊙) or C. (C·); white notation also C| (¢) and O| (⦶)
modus: imperfect       # optional: perfect or imperfect (default imperfect)
notation: black        # optional: black (default) or white
checked: no            # yes once the rhythm has been checked against an edition
draft: yes             # optional: only shown while running `npm run dev`
credit: Image: …       # optional credit line shown under each question

[excerpt]
voice: Cantus          # excerpts with the same voice are read as one continuous line
clef: C4               # C1–C5, F3–F5, G1–G2 (letter + staff line, counted from the bottom)
key: Bb                # optional, e.g. "Bb" or "Bb Eb"
image: /sources/douce-dame-jolie-vg-322v.png
notes: sb D4Sb D4Sb G3Sb F3Sb …
then: A3M G3Sb         # optional: the first few notes of the next staff, so the
                       # last note here can be worked out (they aren't shown)
# (difficulty is worked out automatically from the notes; no "level" line needed)
```

## Notes

| Write | Means |
|---|---|
| `D4Sb` | semibrevis on D4 (scientific pitch; `Bb3`, `F#4` for accidentals) |
| `Mx` `L` `Br` `Sb` `M` `Sm` `Fu` | maxima, longa, brevis, semibrevis, minima, semiminima, fusa |
| `l` `br` `sb` `m` `sm` `fu` | the matching rests (no pitch) |
| `A3Br.` | a dot after the note (in white notation `G4M.` before a semiminima is the usual dot of addition) |
| `A3Br*` | a colored note (red in black notation, blackened in white) |
| `[G3Sb F3Sb G3Br]` | a ligature (write the values the shape stands for) |
| `C4Br_` / `C4L^` | a plica (descending / ascending) on a brevis or longa. Its value is the note's own |
| `A3Br~ G3Br` | `~` joins the note to the next in an oblique |
| `G3Sb \| F3Sb` | an editor's tempus boundary: read like a dot of division, but not drawn. Use it only where the rules allow two readings and the edition settles it |

If something can't be read, the page shows the error at the bottom of the
"From the sources" screen while you're running `npm run dev`.

## White notation (Josquin)

Set `notation: white`. The pieces appear when the site is switched to white
notation, and the mensuration sign is drawn at the start of each voice's first
staff, as in the sources. A stroke through the sign (`C|`, `O|`) is a tempo
sign: values and the 1:4 transcription are the same as without it.

The rhythms come from the Josquin Research Project's scores
(github.com/josquin-research-project/jrp-scores), which follow the New Josquin
Edition. JRP doesn't mark ligatures or coloration in the Josquin files, so those
are read from the facsimile.

Images for white-notation pieces go in `public/sources/white/`.

### Options for one voice

These go in an `[excerpt]` block (the first block of a voice sets them for
the whole voice):

```
mensuration: O.     # this voice's own sign, e.g. a tenor in ⊙ against O
scale: 2            # augmentation or proportion against the other voices
                    # (2 = each value twice as long; 2/3 = sesquialtera)
canon: discantus    # mensuration canon: every excerpt with the same name is
                    # one written staff read under a different sign
```

In a canon, write the same `notes:` in each reading. The staff shows all the
signs, and the prompt says which one to read under.
