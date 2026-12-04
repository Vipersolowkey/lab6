import { createContext, useContext } from 'react';
export const ChatAuthContext = createContext(null);
export function useChatAuth() {
  const value = useContext(ChatAuthContext);
  if (!value) throw new Error('ChatAuthProvider is required');
  return value;
}
