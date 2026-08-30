const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Product name is required'],
    trim: true
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    trim: true
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: 0
  },
  quantity: {
    type: Number,
    required: true,
    default: 0,
    min: 0
  },
  reorderLevel: {
    type: Number,
    required: true,
    default: 10,
    min: 0
  },
  shopId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Shop',
    required: true
  },
  description: {
    type: String,
    trim: true
  },
  imageUrl: {
    type: String
  }
}, {
  timestamps: true
});

// Index for efficient queries
productSchema.index({ shopId: 1, category: 1 });
productSchema.index({ shopId: 1, quantity: 1 });

module.exports = mongoose.model('Product', productSchema);
