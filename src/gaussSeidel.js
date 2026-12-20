export const SAMPLE_SYSTEM = {
  matrix: [
    [4, 1, 1],
    [1, 5, 1],
    [2, 1, 6],
  ],
  constants: [7, -8, 9],
};

function arrangeRows(matrix, constants) {
  const size = matrix.length;
  let best = null;

  function search(column, usedRows, rows, score, dominantCount) {
    if (column === size) {
      const candidate = { rows: [...rows], score, dominantCount };
      if (
        !best ||
        candidate.dominantCount > best.dominantCount ||
        (candidate.dominantCount === best.dominantCount && candidate.score > best.score)
      ) {
        best = candidate;
      }
      return;
    }

    for (let row = 0; row < size; row += 1) {
      if (usedRows.has(row) || matrix[row][column] === 0) continue;

      const diagonal = Math.abs(matrix[row][column]);
      const remainder = matrix[row].reduce((sum, value, index) => (
        index === column ? sum : sum + Math.abs(value)
      ), 0);
      const ratio = remainder === 0 ? Number.POSITIVE_INFINITY : diagonal / remainder;
      const nextScore = score + (Number.isFinite(ratio) ? Math.log(ratio) : 1000);
      const nextDominantCount = dominantCount + (diagonal > remainder ? 1 : 0);

      usedRows.add(row);
      rows.push(row);
      search(column + 1, usedRows, rows, nextScore, nextDominantCount);
      rows.pop();
      usedRows.delete(row);
    }
  }

  search(0, new Set(), [], 0, 0);
  if (!best) {
    throw new Error('No row arrangement gives every variable a non-zero diagonal coefficient. Check the equations for a usable pivot in each column.');
  }

  return {
    matrix: best.rows.map((row) => matrix[row]),
    constants: best.rows.map((row) => constants[row]),
    originalRows: best.rows,
  };
}

export function checkDiagonalDominance(matrix) {
  const details = matrix.map((row, index) => {
    const diagonal = Math.abs(row[index]);
    const offDiagonal = row.reduce((sum, value, column) => (
      column === index ? sum : sum + Math.abs(value)
    ), 0);
    return {
      diagonal,
      offDiagonal,
      dominant: diagonal >= offDiagonal,
      strictlyDominant: diagonal > offDiagonal,
    };
  });

  return {
    details,
    weaklyDominant: details.every((row) => row.dominant),
    strictlyDominant: details.every((row) => row.strictlyDominant),
  };
}

function calculateError(previous, current, errorType) {
  const errors = current.map((value, index) => {
    const difference = Math.abs(value - previous[index]);
    if (errorType === 'absolute') return difference;
    if (value === 0) return difference === 0 ? 0 : Number.POSITIVE_INFINITY;
    return (difference / Math.abs(value)) * 100;
  });
  return Math.max(...errors);
}

export function solveGaussSeidel({
  matrix,
  constants,
  initialGuess,
  maxIterations,
  tolerance,
  errorType,
}) {
  const arranged = arrangeRows(matrix, constants);
  const dominance = checkDiagonalDominance(arranged.matrix);
  let current = [...initialGuess];
  const iterations = [{ iteration: 0, values: [...current], error: null }];
  let converged = false;
  let finalError = null;

  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const previous = [...current];

    for (let row = 0; row < arranged.matrix.length; row += 1) {
      const diagonal = arranged.matrix[row][row];
      let sum = arranged.constants[row];

      for (let column = 0; column < arranged.matrix.length; column += 1) {
        if (column !== row) sum -= arranged.matrix[row][column] * current[column];
      }

      current[row] = sum / diagonal;
      if (!Number.isFinite(current[row])) {
        return {
          converged: false,
          diverged: true,
          finalError: Number.POSITIVE_INFINITY,
          iterations,
          values: [...current],
          ...arranged,
          dominance,
        };
      }
    }

    finalError = calculateError(previous, current, errorType);
    iterations.push({ iteration, values: [...current], error: finalError });

    if (finalError <= tolerance) {
      converged = true;
      break;
    }
  }

  return {
    converged,
    diverged: false,
    finalError,
    iterations,
    values: current,
    ...arranged,
    dominance,
  };
}

export function validateProblem({ matrix, constants, initialGuess, maxIterations, tolerance }) {
  const size = matrix.length;
  if (size < 2 || size > 5) return 'Choose between 2 and 5 variables.';
  if (matrix.some((row) => row.length !== size) || constants.length !== size || initialGuess.length !== size) {
    return 'The equation system is incomplete. Check every coefficient, constant and initial guess.';
  }
  if ([...matrix.flat(), ...constants, ...initialGuess].some((value) => !Number.isFinite(value))) {
    return 'Enter a valid finite number in every coefficient, constant and initial guess.';
  }
  if (!Number.isInteger(maxIterations) || maxIterations < 1 || maxIterations > 1000) {
    return 'Maximum iterations must be a whole number from 1 to 1000.';
  }
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    return 'Tolerance must be a finite number greater than zero.';
  }
  return null;
}
