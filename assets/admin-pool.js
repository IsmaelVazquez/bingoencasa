import { t } from './language.js';

const poolController = {
    async resetPin(roomId) {
        if (!confirm(t('¿Cambiar el PIN de esta sala? Los jugadores actuales necesitarán el nuevo PIN.'))) return;

        try {
            const response = await fetch(`/admin/pool/room/${roomId}/reset-pin`, { method: 'POST', headers: { 'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content } });
            const data = await response.json();

            if (data.exito) {
                const row = document.querySelector(`tr[data-room-id="${roomId}"]`);
                if (row) {
                    row.querySelector('.room-pin').textContent = data.nuevoPin;
                }
                alert(t('PIN actualizado') + ' · ' + data.nuevoPin);
            } else {
                alert(t(data.error, 'Operation failed.'));
            }
        } catch (e) {
            alert(t('Error de conexión'));
        }
    },

    async releaseRoom(roomId) {
        if (!confirm(t('¿Liberar esta sala? Se eliminarán todos los jugadores y la sala volverá al pool.'))) return;

        try {
            const response = await fetch(`/admin/pool/room/${roomId}/release`, { method: 'POST', headers: { 'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content } });
            const data = await response.json();

            if (data.exito) {
                const row = document.querySelector(`tr[data-room-id="${roomId}"]`);
                if (row) row.remove();
                alert(document.documentElement.lang === 'en' ? `Room released. ${data.cartonesLiberados} cards returned to the pool.` : `Sala liberada. ${data.cartonesLiberados} cartones devueltos al pool.`);
                location.reload();
            } else {
                alert(t(data.error, 'Operation failed.'));
            }
        } catch (e) {
            alert(t('Error de conexión'));
        }
    },

    async releaseStale() {
        if (!confirm(t('¿Liberar todas las salas inactivas por más de 24 horas?'))) return;

        try {
            const response = await fetch('/admin/pool/release-stale', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content },
                body: 'hours=24'
            });
            const data = await response.json();

            if (data.exito) {
                alert(document.documentElement.lang === 'en' ? `${data.salasLiberadas} rooms released.` : `${data.salasLiberadas} salas liberadas.`);
                location.reload();
            } else {
                alert(t(data.error, 'Operation failed.'));
            }
        } catch (e) {
            alert(t('Error de conexión'));
        }
    },

    async releaseAll() {
        if (!confirm(t('¿LIBERAR TODO EL POOL? Esta acción liberará TODAS las salas y cartones. ¿Estás seguro?'))) return;
        if (!confirm(t('Esta acción es irreversible. ¿Confirmar liberación total?'))) return;

        try {
            const response = await fetch('/admin/pool/release-all', { method: 'POST', headers: { 'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content } });
            const data = await response.json();

            if (data.exito) {
                alert(document.documentElement.lang === 'en' ? `Released ${data.salasLiberadas} rooms and ${data.cartonesLiberados} cards.` : `Pool liberado: ${data.salasLiberadas} salas, ${data.cartonesLiberados} cartones.`);
                location.reload();
            } else {
                alert(t(data.error, 'Operation failed.'));
            }
        } catch (e) {
            alert(t('Error de conexión'));
        }
    }
};

document.querySelectorAll('[data-action*="pool#"]').forEach(btn => {
    const action = btn.getAttribute('data-action');
    if (action.includes('pool#resetPin')) {
        btn.addEventListener('click', () => poolController.resetPin(btn.dataset.poolRoomIdParam));
    } else if (action.includes('pool#releaseRoom')) {
        btn.addEventListener('click', () => poolController.releaseRoom(btn.dataset.poolRoomIdParam));
    } else if (action.includes('pool#releaseStale')) {
        btn.addEventListener('click', () => poolController.releaseStale());
    } else if (action.includes('pool#releaseAll')) {
        btn.addEventListener('click', () => poolController.releaseAll());
    }
});
