import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useChatAuth } from '../chat/AuthContext';
import { chatApiUrl, chatRequest } from '../chat/api';
import { notifySentMessage } from '../chat/messageEvents';
import { clips as sampleClips } from '../../../../shared/sampleData';
import { createConfirmationGate } from './confirmation';
import { createAppTools, createToolSnapshot } from './tools';
import { registerOwnedTools } from './registration';
import { WebMcpContext } from './WebMcpContext';
import ConfirmationDialog from './ConfirmationDialog';

const serverSnapshot = () => null;
export default function WebMcpProvider({ children, clips = sampleClips }) {
  const { user } = useChatAuth();
  const [source] = useState(() => createToolSnapshot({ clips, user, apiConfigured: Boolean(chatApiUrl) }));
  const [gate] = useState(createConfirmationGate);
  const [runtime] = useState(() => createToolSnapshot(null));
  const pending = useSyncExternalStore(gate.subscribe, gate.getSnapshot, serverSnapshot);
  const [status, setStatus] = useState({ state: 'checking', surface: '', message: 'Đang kiểm tra hỗ trợ WebMCP…' });
  useLayoutEffect(() => { source.update({ clips, user, apiConfigured: Boolean(chatApiUrl) }); }, [clips, user, source]);
  useLayoutEffect(() => { gate.cancel(); }, [gate, user?.uid]);
  const tools = useMemo(() => createAppTools({
    getSnapshot: source.read,
    confirmation: gate,
    getLifetimeSignal: () => runtime.read()?.signal,
    sendMessage: async (roomId, text, account, signal) => (await chatRequest(`/rooms/${roomId}/messages`, { user: account, method: 'POST', body: { text }, signal })).data,
    notifyMessage: notifySentMessage,
  }), [gate, source, runtime]);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    runtime.update(controller);
    // Scope executions to the lifetime of this registration, including legacy APIs.
    const scopedTools = tools.map(tool => ({ ...tool, execute: (input, options = {}) => tool.execute(input, { ...options, signal: AbortSignal.any([controller.signal, options.signal].filter(Boolean)) }) }));
    const registration = registerOwnedTools(globalThis, scopedTools, value => { if (active) setStatus(value); });
    return () => { active = false; controller.abort(); gate.cancel(); void registration.close(); };
  }, [tools, gate, runtime]);
  return <WebMcpContext.Provider value={{ tools, gate, status }}>
    {children}
    {pending && <ConfirmationDialog key={pending.id} pending={pending} gate={gate}/>}
  </WebMcpContext.Provider>;
}
