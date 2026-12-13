import type {
  CrosswordEntry,
  CrosswordPracticeItem,
  LearnerLevel,
} from '../types';

export interface CrosswordWordSpec {
  answer: string;
  clue: string;
  conceptId: string;
  explanation: string;
}

export interface CrosswordValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates that every crossword entry fits inside grid bounds,
 * shares identical letters at every crossing cell, and contains no invalid characters.
 */
export function validateCrossword(item: CrosswordPracticeItem): CrosswordValidationResult {
  const errors: string[] = [];
  const grid: Array<Array<{ char: string; dirs: Set<'across' | 'down'> } | null>> =
    Array.from({ length: item.rows }, () => Array(item.cols).fill(null));

  if (item.entries.length === 0) {
    errors.push('Crossword has no entries.');
  }

  for (const entry of item.entries) {
    const word = entry.answer.toUpperCase();
    if (!/^[A-Z]{2,}$/.test(word)) {
      errors.push(`Entry "${entry.id}" has invalid answer "${entry.answer}".`);
      continue;
    }
    for (let i = 0; i < word.length; i++) {
      const r = entry.direction === 'across' ? entry.row : entry.row + i;
      const c = entry.direction === 'across' ? entry.col + i : entry.col;
      if (r < 0 || r >= item.rows || c < 0 || c >= item.cols) {
        errors.push(`Entry "${entry.id}" (${word}) exceeds grid bounds at (${r}, ${c}).`);
        break;
      }
      const existing = grid[r][c];
      if (!existing) {
        grid[r][c] = { char: word[i], dirs: new Set([entry.direction]) };
      } else {
        if (existing.char !== word[i]) {
          errors.push(
            `Letter conflict at (${r}, ${c}) between "${existing.char}" and "${word[i]}" for "${word}".`,
          );
        }
        if (existing.dirs.has(entry.direction)) {
          errors.push(`Overlapping same-direction entry at (${r}, ${c}) for "${word}".`);
        }
        existing.dirs.add(entry.direction);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

interface PlacedWord {
  spec: CrosswordWordSpec;
  answer: string;
  direction: 'across' | 'down';
  row: number;
  col: number;
}

/**
 * Deterministically builds a valid, tightly intersecting crossword puzzle from a word list.
 * Guarantees zero conflicting intersections and proper clue numbering.
 */
export function buildCrosswordPuzzle(params: {
  id: string;
  conceptId: string;
  difficulty: LearnerLevel;
  isChallenge?: boolean;
  title: string;
  prompt: string;
  explanation: string;
  words: CrosswordWordSpec[];
}): CrosswordPracticeItem {
  const cleaned = params.words
    .map((w) => ({
      ...w,
      answer: w.answer.toUpperCase().replace(/[^A-Z]/g, ''),
    }))
    .filter((w) => w.answer.length >= 3 && w.answer.length <= 12);

  const sorted = [...cleaned].sort((a, b) => b.answer.length - a.answer.length);
  const key = (r: number, c: number) => `${r},${c}`;

  // Build from the seed word that yields the highest total placed word count
  let bestPlaced: PlacedWord[] = [];
  const candidatesOrder = sorted.slice(0, Math.min(4, sorted.length));

  for (const seed of candidatesOrder) {
    const placed: PlacedWord[] = [
      {
        spec: seed,
        answer: seed.answer,
        direction: 'across',
        row: 0,
        col: 0,
      },
    ];
    const board = new Map<string, string>();
    for (let i = 0; i < seed.answer.length; i++) {
      board.set(key(0, i), seed.answer[i]);
    }

    const canPlace = (
      word: string,
      row: number,
      col: number,
      dir: 'across' | 'down',
    ): { ok: boolean; intersections: number } => {
      let intersections = 0;

      const beforeR = dir === 'across' ? row : row - 1;
      const beforeC = dir === 'across' ? col - 1 : col;
      const afterR = dir === 'across' ? row : row + word.length;
      const afterC = dir === 'across' ? col + word.length : col;
      if (board.has(key(beforeR, beforeC)) || board.has(key(afterR, afterC))) {
        return { ok: false, intersections: 0 };
      }

      for (let i = 0; i < word.length; i++) {
        const r = dir === 'across' ? row : row + i;
        const c = dir === 'across' ? col + i : col;
        const existing = board.get(key(r, c));

        if (existing) {
          if (existing !== word[i]) {
            return { ok: false, intersections: 0 };
          }
          const sameDirConflict = placed.some((p) => {
            if (p.direction !== dir) return false;
            if (dir === 'across') {
              return p.row === r && c >= p.col && c < p.col + p.answer.length;
            }
            return p.col === c && r >= p.row && r < p.row + p.answer.length;
          });
          if (sameDirConflict) {
            return { ok: false, intersections: 0 };
          }
          intersections += 1;
        } else {
          const side1 = dir === 'across' ? key(r - 1, c) : key(r, c - 1);
          const side2 = dir === 'across' ? key(r + 1, c) : key(r, c + 1);
          if (board.has(side1) || board.has(side2)) {
            return { ok: false, intersections: 0 };
          }
        }
      }

      return { ok: intersections > 0, intersections };
    };

    const unplaced = sorted.filter((w) => w !== seed);
    let progress = true;
    while (progress && unplaced.length > 0) {
      progress = false;
      for (let idx = 0; idx < unplaced.length; idx++) {
        const candidate = unplaced[idx];
        let bestMove: { row: number; col: number; dir: 'across' | 'down'; score: number } | null =
          null;

        for (const existing of placed) {
          const targetDir: 'across' | 'down' =
            existing.direction === 'across' ? 'down' : 'across';

          for (let ei = 0; ei < existing.answer.length; ei++) {
            const er = existing.direction === 'across' ? existing.row : existing.row + ei;
            const ec = existing.direction === 'across' ? existing.col + ei : existing.col;
            const ch = existing.answer[ei];

            for (let ci = 0; ci < candidate.answer.length; ci++) {
              if (candidate.answer[ci] !== ch) continue;
              const startR = targetDir === 'across' ? er : er - ci;
              const startC = targetDir === 'across' ? ec - ci : ec;
              const check = canPlace(candidate.answer, startR, startC, targetDir);
              if (check.ok) {
                const score = check.intersections * 10 - (Math.abs(startR) + Math.abs(startC));
                if (!bestMove || score > bestMove.score) {
                  bestMove = { row: startR, col: startC, dir: targetDir, score };
                }
              }
            }
          }
        }

        if (bestMove) {
          placed.push({
            spec: candidate,
            answer: candidate.answer,
            direction: bestMove.dir,
            row: bestMove.row,
            col: bestMove.col,
          });
          for (let i = 0; i < candidate.answer.length; i++) {
            const r = bestMove.dir === 'across' ? bestMove.row : bestMove.row + i;
            const c = bestMove.dir === 'across' ? bestMove.col + i : bestMove.col;
            board.set(key(r, c), candidate.answer[i]);
          }
          unplaced.splice(idx, 1);
          progress = true;
          break;
        }
      }
    }

    if (placed.length > bestPlaced.length) {
      bestPlaced = placed;
    }
    if (bestPlaced.length === sorted.length) break;
  }

  const placed = bestPlaced;

  // Normalize coordinates so minRow = 0, minCol = 0
  let minR = Infinity;
  let minC = Infinity;
  let maxR = -Infinity;
  let maxC = -Infinity;
  for (const p of placed) {
    for (let i = 0; i < p.answer.length; i++) {
      const r = p.direction === 'across' ? p.row : p.row + i;
      const c = p.direction === 'across' ? p.col + i : p.col;
      minR = Math.min(minR, r);
      minC = Math.min(minC, c);
      maxR = Math.max(maxR, r);
      maxC = Math.max(maxC, c);
    }
  }

  if (!Number.isFinite(minR)) {
    minR = 0;
    minC = 0;
    maxR = 0;
    maxC = 0;
  }

  const normalized = placed.map((p) => ({
    ...p,
    row: p.row - minR,
    col: p.col - minC,
  }));

  // Standard crossword clue numbering (top-to-bottom, left-to-right; shared start gets same number)
  normalized.sort((a, b) => a.row - b.row || a.col - b.col || (a.direction === 'across' ? -1 : 1));
  const cellNumbers = new Map<string, number>();
  let nextNum = 1;
  const entries: CrosswordEntry[] = normalized.map((p, i) => {
    const startKey = `${p.row},${p.col}`;
    let num = cellNumbers.get(startKey);
    if (!num) {
      num = nextNum++;
      cellNumbers.set(startKey, num);
    }
    return {
      id: `${params.id}-entry-${i + 1}`,
      number: num,
      direction: p.direction,
      row: p.row,
      col: p.col,
      answer: p.answer,
      clue: p.spec.clue,
      conceptId: p.spec.conceptId,
      explanation: p.spec.explanation,
    };
  });

  return {
    id: params.id,
    format: 'crossword',
    conceptId: params.conceptId,
    difficulty: params.difficulty,
    isChallenge: Boolean(params.isChallenge),
    title: params.title,
    prompt: params.prompt,
    rows: maxR - minR + 1,
    cols: maxC - minC + 1,
    entries,
    explanation: params.explanation,
  };
}
