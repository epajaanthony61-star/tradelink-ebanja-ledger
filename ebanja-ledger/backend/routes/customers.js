const express = require('express');
const router = express.Router();
const Customer = require('../models/Customer');
const Sale = require('../models/Sale');

// @route   GET /api/customers
// @desc    Get all customers for a shop
// @access  Public
router.get('/', async (req, res) => {
  try {
    const { shopId } = req.query;
    
    if (!shopId) {
      return res.status(400).json({ message: 'Shop ID is required' });
    }

    const customers = await Customer.find({ shopId }).sort({ name: 1 });
    res.json(customers);
  } catch (error) {
    console.error('Error fetching customers:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/customers/:id/credits
// @desc    Get customer's outstanding credits
// @access  Public
router.get('/:id/credits', async (req, res) => {
  try {
    const { id } = req.params;

    const customer = await Customer.findById(id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const unpaidSales = await Sale.find({
      customerId: id,
      paid: false
    }).sort({ createdAt: -1 });

    const totalCredit = unpaidSales.reduce((sum, sale) => sum + sale.amount, 0);

    res.json({
      customer,
      totalCredit,
      transactions: unpaidSales
    });
  } catch (error) {
    console.error('Error fetching customer credits:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/customers
// @desc    Create a new customer
// @access  Public
router.post('/', async (req, res) => {
  try {
    const { shopId, name, phone, email, address, notes } = req.body;

    if (!shopId || !name || !phone) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const customer = new Customer({
      shopId,
      name,
      phone,
      email,
      address,
      notes
    });

    const savedCustomer = await customer.save();
    res.status(201).json(savedCustomer);
  } catch (error) {
    console.error('Error creating customer:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/customers/:id
// @desc    Update a customer
// @access  Public
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const customer = await Customer.findByIdAndUpdate(
      id,
      updates,
      { new: true, runValidators: true }
    );

    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    res.json(customer);
  } catch (error) {
    console.error('Error updating customer:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/customers/:id
// @desc    Delete a customer
// @access  Public
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const customer = await Customer.findByIdAndDelete(id);

    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    res.json({ message: 'Customer deleted successfully' });
  } catch (error) {
    console.error('Error deleting customer:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
