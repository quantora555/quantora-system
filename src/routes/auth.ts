import { Router } from 'express';
import { DatabaseService } from '../services/DatabaseService';
import { TelegramBotService } from '../services/TelegramBotService';

const router = Router();

// Middleware to inject services
router.use((req, res, next) => {
  req.databaseService = req.app.locals.databaseService;
  req.telegramBotService = req.app.locals.telegramBotService;
  next();
});

// Check subscription status
router.get('/status/:telegramId', async (req, res) => {
  try {
    const { telegramId } = req.params;
    const isActive = await req.databaseService.isSubscriptionActive(telegramId);
    
    res.json({
      success: true,
      telegramId,
      isActive,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to check subscription status'
    });
  }
});

// Get user info
router.get('/user/:telegramId', async (req, res) => {
  try {
    const { telegramId } = req.params;
    const user = await req.databaseService.getUser(telegramId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const isActive = await req.databaseService.isSubscriptionActive(telegramId);
    
    res.json({
      success: true,
      user: {
        ...user,
        isActive
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get user info'
    });
  }
});

// Create user
router.post('/user', async (req, res) => {
  try {
    const { telegramId, username, plan = 'weekly' } = req.body;
    
    if (!telegramId) {
      return res.status(400).json({
        success: false,
        error: 'Telegram ID is required'
      });
    }

    const existingUser = await req.databaseService.getUser(telegramId);
    if (existingUser) {
      return res.json({
        success: true,
        user: existingUser,
        message: 'User already exists'
      });
    }

    const user = await req.databaseService.createUser({
      telegramId,
      username,
      plan,
      expirationDate: new Date().toISOString(),
      isActive: false
    });

    res.json({
      success: true,
      user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to create user'
    });
  }
});

// Update subscription
router.post('/subscription/:telegramId', async (req, res) => {
  try {
    const { telegramId } = req.params;
    const { plan, duration } = req.body;
    
    if (!plan || !duration) {
      return res.status(400).json({
        success: false,
        error: 'Plan and duration are required'
      });
    }

    const success = await req.databaseService.activateSubscription(telegramId, plan, duration);
    
    if (!success) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Subscription activated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to update subscription'
    });
  }
});

// Deactivate subscription
router.delete('/subscription/:telegramId', async (req, res) => {
  try {
    const { telegramId } = req.params;
    const success = await req.databaseService.deactivateSubscription(telegramId);
    
    if (!success) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Subscription deactivated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to deactivate subscription'
    });
  }
});

// Get all users (admin only)
router.get('/users', async (req, res) => {
  try {
    const users = await req.databaseService.getAllUsers();
    
    res.json({
      success: true,
      users,
      count: users.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get users'
    });
  }
});

export { router as authRoutes };

