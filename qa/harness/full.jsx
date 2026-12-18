import React from 'react';
import { createRoot } from 'react-dom/client';
import AppProvider from '../../client/src/state/AppProvider.jsx';
import App from '../../client/src/App.jsx';
import '../../client/src/styles.css';
createRoot(document.getElementById('root')).render(<AppProvider><App/></AppProvider>);
