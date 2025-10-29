import { Router } from 'express';
import { TelegramBotService } from '../services/TelegramBotService';
import { PaymentService } from '../services/PaymentService';

const router = Router();

// Middleware to inject services
router.use((req, res, next) => {
  req.telegramBotService = req.app.locals.telegramBotService;
  req.paymentService = req.app.locals.paymentService;
  next();
});

// Telegram webhook for main bot
router.post('/telegram/main', async (req, res) => {
  try {
    const update = req.body;
    
    // Process the update through the main bot
    if (req.telegramBotService.mainBot) {
      await req.telegramBotService.mainBot.processUpdate(update);
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error processing main bot webhook:', error);
    res.status(500).json({ success: false, error: 'Webhook processing failed' });
  }
});

// Telegram webhook for access bot
router.post('/telegram/access', async (req, res) => {
  try {
    const update = req.body;
    
    // Process the update through the access bot
    if (req.telegramBotService.accessBot) {
      await req.telegramBotService.accessBot.processUpdate(update);
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error processing access bot webhook:', error);
    res.status(500).json({ success: false, error: 'Webhook processing failed' });
  }
});

// Payment confirmation webhook
router.post('/payment/confirm', async (req, res) => {
  try {
    const { paymentId, txHash, chain } = req.body;
    
    if (!paymentId || !txHash || !chain) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }

    const success = await req.paymentService.processPaymentConfirmation(paymentId, txHash);
    
    res.json({
      success,
      message: success ? 'Payment confirmed' : 'Payment verification failed'
    });
  } catch (error) {
    console.error('Error processing payment confirmation:', error);
    res.status(500).json({ success: false, error: 'Payment confirmation failed' });
  }
});

// Solana payment webhook
router.post('/solana/payment', async (req, res) => {
  try {
    const { signature, amount, memo } = req.body;
    
    if (!signature || !amount || !memo) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }

    // Extract payment ID from memo
    const paymentIdMatch = memo.match(/QUANTORA_(\d+)_(\w+)/);
    if (!paymentIdMatch) {
      return res.status(400).json({
        success: false,
        error: 'Invalid memo format'
      });
    }

    const telegramId = paymentIdMatch[1];
    const paymentId = `payment_${paymentIdMatch[2]}`;

    const success = await req.paymentService.processPaymentConfirmation(paymentId, signature);
    
    res.json({
      success,
      message: success ? 'Solana payment confirmed' : 'Payment verification failed'
    });
  } catch (error) {
    console.error('Error processing Solana payment:', error);
    res.status(500).json({ success: false, error: 'Solana payment processing failed' });
  }
});

// Ethereum payment webhook
router.post('/ethereum/payment', async (req, res) => {
  try {
    const { txHash, amount, from, to } = req.body;
    
    if (!txHash || !amount || !from || !to) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }

    // Verify the transaction is to our wallet
    if (to.toLowerCase() !== process.env.ETHEREUM_WALLET_ADDRESS?.toLowerCase()) {
      return res.status(400).json({
        success: false,
        error: 'Invalid recipient address'
      });
    }

    // Find pending payment by amount and approximate time
    // This is a simplified approach - in production you'd want better matching
    const allUsers = await req.paymentService.databaseService.getAllUsers();
    let matchingPayment = null;

    for (const user of allUsers) {
      const payments = await req.paymentService.databaseService.getUserPayments(user.telegramId);
      for (const payment of payments) {
        if (payment.status === 'pending' && 
            payment.chain === 'ethereum' && 
            Math.abs(payment.amount - parseFloat(amount)) < 0.01) {
          matchingPayment = payment;
          break;
        }
      }
      if (matchingPayment) break;
    }

    if (!matchingPayment) {
      return res.status(404).json({
        success: false,
        error: 'No matching payment found'
      });
    }

    const success = await req.paymentService.processPaymentConfirmation(matchingPayment.id, txHash);
    
    res.json({
      success,
      message: success ? 'Ethereum payment confirmed' : 'Payment verification failed'
    });
  } catch (error) {
    console.error('Error processing Ethereum payment:', error);
    res.status(500).json({ success: false, error: 'Ethereum payment processing failed' });
  }
});

// Health check for webhooks
router.get('/health', (req, res) => {
  res.json({
    success: true,
    timestamp: new Date().toISOString(),
    services: {
      telegramBotService: !!req.telegramBotService,
      paymentService: !!req.paymentService
    }
  });
});

export { router as webhookRoutes };

