import { english } from './english.js';
import './styles/language.css';

const storageKey = 'bingoEncasa_language';
const supported = ['es', 'en'];

function preference() {
    try {
        const saved = localStorage.getItem(storageKey);
        if (supported.includes(saved)) return saved;
    } catch { /* Private browsing can block storage. */ }
    return 'auto';
}

function detect() {
    if (choice !== 'auto') return choice;
    const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
    return languages.map(tag => tag.toLowerCase().split(/[-_]/)[0])
        .find(code => supported.includes(code)) || 'es';
}

let choice = preference();
export let language = detect();
export function t(text, fallback = text) {
    if (language === 'es') return text;
    if (Object.hasOwn(english, text)) return english[text];
    const capacity = /^La sala está llena \(máximo (\d+) jugadores\)\.$/.exec(text);
    return capacity ? `Room full (maximum ${capacity[1]} players).` : fallback;
}
export const prize = type => type === 'BINGO' ? 'BINGO' : t('LÍNEA');
export const voiceLocale = () => language === 'en' ? 'en-GB' : 'es-ES';

const subscribers = new Set();
export function onLanguageChange(callback) {
    subscribers.add(callback);
    return () => subscribers.delete(callback);
}

function updateLanguage() {
    language = detect();
    document.documentElement.lang = language;
    for (const callback of subscribers) callback();
}

window.addEventListener('languagechange', () => {
    if (choice === 'auto') updateLanguage();
});
document.documentElement.lang = language;

// The same native select works in React and on the server-rendered pages.
class LanguagePicker extends HTMLElement {
    connectedCallback() {
        this.innerHTML = `
            <span aria-hidden="true"></span>
            <select>
                <option value="auto"></option>
                <option value="es" lang="es">Español</option>
                <option value="en" lang="en">English</option>
            </select>`;
        const select = this.querySelector('select');
        const refresh = () => {
            this.firstElementChild.textContent = language.toUpperCase() + ' ▾';
            select.setAttribute('aria-label', t('Idioma'));
            select.options[0].text = t('Automático');
            select.value = choice;
        };
        select.onchange = () => {
            choice = select.value;
            try {
                if (choice === 'auto') localStorage.removeItem(storageKey);
                else localStorage.setItem(storageKey, choice);
            } catch { /* Still apply the choice for this page. */ }
            updateLanguage();
        };
        this.unsubscribe = onLanguageChange(refresh);
        refresh();
    }
    disconnectedCallback() { this.unsubscribe(); }
}
customElements.define('language-picker', LanguagePicker);

// Translate only explicitly marked labels. Never translate names, codes or form values.
export function translatePage() {
    const labels = [...document.querySelectorAll('[data-i18n]')].map(el => [el, el.textContent.trim()]);
    const fields = [...document.querySelectorAll('input[placeholder]')].map(el => [el, el.placeholder]);
    const title = document.title;
    const refresh = () => {
        document.title = t(title).replace(/^Jugando - /, t('Jugando') + ' - ');
        for (const [el, text] of labels) {
            el.textContent = t(text, el.dataset.i18n || text);
        }
        for (const [el, text] of fields) el.placeholder = t(text);
    };
    refresh();
    onLanguageChange(refresh);
}
