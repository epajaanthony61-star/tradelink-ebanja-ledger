# Ebanja Ledger

**Mobile Inventory Management and Automated Credit Tracking for Ugandan MSMEs**

Ebanja Ledger is a Progressive Web App (PWA) designed to help micro and small enterprises (MSMEs) in Uganda manage their inventory, track sales, and automate payment reminders via WhatsApp and SMS with integrated Mobile Money payment links.

## Features

### 📱 Offline-First PWA
- Works without internet connection using IndexedDB
- Automatic background sync when connection is restored
- Service Worker for caching and offline functionality

### 📦 Inventory Management
- Add, edit, and delete products
- Track stock levels in real-time
- Automatic low-stock alerts when items fall below reorder level
- Categorize products for easy organization

### 💰 Sales Tracking
- Record daily sales quickly
- Support for both cash and credit sales
- Link sales to customers for credit tracking
- View sales history and analytics

### 👥 Customer Management
- Maintain customer database
- Track individual customer purchase history
- Monitor outstanding credits per customer

### 📋 Credit Tracking & Payment Reminders
- Automatically track unpaid sales (credits)
- Send automated WhatsApp payment reminders
- Send SMS payment reminders via Twilio
- Generate Mobile Money payment links (MTN MoMo & Airtel Money)

### 📊 Dashboard Analytics
- Today's total sales
- Items in stock count
- Low stock alerts
- Outstanding credits summary

## Tech Stack

### Frontend (PWA)
- **HTML5/CSS3** - Responsive mobile-first design
- **Vanilla JavaScript** - No framework dependencies for lightweight performance
- **IndexedDB** - Client-side storage for offline data
- **Service Workers** - Background sync and caching
- **Web App Manifest** - Installable PWA

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB/Mongoose** - Database and ODM
- **Twilio** - SMS notifications
- **WhatsApp Business API** - WhatsApp messaging (optional)

## Project Structure

```
ebanja-ledger/
├── backend/
│   ├── config/
│   │   └── db.js                 # MongoDB connection
│   ├── models/
│   │   ├── Product.js            # Product schema
│   │   ├── Sale.js               # Sale schema
│   │   └── Customer.js           # Customer schema
│   ├── routes/
│   │   ├── products.js           # Product API routes
│   │   ├── sales.js              # Sales API routes
│   │   └── customers.js          # Customer API routes
│   ├── utils/
│   │   └── notificationService.js # WhatsApp/SMS service
│   ├── .env.example              # Environment variables template
│   ├── package.json
│   └── server.js                 # Main server file
│
├── frontend/
│   └── public/
│       ├── index.html            # Main HTML file
│       ├── manifest.json         # PWA manifest
│       ├── sw.js                 # Service Worker
│       ├── styles/
│       │   └── main.css          # Application styles
│       └── src/
│           ├── app.js            # Main application logic
│           └── db.js             # IndexedDB manager
│
└── README.md
```

## Installation & Setup

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or cloud instance like MongoDB Atlas)
- npm or yarn

### 1. Clone the Repository
```bash
git clone <repository-url>
cd ebanja-ledger
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file based on `.env.example`:
```bash
cp .env.example .env
```

Edit `.env` with your configuration:
```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/ebanja-ledger
TWILIO_ACCOUNT_SID=your-twilio-sid
TWILIO_AUTH_TOKEN=your-twilio-token
TWILIO_PHONE_NUMBER=+1234567890
```

Start the backend server:
```bash
npm start
# or for development with auto-reload
npm run dev
```

### 3. Frontend Setup

The frontend is a vanilla JavaScript PWA that can be served directly:

**Option 1: Serve with the backend**
The backend server automatically serves the frontend files. Access at `http://localhost:3000`

**Option 2: Use a local server for development**
```bash
cd frontend/public
npx http-server -p 8080
```

### 4. Install as PWA

Once the app is running:
1. Open in Chrome/Firefox on mobile or desktop
2. Look for the install prompt in the browser
3. Click "Install" to add to home screen
4. The app will work offline after first load

## API Endpoints

### Products
- `GET /api/products?shopId=xxx` - Get all products
- `GET /api/products/low-stock?shopId=xxx` - Get low stock items
- `POST /api/products` - Create product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product

### Sales
- `GET /api/sales?shopId=xxx` - Get all sales
- `GET /api/sales/today?shopId=xxx` - Get today's summary
- `POST /api/sales` - Record sale
- `POST /api/sales/bulk` - Bulk sync (for offline PWA)
- `PUT /api/sales/:id/payment` - Update payment status

### Customers
- `GET /api/customers?shopId=xxx` - Get all customers
- `GET /api/customers/:id/credits` - Get customer credits
- `POST /api/customers` - Create customer
- `PUT /api/customers/:id` - Update customer
- `DELETE /api/customers/:id` - Delete customer

## Mobile Money Integration

The app supports Uganda's major Mobile Money providers:

### MTN Mobile Money
Payment link format: `https://momopay.mtn.co.ug/?phone={phone}&amount={amount}`

### Airtel Money
Payment link format: `https://www.airtel.africa/magicpin/?phone={phone}&amount={amount}`

These links are automatically generated and included in payment reminders.

## Offline Functionality

The PWA uses several strategies for offline support:

1. **IndexedDB Storage**: All data is stored locally in the browser
2. **Service Worker Caching**: App shell and assets are cached
3. **Background Sync**: Pending sales are synced when connection returns
4. **Connection Detection**: UI shows online/offline status

## Usage Guide

### Recording a Sale
1. Navigate to "Sales" tab
2. Select product from dropdown
3. Enter quantity and amount
4. Choose customer (optional) for credit tracking
5. Mark as paid/unpaid
6. Click "Record Sale"

### Sending Payment Reminder
1. Go to "Credits" tab
2. Find customer with outstanding balance
3. Click "WhatsApp Reminder" or "SMS Reminder"
4. Message opens with pre-filled payment request
5. Customer can pay via included Mobile Money link

### Managing Inventory
1. Go to "Inventory" tab
2. Click "+ Add Product" to create new item
3. Set reorder level for automatic alerts
4. Edit or delete products as needed

## Customization

### Adding New Payment Providers
Edit `backend/utils/notificationService.js` and add provider-specific link formats in the `generateMobileMoneyLink()` method.

### Branding
- Update app name and colors in `frontend/public/manifest.json`
- Modify theme colors in `frontend/public/styles/main.css` CSS variables
- Add your logo icons in `frontend/public/icons/`

## Security Considerations

For production deployment:

1. **Authentication**: Add user authentication (JWT recommended)
2. **HTTPS**: Always use HTTPS in production
3. **Environment Variables**: Never commit `.env` files
4. **Input Validation**: Add validation middleware
5. **Rate Limiting**: Implement rate limiting on API endpoints
6. **CORS**: Restrict CORS origins to your domain

## Troubleshooting

### Service Worker Not Registering
- Ensure you're accessing via HTTPS or localhost
- Clear browser cache and reload
- Check browser console for errors

### Database Connection Failed
- Verify MongoDB is running
- Check MONGODB_URI in `.env`
- Ensure network access to database

### SMS/WhatsApp Not Sending
- Verify Twilio credentials in `.env`
- Check phone number format (include country code)
- Review Twilio account balance

## License

MIT License - See LICENSE file for details

## Support

For issues, questions, or contributions, please open an issue on GitHub.

---

**Built for Ugandan MSMEs with ❤️**
