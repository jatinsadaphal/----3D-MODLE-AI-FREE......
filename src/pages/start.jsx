import { createRoot } from 'react-dom/client';
import '../ui/base.css';
import '../home/home.css';

export const start = (page) => createRoot(document.getElementById('root')).render(page);
