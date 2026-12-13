import { translatePage } from './language.js';
// Entrada de estilos del Modo Fiesta (páginas Twig del jugador).
// Comparte el sistema visual oscuro con la app React vía el build de Vite,
// en lugar de cargar Tailwind desde el CDN.
import './styles/fiesta.css';
import { initNative } from './native.js';

initNative();

const pinField = document.getElementById('pin');
if (pinField) {
    // The invitation PIN stays in the URL fragment until this page loads.
    const pin = new URLSearchParams(location.hash.slice(1)).get('pin');
    if (pin) {
        pinField.value = pin.replace(/\D/g, '').slice(0, 4);
        history.replaceState(null, '', location.pathname + location.search);
    }
}

translatePage();
if (document.getElementById('app')) import('./player.js');
