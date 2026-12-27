import { createRoot } from 'react-dom/client';

import App from './App';

import './style.css';
import './sheet.css';

const root = document.querySelector('#root');
if (root !== null) createRoot(root).render(<App />);
