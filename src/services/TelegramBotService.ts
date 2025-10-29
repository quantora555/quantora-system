import TelegramBot from 'node-telegram-bot-api';
import { DatabaseService } from './DatabaseService';
import { PaymentService } from './PaymentService';
import { PredictionService } from './PredictionService';
import { AffiliateService } from './AffiliateService';

export class TelegramBotService {
  private mainBot: TelegramBot | null = null;
  private accessBot: TelegramBot | null = null;
  private databaseService: DatabaseService;
  private paymentService: PaymentService;
  private predictionService: PredictionService;
  private affiliateService: AffiliateService;

  constructor(databaseService: DatabaseService) {
    this.databaseService = databaseService;
    this.paymentService = new PaymentService();
    this.predictionService = new PredictionService();
    this.affiliateService = new AffiliateService(databaseService);
    
    this.paymentService.setDatabaseService(databaseService);
  }

  initializeBots(): void {
    this.initializeMainBot();
    this.initializeAccessBot();
  }

  private initializeMainBot(): void {
    const token = process.env.TELEGRAM_MAIN_BOT_TOKEN;
    if (!token) {
      console.error('Main bot token not found in environment variables');
      return;
    }

    this.mainBot = new TelegramBot(token, { polling: true });

    // Start command
    this.mainBot.onText(/\/start/, async (msg) => {
      const chatId = msg.chat.id;
      const telegramId = msg.from?.id.toString();
      
      if (!telegramId) return;

      const isActive = await this.databaseService.isSubscriptionActive(telegramId);
      
      if (!isActive) {
        await this.mainBot.sendMessage(chatId, this.getNoAccessMessage());
        return;
      }

      await this.mainBot.sendMessage(chatId, this.getWelcomeMessage());
    });

    // Analyze command
    this.mainBot.onText(/\/analyze (.+)/, async (msg, match) => {
      const chatId = msg.chat.id;
      const telegramId = msg.from?.id.toString();
      const contractAddress = match?.[1];

      if (!telegramId || !contractAddress) {
        await this.mainBot.sendMessage(chatId, '❌ Please provide a valid contract address.\n\nUsage: /analyze <contract_address>');
        return;
      }

      const isActive = await this.databaseService.isSubscriptionActive(telegramId);
      if (!isActive) {
        await this.mainBot.sendMessage(chatId, this.getNoAccessMessage());
        return;
      }

      try {
        await this.mainBot.sendMessage(chatId, '🔍 Analyzing token... Please wait.');
        
        const result = await this.predictionService.analyzeToken(contractAddress);
        const response = this.formatAnalysisResult(result, contractAddress);
        
        await this.mainBot.sendMessage(chatId, response, { parse_mode: 'HTML' });
      } catch (error) {
        await this.mainBot.sendMessage(chatId, '❌ Error analyzing token. Please check the contract address and try again.');
      }
    });

    // Help command
    this.mainBot.onText(/\/help/, async (msg) => {
      const chatId = msg.chat.id;
      await this.mainBot.sendMessage(chatId, this.getHelpMessage());
    });

    // Status command
    this.mainBot.onText(/\/status/, async (msg) => {
      const chatId = msg.chat.id;
      const telegramId = msg.from?.id.toString();
      
      if (!telegramId) return;

      const user = await this.databaseService.getUser(telegramId);
      const isActive = await this.databaseService.isSubscriptionActive(telegramId);
      
      if (!user) {
        await this.mainBot.sendMessage(chatId, '❌ User not found. Please contact support.');
        return;
      }

      const statusMessage = this.formatStatusMessage(user, isActive);
      await this.mainBot.sendMessage(chatId, statusMessage, { parse_mode: 'HTML' });
    });

    console.log('🤖 Quantora AI Bot initialized');
  }

  private initializeAccessBot(): void {
    const token = process.env.TELEGRAM_ACCESS_BOT_TOKEN;
    if (!token) {
      console.error('Access bot token not found in environment variables');
      return;
    }

    this.accessBot = new TelegramBot(token, { polling: true });

    // Start command
    this.accessBot.onText(/\/start/, async (msg) => {
      const chatId = msg.chat.id;
      const telegramId = msg.from?.id.toString();
      const refCode = this.extractRefCode(msg.text || '');
      
      if (!telegramId) return;

      // Check if user exists
      let user = await this.databaseService.getUser(telegramId);
      
      if (!user) {
        // Create new user
        user = await this.databaseService.createUser({
          telegramId,
          username: msg.from?.username,
          plan: 'weekly',
          expirationDate: new Date().toISOString(),
          isActive: false,
        });

        // Handle referral if present
        if (refCode) {
          await this.affiliateService.processReferral(telegramId, refCode);
        }
      }

      await this.accessBot.sendMessage(chatId, this.getAccessWelcomeMessage(), {
        reply_markup: this.getPricingKeyboard(),
        parse_mode: 'HTML'
      });
    });

    // Pricing callback
    this.accessBot.on('callback_query', async (callbackQuery) => {
      const chatId = callbackQuery.message?.chat.id;
      const telegramId = callbackQuery.from.id.toString();
      const data = callbackQuery.data;

      if (!chatId || !data) return;

      if (data.startsWith('plan_')) {
        const plan = data.replace('plan_', '');
        await this.handlePlanSelection(chatId, telegramId, plan);
      } else if (data.startsWith('pay_')) {
        const [_, plan, chain] = data.split('_');
        await this.handlePaymentRequest(chatId, telegramId, plan, chain as 'solana' | 'ethereum');
      } else if (data === 'affiliate') {
        await this.handleAffiliateRequest(chatId, telegramId);
      } else if (data === 'status') {
        await this.handleStatusRequest(chatId, telegramId);
      }

      await this.accessBot.answerCallbackQuery(callbackQuery.id);
    });

    console.log('💰 Quantora Access Bot initialized');
  }

  private async handlePlanSelection(chatId: number, telegramId: string, plan: string): Promise<void> {
    const planData = this.paymentService.getPlan(plan);
    if (!planData) {
      await this.accessBot.sendMessage(chatId, '❌ Invalid plan selected.');
      return;
    }

    const message = `📋 <b>${planData.name} Plan</b>\n\n` +
      `💰 Price: $${planData.price}\n` +
      `⏰ Duration: ${this.formatDuration(planData.duration)}\n` +
      `🎯 Features: Unlimited token analysis\n\n` +
      `Choose your payment method:`;

    await this.accessBot.sendMessage(chatId, message, {
      reply_markup: this.getPaymentKeyboard(plan),
      parse_mode: 'HTML'
    });
  }

  private async handlePaymentRequest(chatId: number, telegramId: string, plan: string, chain: string): Promise<void> {
    try {
      const paymentRequest = await this.paymentService.createPaymentRequest({
        telegramId,
        plan,
        chain: chain as 'solana' | 'ethereum',
        amount: 0, // Will be set by the plan
      });

      const message = `💳 <b>Payment Instructions</b>\n\n` +
        `📋 Plan: ${plan.charAt(0).toUpperCase() + plan.slice(1)}\n` +
        `💰 Amount: $${paymentRequest.amount}\n` +
        `⛓️ Network: ${chain.charAt(0).toUpperCase() + chain.slice(1)}\n\n` +
        `📍 <b>Wallet Address:</b>\n<code>${paymentRequest.address}</code>\n\n` +
        `📝 <b>Memo/Reference:</b>\n<code>${paymentRequest.memo}</code>\n\n` +
        `⏰ Payment expires in 30 minutes\n\n` +
        `Send the exact amount to the address above with the memo/reference.`;

      await this.accessBot.sendPhoto(chatId, paymentRequest.qrCode, {
        caption: message,
        parse_mode: 'HTML'
      });

      // Start monitoring payment
      this.monitorPayment(paymentRequest.paymentId, chatId, telegramId);

    } catch (error) {
      await this.accessBot.sendMessage(chatId, '❌ Error creating payment request. Please try again.');
    }
  }

  private async monitorPayment(paymentId: string, chatId: number, telegramId: string): Promise<void> {
    const checkInterval = setInterval(async () => {
      const payment = await this.databaseService.getPayment(paymentId);
      
      if (!payment) {
        clearInterval(checkInterval);
        return;
      }

      if (payment.status === 'confirmed') {
        clearInterval(checkInterval);
        await this.accessBot.sendMessage(chatId, 
          '✅ <b>Payment Confirmed!</b>\n\n' +
          '🎉 Your subscription has been activated!\n' +
          '🚀 You can now use the Quantora AI bot for unlimited analysis.\n\n' +
          'Go to @QuantoraAI_bot to start analyzing tokens!',
          { parse_mode: 'HTML' }
        );
      } else if (payment.status === 'failed') {
        clearInterval(checkInterval);
        await this.accessBot.sendMessage(chatId, 
          '❌ <b>Payment Failed</b>\n\n' +
          'The payment could not be verified. Please try again or contact support.',
          { parse_mode: 'HTML' }
        );
      } else if (new Date() > new Date(payment.expiresAt)) {
        clearInterval(checkInterval);
        await this.accessBot.sendMessage(chatId, 
          '⏰ <b>Payment Expired</b>\n\n' +
          'The payment request has expired. Please create a new one.',
          { parse_mode: 'HTML' }
        );
      }
    }, 10000); // Check every 10 seconds
  }

  private async handleAffiliateRequest(chatId: number, telegramId: string): Promise<void> {
    const affiliate = await this.affiliateService.getAffiliateByTelegramId(telegramId);
    
    if (!affiliate) {
      // Create new affiliate
      const refCode = this.generateRefCode(telegramId);
      await this.affiliateService.createAffiliate(telegramId, refCode);
      
      const message = `🎯 <b>Affiliate Program</b>\n\n` +
        `Your referral code: <code>${refCode}</code>\n\n` +
        `📊 <b>Commission Rates:</b>\n` +
        `• Yearly Plan: 20% commission\n` +
        `• Lifetime Plan: 35% commission\n\n` +
        `🔗 <b>Your Referral Link:</b>\n` +
        `https://t.me/QuantoraAccess_bot?start=${refCode}\n\n` +
        `Share this link to earn commissions!`;
      
      await this.accessBot.sendMessage(chatId, message, { parse_mode: 'HTML' });
    } else {
      const message = `🎯 <b>Affiliate Dashboard</b>\n\n` +
        `Your referral code: <code>${affiliate.refCode}</code>\n` +
        `Total referrals: ${affiliate.totalReferrals}\n` +
        `Total earnings: $${affiliate.earnings.toFixed(2)}\n\n` +
        `🔗 <b>Your Referral Link:</b>\n` +
        `https://t.me/QuantoraAccess_bot?start=${affiliate.refCode}`;
      
      await this.accessBot.sendMessage(chatId, message, { parse_mode: 'HTML' });
    }
  }

  private async handleStatusRequest(chatId: number, telegramId: string): Promise<void> {
    const user = await this.databaseService.getUser(telegramId);
    const isActive = await this.databaseService.isSubscriptionActive(telegramId);
    
    if (!user) {
      await this.accessBot.sendMessage(chatId, '❌ User not found.');
      return;
    }

    const statusMessage = this.formatStatusMessage(user, isActive);
    await this.accessBot.sendMessage(chatId, statusMessage, { parse_mode: 'HTML' });
  }

  private extractRefCode(text: string): string | null {
    const match = text.match(/\/start (.+)/);
    return match ? match[1] : null;
  }

  private generateRefCode(telegramId: string): string {
    return `REF${telegramId.slice(-6)}`;
  }

  private formatDuration(duration: number): string {
    const days = Math.floor(duration / (24 * 60 * 60 * 1000));
    if (days >= 365) return `${Math.floor(days / 365)} year(s)`;
    if (days >= 30) return `${Math.floor(days / 30)} month(s)`;
    return `${days} day(s)`;
  }

  private getWelcomeMessage(): string {
    return `🚀 <b>Welcome to Quantora AI!</b>\n\n` +
      `I'm your AI-powered crypto prediction assistant.\n\n` +
      `📊 <b>Commands:</b>\n` +
      `• /analyze <contract_address> - Analyze any token\n` +
      `• /status - Check your subscription\n` +
      `• /help - Show this help message\n\n` +
      `💡 <b>Example:</b>\n` +
      `<code>/analyze So11111111111111111111111111111111111111112</code>\n\n` +
      `Ready to predict the next move! 🎯`;
  }

  private getNoAccessMessage(): string {
    return `🔒 <b>Access Required</b>\n\n` +
      `You need an active subscription to use Quantora AI.\n\n` +
      `💰 Get access at: @QuantoraAccess_bot\n\n` +
      `Choose from our flexible plans:\n` +
      `• Weekly: $75\n` +
      `• Monthly: $200\n` +
      `• Yearly: $1000\n` +
      `• Lifetime: $2500\n\n` +
      `🚀 Start analyzing tokens today!`;
  }

  private getHelpMessage(): string {
    return `📚 <b>Quantora AI Help</b>\n\n` +
      `🔍 <b>How to analyze a token:</b>\n` +
      `1. Copy the contract address of any token\n` +
      `2. Use /analyze followed by the address\n` +
      `3. Get your Quantora Score (0-100)\n\n` +
      `📊 <b>What you'll get:</b>\n` +
      `• Quantora Score (0-100)\n` +
      `• Bullish/Neutral/Bearish interpretation\n` +
      `• Confidence level\n` +
      `• Detailed factor breakdown\n` +
      `• AI recommendation\n\n` +
      `💡 <b>Supported chains:</b>\n` +
      `• Solana\n` +
      `• Ethereum\n` +
      `• BSC\n` +
      `• And more!\n\n` +
      `Need help? Contact @QuantoraSupport`;
  }

  private getAccessWelcomeMessage(): string {
    return `💰 <b>Welcome to Quantora Access!</b>\n\n` +
      `Get unlimited access to Quantora AI predictions.\n\n` +
      `🎯 <b>What you get:</b>\n` +
      `• Unlimited token analysis\n` +
      `• AI-powered predictions\n` +
      `• Real-time market data\n` +
      `• Detailed scoring system\n\n` +
      `Choose your plan below:`;
  }

  private getPricingKeyboard() {
    return {
      inline_keyboard: [
        [
          { text: '📅 Weekly - $75', callback_data: 'plan_weekly' },
          { text: '📆 Monthly - $200', callback_data: 'plan_monthly' }
        ],
        [
          { text: '📊 Yearly - $1000', callback_data: 'plan_yearly' },
          { text: '💎 Lifetime - $2500', callback_data: 'plan_lifetime' }
        ],
        [
          { text: '🎯 Affiliate Program', callback_data: 'affiliate' },
          { text: '📊 My Status', callback_data: 'status' }
        ]
      ]
    };
  }

  private getPaymentKeyboard(plan: string) {
    return {
      inline_keyboard: [
        [
          { text: '⛓️ Pay with Solana', callback_data: `pay_${plan}_solana` },
          { text: '🔷 Pay with Ethereum', callback_data: `pay_${plan}_ethereum` }
        ],
        [
          { text: '🔙 Back to Plans', callback_data: 'back_to_plans' }
        ]
      ]
    };
  }

  private formatAnalysisResult(result: any, contractAddress: string): string {
    const emoji = result.interpretation === 'Bullish' ? '🚀' : 
                  result.interpretation === 'Neutral' ? '⚖️' : '📉';
    
    return `${emoji} <b>Quantora Analysis</b>\n\n` +
      `📍 <b>Token:</b> <code>${contractAddress}</code>\n\n` +
      `🎯 <b>Quantora Score:</b> ${result.score}/100\n` +
      `📊 <b>Interpretation:</b> ${result.interpretation}\n` +
      `🎲 <b>Confidence:</b> ${result.confidence}%\n\n` +
      `📈 <b>Factor Breakdown:</b>\n` +
      `• Growth: ${result.factors.growth.toFixed(1)}/100\n` +
      `• Volume: ${result.factors.volume.toFixed(1)}/100\n` +
      `• Momentum: ${result.factors.momentum.toFixed(1)}/100\n` +
      `• Peak: ${result.factors.peak.toFixed(1)}/100\n` +
      `• Time: ${result.factors.time.toFixed(1)}/100\n\n` +
      `💡 <b>Recommendation:</b>\n${result.recommendation}\n\n` +
      `⚠️ <i>This is not financial advice. Always DYOR.</i>`;
  }

  private formatStatusMessage(user: any, isActive: boolean): string {
    const status = isActive ? '✅ Active' : '❌ Inactive';
    const expirationDate = new Date(user.expirationDate).toLocaleDateString();
    
    return `📊 <b>Subscription Status</b>\n\n` +
      `👤 User: @${user.username || 'Unknown'}\n` +
      `📋 Plan: ${user.plan.charAt(0).toUpperCase() + user.plan.slice(1)}\n` +
      `📅 Expires: ${expirationDate}\n` +
      `🔒 Status: ${status}\n\n` +
      `${isActive ? '🚀 Ready to analyze tokens!' : '💰 Renew your subscription to continue.'}`;
  }
}

