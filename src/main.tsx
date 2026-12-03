import '@chinese-fonts/dyh/dist/SmileySans-Oblique/result.css';
import 'misans/lib/Normal/MiSansVF.min.css';
import 'lxgw-wenkai-webfont/lxgwwenkai-regular.css';
import 'lxgw-wenkai-webfont/lxgwwenkai-bold.css';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { preloadWhitelistedFonts } from './game/fonts';
import './index.css';

void preloadWhitelistedFonts();

createRoot(document.getElementById('root')!).render(<App />);
