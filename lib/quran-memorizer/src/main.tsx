import React from 'react';
import ReactDOM from 'react-dom/client';
import { QuranMemorizerMain } from './components/QuranMemorizerMain';
import { QuranPlayerProvider } from './player/QuranPlayerProvider';
import './standalone.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QuranPlayerProvider>
      <QuranMemorizerMain />
    </QuranPlayerProvider>
  </React.StrictMode>
);
