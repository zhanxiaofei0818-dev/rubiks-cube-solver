// CubeSolve demo: the same two-phase solver as main.ts, in the browser.
// Scramble, solve (real search, three orientations), step through the solution,
// or apply moves by hand. No network, no build step: plain ES modules.
import { Cube, moveName, parseMoves } from '../cube.mjs';
import { buildTables, solveCube } from '../solver.mjs';
import { ORIENTATIONS, mapMovesBack, transformString } from '../rotate.mjs';

const $ = (id) => document.getElementById(id);
const FACES = 'URFDLB';
const SOLVED = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
// Facelet index -> [grid row, grid col] in the net (U on top, L F R B across, D below).
const NET_POS = (() => {
  const pos = new Array(54);
  const put = (face, r0, c0) => {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) pos[FACES.indexOf(face) * 9 + r * 3 + c] = [r0 + r, c0 + c];
  };
  put('U', 0, 3); put('L', 3, 0); put('F', 3, 3); put('R', 3, 6); put('B', 3, 9); put('D', 6, 3);
  return pos;
})();

let cube = new Cube(); // the cube as currently shown
let base = cube.clone(); // cube the loaded solution starts from
let solution = null; // move names, or null
let step = 0; // moves of the solution applied so far
let tablesBuilt = false;
let playTimer = null;

const net = $('net');
const cells = [];
for (let i = 0; i < 54; i++) {
  const d = document.createElement('div');
  d.className = 'cell';
  const [r, c] = NET_POS[i];
  d.style.gridRow = r + 1;
  d.style.gridColumn = c + 1;
  net.appendChild(d);
  cells.push(d);
}

function render() {
  const s = cube.toFacelets();
  for (let i = 0; i < 54; i++) cells[i].className = `cell c${s[i]}`;
  $('state').textContent = cube.isSolved() ? 'solved' : 'scrambled';
  $('applied').textContent = String(step);
  $('sollen').textContent = solution === null ? '—' : `${solution.length} moves`;
  const sol = $('solution');
  if (solution === null) { sol.innerHTML = ''; }
  else {
    sol.innerHTML = solution.map((m, i) =>
      `<b class="${i < step ? 'done' : i === step ? 'cur' : ''}">${m}</b>`).join(' ');
  }
  $('prev').disabled = solution === null || step === 0;
  $('next').disabled = solution === null || step === solution.length;
  $('play').disabled = solution === null || step === solution.length;
}

function clearSolution() {
  solution = null;
  step = 0;
  base = cube.clone();
  stopPlay();
  render();
}

function stopPlay() {
  if (playTimer !== null) { clearInterval(playTimer); playTimer = null; $('play').textContent = 'Play'; }
}

function showCubeAtStep(k) {
  step = k;
  cube = base.clone();
  if (solution !== null) cube.apply(parseMoves(solution.slice(0, k).join(' ')));
  render();
}

function randomScramble(n = 18) {
  const moves = [];
  let lastFace = -1;
  for (let i = 0; i < n; i++) {
    let f;
    do { f = (Math.random() * 6) | 0; } while (f === lastFace);
    lastFace = f;
    moves.push(f * 3 + ((Math.random() * 3) | 0));
  }
  return moves;
}

$('scramble').addEventListener('click', () => {
  clearSolution();
  cube.apply(randomScramble());
  base = cube.clone();
  $('status').textContent = 'Scrambled with 18 random moves. Press Solve.';
  render();
});

$('reset').addEventListener('click', () => {
  cube = new Cube();
  clearSolution();
  $('status').textContent = 'Reset to solved.';
});

$('solve').addEventListener('click', () => {
  stopPlay();
  $('status').textContent = tablesBuilt ? 'Solving…' : 'Building search tables (about a second, once)…';
  $('solve').disabled = true;
  setTimeout(() => {
    if (!tablesBuilt) { buildTables(); tablesBuilt = true; }
    const facelets = cube.toFacelets();
    const start = cube.clone();
    let best = null;
    for (const t of ORIENTATIONS) {
      const oriented = t === ORIENTATIONS[0] ? start.clone() : Cube.fromFacelets(transformString(facelets, t));
      const { moves } = solveCube(oriented, { maxLength: 22, nodes: 3_000_000, first: false });
      if (moves && (best === null || moves.length < best.length)) {
        best = moves.map(moveName);
        if (t !== ORIENTATIONS[0]) best = mapMovesBack(best, t.invFace);
      }
    }
    if (best === null) {
      const { moves } = solveCube(start.clone(), { maxLength: 22, first: true });
      best = (moves ?? []).map(moveName);
    }
    base = start.clone();
    solution = best;
    step = 0;
    cube = base.clone();
    $('status').textContent = `Solved in ${best.length} moves — step through with Next / Play.`;
    $('solve').disabled = false;
    render();
  }, 30);
});

$('prev').addEventListener('click', () => { if (solution !== null && step > 0) showCubeAtStep(step - 1); });
$('next').addEventListener('click', () => { if (solution !== null && step < solution.length) showCubeAtStep(step + 1); });
$('play').addEventListener('click', () => {
  if (playTimer !== null) { stopPlay(); return; }
  $('play').textContent = 'Pause';
  playTimer = setInterval(() => {
    if (solution === null || step >= solution.length) { stopPlay(); return; }
    showCubeAtStep(step + 1);
  }, 450);
});

$('apply').addEventListener('click', () => {
  const moves = parseMoves($('moveinput').value);
  if (moves === null) { $('inputmsg').textContent = 'Not a move string (use letters U R F D L B with 2 or ’).'; return; }
  if (moves.length === 0) { $('inputmsg').textContent = 'Type some moves first.'; return; }
  $('inputmsg').textContent = '';
  clearSolution();
  cube.apply(moves);
  base = cube.clone();
  render();
});
$('moveinput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('apply').click(); });

const fb = $('facebuttons');
for (const f of FACES) {
  for (const p of ['', "'", '2']) {
    const b = document.createElement('button');
    b.textContent = f + p;
    b.addEventListener('click', () => {
      clearSolution();
      cube.apply(parseMoves(f + p));
      base = cube.clone();
      render();
    });
    fb.appendChild(b);
  }
}

render();
