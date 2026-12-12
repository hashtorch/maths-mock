<script>
  import { onDestroy } from 'svelte';
  import { MOCK_CATALOG, loadMockById } from './data/mockRegistry.js';
  import { renderMarkdown, renderInlineMarkdown } from './utils/markdown.js';

  // Views: 'home' | 'exam' | 'complete'
  let view = $state('home');
  let activeMockId = $state(null);
  let mockData = $state(null);
  let loading = $state(false);
  let errorMsg = $state('');

  // Exam state
  let currentIdx = $state(0);
  let answers = $state({});
  let reviewFlags = $state({});
  let visited = $state({ 0: true });
  let remainingSeconds = $state(0);
  let questionTimeSpent = $state({});
  let showPalette = $state(false);

  // One-time completion state (not persisted — vanishes when leaving)
  let completedSummary = $state(null);
  let exportingPdf = $state(false);
  let pdfContainerEl = $state(null);

  let timerHandle = null;

  function stopTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  onDestroy(stopTimer);

  function formatTime(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function startTimer() {
    stopTimer();
    timerHandle = setInterval(() => {
      if (remainingSeconds <= 1) {
        remainingSeconds = 0;
        finishExam();
        return;
      }
      remainingSeconds -= 1;
      questionTimeSpent = {
        ...questionTimeSpent,
        [currentIdx]: (questionTimeSpent[currentIdx] || 0) + 1,
      };
    }, 1000);
  }

  async function startMock(mockId) {
    loading = true;
    errorMsg = '';
    try {
      const data = await loadMockById(mockId);
      activeMockId = mockId;
      mockData = data;
      const totalSecs = Math.round((data.durationMinutes || 15) * 60);
      answers = {};
      reviewFlags = {};
      visited = { 0: true };
      remainingSeconds = totalSecs;
      questionTimeSpent = {};
      currentIdx = 0;
      showPalette = false;
      view = 'exam';
      startTimer();
    } catch (err) {
      errorMsg = err?.message || 'Failed to load mock.';
    } finally {
      loading = false;
    }
  }

  function goToQuestion(idx) {
    currentIdx = idx;
    visited = { ...visited, [idx]: true };
    showPalette = false;
  }

  function selectOption(qId, optId) {
    answers = { ...answers, [qId]: optId };
  }

  function clearCurrentAnswer() {
    if (!mockData) return;
    const qId = mockData.questions[currentIdx].id;
    const next = { ...answers };
    delete next[qId];
    answers = next;
  }

  function toggleReviewCurrent() {
    if (!mockData) return;
    const qId = mockData.questions[currentIdx].id;
    const next = { ...reviewFlags };
    if (next[qId]) delete next[qId];
    else next[qId] = true;
    reviewFlags = next;
  }

  function finishExam() {
    stopTimer();
    if (!mockData) return;
    const questions = mockData.questions;
    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    for (const q of questions) {
      const ans = answers[q.id];
      if (!ans) skipped += 1;
      else if (ans === q.correctOption) correct += 1;
      else wrong += 1;
    }

    const score = correct * mockData.marksPerQuestion - wrong * mockData.negativeMarks;
    const maxScore = questions.length * mockData.marksPerQuestion;
    const attempted = correct + wrong;
    const accuracy = attempted > 0 ? ((correct / attempted) * 100).toFixed(1) : '0.0';
    const totalSecs = Math.round((mockData.durationMinutes || 15) * 60);
    const timeTaken = Math.max(0, totalSecs - remainingSeconds);
    const avgPace = questions.length > 0 ? (timeTaken / questions.length).toFixed(1) : '0.0';

    completedSummary = {
      score,
      maxScore,
      correct,
      wrong,
      skipped,
      accuracy,
      avgPace,
      answersSnapshot: { ...answers },
    };
    showPalette = false;
    view = 'complete';
  }

  async function downloadSolutionsPdf() {
    if (!mockData || !completedSummary || exportingPdf) return;
    exportingPdf = true;
    try {
      // Wait for Svelte to mount the visible on-screen PDF sheet & fonts to settle
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      if (!pdfContainerEl) return;

      const mod = await import('html2pdf.js');
      const html2pdf = mod.default || mod;
      const opt = {
        margin: [10, 10, 10, 10],
        filename: `maths-mock-${mockData.questions.length}q-solutions.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          scrollX: 0,
          scrollY: 0,
          x: 0,
          y: 0,
          windowWidth: 794,
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
      };
      await html2pdf().set(opt).from(pdfContainerEl).save();
    } finally {
      exportingPdf = false;
    }
  }

  function exitCompletion() {
    completedSummary = null;
    mockData = null;
    activeMockId = null;
    answers = {};
    reviewFlags = {};
    view = 'home';
  }

  function getPaletteClass(idx) {
    if (!mockData) return 'palette-btn';
    const qId = mockData.questions[idx].id;
    const isAns = Boolean(answers[qId]);
    const isRev = Boolean(reviewFlags[qId]);
    const isVis = Boolean(visited[idx]);
    const cur = idx === currentIdx ? 'current' : '';
    if (isRev) return `palette-btn review ${cur}`;
    if (isAns) return `palette-btn answered ${cur}`;
    if (isVis) return `palette-btn not-answered ${cur}`;
    return `palette-btn ${cur}`;
  }

  let currentQuestion = $derived(mockData ? mockData.questions[currentIdx] : null);
  let targetSecs = $derived(mockData?.secondsPerQuestion || 30);
  let currentQTime = $derived(questionTimeSpent[currentIdx] || 0);
  let answeredTotal = $derived(Object.keys(answers).length);
</script>

<div class="portrait-shell">
  {#if view === 'home'}
    <header class="app-header">
      <h1>Maths Mock</h1>
    </header>
    <main class="home-body">
      {#if errorMsg}
        <div class="card" style="color: var(--danger);">{errorMsg}</div>
      {/if}
      {#each MOCK_CATALOG as mock (mock.id)}
        <div class="card mock-card">
          <div>
            <div class="mock-big-title">{mock.title}</div>
            <div class="mock-big-sub">{mock.subtitle}</div>
          </div>
          <div class="meta-row">
            <span class="pill">{mock.secondsPerQuestion}s / Q</span>
            <span class="pill">+{mock.marksPerQuestion} / -{mock.negativeMarks}</span>
          </div>
          <div class="btn-row">
            <button
              type="button"
              class="btn btn-primary btn-full"
              disabled={loading}
              onclick={() => startMock(mock.id)}
            >
              Start
            </button>
          </div>
        </div>
      {/each}
    </main>
  {:else if view === 'exam' && mockData && currentQuestion}
    <header class="app-header">
      <div class="header-left">
        <h1>Maths Mock</h1>
      </div>
      <div class="header-right">
        <div class="timer-badge {currentQTime > targetSecs ? 'low' : ''}">
          {currentQTime}s / {targetSecs}s
        </div>
        <div class="timer-badge {remainingSeconds <= 120 ? 'low' : ''}">
          {formatTime(remainingSeconds)}
        </div>
      </div>
    </header>

    <main class="exam-body">
      <div class="q-meta">
        <div style="display:flex; align-items:center; gap:0.45rem;">
          <strong>Q{currentIdx + 1}/{mockData.questions.length}</strong>
          <span class="q-topic">{currentQuestion.topic}</span>
        </div>
        <button type="button" class="btn btn-sm" onclick={() => (showPalette = true)}>
          Grid ({answeredTotal}/{mockData.questions.length})
        </button>
      </div>

      <div class="question-box">
        <div class="math-content">
          {@html renderMarkdown(currentQuestion.questionEn)}
        </div>
        {#if currentQuestion.svg}
          <div class="svg-diagram">
            {@html currentQuestion.svg}
          </div>
        {/if}
      </div>

      <div class="options-grid">
        {#each currentQuestion.options as opt (opt.id)}
          {@const isSelected = answers[currentQuestion.id] === opt.id}
          <button
            type="button"
            class="option-item {isSelected ? 'selected' : ''}"
            onclick={() => selectOption(currentQuestion.id, opt.id)}
          >
            <span class="option-letter">{opt.id}</span>
            <span class="math-content">{@html renderInlineMarkdown(opt.en)}</span>
          </button>
        {/each}
      </div>
    </main>

    <footer class="exam-footer">
      <button
        type="button"
        class="btn btn-sm"
        disabled={currentIdx === 0}
        onclick={() => goToQuestion(currentIdx - 1)}
      >
        Prev
      </button>
      <button type="button" class="btn btn-sm" onclick={clearCurrentAnswer}>
        Clear
      </button>
      {#if currentIdx < mockData.questions.length - 1}
        <button
          type="button"
          class="btn btn-sm btn-primary"
          onclick={() => goToQuestion(currentIdx + 1)}
        >
          Next
        </button>
      {:else}
        <button
          type="button"
          class="btn btn-sm btn-purple"
          onclick={toggleReviewCurrent}
        >
          {reviewFlags[currentQuestion.id] ? 'Unmark' : 'Review'}
        </button>
      {/if}
      <button
        type="button"
        class="btn btn-sm btn-success"
        onclick={() => {
          if (window.confirm('Finish test? Download solutions PDF on the next screen before leaving.')) {
            finishExam();
          }
        }}
      >
        Submit
      </button>
    </footer>

    {#if showPalette}
      <div
        class="sheet-backdrop"
        role="button"
        tabindex="0"
        onclick={() => (showPalette = false)}
        onkeydown={(e) => e.key === 'Escape' && (showPalette = false)}
      >
        <div class="sheet" role="dialog" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong>Questions ({answeredTotal}/{mockData.questions.length} answered)</strong>
            <button type="button" class="btn btn-sm" onclick={() => (showPalette = false)}>Close</button>
          </div>
          <div class="palette-grid">
            {#each mockData.questions as item, idx (item.id)}
              <button
                type="button"
                class={getPaletteClass(idx)}
                onclick={() => goToQuestion(idx)}
              >
                {idx + 1}
              </button>
            {/each}
          </div>
        </div>
      </div>
    {/if}
  {:else if view === 'complete' && mockData && completedSummary}
    <header class="app-header">
      <h1>Exam Completed</h1>
    </header>

    <main class="complete-body">
      <div class="card" style="display:flex; flex-direction:column; gap:0.85rem;">
        <div style="text-align:center;">
          <div class="mock-big-title">{completedSummary.score} / {completedSummary.maxScore}</div>
          <div style="color:var(--muted); font-size:0.85rem;">
            {mockData.questions.length} Questions • {mockData.durationMinutes} Minutes
          </div>
        </div>

        <div class="summary-grid">
          <div class="stat-box">
            <div class="stat-value" style="color:var(--success);">{completedSummary.correct}</div>
            <div class="stat-label">Correct</div>
          </div>
          <div class="stat-box">
            <div class="stat-value" style="color:var(--danger);">{completedSummary.wrong}</div>
            <div class="stat-label">Wrong</div>
          </div>
          <div class="stat-box">
            <div class="stat-value">{completedSummary.accuracy}%</div>
            <div class="stat-label">Accuracy</div>
          </div>
          <div class="stat-box">
            <div class="stat-value">{completedSummary.avgPace}s</div>
            <div class="stat-label">Avg / Q</div>
          </div>
        </div>

        <button
          type="button"
          class="btn btn-primary btn-full"
          disabled={exportingPdf}
          onclick={downloadSolutionsPdf}
        >
          {exportingPdf ? 'Generating PDF...' : 'Download Solutions'}
        </button>

        <button type="button" class="btn btn-full" onclick={exitCompletion}>
          Done
        </button>
      </div>
    </main>

    {#if exportingPdf}
      <div class="pdf-overlay">
        <div class="pdf-spinner-card">Generating PDF...</div>
      </div>
      <div class="pdf-render-stage">
        <div class="pdf-sheet" bind:this={pdfContainerEl}>
          <h2 style="margin:0 0 4px;">Maths Mock — {mockData.questions.length} Questions ({mockData.durationMinutes} min)</h2>
          <p style="margin:0 0 12px; color:#475569;">
            Score: {completedSummary.score}/{completedSummary.maxScore} | Correct: {completedSummary.correct} | Wrong: {completedSummary.wrong} | Skipped: {completedSummary.skipped} | Accuracy: {completedSummary.accuracy}%
          </p>
          {#if mockData.topicTips?.length}
            <div class="pdf-solution-card" style="background:#f8fafc;">
              <div style="font-weight:700; margin-bottom:6px; color:#1d4ed8;">
                30-Second Speed Tips by Topic
              </div>
              {#each mockData.topicTips as item (item.topic)}
                <div style="margin-bottom:4px; font-size:0.86rem;">
                  <strong>{item.topic}:</strong>
                  <span class="math-content">{@html renderInlineMarkdown(item.tip)}</span>
                </div>
              {/each}
            </div>
          {/if}
          {#each mockData.questions as q (q.id)}
            {@const userAns = completedSummary.answersSnapshot[q.id]}
            <div class="pdf-solution-card">
              <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-weight:700;">
                <span>Q{q.id}. [{q.topic}]</span>
                <span>
                  {!userAns ? 'Skipped' : userAns === q.correctOption ? 'Correct' : `Wrong (Yours: ${userAns})`}
                </span>
              </div>
              <div class="math-content">{@html renderMarkdown(q.questionEn)}</div>
              {#if q.svg}
                <div class="svg-diagram">{@html q.svg}</div>
              {/if}
              <div style="margin:6px 0; font-size:0.9rem;">
                {#each q.options as opt (opt.id)}
                  <span style="margin-right:14px; font-weight:{opt.id === q.correctOption ? '700' : '400'};">
                    ({opt.id}) {@html renderInlineMarkdown(opt.en)}
                  </span>
                {/each}
              </div>
              <div class="pdf-explanation">
                <strong>Answer: ({q.correctOption})</strong>
                <div class="math-content">{@html renderMarkdown(q.explanationEn)}</div>
                {#if q.tip}
                  <div style="margin-top:6px; padding-top:5px; border-top:1px dashed #cbd5e1; font-size:0.88rem; color:#0f766e;">
                    <strong>30s Tip:</strong>
                    <span class="math-content">{@html renderInlineMarkdown(q.tip)}</span>
                  </div>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</div>
