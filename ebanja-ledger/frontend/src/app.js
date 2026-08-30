// Ebanja Ledger - Main Application Logic
class EbanjaApp {
  constructor() {
    this.db = null;
    this.currentPage = 'dashboard';
    this.init();
  }

  async init() {
    try {
      // Initialize database
      this.db = await dbManager.open();
      console.log('Database initialized successfully');

      // Register service worker
      await this.registerServiceWorker();

      // Setup event listeners
      this.setupEventListeners();

      // Setup online/offline detection
      this.setupConnectionListener();

      // Load initial data
      await this.loadDashboard();

      // Start periodic low stock checks
      this.startLowStockChecker();
    } catch (error) {
      console.error('Failed to initialize app:', error);
      alert('Failed to initialize the application. Please refresh the page.');
    }
  }

  async registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        console.log('Service Worker registered:', registration.scope);
        window.registration = registration;
      } catch (error) {
        console.error('Service Worker registration failed:', error);
      }
    }
  }

  setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const page = e.currentTarget.dataset.page;
        this.navigateTo(page);
      });
    });

    // Modal close buttons
    document.querySelectorAll('.close-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.closeModal('productModal');
        this.closeModal('customerModal');
      });
    });

    // Add product button
    document.getElementById('addProductBtn').addEventListener('click', () => {
      this.openProductModal();
    });

    // Add customer button
    document.getElementById('addCustomerBtn').addEventListener('click', () => {
      this.openCustomerModal();
    });

    // Product form submission
    document.getElementById('productForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveProduct();
    });

    // Customer form submission
    document.getElementById('customerForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveCustomer();
    });

    // Sale form submission
    document.getElementById('saleForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.recordSale();
    });

    // Close modals when clicking outside
    window.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal')) {
        this.closeModal('productModal');
        this.closeModal('customerModal');
      }
    });
  }

  setupConnectionListener() {
    const updateConnectionStatus = () => {
      const statusEl = document.getElementById('connectionStatus');
      const indicator = statusEl.querySelector('.status-indicator');
      const text = statusEl.querySelector('.status-text');

      if (navigator.onLine) {
        indicator.className = 'status-indicator online';
        text.textContent = 'Online';
      } else {
        indicator.className = 'status-indicator offline';
        text.textContent = 'Offline';
      }
    };

    window.addEventListener('online', updateConnectionStatus);
    window.addEventListener('offline', updateConnectionStatus);
    updateConnectionStatus();
  }

  navigateTo(page) {
    // Update navigation
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.page === page);
    });

    // Update page visibility
    document.querySelectorAll('.page').forEach(p => {
      p.classList.remove('active');
    });
    document.getElementById(`${page}-page`).classList.add('active');

    this.currentPage = page;

    // Load page-specific data
    switch (page) {
      case 'dashboard':
        this.loadDashboard();
        break;
      case 'inventory':
        this.loadInventory();
        break;
      case 'sales':
        this.loadSalesPage();
        break;
      case 'customers':
        this.loadCustomers();
        break;
      case 'credits':
        this.loadCredits();
        break;
    }
  }

  async loadDashboard() {
    try {
      // Get today's sales
      const sales = await this.dbManager.getAllSales();
      const today = new Date().toDateString();
      const todaySales = sales.filter(s => new Date(s.createdAt).toDateString() === today);
      const todayTotal = todaySales.reduce((sum, sale) => sum + sale.amount, 0);

      // Get products count
      const products = await this.dbManager.getAllProducts();
      const totalItems = products.reduce((sum, p) => sum + p.quantity, 0);

      // Check low stock
      const lowStockItems = await this.dbManager.checkLowStock();

      // Get outstanding credits
      const customers = await this.dbManager.getAllCustomers();
      let totalCredits = 0;
      for (const customer of customers) {
        const credits = await this.dbManager.getCustomerCredits(customer.id);
        totalCredits += credits.totalCredit;
      }

      // Update UI
      document.getElementById('todaySales').textContent = `UGX ${todayTotal.toLocaleString()}`;
      document.getElementById('itemsInStock').textContent = totalItems.toLocaleString();
      document.getElementById('lowStockAlerts').textContent = lowStockItems.length;
      document.getElementById('outstandingCredits').textContent = `UGX ${totalCredits.toLocaleString()}`;

      // Show recent alerts
      this.displayRecentAlerts(lowStockItems);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    }
  }

  displayRecentAlerts(lowStockItems) {
    const alertsList = document.querySelector('.alerts-list');
    if (lowStockItems.length === 0) {
      alertsList.innerHTML = '<p class="empty-state">No inventory alerts at the moment.</p>';
      return;
    }

    alertsList.innerHTML = lowStockItems.slice(0, 5).map(item => `
      <div class="alert-item">
        <h4>${item.name}</h4>
        <p>Current Stock: ${item.quantity} | Reorder Level: ${item.reorderLevel}</p>
      </div>
    `).join('');
  }

  async loadInventory() {
    try {
      const products = await this.dbManager.getAllProducts();
      const productList = document.getElementById('productList');

      if (products.length === 0) {
        productList.innerHTML = '<p class="empty-state">No products yet. Click "+ Add Product" to get started.</p>';
        return;
      }

      productList.innerHTML = products.map(product => `
        <div class="product-card ${product.quantity <= product.reorderLevel ? 'low-stock' : ''}">
          <h4>${product.name}</h4>
          <p>Category: ${product.category}</p>
          <p>Price: UGX ${product.price.toLocaleString()}</p>
          <p>Stock: ${product.quantity} ${product.quantity <= product.reorderLevel ? '(Low Stock!)' : ''}</p>
          <p>Reorder Level: ${product.reorderLevel}</p>
          <div class="card-actions">
            <button class="btn-primary btn-small" onclick="app.editProduct(${product.id})">Edit</button>
            <button class="btn-danger btn-small" onclick="app.deleteProduct(${product.id})">Delete</button>
          </div>
        </div>
      `).join('');
    } catch (error) {
      console.error('Failed to load inventory:', error);
    }
  }

  async loadSalesPage() {
    try {
      // Load products into dropdown
      const products = await this.dbManager.getAllProducts();
      const productSelect = document.getElementById('productSelect');
      productSelect.innerHTML = '<option value="">Select Product</option>' +
        products.map(p => `<option value="${p.id}" data-price="${p.price}">${p.name} - UGX ${p.price.toLocaleString()}</option>`).join('');

      // Load customers into dropdown
      const customers = await this.dbManager.getAllCustomers();
      const customerSelect = document.getElementById('customerSelect');
      customerSelect.innerHTML = '<option value="">Walk-in Customer</option>' +
        customers.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

      // Load recent sales
      const sales = await this.dbManager.getAllSales();
      const recentSales = document.getElementById('recentSales');
      
      if (sales.length === 0) {
        recentSales.innerHTML = '<p class="empty-state">No sales recorded yet.</p>';
      } else {
        recentSales.innerHTML = sales.slice(-10).reverse().map(sale => `
          <div class="sale-item ${sale.paid ? 'paid' : 'unpaid'}">
            <p><strong>Date:</strong> ${new Date(sale.createdAt).toLocaleString()}</p>
            <p><strong>Amount:</strong> UGX ${sale.amount.toLocaleString()}</p>
            <p><strong>Status:</strong> ${sale.paid ? 'Paid' : 'Unpaid'}</p>
            ${!sale.paid && sale.customerId ? `<button class="reminder-btn" onclick="app.sendWhatsAppReminder(${sale.customerId}, ${sale.amount})">WhatsApp Reminder</button>
            <button class="reminder-btn sms" onclick="app.sendSMSReminder(${sale.customerId}, ${sale.amount})">SMS Reminder</button>` : ''}
          </div>
        `).join('');
      }
    } catch (error) {
      console.error('Failed to load sales page:', error);
    }
  }

  async loadCustomers() {
    try {
      const customers = await this.dbManager.getAllCustomers();
      const customerList = document.getElementById('customerList');

      if (customers.length === 0) {
        customerList.innerHTML = '<p class="empty-state">No customers yet. Click "+ Add Customer" to get started.</p>';
        return;
      }

      customerList.innerHTML = customers.map(customer => `
        <div class="customer-card">
          <h4>${customer.name}</h4>
          <p>Phone: ${customer.phone}</p>
          ${customer.email ? `<p>Email: ${customer.email}</p>` : ''}
          <div class="card-actions">
            <button class="btn-primary btn-small" onclick="app.editCustomer(${customer.id})">Edit</button>
            <button class="btn-primary btn-small" onclick="app.viewCustomerCredits(${customer.id})">View Credits</button>
          </div>
        </div>
      `).join('');
    } catch (error) {
      console.error('Failed to load customers:', error);
    }
  }

  async loadCredits() {
    try {
      const customers = await this.dbManager.getAllCustomers();
      const creditsList = document.getElementById('creditsList');
      let hasCredits = false;
      let html = '';

      for (const customer of customers) {
        const creditData = await this.dbManager.getCustomerCredits(customer.id);
        if (creditData.totalCredit > 0) {
          hasCredits = true;
          
          // Generate Mobile Money payment link
          const paymentLink = this.generateMobileMoneyLink(customer.phone, creditData.totalCredit);
          
          html += `
            <div class="credit-card">
              <h4>${customer.name}</h4>
              <p>Phone: ${customer.phone}</p>
              <p><strong>Outstanding: UGX ${creditData.totalCredit.toLocaleString()}</strong></p>
              <p>Transactions: ${creditData.transactions.length}</p>
              <a href="${paymentLink}" target="_blank" class="payment-link-btn">Pay with Mobile Money</a>
              <div class="card-actions" style="margin-top: 1rem;">
                <button class="reminder-btn" onclick="app.sendWhatsAppReminder(${customer.id}, ${creditData.totalCredit})">WhatsApp Reminder</button>
                <button class="reminder-btn sms" onclick="app.sendSMSReminder(${customer.id}, ${creditData.totalCredit})">SMS Reminder</button>
              </div>
            </div>
          `;
        }
      }

      if (!hasCredits) {
        creditsList.innerHTML = '<p class="empty-state">No outstanding credits at the moment.</p>';
      } else {
        creditsList.innerHTML = html;
      }
    } catch (error) {
      console.error('Failed to load credits:', error);
    }
  }

  generateMobileMoneyLink(phone, amount) {
    // Generate MTN Mobile Money or Airtel Money payment link
    // This is a simplified example - in production, you'd integrate with the actual payment gateway
    const encodedPhone = encodeURIComponent(phone);
    const encodedAmount = encodeURIComponent(amount);
    
    // For Uganda, common formats are:
    // MTN: https://momopay.mtn.co.ug/?phone={phone}&amount={amount}
    // Airtel: https://www.airtel.africa/magicpin/?phone={phone}&amount={amount}
    // Using a generic format that can be customized
    return `https://pay.mobilemoney.ug/?phone=${encodedPhone}&amount=${encodedAmount}`;
  }

  sendWhatsAppReminder(customerId, amount) {
    this.dbManager.getCustomerById(customerId).then(customer => {
      if (!customer) {
        alert('Customer not found');
        return;
      }

      const message = encodeURIComponent(
        `Hello ${customer.name},\n\nThis is a friendly reminder from Ebanja Ledger that you have an outstanding balance of UGX ${amount.toLocaleString()}.\n\nPlease make payment using Mobile Money.\n\nThank you for your business!`
      );

      // Remove leading '+' and country code for WhatsApp
      const phone = customer.phone.replace(/^\+?256/, '256').replace(/^\+/, '');
      const whatsappUrl = `https://wa.me/${phone}?text=${message}`;
      
      window.open(whatsappUrl, '_blank');
    });
  }

  sendSMSReminder(customerId, amount) {
    this.dbManager.getCustomerById(customerId).then(customer => {
      if (!customer) {
        alert('Customer not found');
        return;
      }

      const message = encodeURIComponent(
        `Ebanja Ledger: Hello ${customer.name}, you have an outstanding balance of UGX ${amount.toLocaleString()}. Please pay via Mobile Money. Thank you!`
      );

      const phone = customer.phone.replace(/^\+/, '');
      const smsUrl = `sms:${phone}?body=${message}`;
      
      window.location.href = smsUrl;
    });
  }

  openProductModal(productId = null) {
    const modal = document.getElementById('productModal');
    const form = document.getElementById('productForm');
    
    form.reset();
    document.getElementById('productId').value = '';

    if (productId) {
      this.dbManager.getAllProducts().then(products => {
        const product = products.find(p => p.id === productId);
        if (product) {
          document.getElementById('productId').value = product.id;
          document.getElementById('productName').value = product.name;
          document.getElementById('productCategory').value = product.category;
          document.getElementById('productPrice').value = product.price;
          document.getElementById('productQuantity').value = product.quantity;
          document.getElementById('reorderLevel').value = product.reorderLevel;
        }
        modal.classList.add('active');
      });
    } else {
      modal.classList.add('active');
    }
  }

  openCustomerModal(customerId = null) {
    const modal = document.getElementById('customerModal');
    const form = document.getElementById('customerForm');
    
    form.reset();
    document.getElementById('customerId').value = '';

    if (customerId) {
      this.dbManager.getCustomerById(customerId).then(customer => {
        if (customer) {
          document.getElementById('customerId').value = customer.id;
          document.getElementById('customerName').value = customer.name;
          document.getElementById('customerPhone').value = customer.phone;
          document.getElementById('customerEmail').value = customer.email || '';
        }
        modal.classList.add('active');
      });
    } else {
      modal.classList.add('active');
    }
  }

  closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
  }

  async saveProduct() {
    try {
      const productId = document.getElementById('productId').value;
      const product = {
        name: document.getElementById('productName').value,
        category: document.getElementById('productCategory').value,
        price: parseFloat(document.getElementById('productPrice').value),
        quantity: parseInt(document.getElementById('productQuantity').value),
        reorderLevel: parseInt(document.getElementById('reorderLevel').value)
      };

      if (productId) {
        product.id = parseInt(productId);
        await this.dbManager.updateProduct(product);
      } else {
        await this.dbManager.addProduct(product);
      }

      this.closeModal('productModal');
      this.loadInventory();
      alert('Product saved successfully!');
    } catch (error) {
      console.error('Failed to save product:', error);
      alert('Failed to save product. Please try again.');
    }
  }

  async saveCustomer() {
    try {
      const customerId = document.getElementById('customerId').value;
      const customer = {
        name: document.getElementById('customerName').value,
        phone: document.getElementById('customerPhone').value,
        email: document.getElementById('customerEmail').value || null
      };

      if (customerId) {
        customer.id = parseInt(customerId);
        await this.dbManager.updateCustomer(customer);
      } else {
        await this.dbManager.addCustomer(customer);
      }

      this.closeModal('customerModal');
      this.loadCustomers();
      alert('Customer saved successfully!');
    } catch (error) {
      console.error('Failed to save customer:', error);
      alert('Failed to save customer. Please try again.');
    }
  }

  async recordSale() {
    try {
      const productId = document.getElementById('productSelect').value;
      const quantity = parseInt(document.getElementById('quantity').value);
      const amount = parseFloat(document.getElementById('amount').value);
      const customerId = document.getElementById('customerSelect').value || null;
      const paid = document.getElementById('paidCheckbox').checked;

      if (!productId) {
        alert('Please select a product');
        return;
      }

      // Get product and update stock
      const products = await this.dbManager.getAllProducts();
      const product = products.find(p => p.id === parseInt(productId));

      if (product.quantity < quantity) {
        alert('Insufficient stock!');
        return;
      }

      // Update product quantity
      product.quantity -= quantity;
      await this.dbManager.updateProduct(product);

      // Record sale
      const sale = {
        productId: parseInt(productId),
        productName: product.name,
        quantity,
        amount,
        customerId: customerId ? parseInt(customerId) : null,
        paid
      };

      await this.dbManager.addSale(sale);

      // Reset form
      document.getElementById('saleForm').reset();
      document.getElementById('paidCheckbox').checked = true;

      alert('Sale recorded successfully!');
      this.loadSalesPage();
      
      // Check for low stock alerts
      await this.dbManager.checkLowStock();
    } catch (error) {
      console.error('Failed to record sale:', error);
      alert('Failed to record sale. Please try again.');
    }
  }

  editProduct(productId) {
    this.openProductModal(productId);
  }

  async deleteProduct(productId) {
    if (confirm('Are you sure you want to delete this product?')) {
      try {
        await this.dbManager.deleteProduct(productId);
        this.loadInventory();
        alert('Product deleted successfully!');
      } catch (error) {
        console.error('Failed to delete product:', error);
        alert('Failed to delete product. Please try again.');
      }
    }
  }

  editCustomer(customerId) {
    this.openCustomerModal(customerId);
  }

  viewCustomerCredits(customerId) {
    this.navigateTo('credits');
    // The credits page will show all customers with outstanding credits
  }

  startLowStockChecker() {
    // Check for low stock every 5 minutes
    setInterval(async () => {
      try {
        const lowStockItems = await this.dbManager.checkLowStock();
        if (lowStockItems.length > 0) {
          console.log('Low stock alert:', lowStockItems);
          // Could trigger a notification here
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Ebanja Ledger: Low Stock Alert', {
              body: `${lowStockItems.length} item(s) are below reorder level`,
              icon: '/icons/icon-192x192.png'
            });
          }
        }
      } catch (error) {
        console.error('Low stock check failed:', error);
      }
    }, 5 * 60 * 1000); // 5 minutes
  }
}

// Initialize app when DOM is loaded
let app;
document.addEventListener('DOMContentLoaded', () => {
  app = new EbanjaApp();
});

// Request notification permission
if ('Notification' in window && Notification.permission === 'default') {
  Notification.requestPermission();
}
