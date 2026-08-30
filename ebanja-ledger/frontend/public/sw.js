// Service Worker for offline functionality and background sync
const CACHE_NAME = 'ebanja-ledger-v1';
const SYNC_TAG = 'sync-sales';

const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/src/app.js',
  '/src/db.js',
  '/styles/main.css'
];

// Install event - cache assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(urlsToCache);
    })
  );
  self.skipWaiting();
});

// Activate event - clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      if (response) {
        return response;
      }
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return response;
      });
    })
  );
});

// Background sync for offline sales data
self.addEventListener('sync', (event) => {
  if (event.tag === SYNC_TAG) {
    event.waitUntil(syncSalesData());
  }
});

async function syncSalesData() {
  // Get pending sales from IndexedDB
  const db = await openDatabase();
  const tx = db.transaction('pendingSync', 'readonly');
  const store = tx.objectStore('pendingSync');
  const pendingItems = await getAll(store);

  if (pendingItems.length > 0) {
    try {
      const response = await fetch('/api/sales/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sales: pendingItems })
      });

      if (response.ok) {
        // Clear pending sync items
        const deleteTx = db.transaction('pendingSync', 'readwrite');
        const deleteStore = deleteTx.objectStore('pendingSync');
        await deleteStore.clear();
      }
    } catch (error) {
      console.error('Sync failed:', error);
      throw error; // Retry will be attempted by the browser
    }
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('EbanjaDB', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function getAll(store) {
  return new Promise((resolve, reject) => {
    const request = store.getAll();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}
