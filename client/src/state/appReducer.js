export const initialState = { theme: 'dark', activeTab: 'reels' };
export const tabs = ['reels', 'evidence', 'chat'];

// Pure: no DOM, network, time, storage, or mutation of existing objects.
export function appReducer(state, action) {
  switch (action?.type) {
    case 'theme/toggled':
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' };
    case 'tab/selected':
      return tabs.includes(action.payload) && action.payload !== state.activeTab
        ? { ...state, activeTab: action.payload } : state;
    default:
      // Unsupported actions are explicitly ignored, preserving identity.
      return state;
  }
}
