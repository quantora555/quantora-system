import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { createClient } from '@vercel/kv';
import { DatabaseService } from './services/DatabaseService';
import { PaymentService } from './services/PaymentService';
import { PredictionService } from './services/PredictionService';
import { TelegramBotService } from './services/TelegramBotService';
import { AffiliateService } from './services/AffiliateService';
import { authRoutes } from './routes/auth';
import { paymentRoutes } from './routes/payments';
import { predictionRoutes } from './routes/predictions';
import { affiliateRoutes } from './routes/affiliates';
import { webhookRoutes } from './routes/webhooks';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize services
const kv = createClient({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

const databaseService = new DatabaseService(kv);
const paymentService = new PaymentService();
const predictionService = new PredictionService();
const telegramBotService = new TelegramBotService(databaseService);
const affiliateService = new AffiliateService(databaseService);

// Set up service dependencies
paymentService.setDatabaseService(databaseService);

// Store services in app locals for route access
app.locals.databaseService = databaseService;
app.locals.paymentService = paymentService;
app.locals.predictionService = predictionService;
app.locals.telegramBotService = telegramBotService;
app.locals.affiliateService = affiliateService;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/affiliates', affiliateRoutes);
app.use('/api/webhooks', webhookRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Quantora API server running on port ${PORT}`);
  
  // Initialize bots
  telegramBotService.initializeBots();
  
  // Start payment monitoring
  paymentService.startPaymentMonitoring();
});

export { app, databaseService, paymentService, predictionService, telegramBotService, affiliateService };
