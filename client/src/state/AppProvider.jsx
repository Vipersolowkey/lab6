import { useEffect, useReducer } from 'react';
import { AppDispatchContext, AppStateContext } from './contexts';
import { appReducer, initialState } from './appReducer';
export default function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState);
  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
  }, [state.theme]);
  return <AppDispatchContext.Provider value={dispatch}><AppStateContext.Provider value={state}>{children}</AppStateContext.Provider></AppDispatchContext.Provider>;
}
