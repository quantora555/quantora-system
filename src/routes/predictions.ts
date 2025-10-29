import { Router } from 'express';
import { PredictionService } from '../services/PredictionService';
import { DatabaseService } from '../services/DatabaseService';

const router = Router();

// Middleware to inject services
router.use((req, res, next) => {
  req.predictionService = req.app.locals.predictionService;
  req.databaseService = req.app.locals.databaseService;
  next();
});

// Analyze token
router.post('/analyze', async (req, res) => {
  try {
    const { contractAddress, chain = 'solana', telegramId } = req.body;
    
    if (!contractAddress) {
      return res.status(400).json({
        success: false,
        error: 'Contract address is required'
      });
    }

    // Check if user has active subscription
    if (telegramId) {
      const isActive = await req.databaseService.isSubscriptionActive(telegramId);
      if (!isActive) {
        return res.status(403).json({
          success: false,
          error: 'Active subscription required',
          code: 'SUBSCRIPTION_REQUIRED'
        });
      }
    }

    const result = await req.predictionService.analyzeToken(contractAddress, chain);
    
    res.json({
      success: true,
      analysis: result,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to analyze token'
    });
  }
});

// Get token data
router.get('/token/:address', async (req, res) => {
  try {
    const { address } = req.params;
    const { chain = 'solana' } = req.query;
    
    const tokenData = await req.predictionService.fetchTokenData(address, chain as string);
    
    res.json({
      success: true,
      token: tokenData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch token data'
    });
  }
});

// Batch analyze multiple tokens
router.post('/analyze/batch', async (req, res) => {
  try {
    const { tokens, telegramId } = req.body;
    
    if (!Array.isArray(tokens) || tokens.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Tokens array is required'
      });
    }

    if (tokens.length > 10) {
      return res.status(400).json({
        success: false,
        error: 'Maximum 10 tokens per batch request'
      });
    }

    // Check if user has active subscription
    if (telegramId) {
      const isActive = await req.databaseService.isSubscriptionActive(telegramId);
      if (!isActive) {
        return res.status(403).json({
          success: false,
          error: 'Active subscription required',
          code: 'SUBSCRIPTION_REQUIRED'
        });
      }
    }

    const results = await Promise.allSettled(
      tokens.map(async (token: { address: string; chain?: string }) => {
        try {
          const analysis = await req.predictionService.analyzeToken(
            token.address,
            token.chain || 'solana'
          );
          return {
            address: token.address,
            success: true,
            analysis
          };
        } catch (error) {
          return {
            address: token.address,
            success: false,
            error: error instanceof Error ? error.message : 'Analysis failed'
          };
        }
      })
    );

    res.json({
      success: true,
      results: results.map(result => 
        result.status === 'fulfilled' ? result.value : {
          success: false,
          error: 'Analysis failed'
        }
      ),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to process batch analysis'
    });
  }
});

// Get analysis history (if implemented)
router.get('/history/:telegramId', async (req, res) => {
  try {
    const { telegramId } = req.params;
    const { limit = 50, offset = 0 } = req.query;
    
    // This would require storing analysis history in the database
    // For now, return empty array
    res.json({
      success: true,
      history: [],
      pagination: {
        limit: parseInt(limit as string),
        offset: parseInt(offset as string),
        total: 0
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get analysis history'
    });
  }
});

// Get supported chains
router.get('/chains', async (req, res) => {
  res.json({
    success: true,
    chains: [
      {
        id: 'solana',
        name: 'Solana',
        symbol: 'SOL',
        explorer: 'https://solscan.io'
      },
      {
        id: 'ethereum',
        name: 'Ethereum',
        symbol: 'ETH',
        explorer: 'https://etherscan.io'
      },
      {
        id: 'bsc',
        name: 'Binance Smart Chain',
        symbol: 'BNB',
        explorer: 'https://bscscan.com'
      },
      {
        id: 'polygon',
        name: 'Polygon',
        symbol: 'MATIC',
        explorer: 'https://polygonscan.com'
      }
    ]
  });
});

export { router as predictionRoutes };

