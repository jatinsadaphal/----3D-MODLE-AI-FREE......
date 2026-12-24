import { createRoot, hydrateRoot } from 'react-dom/client';
import '../ui/base.css';
import './home.css';
import Home from './Home';

const root = document.getElementById('root');
if (root.firstElementChild) hydrateRoot(root, <Home />);
else createRoot(root).render(<Home />);
