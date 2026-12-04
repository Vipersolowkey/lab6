// Serializes this application's registrations/cleanup per native context.
// It never clears other tools or unregisters a name whose registration failed.
const queues = new WeakMap();
function enqueue(context, job) {
  const next = (queues.get(context) || Promise.resolve()).catch(() => {}).then(job);
  queues.set(context, next.catch(() => {}));
  return next;
}
export function detectModelContext(environment = globalThis) {
  try {
    if (typeof environment.document?.modelContext?.registerTool === 'function') return { context: environment.document.modelContext, surface: 'document.modelContext', modern: true };
    const legacy = environment.navigator?.modelContext;
    if (typeof legacy?.registerTool === 'function' && typeof legacy?.unregisterTool === 'function') return { context: legacy, surface: 'navigator.modelContext (legacy)', modern: false };
  } catch { /* blocked getters / disabled permissions must not break the app */ }
  return null;
}
export function registerOwnedTools(environment, tools, onStatus = () => {}) {
  const detected = detectModelContext(environment);
  if (!detected) {
    onStatus({ state: 'unsupported', surface: '', message: 'Browser không cung cấp WebMCP phù hợp. Công cụ kiểm tra local vẫn dùng được.' });
    return { ready: Promise.resolve(false), close: () => Promise.resolve() };
  }
  const { context, surface, modern } = detected;
  const controller = new AbortController();
  let closed = false;
  const owned = [];
  async function cleanup() {
    controller.abort();
    if (!modern) for (const name of owned.splice(0)) await context.unregisterTool(name);
  }
  const ready = enqueue(context, async () => {
    if (closed) return false;
    onStatus({ state: 'registering', surface, message: 'Đang đăng ký tool…' });
    try {
      for (const tool of tools) {
        await context.registerTool(tool, ...(modern ? [{ signal: controller.signal }] : []));
        owned.push(tool.name);
        if (closed) { await cleanup(); return false; }
      }
      onStatus({ state: 'registered', surface, message: 'Đã đăng ký hai tool. Native execution vẫn cần kiểm tra trên browser hỗ trợ.' });
      return true;
    } catch {
      await cleanup().catch(() => {});
      if (!closed) onStatus({ state: 'error', surface, message: 'Đăng ký tool thất bại hoặc bị browser từ chối. Ứng dụng vẫn hoạt động.' });
      return false;
    }
  });
  return {
    ready,
    close() {
      closed = true;
      controller.abort();
      return enqueue(context, cleanup).catch(() => {});
    },
  };
}
