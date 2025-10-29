import { Router } from 'express';
import { PaymentService } from '../services/PaymentService';
import { AffiliateService } from '../services/AffiliateService';

const router = Router();

// Middleware to inject services
router.use((req, res, next) => {
  req.paymentService = req.app.locals.paymentService;
  req.affiliateService = req.app.locals.affiliateService;
  next();
});

// Get available plans
router.get('/plans', async (req, res) => {
  try {
    const plans = req.paymentService.getPlans();
    
    res.json({
      success: true,
      plans: plans.map(plan => ({
        id: plan.id,
        name: plan.name,
        price: plan.price,
        duration: plan.duration,
        affiliateCommission: plan.affiliateCommission
      }))
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get plans'
    });
  }
});

// Create payment request
router.post('/request', async (req, res) => {
  try {
    const { telegramId, plan, chain, memo } = req.body;
    
    if (!telegramId || !plan || !chain) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }

    const paymentRequest = await req.paymentService.createPaymentRequest({
      telegramId,
      plan,
      chain,
      amount: 0, // Will be set by the plan
      memo
    });

    res.json({
      success: true,
      payment: paymentRequest
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to create payment request'
    });
  }
});

// Verify payment
router.post('/verify', async (req, res) => {
  try {
    const { paymentId, txHash } = req.body;
    
    if (!paymentId || !txHash) {
      return res.status(400).json({
        success: false,
        error: 'Payment ID and transaction hash are required'
      });
    }

    const success = await req.paymentService.processPaymentConfirmation(paymentId, txHash);
    
    if (success) {
      // Process affiliate commission if applicable
      const payment = await req.paymentService.databaseService.getPayment(paymentId);
      if (payment) {
        await req.affiliateService.processCommission(
          payment.telegramId,
          payment.plan,
          payment.amount
        );
      }
    }

    res.json({
      success,
      message: success ? 'Payment verified successfully' : 'Payment verification failed'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to verify payment'
    });
  }
});

// Get payment status
router.get('/status/:paymentId', async (req, res) => {
  try {
    const { paymentId } = req.params;
    const payment = await req.paymentService.databaseService.getPayment(paymentId);
    
    if (!payment) {
      return res.status(404).json({
        success: false,
        error: 'Payment not found'
      });
    }

    res.json({
      success: true,
      payment: {
        id: payment.id,
        status: payment.status,
        amount: payment.amount,
        plan: payment.plan,
        chain: payment.chain,
        txHash: payment.txHash,
        createdAt: payment.createdAt,
        expiresAt: payment.expiresAt
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get payment status'
    });
  }
});

// Get user payments
router.get('/user/:telegramId', async (req, res) => {
  try {
    const { telegramId } = req.params;
    const payments = await req.paymentService.databaseService.getUserPayments(telegramId);
    
    res.json({
      success: true,
      payments: payments.map(payment => ({
        id: payment.id,
        status: payment.status,
        amount: payment.amount,
        plan: payment.plan,
        chain: payment.chain,
        txHash: payment.txHash,
        createdAt: payment.createdAt
      }))
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get user payments'
    });
  }
});

// Generate QR code for payment
router.post('/qr', async (req, res) => {
  try {
    const { address, amount, memo, chain } = req.body;
    
    if (!address || !amount || !chain) {
      return res.status(400).json({
        success: false,
        error: 'Address, amount, and chain are required'
      });
    }

    const qrCode = await req.paymentService.generateQRCode(address, amount, memo, chain);
    
    res.json({
      success: true,
      qrCode
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to generate QR code'
    });
  }
});

export { router as paymentRoutes };

