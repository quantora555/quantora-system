# 🚀 Quantora - AI Crypto Prediction System

A complete, fully automated crypto prediction system with Telegram bots, payment processing, and affiliate management.

## ✨ Features

- **🤖 Dual Telegram Bots**: AI prediction bot + payment/access bot
- **💰 Crypto Payments**: Solana & Ethereum (SOL, ETH, USDC, USDT)
- **🎯 Quantora Score**: 0-100 AI-powered prediction algorithm
- **🔗 Affiliate System**: Automatic commission tracking (up to 35%)
- **🌐 Professional Website**: Landing page with payment integration
- **⚡ Real-time Analysis**: Instant token analysis via contract address
- **🔒 Secure & Private**: No personal data stored, only Telegram ID

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Telegram      │    │   Backend API   │    │   Database      │
│   Bots          │◄──►│   (Node.js)     │◄──►│   (Vercel KV)   │
│                 │    │                 │    │                 │
│ • Quantora AI   │    │ • Payment Proc │    │ • Users         │
│ • Quantora      │    │ • Prediction   │    │ • Subscriptions │
│   Access        │    │ • Affiliates    │    │ • Payments      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Payment       │    │   External      │
│   Website       │    │   Processing    │    │   APIs          │
│                 │    │                 │    │                 │
│ • Landing Page  │    │ • Solana Pay    │    │ • DexScreener   │
│ • Checkout      │    │ • Ethereum      │    │ • CoinGecko     │
│ • Affiliate     │    │ • QR Codes      │    │ • Etherscan     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ 
- Telegram account
- Phantom wallet (Solana)
- MetaMask wallet (Ethereum)
- Vercel account (free)

### Installation

1. **Clone the repository**:
   ```bash
   git clone <your-repo-url>
   cd quantora-system
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables**:
   ```bash
   cp env.example .env
   # Edit .env with your actual values
   ```

4. **Deploy to Vercel**:
   ```bash
   vercel --prod
   ```

### Environment Variables

```env
# Telegram Bot Tokens
TELEGRAM_MAIN_BOT_TOKEN=your_main_bot_token
TELEGRAM_ACCESS_BOT_TOKEN=your_access_bot_token

# Wallet Addresses
SOLANA_WALLET_ADDRESS=your_solana_wallet
ETHEREUM_WALLET_ADDRESS=your_ethereum_wallet

# API Keys
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
ETHERSCAN_API_KEY=your_etherscan_key
ALCHEMY_API_KEY=your_alchemy_key

# Database
KV_REST_API_URL=your_vercel_kv_url
KV_REST_API_TOKEN=your_vercel_kv_token
```

## 📱 Bot Commands

### Quantora AI Bot (`@QuantoraAI_bot`)

- `/start` - Welcome message
- `/analyze <contract_address>` - Analyze any token
- `/status` - Check subscription status
- `/help` - Show help information

### Quantora Access Bot (`@QuantoraAccess_bot`)

- `/start` - Show pricing plans
- `/start <ref_code>` - Start with referral
- Affiliate program access
- Payment processing

## 💰 Pricing Plans

| Plan | Price | Duration | Features |
|------|-------|----------|----------|
| Weekly | $75 | 7 days | Basic analysis |
| Monthly | $200 | 30 days | Basic + priority support |
| Yearly | $1000 | 365 days | All features + affiliate access |
| Lifetime | $2500 | Forever | Everything + future features |

## 🎯 Quantora Algorithm

The prediction algorithm analyzes multiple factors:

1. **Weighted Growth (30%)**: 1h, 6h, 24h price changes
2. **Volume Signal (25%)**: Trading volume and transaction count
3. **Momentum (20%)**: EMA-like momentum calculation
4. **Peak Analysis (15%)**: Breakout potential detection
5. **Time Factor (10%)**: Market cap stability and activity

**Output**: Quantora Score (0-100) + Bullish/Neutral/Bearish interpretation

## 🔗 Affiliate System

- **Referral Links**: `t.me/QuantoraAccess_bot?start=REF123456`
- **Commission Rates**:
  - Yearly Plan: 20%
  - Lifetime Plan: 35%
- **Automatic Tracking**: All referrals and commissions tracked
- **Payout System**: Request payouts to Solana/Ethereum wallets

## 🛠️ API Endpoints

### Authentication
- `GET /api/auth/status/:telegramId` - Check subscription status
- `POST /api/auth/user` - Create user
- `POST /api/auth/subscription/:telegramId` - Activate subscription

### Payments
- `GET /api/payments/plans` - Get available plans
- `POST /api/payments/request` - Create payment request
- `POST /api/payments/verify` - Verify payment
- `GET /api/payments/status/:paymentId` - Get payment status

### Predictions
- `POST /api/predictions/analyze` - Analyze token
- `GET /api/predictions/token/:address` - Get token data
- `POST /api/predictions/analyze/batch` - Batch analysis

### Affiliates
- `GET /api/affiliates/:refCode` - Get affiliate info
- `POST /api/affiliates/create` - Create affiliate
- `POST /api/affiliates/payout` - Request payout

### Webhooks
- `POST /api/webhooks/telegram/main` - Main bot webhook
- `POST /api/webhooks/telegram/access` - Access bot webhook
- `POST /api/webhooks/payment/confirm` - Payment confirmation

## 🔧 Development

### Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

### Testing

```bash
# Test API endpoints
curl http://localhost:3000/health

# Test bot webhooks
curl -X POST http://localhost:3000/api/webhooks/telegram/main \
  -H "Content-Type: application/json" \
  -d '{"update_id": 1, "message": {"message_id": 1, "chat": {"id": 123}, "text": "/start"}}'
```

## 📊 Database Schema

### Users
```typescript
interface User {
  telegramId: string;
  username?: string;
  plan: 'weekly' | 'monthly' | 'yearly' | 'lifetime';
  expirationDate: string;
  isActive: boolean;
  walletAddress?: string;
  chain?: 'solana' | 'ethereum';
  txHash?: string;
  createdAt: string;
  updatedAt: string;
}
```

### Payments
```typescript
interface Payment {
  id: string;
  telegramId: string;
  plan: string;
  amount: number;
  chain: 'solana' | 'ethereum';
  txHash?: string;
  status: 'pending' | 'confirmed' | 'failed';
  createdAt: string;
  expiresAt: string;
}
```

### Affiliates
```typescript
interface Affiliate {
  refCode: string;
  telegramId: string;
  earnings: number;
  totalReferrals: number;
  payouts: Array<{
    amount: number;
    date: string;
    txHash?: string;
  }>;
  createdAt: string;
}
```

## 🚀 Deployment

### Vercel Deployment

1. **Connect to Vercel**:
   ```bash
   vercel login
   vercel link
   ```

2. **Set environment variables**:
   ```bash
   vercel env add TELEGRAM_MAIN_BOT_TOKEN
   vercel env add TELEGRAM_ACCESS_BOT_TOKEN
   # ... add all other variables
   ```

3. **Deploy**:
   ```bash
   vercel --prod
   ```

4. **Set up webhooks**:
   ```bash
   # Main bot webhook
   curl "https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://your-app.vercel.app/api/webhooks/telegram/main"
   
   # Access bot webhook
   curl "https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://your-app.vercel.app/api/webhooks/telegram/access"
   ```

## 🔒 Security

- **Environment Variables**: All secrets stored securely
- **Input Validation**: All user input sanitized
- **Rate Limiting**: API endpoints protected
- **HTTPS Only**: All communications encrypted
- **No Personal Data**: Only Telegram ID stored

## 📈 Monitoring

### Health Checks
- `GET /health` - API health status
- `GET /api/webhooks/health` - Webhook health

### Logs
```bash
# Vercel logs
vercel logs

# Local logs
npm run dev
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## ⚠️ Disclaimer

This software is for educational purposes only. Cryptocurrency trading involves substantial risk and may not be suitable for all investors. Past performance is not indicative of future results. Always do your own research and consider consulting with a financial advisor before making investment decisions.

## 📞 Support

- **Documentation**: See SETUP_GUIDE.md for detailed setup instructions
- **Issues**: Create an issue on GitHub
- **Telegram**: Contact @QuantoraSupport

---

**Built with ❤️ for the crypto community**

