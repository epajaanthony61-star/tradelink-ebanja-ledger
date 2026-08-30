const mongoose = require('mongoose');

const saleSchema = new mongoose.Schema({
  shopId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Shop',
    required: true
  },
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  productName: {
    type: String,
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    default: null
  },
  customerName: {
    type: String,
    default: 'Walk-in Customer'
  },
  paid: {
    type: Boolean,
    default: true
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'mobile-money', 'card', 'credit'],
    default: 'cash'
  },
  notes: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

// Indexes for efficient queries
saleSchema.index({ shopId: 1, createdAt: -1 });
saleSchema.index({ shopId: 1, customerId: 1, paid: 1 });
saleSchema.index({ shopId: 1, productId: 1 });

module.exports = mongoose.model('Sale', saleSchema);
