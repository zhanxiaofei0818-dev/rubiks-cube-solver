# CubeSolve — Rubik's Cube solver

A Rubik's Cube solver for make.fun's **"Build the best Rubik's Cube solver,
29 November 2026"** bounty (rubiks-cube-solver-01-run-20261129, $175 in USDC).

## What it does

`main.ts` (Node 22) answers a set of 10 scrambled cubes in one run: it reads
`/input/<id>/cube.txt` (a 54-letter Kociemba facelet string) and writes
`/output/<id>/solution.txt` — a move string that solves the cube, as short as the
search finds in the half-turn metric.

## How it solves

Kociemba's two-phase algorithm (`solver.mjs`, after cubejs 1.3.2 — see `NOTICE`),
run **three times per cube**: once with U/D as the phase-2 axis, once with F/B,
once with R/L (`rotate.mjs` turns the cube to face each axis), each search capped
at a fixed budget of 10,000,000 nodes, keeping the shortest of the three. The
search keeps looking for shorter solutions after its first one, instead of
stopping there the way the house baseline does. Every solution is replayed on the
scrambled cube before it is written, so a wrong answer can never ship.

The search counts nodes, never the clock, so two runs of the same set answer byte
for byte the same. A set of 10 takes about 15 s, inside the 60 s wall budget.

## Run it

```sh
mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

`app/index.html` is a small interactive demo of the same solver in the browser:
scramble, solve step by step, and apply moves by hand. Serve the repository
root over HTTP (for example `python3 -m http.server`) and open `app/`.

## Files

- `main.ts` — the entrypoint: reads the set, searches, verifies, writes answers.
- `solver.mjs` — the two-phase search (coordinates, move and pruning tables).
- `cube.mjs` — the cubie model and the facelet string (shared with the kit's checker).
- `rotate.mjs` — whole-cube rotations for the three search orientations.
- `app/` — browser demo of the same solver.
- `LICENSE` (MIT), `NOTICE` — cubejs attribution.
