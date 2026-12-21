const suiteBridge = (() => {
    const MESSAGE_SOURCE = 'cognitive-suite:syllogimous';
    let sessionId = null;

    const postToSuite = (type, detail = {}) => {
        if (window.parent === window) return;
        window.parent.postMessage({ source: MESSAGE_SOURCE, type, ...detail }, '*');
    };

    const createSessionId = () => globalThis.crypto?.randomUUID?.()
        ?? `syllogimous:${Date.now()}:${Math.random().toString(36).slice(2)}`;

    // History is the source of truth when a long answer is removed, even after a reload.
    function report(id, change) {
        const answers = appState.questions
            .filter(q => q.suiteSessionId === id)
            .map(q => ({
                startedAt: q.startedAt, answeredAt: q.answeredAt, correctness: q.correctness,
                type: q.type || q.category, plen: q.plen || q.premises?.length,
            }));
        if (answers.length || change === 'edit') {
            postToSuite('session-answers', { sessionId: id, change, answers });
        }
    }

    function timerChanged(running) {
        if (!running && sessionId) report(sessionId, 'complete');
        sessionId = running ? createSessionId() : null;
        postToSuite('active-change', { active: running });
    }

    function recordAnswer(q) {
        sessionId ??= createSessionId();
        q.suiteSessionId = sessionId;
        // Untimed play has no stop button. Save each answer under the same run.
        if (!timerToggled) report(sessionId, 'append');
    }

    function removedAnswer(id) {
        if (!id || (timerToggled && id === sessionId)) return;
        report(id, 'edit');
    }

    function discard() {
        sessionId = null;
        postToSuite('active-change', { active: false });
    }

    window.addEventListener('pagehide', discard);
    window.addEventListener('syllogimous-reset', discard);
    postToSuite('ready', { active: false });
    return { timerChanged, recordAnswer, removedAnswer, discard };
})();
