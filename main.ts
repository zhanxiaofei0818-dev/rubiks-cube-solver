// CubeSolve — a Rubik's Cube solver for make.fun's "Build the best Rubik's Cube solver,
// 29 November 2026" bounty (rubiks-cube-solver-01-run-20261129).
//
// The program answers every instance of a set in one run. Each instance is one scrambled
// 3x3x3 cube: /input/<id>/cube.txt holds its 54-letter facelet string (Kociemba's order,
// faces U, R, F, D, L, B). The answer is /output/<id>/solution.txt: moves separated by
// white space, each a face letter with 2 for a half turn or ' for a counter-clockwise
// quarter turn, in the half-turn metric.
//
// How it solves — Kociemba's two-phase algorithm (solver.mjs), run three times per cube:
// once with U/D as the phase-2 axis, once with F/B, once with R/L (rotate.mjs turns the
// cube to face each axis), each search capped at a fixed node budget, keeping the shortest
// solution of the three. The scramble is 16-18 moves, so the cube can always be solved in
// at most that many; the search looks for shorter ones, down to par (scramble length - 2).
// A solution is only written after it is replayed on the scrambled cube and the cube
// comes out solved, so a wrong answer can never ship.
//
// Determinism: the search counts nodes, never the clock, and reads nothing but its
// arguments and /input, so two runs of the same set answer byte for byte the same.
// Budget: 3 orientations x 10,000,000 nodes per cube; about 15 s for a set of 10 on
// this machine, inside the 60 s wall budget with room for a slower grader.
//
// Local run on the practice set:
//   mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName, parseMoves } from './cube.mjs';
import { buildTables, solveCube } from './solver.mjs';
import { ORIENTATIONS, mapMovesBack, transformString } from './rotate.mjs';

// Nodes of two-phase search per orientation per cube. Fixed, never the clock.
const NODES_PER_ORIENTATION = 10_000_000;
// Longest solution the search will return (the house baseline's cap).
const MAX_LENGTH = 22;

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

buildTables();

for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);

  let best = null; // move names in the original frame, shortest found so far
  for (const t of ORIENTATIONS) {
    const oriented = t === ORIENTATIONS[0] ? cube.clone() : Cube.fromFacelets(transformString(facelets, t));
    const { moves } = solveCube(oriented, { maxLength: MAX_LENGTH, nodes: NODES_PER_ORIENTATION, first: false });
    if (moves && (best === null || moves.length < best.length)) {
      best = moves.map(moveName);
      if (t !== ORIENTATIONS[0]) best = mapMovesBack(best, t.invFace);
    }
  }
  if (best === null) {
    // No orientation found one inside its node budget: fall back to the first solution
    // the search finds, uncapped. A long answer still beats no answer.
    const { moves } = solveCube(cube.clone(), { maxLength: MAX_LENGTH, first: true });
    best = (moves ?? []).map(moveName);
  }

  // Self-check: replay the solution on the scrambled cube; refuse to write it unless solved.
  const check = cube.clone();
  check.apply(parseMoves(best.join(' ')));
  if (!check.isSolved()) throw new Error(`${id}: solution does not solve the cube`);

  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), `${best.join(' ')}\n`);
}
