self.addEventListener('fetch', (event) => {
  // Ignoriši sve zahteve koji nisu GET ili koji idu ka Supabase / drugim domenima
  if (
    event.request.method !== 'GET' ||
    event.request.url.includes('supabase.co') ||
    !event.request.url.startsWith(self.location.origin)
  ) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).catch(() => {
        // Ako nema mreže, ne vraćaj undefined
        return caches.match('/');
      });
    })
  );
});