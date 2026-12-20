import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clipboard,
  Code2,
  Compass,
  Info,
  Lightbulb,
  Moon,
  RotateCcw,
  Sun,
  TriangleAlert,
  X,
} from 'lucide-react';
import {
  checkDiagonalDominance,
  SAMPLE_SYSTEM,
  solveGaussSeidel,
  validateProblem,
} from './gaussSeidel.js';

const VARIABLE_COLORS = ['#76e4cf', '#91a8ff', '#f4b76b', '#e898da', '#9cda76'];
const IterationChart = lazy(() => import('./IterationChart.jsx'));

function blankMatrix(size) {
  return Array.from({ length: size }, () => Array(size).fill(''));
}

function equationState(size) {
  return { matrix: blankMatrix(size), constants: Array(size).fill('') };
}

function formatNumber(value, digits = 6) {
  if (value === null || value === undefined) return '—';
  if (!Number.isFinite(value)) return '∞';
  if (value !== 0 && (Math.abs(value) >= 1e8 || Math.abs(value) < 1e-5)) {
    return value.toExponential(3);
  }
  return Number(value.toPrecision(digits)).toString();
}

function InputField({ label, value, onChange, step = 'any', min, max, placeholder = '0' }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        step={step}
        min={min}
        max={max}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function SectionHeading({ eyebrow, title, description, number }) {
  return (
    <div className="section-heading">
      <div className="heading-number">{number}</div>
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
    </div>
  );
}

function MathEquation({ row, constant, index, size }) {
  const terms = row.map((raw, variableIndex) => {
    const value = Number(raw || 0);
    const magnitude = Math.abs(value);
    const variable = <i key={`var-${variableIndex}`}>x<sub>{variableIndex + 1}</sub></i>;
    const coefficient = magnitude === 1 ? null : formatNumber(magnitude);

    return value === 0 ? null : {
      value,
      content: <span key={variableIndex}>{coefficient}{variable}</span>,
    };
  }).filter(Boolean);

  return (
    <div className="math-equation">
      <span className="equation-index">{String(index + 1).padStart(2, '0')}</span>
      <span className="equation-expression">
        {terms.length === 0 && <span>0</span>}
        {terms.map((term, termIndex) => {
          const sign = term.value < 0 ? '−' : '+';
          if (termIndex === 0) {
            return <span key={termIndex}>{term.value < 0 ? '−' : ''}{term.content}</span>;
          }
          return <span className="equation-term" key={termIndex}>{sign} {term.content}</span>;
        })}
        <span className="equals">=</span>
        <span className="equation-constant">{formatNumber(Number(constant || 0))}</span>
      </span>
      <span className="equation-variable-count">{size} vars</span>
    </div>
  );
}

function ResultPanel({ result, errorType, tolerance, onCopy, copied }) {
  const errorLabel = errorType === 'absolute' ? 'absolute error' : 'relative error';
  const rearranged = result.originalRows.some((row, index) => row !== index);

  return (
    <section className="results-section panel" id="results" aria-live="polite">
      <div className="results-header">
        <div>
          <div className="eyebrow">COMPUTATION REPORT</div>
          <h2>Your results</h2>
        </div>
        <button className="button button-quiet copy-button" onClick={onCopy}>
          {copied ? <Check size={16} /> : <Clipboard size={16} />}
          {copied ? 'Copied' : 'Copy results'}
        </button>
      </div>

      <div className={`status-banner ${result.converged ? 'status-success' : 'status-warning'}`}>
        {result.converged ? <CheckCircle2 size={20} /> : <TriangleAlert size={20} />}
        <div>
          <strong>{result.converged ? 'Converged within tolerance' : result.diverged ? 'Iteration became unstable' : 'Iteration limit reached'}</strong>
          <p>
            {result.converged
              ? `The ${errorLabel} is at or below ${formatNumber(tolerance)}.`
              : result.diverged
                ? 'Values became non-finite. This system or its equation ordering may not converge.'
                : `The ${errorLabel} did not reach ${formatNumber(tolerance)} in the allowed iterations.`}
          </p>
        </div>
      </div>

      {rearranged && (
        <div className="notice-banner">
          <Info size={17} />
          <span>Equations were reordered internally to provide non-zero diagonal coefficients. Your displayed inputs have not changed.</span>
        </div>
      )}

      <div className="result-metrics">
        {result.values.map((value, index) => (
          <div className="metric-card" key={index}>
            <span className="metric-label">x<sub>{index + 1}</sub></span>
            <strong style={{ color: VARIABLE_COLORS[index] }}>{formatNumber(value, 9)}</strong>
          </div>
        ))}
        <div className="metric-card metric-secondary">
          <span className="metric-label">Iterations</span>
          <strong>{result.iterations.length - 1}</strong>
        </div>
        <div className="metric-card metric-secondary">
          <span className="metric-label">Final {errorType === 'absolute' ? 'absolute' : 'relative'} error</span>
          <strong>{formatNumber(result.finalError)}</strong>
        </div>
      </div>

      <div className="dominance-note">
        {result.dominance.weaklyDominant
          ? <CheckCircle2 size={17} />
          : <TriangleAlert size={17} />}
        <span>
          {result.dominance.strictlyDominant
            ? 'The arranged system is strictly diagonally dominant, a sufficient condition for convergence.'
            : result.dominance.weaklyDominant
              ? 'The arranged system is weakly diagonally dominant. Convergence is not guaranteed by strict diagonal dominance alone.'
              : 'The arranged system is not diagonally dominant. The method can still converge, but convergence is not guaranteed.'}
        </span>
      </div>

      <div className="result-grid">
        <div className="result-card chart-card">
          <div className="card-title-row">
            <div>
              <span className="eyebrow">CONVERGENCE PATH</span>
              <h3>Values by iteration</h3>
            </div>
            <Activity size={19} />
          </div>
          <div className="chart-wrap">
            <Suspense fallback={<div className="chart-loading">Preparing iteration chart…</div>}>
              <IterationChart iterations={result.iterations} variableCount={result.values.length} />
            </Suspense>
          </div>
        </div>

        <div className="result-card table-card">
          <div className="card-title-row">
            <div>
              <span className="eyebrow">STEP BY STEP</span>
              <h3>Iteration values</h3>
            </div>
            <span className="row-count">{result.iterations.length} rows</span>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Step</th>
                  {result.values.map((_, index) => <th key={index}>x<sub>{index + 1}</sub></th>)}
                  <th>Error</th>
                </tr>
              </thead>
              <tbody>
                {result.iterations.map((entry) => (
                  <tr key={entry.iteration}>
                    <td>{entry.iteration === 0 ? 'Start' : entry.iteration}</td>
                    {entry.values.map((value, index) => <td key={index}>{formatNumber(value, 7)}</td>)}
                    <td>{formatNumber(entry.error, 5)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-footnote">Each new value is used immediately in the next equation.</div>
        </div>
      </div>
    </section>
  );
}

function App() {
  const [size, setSize] = useState(3);
  const [system, setSystem] = useState(() => equationState(3));
  const [initialGuess, setInitialGuess] = useState(['0', '0', '0']);
  const [maxIterations, setMaxIterations] = useState('100');
  const [tolerance, setTolerance] = useState('0.000001');
  const [errorType, setErrorType] = useState('absolute');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [theme, setTheme] = useState('dark');
  const [copied, setCopied] = useState(false);

  const workedExample = useMemo(() => solveGaussSeidel({
    matrix: SAMPLE_SYSTEM.matrix,
    constants: SAMPLE_SYSTEM.constants,
    initialGuess: [0, 0, 0],
    maxIterations: 20,
    tolerance: 0.0001,
    errorType: 'absolute',
  }), []);

  const previewDominance = useMemo(() => {
    const parsedMatrix = system.matrix.map((row) => row.map((value) => Number(value || 0)));
    return checkDiagonalDominance(parsedMatrix);
  }, [system.matrix]);
  const previewComplete = system.matrix.flat().every((value) => value.trim() !== '')
    && system.matrix.flat().some((value) => Number(value) !== 0);

  function changeSize(nextSize) {
    setSize(nextSize);
    setSystem(equationState(nextSize));
    setInitialGuess(Array(nextSize).fill('0'));
    setResult(null);
    setError('');
  }

  function updateCoefficient(row, column, value) {
    setSystem((previous) => ({
      ...previous,
      matrix: previous.matrix.map((values, rowIndex) => (
        rowIndex === row
          ? values.map((coefficient, columnIndex) => columnIndex === column ? value : coefficient)
          : values
      )),
    }));
    setResult(null);
    setError('');
  }

  function updateConstant(row, value) {
    setSystem((previous) => ({
      ...previous,
      constants: previous.constants.map((constant, index) => index === row ? value : constant),
    }));
    setResult(null);
    setError('');
  }

  function loadExample() {
    setSize(3);
    setSystem({
      matrix: SAMPLE_SYSTEM.matrix.map((row) => row.map(String)),
      constants: SAMPLE_SYSTEM.constants.map(String),
    });
    setInitialGuess(['0', '0', '0']);
    setMaxIterations('100');
    setTolerance('0.000001');
    setErrorType('absolute');
    setResult(null);
    setError('');
  }

  function clearAll() {
    setSystem(equationState(size));
    setInitialGuess(Array(size).fill('0'));
    setResult(null);
    setError('');
  }

  function calculate() {
    setError('');
    setResult(null);

    const matrix = system.matrix.map((row) => row.map((value) => value.trim() === '' ? Number.NaN : Number(value)));
    const constants = system.constants.map((value) => value.trim() === '' ? Number.NaN : Number(value));
    const guesses = initialGuess.map((value) => value.trim() === '' ? Number.NaN : Number(value));
    const parsedMaxIterations = Number(maxIterations);
    const parsedTolerance = Number(tolerance);
    const problemError = validateProblem({
      matrix,
      constants,
      initialGuess: guesses,
      maxIterations: parsedMaxIterations,
      tolerance: parsedTolerance,
    });

    if (problemError) {
      setError(problemError);
      return;
    }

    try {
      setResult(solveGaussSeidel({
        matrix,
        constants,
        initialGuess: guesses,
        maxIterations: parsedMaxIterations,
        tolerance: parsedTolerance,
        errorType,
      }));
      window.setTimeout(() => {
        document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } catch (calculationError) {
      setError(calculationError.message);
    }
  }

  async function copyResults() {
    if (!result) return;
    const lines = [
      'Gauss-Seidel Calculator Results',
      ...result.values.map((value, index) => `x${index + 1} = ${formatNumber(value, 12)}`),
      `Iterations: ${result.iterations.length - 1}`,
      `Final error: ${formatNumber(result.finalError)}`,
      `Status: ${result.converged ? 'Converged' : 'Did not converge within the iteration limit'}`,
      '',
      `Iteration | ${result.values.map((_, index) => `x${index + 1}`).join(' | ')} | Error`,
      ...result.iterations.map((entry) => `${entry.iteration} | ${entry.values.map((value) => formatNumber(value, 12)).join(' | ')} | ${formatNumber(entry.error)}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not access the clipboard. Check your browser permissions and try again.');
    }
  }

  function resetCalculator() {
    changeSize(3);
    setMaxIterations('100');
    setTolerance('0.000001');
    setErrorType('absolute');
    setResult(null);
    setError('');
  }

  return (
    <div className={`app theme-${theme}`}>
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Gauss-Seidel Calculator home">
          <span className="brand-mark"><span>Σ</span></span>
          <span>ITERATIVE<span className="brand-light"> LAB</span></span>
        </a>
        <nav className="nav-links" aria-label="Main navigation">
          <a href="#calculator">Calculator</a>
          <a href="#learn">Learn</a>
          <a href="#example">Worked example</a>
        </nav>
        <button
          className="theme-toggle"
          onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-grid">
            <div className="hero-copy">
              <div className="hero-kicker"><span className="live-dot" /> NUMERICAL METHODS, MADE CLEAR</div>
              <h1>GAUSS-SEIDEL<br /><span>CALCULATOR</span></h1>
              <p className="hero-subtitle">An interactive tool to solve systems of linear equations using the Gauss-Seidel Iterative Method.</p>
              <p className="hero-intro">Explore how a numerical method finds approximate solutions—one thoughtful iteration at a time.</p>
              <div className="hero-actions">
                <a className="button button-primary" href="#calculator">Start calculating <ArrowRight size={17} /></a>
                <a className="hero-text-link" href="#learn">Get to know the method <ArrowDown size={15} /></a>
              </div>
              <div className="hero-meta">
                <span><span className="meta-dot" /> Runs in your browser</span>
                <span><span className="meta-dot" /> No sign-up needed</span>
              </div>
            </div>
            <div className="hero-visual" aria-label="Illustration of converging iterations">
              <div className="visual-glow" />
              <div className="visual-topline"><span>CONVERGENCE SKETCH</span><span>ILLUSTRATION</span></div>
              <div className="visual-equations">
                <div><span className="eq-tag">01</span><span>4x₁ + x₂ + x₃ = <b>7</b></span></div>
                <div><span className="eq-tag">02</span><span>x₁ + 5x₂ + x₃ = <b>−8</b></span></div>
                <div><span className="eq-tag">03</span><span>2x₁ + x₂ + 6x₃ = <b>9</b></span></div>
              </div>
              <div className="visual-chart">
                <div className="chart-axis y-axis-label">VALUE</div>
                <svg viewBox="0 0 480 156" role="img" aria-label="Lines converging toward stable values">
                  <g className="chart-guides">
                    <path d="M32 20H470M32 58H470M32 96H470M32 134H470" />
                    <path d="M32 12V140M140 12V140M250 12V140M360 12V140M470 12V140" />
                  </g>
                  <path className="chart-line line-one" d="M34 30 C90 28 90 104 144 98 S210 62 250 70 S330 86 360 78 S425 74 468 76" />
                  <path className="chart-line line-two" d="M34 130 C90 128 90 64 144 68 S208 98 250 90 S326 78 360 84 S423 86 468 83" />
                  <path className="chart-line line-three" d="M34 78 C78 80 104 110 144 104 S208 70 250 78 S322 84 360 80 S420 80 468 80" />
                  <circle cx="468" cy="76" r="4" className="chart-point point-one" />
                  <circle cx="468" cy="83" r="4" className="chart-point point-two" />
                  <circle cx="468" cy="80" r="4" className="chart-point point-three" />
                </svg>
                <div className="chart-x-labels"><span>0</span><span>5</span><span>10</span><span>15</span><span>ITERATIONS</span></div>
              </div>
              <div className="visual-status"><span className="status-check"><Check size={12} /></span><span>Values trend toward a stable point</span><span className="status-iter">SCHEMATIC</span></div>
              <div className="floating-chip"><span>Δ</span> change typically shrinks</div>
            </div>
          </div>
          <a className="scroll-cue" href="#calculator"><span>SCROLL TO EXPLORE</span><ChevronDown size={15} /></a>
        </section>

        <section className="intro-strip">
          <div className="intro-icon"><Compass size={21} /></div>
          <div><strong>A little progress, repeated, can solve a big system.</strong><p>Gauss-Seidel is an iterative numerical technique that approximates solutions to systems of linear equations by refining an initial guess.</p></div>
          <span className="intro-mark">G–S / 01</span>
        </section>

        <section className="calculator-section section-shell" id="calculator">
          <SectionHeading
            number="01"
            eyebrow="YOUR WORKSPACE"
            title="Set up your system"
            description="Enter the coefficients of each equation, choose your settings, and follow the solution as it takes shape."
          />

          <div className="calculator-layout">
            <div className="panel input-panel">
              <div className="panel-header">
                <div><span className="eyebrow">EQUATION BUILDER</span><h3>Linear system</h3></div>
                <label className="select-field">
                  <span>VARIABLES</span>
                  <select value={size} onChange={(event) => changeSize(Number(event.target.value))}>
                    {[2, 3, 4, 5].map((number) => <option key={number} value={number}>{number} variables</option>)}
                  </select>
                </label>
              </div>

              <div className="coefficient-table-wrap">
                <div className="coefficient-grid" style={{ '--columns': size }}>
                  {Array.from({ length: size }, (_, index) => (
                    <div className="column-heading" key={`heading-${index}`}>x<sub>{index + 1}</sub></div>
                  ))}
                  <div className="column-heading rhs-heading">CONSTANT</div>
                  {Array.from({ length: size }, (_, row) => (
                    <div className="coefficient-row" key={`row-${row}`}>
                      {Array.from({ length: size }, (_, column) => (
                        <input
                          key={column}
                          aria-label={`Equation ${row + 1}, coefficient for x${column + 1}`}
                          type="number"
                          step="any"
                          placeholder="0"
                          value={system.matrix[row][column]}
                          onChange={(event) => updateCoefficient(row, column, event.target.value)}
                        />
                      ))}
                      <span className="equals-sign">=</span>
                      <input
                        aria-label={`Equation ${row + 1}, constant`}
                        type="number"
                        step="any"
                        placeholder="0"
                        value={system.constants[row]}
                        onChange={(event) => updateConstant(row, event.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="equation-preview">
                <div className="preview-heading"><span>LIVE EQUATION PREVIEW</span><span className="preview-live"><span /> LIVE</span></div>
                {system.matrix.map((row, index) => (
                  <MathEquation key={index} row={row} constant={system.constants[index]} index={index} size={size} />
                ))}
              </div>

              <div className="panel-actions">
                <button className="button button-quiet" onClick={clearAll}><X size={15} /> Clear all</button>
                <button className="button button-quiet" onClick={loadExample}><Lightbulb size={15} /> Load example</button>
              </div>
            </div>

            <aside className="panel settings-panel">
              <div className="settings-title"><span className="eyebrow">ITERATION CONTROLS</span><h3>Fine-tune the run</h3></div>
              <div className="initial-guesses">
                <div className="field-group-heading"><span>Initial guesses</span><span className="field-hint">start values</span></div>
                <div className="guess-grid">
                  {initialGuess.map((guess, index) => (
                    <InputField
                      key={index}
                      label={<span>x<sub>{index + 1}</sub></span>}
                      value={guess}
                      onChange={(value) => {
                        setInitialGuess((previous) => previous.map((item, itemIndex) => itemIndex === index ? value : item));
                        setResult(null);
                        setError('');
                      }}
                    />
                  ))}
                </div>
              </div>
              <InputField label="Maximum iterations" value={maxIterations} min="1" max="1000" step="1" onChange={(value) => { setMaxIterations(value); setResult(null); setError(''); }} placeholder="100" />
              <InputField label="Error tolerance (ε)" value={tolerance} min="0" onChange={(value) => { setTolerance(value); setResult(null); setError(''); }} placeholder="0.000001" />
              <label className="field">
                <span>Stopping condition</span>
                <select value={errorType} onChange={(event) => { setErrorType(event.target.value); setResult(null); }}>
                  <option value="absolute">Absolute error</option>
                  <option value="relative">Approximate relative error (%)</option>
                </select>
              </label>
              <div className="tolerance-tip"><CircleHelp size={15} /><span>{errorType === 'absolute' ? 'Stops when the largest change between iterations is within ε.' : 'Stops when the largest approximate relative change (%) is within ε.'}</span></div>

              <div className="dominance-preview">
                <span className="dominance-indicator">{previewComplete && previewDominance.weaklyDominant ? <CheckCircle2 size={16} /> : <TriangleAlert size={16} />}</span>
                <div>
                  <strong>{!previewComplete ? 'Complete equations to check' : previewDominance.weaklyDominant ? 'Diagonally dominant' : 'Not diagonally dominant'}</strong>
                  <span>{previewComplete ? 'Current equation order · convergence check' : 'Enter each coefficient to check this condition'}</span>
                </div>
                <Info size={15} />
              </div>
              <button className="button button-calculate" onClick={calculate}><Activity size={17} /> Calculate solution <ArrowRight size={16} /></button>
              <button className="reset-button" onClick={resetCalculator}><RotateCcw size={14} /> Reset calculator</button>
              {error && <div className="error-message" role="alert"><TriangleAlert size={16} /><span>{error}</span></div>}
            </aside>
          </div>
          {result && <ResultPanel result={result} errorType={errorType} tolerance={Number(tolerance)} onCopy={copyResults} copied={copied} />}
        </section>

        <section className="learn-section section-shell" id="learn">
          <SectionHeading
            number="02"
            eyebrow="THE FIELD GUIDE"
            title="How to use this calculator"
            description="A clear path from your equations to an approximate solution."
          />
          <div className="steps-grid">
            {[
              ['01', 'Choose your system size', 'Select 2–5 variables to build the matching set of equations.'],
              ['02', 'Enter coefficients', 'Fill in each coefficient and right-hand constant. Use negative values where needed.'],
              ['03', 'Set your starting point', 'Keep the zero guesses or enter an initial estimate for each variable.'],
              ['04', 'Choose when to stop', 'Set a maximum iteration count and an error tolerance that suits your needs.'],
              ['05', 'Run the calculation', 'Calculate to update variables sequentially, using each fresh value right away.'],
              ['06', 'Explore the result', 'Read the final values, watch the graph, and inspect each row in the iteration table.'],
            ].map(([number, title, description]) => (
              <div className="step-card" key={number}>
                <span className="step-number">{number}</span>
                <div><h3>{title}</h3><p>{description}</p></div>
                <ArrowRight className="step-arrow" size={16} />
              </div>
            ))}
          </div>
        </section>

        <section className="method-section section-shell">
          <SectionHeading
            number="03"
            eyebrow="THE IDEA BEHIND THE ITERATIONS"
            title="How does Gauss-Seidel work?"
            description="Instead of solving every equation at once, this method takes repeated, informed steps toward an answer."
          />
          <div className="method-layout">
            <div className="method-copy">
              <div className="method-lead"><span className="method-symbol">∑</span><p>Start with a guess. Solve for one variable at a time. Then do it again—using the newest values as you go.</p></div>
              <div className="concept-list">
                <article><span className="concept-icon"><Code2 size={17} /></span><div><h3>The formula</h3><p>For row <i>i</i>, isolate x<sub>i</sub>: divide the constant minus the other terms by its diagonal coefficient.</p></div></article>
                <div className="formula-block">x<sub>i</sub><sup>(k+1)</sup> = <span className="fraction"><span>b<sub>i</sub> − ∑<sub>j=1</sub><sup>i−1</sup>a<sub>ij</sub>x<sub>j</sub><sup>(k+1)</sup> − ∑<sub>j=i+1</sub><sup>n</sup>a<sub>ij</sub>x<sub>j</sub><sup>(k)</sup></span><span>a<sub>ii</sub></span></span></div>
                <article><span className="concept-icon"><Compass size={17} /></span><div><h3>Initial guesses</h3><p>Your starting estimate for every variable. Zero is a common, simple place to begin; a closer guess can mean fewer steps.</p></div></article>
                <article><span className="concept-icon"><Activity size={17} /></span><div><h3>One iteration</h3><p>A full pass through all equations, calculating each variable once. The table shows the values after each pass.</p></div></article>
                <article><span className="concept-icon"><CheckCircle2 size={17} /></span><div><h3>Convergence</h3><p>When successive values change by less than your chosen tolerance, we treat the approximation as stable enough.</p></div></article>
                <article><span className="concept-icon"><ArrowRight size={17} /></span><div><h3>Why reuse the latest value?</h3><p>When x₁ is updated, the next equation uses that fresh x₁ immediately—not the older guess. This is what makes Gauss-Seidel different from Jacobi iteration.</p></div></article>
              </div>
            </div>
            <aside className="intuition-card">
              <div className="intuition-top"><span className="eyebrow">A QUICK INTUITION</span><span className="intuition-orbit">↗</span></div>
              <div className="orbit-visual">
                <div className="orbit-ring ring-one" /><div className="orbit-ring ring-two" /><div className="orbit-ring ring-three" />
                <span className="orbit-point p-one" /><span className="orbit-point p-two" /><span className="orbit-point p-three" />
                <span className="orbit-core">x*</span>
              </div>
              <h3>Like finding your way<br />in a foggy landscape.</h3>
              <p>You take a step, notice where you landed, and use that new position to guide your next step. Each pass gets you closer to a stable point.</p>
              <div className="intuition-note"><Info size={15} /><span>Diagonal dominance is a useful sufficient condition for convergence—not the only way a system can converge.</span></div>
            </aside>
          </div>
        </section>

        <section className="example-section section-shell" id="example">
          <SectionHeading
            number="04"
            eyebrow="FOLLOW THE NUMBERS"
            title="A worked example"
            description="Here is the same sample system from the calculator, starting with x₁ = x₂ = x₃ = 0."
          />
          <div className="example-panel panel">
            <div className="example-equations">
              <span className="eyebrow">THE SYSTEM</span>
              {SAMPLE_SYSTEM.matrix.map((row, index) => (
                <MathEquation key={index} row={row.map(String)} constant={String(SAMPLE_SYSTEM.constants[index])} index={index} size={3} />
              ))}
              <div className="example-start"><span>Starting guess</span><code>(0, 0, 0)</code></div>
            </div>
            <div className="example-steps">
              <span className="eyebrow">THE FIRST PASS</span>
              <div className="example-calculation"><span>01</span><code>x₁ = (7 − 0 − 0) / 4</code><strong>{formatNumber(workedExample.iterations[1].values[0])}</strong></div>
              <div className="example-calculation"><span>02</span><code>x₂ = (−8 − x₁ − 0) / 5</code><strong>{formatNumber(workedExample.iterations[1].values[1])}</strong></div>
              <div className="example-calculation"><span>03</span><code>x₃ = (9 − 2x₁ − x₂) / 6</code><strong>{formatNumber(workedExample.iterations[1].values[2])}</strong></div>
              <p className="example-explanation">Notice x₂ uses the newly found x₁, and x₃ uses both newly found values. That immediate reuse is the Gauss-Seidel step.</p>
            </div>
            <div className="example-table-wrap">
              <div className="example-table-heading"><span className="eyebrow">ACTUAL ITERATIONS</span><span>Computed by the same solver</span></div>
              <div className="table-scroll">
                <table>
                  <thead><tr><th>Step</th><th>x₁</th><th>x₂</th><th>x₃</th><th>Error</th></tr></thead>
                  <tbody>
                    {workedExample.iterations.slice(0, 7).map((entry) => (
                      <tr key={entry.iteration}><td>{entry.iteration}</td>{entry.values.map((value, index) => <td key={index}>{formatNumber(value, 7)}</td>)}<td>{formatNumber(entry.error, 5)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="example-table-note"><span className="example-bullet" /> Initial iterations shown. The calculator computes until the tolerance is reached.</p>
            </div>
          </div>
        </section>

        <section className="closing-cta">
          <div className="cta-mark">∑</div>
          <div><span className="eyebrow">READY WHEN YOU ARE</span><h2>Every solution starts somewhere.</h2><p>Bring your system. We’ll take it one iteration at a time.</p></div>
          <a className="button button-primary" href="#calculator">Try the calculator <ArrowRight size={17} /></a>
        </section>
      </main>

      <footer className="footer">
        <a className="brand" href="#home"><span className="brand-mark"><span>Σ</span></span><span>ITERATIVE<span className="brand-light"> LAB</span></span></a>
        <span>An interactive guide to numerical methods.</span>
        <a href="#home">Back to top ↑</a>
      </footer>
    </div>
  );
}

export default App;
