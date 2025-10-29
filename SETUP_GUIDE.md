# Quantora System - Complete Setup Guide

## 🚀 What You're Getting

I've built you a complete, fully automated crypto prediction system with:

- **2 Telegram Bots**: One for predictions, one for payments
- **Backend API**: Handles all the logic and data
- **Payment System**: Solana & Ethereum payments
- **Affiliate Program**: Automatic commission tracking
- **Website**: Professional landing page
- **Database**: All data stored securely

## 📋 Step-by-Step Setup (No Coding Required!)

### Step 1: Get Your Telegram Bot Tokens

1. **Open Telegram** and search for `@BotFather`
2. **Send** `/newbot` to BotFather
3. **Name your bot**: `Quantora AI` (or any name you like)
4. **Username**: `QuantoraAI_bot` (must end with _bot)
5. **Copy the token** that looks like: `123456789:ABCdefGHIjklMNOpqrsTUVwxyz`
6. **Repeat** for second bot:
   - Name: `Quantora Access`
   - Username: `QuantoraAccess_bot`
   - Copy the second token

### Step 2: Get Your Wallet Addresses

1. **Open Phantom wallet** (for Solana)
2. **Copy your Solana address** (starts with letters/numbers)
3. **Open MetaMask** (for Ethereum)
4. **Copy your Ethereum address** (starts with 0x)

### Step 3: Get API Keys (Free)

1. **Etherscan API**:
   - Go to https://etherscan.io/apis
   - Click "Create Account" (free)
   - Go to "API-KEYs" tab
   - Click "Add" to create new key
   - Copy the API key

2. **Alchemy API** (for Ethereum):
   - Go to https://www.alchemy.com/
   - Click "Get Started" (free)
   - Create new app
   - Copy the API key

### Step 4: Set Up Database (Vercel KV - Free)

1. **Go to** https://vercel.com/
2. **Sign up** with GitHub (free)
3. **Create new project**
4. **Go to Storage tab**
5. **Create KV Database**
6. **Copy the URL and Token**

### Step 5: Deploy Everything

1. **Install Vercel CLI**:
   - Go to https://vercel.com/download
   - Download and install

2. **Open Command Prompt** (Windows) or Terminal (Mac)
3. **Navigate to your project folder**:
   ```
   cd "C:\Users\Expert\OneDrive\Desktop\quantora bot"
   ```

4. **Login to Vercel**:
   ```
   vercel login
   ```

5. **Set up environment variables**:
   ```
   vercel env add TELEGRAM_MAIN_BOT_TOKEN
   ```
   Paste your first bot token when prompted

   ```
   vercel env add TELEGRAM_ACCESS_BOT_TOKEN
   ```
   Paste your second bot token when prompted

   ```
   vercel env add SOLANA_WALLET_ADDRESS
   ```
   Paste your Solana wallet address

   ```
   vercel env add ETHEREUM_WALLET_ADDRESS
   ```
   Paste your Ethereum wallet address

   ```
   vercel env add ETHERSCAN_API_KEY
   ```
   Paste your Etherscan API key

   ```
   vercel env add ALCHEMY_API_KEY
   ```
   Paste your Alchemy API key

   ```
   vercel env add KV_REST_API_URL
   ```
   Paste your Vercel KV URL

   ```
   vercel env add KV_REST_API_TOKEN
   ```
   Paste your Vercel KV token

6. **Deploy**:
   ```
   vercel --prod
   ```

### Step 6: Set Up Webhooks (Important!)

1. **Get your Vercel URL** from the deployment output
2. **Set webhook for Main Bot**:
   - Go to https://api.telegram.org/bot[YOUR_MAIN_BOT_TOKEN]/setWebhook
   - Replace [YOUR_MAIN_BOT_TOKEN] with your actual token
   - Add: `?url=https://your-vercel-url.vercel.app/api/webhooks/telegram/main`
   - Press Enter

3. **Set webhook for Access Bot**:
   - Go to https://api.telegram.org/bot[YOUR_ACCESS_BOT_TOKEN]/setWebhook
   - Replace [YOUR_ACCESS_BOT_TOKEN] with your actual token
   - Add: `?url=https://your-vercel-url.vercel.app/api/webhooks/telegram/access`
   - Press Enter

### Step 7: Test Your Bots!

1. **Search for your bots** in Telegram:
   - `@QuantoraAI_bot`
   - `@QuantoraAccess_bot`

2. **Test the Access Bot**:
   - Send `/start`
   - Choose a plan
   - Try the payment process

3. **Test the Main Bot**:
   - Send `/start` (should say access required)
   - Go back to Access Bot and complete payment
   - Try `/analyze` with any Solana token address

## 🎯 How It Works

### For Users:
1. **Find your Access Bot** (`@QuantoraAccess_bot`)
2. **Choose a plan** (Weekly $75, Monthly $200, Yearly $1000, Lifetime $2500)
3. **Pay with crypto** (SOL, ETH, USDC, USDT)
4. **Get instant access** to the AI bot
5. **Analyze tokens** with `/analyze <contract_address>`

### For You:
- **All payments go to your wallets** automatically
- **Subscriptions expire** automatically
- **Affiliate commissions** are tracked automatically
- **No manual work** required!

## 💰 Payment Flow

1. User selects plan → Gets QR code + wallet address
2. User sends crypto to your wallet
3. System detects payment → Activates subscription
4. User gets access to AI bot
5. When subscription expires → Access is revoked

## 🎯 Affiliate System

- **Each user gets referral link**: `t.me/QuantoraAccess_bot?start=REF123456`
- **Commissions**: Yearly (20%), Lifetime (35%)
- **Automatic tracking** and payout requests
- **Dashboard** shows earnings and referrals

## 🔧 Troubleshooting

### Bot Not Responding?
- Check webhook URLs are set correctly
- Verify environment variables in Vercel
- Check Vercel function logs

### Payments Not Working?
- Verify wallet addresses are correct
- Check API keys are valid
- Ensure webhooks are receiving updates

### Database Issues?
- Verify KV credentials
- Check Vercel KV is active
- Restart deployment if needed

## 📞 Support

If you need help:
1. Check Vercel logs: `vercel logs`
2. Test API endpoints: `https://your-url.vercel.app/health`
3. Verify webhooks: `https://api.telegram.org/bot[TOKEN]/getWebhookInfo`

## 🎉 You're Done!

Your Quantora system is now live and fully automated! Users can:
- Pay with crypto
- Get instant access
- Analyze any token
- Earn affiliate commissions

Everything runs automatically - no manual work needed!

---

**Important Notes:**
- This is not financial advice
- Always DYOR (Do Your Own Research)
- Test with small amounts first
- Keep your bot tokens and wallet addresses secure

