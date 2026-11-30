// Whole-cube rotations, built from the 3D geometry of the 54 facelets.
//
// Why this file exists: the two-phase search treats the U/D axis specially (phase 2
// allows quarter turns only on U and D). The same scrambled cube, looked at from a
// different side, is a different search problem with a different shortest solution.
// Solving it in three orientations — U/D, F/B and R/L as the phase-2 axis — and
// keeping the shortest of the three typically saves a move over any single one.
//
// A rotation is a pair (perm, rho): perm moves facelets, rho relabels their colours.
// The facelet string of a rotated cube has its centres moved, so it is not a valid
// Kociemba string on its own; relabelling its colours by the rotation's own face map
// puts the centres back where the format wants them, and the result is a genuine cube
// in the fixed frame. A solution found for it maps back move by move through the
// inverse face map (a move on face f in the rotated frame is a move on rho^-1(f) in
// the original frame, same power). main.ts replays every mapped solution on the
// original cube and refuses to write it unless the cube comes out solved, so a wrong
// map here cannot ship a wrong answer.

const FACES = 'URFDLB';

// A facelet's (face, row, col) as a 3D position, from cube.mjs's header: R, F, L and B
// are read from outside with U up; U's picture has F at the bottom, D's has F at the top.
function faceletPos(face, r, c) {
  switch (face) {
    case 'U': return [c - 2, 1, r - 2];
    case 'D': return [c - 2, -1, 2 - r];
    case 'F': return [c - 2, 2 - r, 1];
    case 'B': return [2 - c, 2 - r, -1];
    case 'R': return [1, 2 - r, 2 - c];
    case 'L': return [-1, 2 - r, c - 2];
    default: throw new Error(`no face ${face}`);
  }
}

const NORMAL = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };

const key = (p, n) => `${p.join(',')}|${n.join(',')}`;

/** The facelet permutation of a 3D rotation rot: newString[j] = oldString[perm[j]]. */
function buildPerm(rot) {
  const at = new Map();
  for (let f = 0; f < 6; f++) {
    for (let r = 1; r <= 3; r++) {
      for (let c = 1; c <= 3; c++) {
        at.set(key(faceletPos(FACES[f], r, c), NORMAL[FACES[f]]), f * 9 + (r - 1) * 3 + (c - 1));
      }
    }
  }
  const perm = new Array(54);
  for (let f = 0; f < 6; f++) {
    for (let r = 1; r <= 3; r++) {
      for (let c = 1; c <= 3; c++) {
        const idx = f * 9 + (r - 1) * 3 + (c - 1);
        const j = at.get(key(rot(faceletPos(FACES[f], r, c)), rot(NORMAL[FACES[f]])));
        if (j === undefined) throw new Error('rotation maps a facelet off the cube');
        perm[j] = idx;
      }
    }
  }
  return perm;
}

const rotateStr = (s, perm) => {
  const out = new Array(54);
  for (let j = 0; j < 54; j++) out[j] = s[perm[j]];
  return out.join('');
};

const relabel = (s, rho) => [...s].map((ch) => rho[ch]).join('');

// Pitch +90 deg about the x axis: U -> F, F -> D, D -> B, B -> U (rotated U is the old B).
const T_A = {
  perm: buildPerm(([x, y, z]) => [x, -z, y]),
  rho: { U: 'F', F: 'D', D: 'B', B: 'U', R: 'R', L: 'L' },
  invFace: { F: 'U', D: 'F', B: 'D', U: 'B', R: 'R', L: 'L' },
};

// Roll -90 deg about the z axis: U -> R, R -> D, D -> L, L -> U (rotated U is the old L).
const T_B = {
  perm: buildPerm(([x, y, z]) => [y, -x, z]),
  rho: { U: 'R', R: 'D', D: 'L', L: 'U', F: 'F', B: 'B' },
  invFace: { R: 'U', D: 'R', L: 'D', U: 'L', F: 'F', B: 'B' },
};

const IDENTITY = {
  perm: Array.from({ length: 54 }, (_, i) => i),
  rho: { U: 'U', R: 'R', F: 'F', D: 'D', L: 'L', B: 'B' },
  invFace: { U: 'U', R: 'R', F: 'F', D: 'D', L: 'L', B: 'B' },
};

/** The three orientations main.ts searches: identity (U/D axis), A (F/B axis), B (R/L axis). */
export const ORIENTATIONS = [IDENTITY, T_A, T_B];

/** A facelet string seen in orientation t's frame: rotated, then relabelled to a valid cube. */
export function transformString(s, t) {
  return relabel(rotateStr(s, t.perm), t.rho);
}

/** Moves found in orientation t's frame, mapped back to the original frame. */
export function mapMovesBack(moves, invFace) {
  return moves.map((m) => invFace[m[0]] + m.slice(1));
}
