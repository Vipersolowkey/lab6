// A single pending action. Only the dialog's explicit trusted approval resolves true.
// Tool arguments and tool output never enter the approval channel.
export function createConfirmationGate() {
  let pending = null, sequence = 0;
  const listeners = new Set();
  const notify = () => listeners.forEach(listener => listener());
  function finish(id, approved) {
    if (!pending || pending.view.id !== id) return;
    const current = pending;
    pending = null;
    current.signal?.removeEventListener('abort', current.abort);
    notify();
    current.resolve(approved === true);
  }
  return {
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    getSnapshot: () => pending?.view || null,
    request(details, { signal } = {}) {
      if (pending) return Promise.resolve(false);
      if (signal?.aborted) return Promise.resolve(false);
      return new Promise(resolve => {
        const view = Object.freeze({ ...details, id: ++sequence });
        const abort = () => finish(view.id, false);
        pending = { view, resolve, signal, abort };
        signal?.addEventListener('abort', abort, { once: true });
        notify();
      });
    },
    approve(id, event) { if (event?.isTrusted === true) finish(id, true); },
    cancel(id = pending?.view.id) { finish(id, false); },
  };
}
