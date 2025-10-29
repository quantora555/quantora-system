import { Router } from 'express';
import { AffiliateService } from '../services/AffiliateService';

const router = Router();

// Middleware to inject services
router.use((req, res, next) => {
  req.affiliateService = req.app.locals.affiliateService;
  next();
});

// Get affiliate info
router.get('/:refCode', async (req, res) => {
  try {
    const { refCode } = req.params;
    const affiliate = await req.affiliateService.getAffiliate(refCode);
    
    if (!affiliate) {
      return res.status(404).json({
        success: false,
        error: 'Affiliate not found'
      });
    }

    const stats = await req.affiliateService.getAffiliateStats(refCode);
    
    res.json({
      success: true,
      affiliate: {
        refCode: affiliate.refCode,
        totalReferrals: affiliate.totalReferrals,
        earnings: affiliate.earnings,
        createdAt: affiliate.createdAt
      },
      stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get affiliate info'
    });
  }
});

// Get affiliate by Telegram ID
router.get('/user/:telegramId', async (req, res) => {
  try {
    const { telegramId } = req.params;
    const affiliate = await req.affiliateService.getAffiliateByTelegramId(telegramId);
    
    if (!affiliate) {
      return res.status(404).json({
        success: false,
        error: 'Affiliate not found'
      });
    }

    const stats = await req.affiliateService.getAffiliateStats(affiliate.refCode);
    
    res.json({
      success: true,
      affiliate: {
        refCode: affiliate.refCode,
        totalReferrals: affiliate.totalReferrals,
        earnings: affiliate.earnings,
        createdAt: affiliate.createdAt
      },
      stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get affiliate info'
    });
  }
});

// Create affiliate
router.post('/create', async (req, res) => {
  try {
    const { telegramId, refCode } = req.body;
    
    if (!telegramId) {
      return res.status(400).json({
        success: false,
        error: 'Telegram ID is required'
      });
    }

    const existingAffiliate = await req.affiliateService.getAffiliateByTelegramId(telegramId);
    if (existingAffiliate) {
      return res.json({
        success: true,
        affiliate: existingAffiliate,
        message: 'Affiliate already exists'
      });
    }

    const generatedRefCode = refCode || `REF${telegramId.slice(-6)}`;
    const affiliate = await req.affiliateService.createAffiliate(telegramId, generatedRefCode);
    
    res.json({
      success: true,
      affiliate
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to create affiliate'
    });
  }
});

// Request payout
router.post('/payout', async (req, res) => {
  try {
    const { telegramId, amount, walletAddress, chain } = req.body;
    
    if (!telegramId || !amount || !walletAddress || !chain) {
      return res.status(400).json({
        success: false,
        error: 'All fields are required'
      });
    }

    if (amount <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Amount must be greater than 0'
      });
    }

    const success = await req.affiliateService.requestPayout(telegramId, amount, walletAddress, chain);
    
    if (!success) {
      return res.status(400).json({
        success: false,
        error: 'Insufficient earnings or invalid request'
      });
    }

    res.json({
      success: true,
      message: 'Payout request submitted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to request payout'
    });
  }
});

// Get payout requests (admin)
router.get('/admin/payouts', async (req, res) => {
  try {
    const payouts = await req.affiliateService.getPayoutRequests();
    
    res.json({
      success: true,
      payouts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get payout requests'
    });
  }
});

// Process payout (admin)
router.post('/admin/payout/:payoutId', async (req, res) => {
  try {
    const { payoutId } = req.params;
    const { txHash } = req.body;
    
    if (!txHash) {
      return res.status(400).json({
        success: false,
        error: 'Transaction hash is required'
      });
    }

    const success = await req.affiliateService.processPayout(payoutId, txHash);
    
    if (!success) {
      return res.status(404).json({
        success: false,
        error: 'Payout request not found'
      });
    }

    res.json({
      success: true,
      message: 'Payout processed successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to process payout'
    });
  }
});

// Get affiliate stats
router.get('/stats/:refCode', async (req, res) => {
  try {
    const { refCode } = req.params;
    const stats = await req.affiliateService.getAffiliateStats(refCode);
    
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get affiliate stats'
    });
  }
});

export { router as affiliateRoutes };

