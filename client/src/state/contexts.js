import { createContext, useContext } from 'react';
export const AppStateContext = createContext(null);
export const AppDispatchContext = createContext(null);
export function useAppState() {
  const value = useContext(AppStateContext);
  if (value === null) throw new Error('useAppState must be used inside AppProvider');
  return value;
}
export function useAppDispatch() {
  const value = useContext(AppDispatchContext);
  if (value === null) throw new Error('useAppDispatch must be used inside AppProvider');
  return value;
}
