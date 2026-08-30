// IndexedDB Database Manager for Offline-First Architecture
class EbanjaDB {
  constructor() {
    this.dbName = 'EbanjaDB';
    this.version = 1;
    this.db = null;
  }

  async open() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => {
        console.error('Failed to open database:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // Create object stores
        if (!db.objectStoreNames.contains('products')) {
          const productStore = db.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
          productStore.createIndex('name', 'name', { unique: false });
          productStore.createIndex('category', 'category', { unique: false });
          productStore.createIndex('lowStock', 'lowStock', { unique: false });
        }

        if (!db.objectStoreNames.contains('sales')) {
          const salesStore = db.createObjectStore('sales', { keyPath: 'id', autoIncrement: true });
          salesStore.createIndex('date', 'date', { unique: false });
          salesStore.createIndex('customerId', 'customerId', { unique: false });
          salesStore.createIndex('synced', 'synced', { unique: false });
        }

        if (!db.objectStoreNames.contains('customers')) {
          const customerStore = db.createObjectStore('customers', { keyPath: 'id', autoIncrement: true });
          customerStore.createIndex('phone', 'phone', { unique: false });
          customerStore.createIndex('name', 'name', { unique: false });
        }

        if (!db.objectStoreNames.contains('pendingSync')) {
          db.createObjectStore('pendingSync', { keyPath: 'id', autoIncrement: true });
        }

        if (!db.objectStoreNames.contains('inventoryAlerts')) {
          const alertsStore = db.createObjectStore('inventoryAlerts', { keyPath: 'id', autoIncrement: true });
          alertsStore.createIndex('productId', 'productId', { unique: false });
          alertsStore.createIndex('alerted', 'alerted', { unique: false });
        }
      };
    });
  }

  // Product operations
  async addProduct(product) {
    const tx = this.db.transaction('products', 'readwrite');
    const store = tx.objectStore('products');
    return new Promise((resolve, reject) => {
      const request = store.add(product);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getAllProducts() {
    const tx = this.db.transaction('products', 'readonly');
    const store = tx.objectStore('products');
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async updateProduct(product) {
    const tx = this.db.transaction('products', 'readwrite');
    const store = tx.objectStore('products');
    return new Promise((resolve, reject) => {
      const request = store.put(product);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async deleteProduct(id) {
    const tx = this.db.transaction('products', 'readwrite');
    const store = tx.objectStore('products');
    return new Promise((resolve, reject) => {
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // Check for low stock items
  async checkLowStock() {
    const products = await this.getAllProducts();
    const lowStockItems = products.filter(p => p.quantity <= p.reorderLevel);
    
    for (const item of lowStockItems) {
      await this.createInventoryAlert(item);
    }
    
    return lowStockItems;
  }

  async createInventoryAlert(product) {
    const tx = this.db.transaction('inventoryAlerts', 'readwrite');
    const store = tx.objectStore('inventoryAlerts');
    const alert = {
      productId: product.id,
      productName: product.name,
      currentQuantity: product.quantity,
      reorderLevel: product.reorderLevel,
      alerted: false,
      createdAt: new Date().toISOString()
    };
    return new Promise((resolve, reject) => {
      const request = store.add(alert);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // Sale operations
  async addSale(sale) {
    sale.synced = false;
    sale.createdAt = new Date().toISOString();
    
    const tx = this.db.transaction(['sales', 'pendingSync'], 'readwrite');
    const salesStore = tx.objectStore('sales');
    const pendingStore = tx.objectStore('pendingSync');

    return new Promise((resolve, reject) => {
      const saleRequest = salesStore.add(sale);
      
      saleRequest.onsuccess = () => {
        const saleWithId = { ...sale, id: saleRequest.result };
        const pendingRequest = pendingStore.add(saleWithId);
        
        pendingRequest.onsuccess = () => {
          // Trigger background sync if available
          if ('serviceWorker' in navigator && 'sync' in window.registration) {
            navigator.serviceWorker.ready.then((registration) => {
              registration.sync.register('sync-sales');
            });
          }
          resolve(saleRequest.result);
        };
        
        pendingRequest.onerror = () => reject(pendingRequest.error);
      };
      
      saleRequest.onerror = () => reject(saleRequest.error);
    });
  }

  async getAllSales() {
    const tx = this.db.transaction('sales', 'readonly');
    const store = tx.objectStore('sales');
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getUnsyncedSales() {
    const tx = this.db.transaction('sales', 'readonly');
    const store = tx.objectStore('sales');
    const index = store.index('synced');
    return new Promise((resolve, reject) => {
      const request = index.getAll(false);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async markSaleAsSynced(saleId) {
    const tx = this.db.transaction('sales', 'readwrite');
    const store = tx.objectStore('sales');
    
    return new Promise((resolve, reject) => {
      const getRequest = store.get(saleId);
      getRequest.onsuccess = () => {
        const sale = getRequest.result;
        if (sale) {
          sale.synced = true;
          const putRequest = store.put(sale);
          putRequest.onsuccess = () => resolve();
          putRequest.onerror = () => reject(putRequest.error);
        } else {
          resolve();
        }
      };
      getRequest.onerror = () => reject(getRequest.error);
    });
  }

  // Customer operations
  async addCustomer(customer) {
    const tx = this.db.transaction('customers', 'readwrite');
    const store = tx.objectStore('customers');
    return new Promise((resolve, reject) => {
      const request = store.add(customer);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getAllCustomers() {
    const tx = this.db.transaction('customers', 'readonly');
    const store = tx.objectStore('customers');
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async updateCustomer(customer) {
    const tx = this.db.transaction('customers', 'readwrite');
    const store = tx.objectStore('customers');
    return new Promise((resolve, reject) => {
      const request = store.put(customer);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getCustomerById(id) {
    const tx = this.db.transaction('customers', 'readonly');
    const store = tx.objectStore('customers');
    return new Promise((resolve, reject) => {
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // Get outstanding credits for a customer
  async getCustomerCredits(customerId) {
    const sales = await this.getAllSales();
    const customerSales = sales.filter(s => s.customerId === customerId && !s.paid);
    const totalCredit = customerSales.reduce((sum, sale) => sum + sale.amount, 0);
    return {
      customerId,
      totalCredit,
      transactions: customerSales
    };
  }
}

// Initialize database
const dbManager = new EbanjaDB();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EbanjaDB, dbManager };
}
