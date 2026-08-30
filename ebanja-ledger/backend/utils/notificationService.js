const axios = require('axios');
const twilio = require('twilio');

class NotificationService {
  constructor() {
    // Initialize Twilio client if credentials are available
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      this.twilioClient = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );
    } else {
      console.log('Twilio credentials not configured. SMS notifications disabled.');
    }
  }

  /**
   * Send WhatsApp message to customer
   * @param {string} phone - Customer's phone number (with country code, e.g., +256701234567)
   * @param {string} message - Message content
   */
  async sendWhatsApp(phone, message) {
    try {
      // Format phone number for WhatsApp (remove '+' and ensure country code)
      const formattedPhone = phone.replace(/^\+/, '');
      
      // Using WhatsApp Business API or third-party service
      // This is a generic example - adjust based on your provider
      const whatsappUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
      
      console.log(`WhatsApp message prepared for ${phone}: ${message}`);
      
      // In production, you would integrate with WhatsApp Business API
      // Example with Meta's WhatsApp Cloud API:
      /*
      const response = await axios.post(
        `https://graph.facebook.com/v17.0/${process.env.WHATSAPP_PHONE_NUMBER}/messages`,
        {
          messaging_product: 'whatsapp',
          to: formattedPhone,
          type: 'text',
          text: { body: message }
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.WHATSAPP_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );
      return response.data;
      */
      
      return { success: true, url: whatsappUrl };
    } catch (error) {
      console.error('Error sending WhatsApp message:', error.message);
      throw error;
    }
  }

  /**
   * Send SMS to customer using Twilio
   * @param {string} phone - Customer's phone number
   * @param {string} message - Message content
   */
  async sendSMS(phone, message) {
    if (!this.twilioClient) {
      console.log('SMS not sent: Twilio not configured');
      return { success: false, message: 'SMS service not configured' };
    }

    try {
      const smsMessage = await this.twilioClient.messages.create({
        body: message,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: phone
      });

      console.log(`SMS sent to ${phone}: ${smsMessage.sid}`);
      return { success: true, sid: smsMessage.sid };
    } catch (error) {
      console.error('Error sending SMS:', error.message);
      throw error;
    }
  }

  /**
   * Send payment reminder via WhatsApp
   * @param {Object} customer - Customer object with name and phone
   * @param {number} amount - Outstanding amount in UGX
   */
  async sendPaymentReminderWhatsApp(customer, amount) {
    const message = `Hello ${customer.name},\n\nThis is a friendly reminder from Ebanja Ledger that you have an outstanding balance of UGX ${amount.toLocaleString()}.\n\nPlease make payment using Mobile Money at your earliest convenience.\n\nThank you for your business!`;
    
    return await this.sendWhatsApp(customer.phone, message);
  }

  /**
   * Send payment reminder via SMS
   * @param {Object} customer - Customer object with name and phone
   * @param {number} amount - Outstanding amount in UGX
   */
  async sendPaymentReminderSMS(customer, amount) {
    const message = `Ebanja Ledger: Hello ${customer.name}, you have an outstanding balance of UGX ${amount.toLocaleString()}. Please pay via Mobile Money. Thank you!`;
    
    return await this.sendSMS(customer.phone, message);
  }

  /**
   * Generate Mobile Money payment link for Uganda
   * Supports MTN MoMo and Airtel Money
   * @param {string} phone - Customer's phone number
   * @param {number} amount - Amount to pay in UGX
   * @param {string} provider - 'mtn' or 'airtel'
   */
  generateMobileMoneyLink(phone, amount, provider = 'mtn') {
    const encodedPhone = encodeURIComponent(phone);
    const encodedAmount = encodeURIComponent(amount);
    
    // MTN Mobile Money Uganda payment link format
    if (provider === 'mtn') {
      return `https://momopay.mtn.co.ug/?phone=${encodedPhone}&amount=${encodedAmount}`;
    }
    
    // Airtel Money Uganda payment link format
    if (provider === 'airtel') {
      return `https://www.airtel.africa/magicpin/?phone=${encodedPhone}&amount=${encodedAmount}`;
    }
    
    // Generic fallback
    return `https://pay.mobilemoney.ug/?phone=${encodedPhone}&amount=${encodedAmount}&provider=${provider}`;
  }

  /**
   * Send low stock alert to shop owner
   * @param {string} ownerPhone - Shop owner's phone number
   * @param {Array} lowStockItems - Array of products below reorder level
   */
  async sendLowStockAlert(ownerPhone, lowStockItems) {
    const itemCount = lowStockItems.length;
    const itemsList = lowStockItems.slice(0, 5).map(item => 
      `- ${item.name}: ${item.quantity} left`
    ).join('\n');

    const message = `🚨 LOW STOCK ALERT 🚨\n\n${itemCount} item(s) are below reorder level:\n\n${itemsList}\n\nPlease restock soon!`;

    return await this.sendWhatsApp(ownerPhone, message);
  }

  /**
   * Send daily sales summary to shop owner
   * @param {string} ownerPhone - Shop owner's phone number
   * @param {Object} summary - Daily sales summary
   */
  async sendDailySalesSummary(ownerPhone, summary) {
    const message = `📊 DAILY SALES SUMMARY 📊\n\n` +
      `Date: ${new Date().toLocaleDateString()}\n` +
      `Total Sales: UGX ${summary.totalSales.toLocaleString()}\n` +
      `Transactions: ${summary.totalTransactions}\n` +
      `Paid: UGX ${summary.paidSales.toLocaleString()}\n` +
      `Credit: UGX ${summary.creditSales.toLocaleString()}\n\n` +
      `Thank you for using Ebanja Ledger!`;

    return await this.sendWhatsApp(ownerPhone, message);
  }
}

module.exports = new NotificationService();
