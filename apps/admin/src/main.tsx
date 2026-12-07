import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import AdminAppV2 from './admin';

createRoot(document.getElementById('root')!).render(<StrictMode><AdminAppV2/></StrictMode>);
