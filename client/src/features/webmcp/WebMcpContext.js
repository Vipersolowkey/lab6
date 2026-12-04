import { createContext, useContext } from 'react';
export const WebMcpContext = createContext(null);
export function useWebMcp() {
  const context = useContext(WebMcpContext);
  if (!context) throw new Error('WebMcpProvider is required');
  return context;
}
