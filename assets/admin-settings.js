import { t } from './language.js';

async function toggleSetting(checkbox) {
    const key = checkbox.dataset.key;
    const enabled = checkbox.checked ? '1' : '0';
    const statusEl = document.getElementById('status-message');

    try {
        const formData = new FormData();
        formData.append('key', key);
        formData.append('enabled', enabled);

        const response = await fetch(checkbox.dataset.toggleUrl, {
            method: 'POST',
            headers: { 'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content },
            body: formData
        });

        const data = await response.json();

        if (data.exito) {
            statusEl.className = 'mt-6 rounded-lg p-4 text-center font-semibold bg-green-100 text-green-800';
            statusEl.textContent = t('Configuración actualizada correctamente');
            statusEl.classList.remove('hidden');
            setTimeout(() => statusEl.classList.add('hidden'), 3000);
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        statusEl.className = 'mt-6 rounded-lg p-4 text-center font-semibold bg-red-100 text-red-800';
        statusEl.textContent = t('Error al guardar') + ' · ' + t(error.message, 'Please try again.');
        statusEl.classList.remove('hidden');
        checkbox.checked = !checkbox.checked;
    }
}

document.querySelectorAll('[data-toggle-url]').forEach(checkbox => {
    checkbox.addEventListener('change', () => toggleSetting(checkbox));
});
