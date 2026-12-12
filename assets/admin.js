import { t, translatePage } from './language.js';
import './styles/admin.css';
import './stimulus_bootstrap.js';

// Inline admin actions also use the active language.
window.adminText = t;
translatePage();
