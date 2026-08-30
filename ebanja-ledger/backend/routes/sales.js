const express = require('express');
const router = express.Router();
const Sale = require('../models/Sale');
const Product = require('../models/Product');

// @route   GET /api/sales
// @desc    Get all sales for a shop
// @access  Public
router.get('/', async (req, res) => {
  try {
    const { shopId, startDate, endDate } = req.query;
    
    if (!shopId) {
      return res.status(400).json({ message: 'Shop ID is required' });
    }

    const query = { shopId };
    
    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const sales = await Sale.find(query)
      .sort({ createdAt: -1 })
      .limit(100);
    
    res.json(sales);
  } catch (error) {
    console.error('Error fetching sales:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/sales/today
// @desc    Get today's sales summary
// @access  Public
router.get('/today', async (req, res) => {
  try {
    const { shopId } = req.query;
    
    if (!shopId) {
      return res.status(400).json({ message: 'Shop ID is required' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sales = await Sale.find({
      shopId,
      createdAt: { $gte: today }
    });

    const totalSales = sales.reduce((sum, sale) => sum + sale.amount, 0);
    const totalTransactions = sales.length;
    const paidSales = sales.filter(s => s.paid).reduce((sum, sale) => sum + sale.amount, 0);
    const creditSales = sales.filter(s => !s.paid).reduce((sum, sale) => sum + sale.amount, 0);

    res.json({
      totalSales,
      totalTransactions,
      paidSales,
      creditSales,
      sales
    });
  } catch (error) {
    console.error('Error fetching today\'s sales:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/sales
// @desc    Record a new sale
// @access  Public
router.post('/', async (req, res) => {
  try {
    const { 
      shopId, 
      productId, 
      productName, 
      quantity, 
      amount, 
      customerId, 
      customerName, 
      paid, 
      paymentMethod,
      notes 
    } = req.body;

    if (!shopId || !productId || !quantity || !amount) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // Update product quantity
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (product.quantity < quantity) {
      return res.status(400).json({ message: 'Insufficient stock' });
    }

    product.quantity -= quantity;
    await product.save();

    // Create sale record
    const sale = new Sale({
      shopId,
      productId,
      productName,
      quantity,
      amount,
      customerId: customerId || null,
      customerName: customerName || 'Walk-in Customer',
      paid: paid !== undefined ? paid : true,
      paymentMethod: paymentMethod || 'cash',
      notes
    });

    const savedSale = await sale.save();
    res.status(201).json(savedSale);
  } catch (error) {
    console.error('Error recording sale:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/sales/bulk
// @desc    Bulk sync sales from offline PWA
// @access  Public
router.post('/bulk', async (req, res) => {
  try {
    const { sales } = req.body;

    if (!Array.isArray(sales)) {
      return res.status(400).json({ message: 'Sales must be an array' });
    }

    const savedSales = [];

    for (const saleData of sales) {
      try {
        const { 
          shopId, 
          productId, 
          productName, 
          quantity, 
          amount, 
          customerId, 
          customerName, 
          paid, 
          paymentMethod 
        } = saleData;

        if (!shopId || !productId || !quantity || !amount) {
          continue; // Skip invalid sales
        }

        // Update product quantity
        const product = await Product.findById(productId);
        if (!product || product.quantity < quantity) {
          continue; // Skip if product not found or insufficient stock
        }

        product.quantity -= quantity;
        await product.save();

        // Create sale record
        const sale = new Sale({
          shopId,
          productId,
          productName,
          quantity,
          amount,
          customerId: customerId || null,
          customerName: customerName || 'Walk-in Customer',
          paid: paid !== undefined ? paid : true,
          paymentMethod: paymentMethod || 'cash'
        });

        const savedSale = await sale.save();
        savedSales.push(savedSale);
      } catch (error) {
        console.error('Error processing individual sale:', error);
        // Continue with next sale
      }
    }

    res.json({ 
      message: `Successfully synced ${savedSales.length} sales`,
      sales: savedSales 
    });
  } catch (error) {
    console.error('Error bulk syncing sales:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/sales/:id/payment
// @desc    Update payment status for a sale
// @access  Public
router.put('/:id/payment', async (req, res) => {
  try {
    const { id } = req.params;
    const { paid, paymentMethod } = req.body;

    const sale = await Sale.findByIdAndUpdate(
      id,
      { paid, paymentMethod },
      { new: true, runValidators: true }
    );

    if (!sale) {
      return res.status(404).json({ message: 'Sale not found' });
    }

    res.json(sale);
  } catch (error) {
    console.error('Error updating payment status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
