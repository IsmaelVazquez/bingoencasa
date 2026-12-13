export function fiestaPost(url, data, signal) {
    return fetch(url, {
        method: 'POST',
        mode: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': document.querySelector('meta[name="fiesta-csrf"]').content,
        },
        body: JSON.stringify(data ?? {}),
        signal,
    });
}
