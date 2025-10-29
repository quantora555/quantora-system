import { Connection, PublicKey, Transaction } from '@solana/web3.js';
import { ethers } from 'ethers';
import axios from 'axios';
import QRCode from 'qrcode';
import { DatabaseService, Payment } from './DatabaseService';

export interface PaymentPlan {
  id: string;
  name: string;
  duration: number; // in milliseconds
  price: number;
  affiliateCommission: number;
}

export interface PaymentRequest {
  telegramId: string;
  plan: string;
  chain: 'solana' | 'ethereum';
  amount: number;
  memo?: string;
}

export class PaymentService {
  private solanaConnection: Connection;
  private ethereumProvider: ethers.JsonRpcProvider;
  private plans: Record<string, PaymentPlan> = {
    weekly: {
      id: 'weekly',
      name: 'Weekly',
      duration: 7 * 24 * 60 * 60 * 1000, // 7 days
      price: 75,
      affiliateCommission: 0,
    },
    monthly: {
      id: 'monthly',
      name: 'Monthly',
      duration: 30 * 24 * 60 * 60 * 1000, // 30 days
      price: 200,
      affiliateCommission: 0,
    },
    yearly: {
      id: 'yearly',
      name: 'Yearly',
      duration: 365 * 24 * 60 * 60 * 1000, // 365 days
      price: 1000,
      affiliateCommission: 0.20,
    },
    lifetime: {
      id: 'lifetime',
      name: 'Lifetime',
      duration: 10 * 365 * 24 * 60 * 60 * 1000, // 10 years
      price: 2500,
      affiliateCommission: 0.35,
    },
  };

  constructor() {
    this.solanaConnection = new Connection(process.env.SOLANA_RPC_URL!);
    this.ethereumProvider = new ethers.JsonRpcProvider(process.env.ALCHEMY_API_KEY!);
  }

  getPlans(): PaymentPlan[] {
    return Object.values(this.plans);
  }

  getPlan(planId: string): PaymentPlan | null {
    return this.plans[planId] || null;
  }

  async createPaymentRequest(request: PaymentRequest): Promise<{
    paymentId: string;
    qrCode: string;
    address: string;
    amount: number;
    memo: string;
    expiresAt: string;
  }> {
    const plan = this.getPlan(request.plan);
    if (!plan) throw new Error('Invalid plan');

    const memo = request.memo || `QUANTORA_${request.telegramId}_${Date.now()}`;
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    const payment: Omit<Payment, 'id' | 'createdAt'> = {
      telegramId: request.telegramId,
      plan: request.plan,
      amount: plan.price,
      chain: request.chain,
      status: 'pending',
      expiresAt: expiresAt.toISOString(),
    };

    const createdPayment = await this.databaseService.createPayment(payment);

    let address: string;
    if (request.chain === 'solana') {
      address = process.env.SOLANA_WALLET_ADDRESS!;
    } else {
      address = process.env.ETHEREUM_WALLET_ADDRESS!;
    }

    const qrCode = await this.generateQRCode(address, plan.price, memo, request.chain);

    return {
      paymentId: createdPayment.id,
      qrCode,
      address,
      amount: plan.price,
      memo,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async generateQRCode(address: string, amount: number, memo: string, chain: string): Promise<string> {
    let qrData: string;

    if (chain === 'solana') {
      // Solana Pay QR format
      qrData = `solana:${address}?amount=${amount}&memo=${encodeURIComponent(memo)}`;
    } else {
      // Ethereum QR format
      qrData = `ethereum:${address}?value=${ethers.parseEther(amount.toString())}&memo=${encodeURIComponent(memo)}`;
    }

    return await QRCode.toDataURL(qrData);
  }

  async verifySolanaPayment(txHash: string, expectedAmount: number, memo: string): Promise<boolean> {
    try {
      const transaction = await this.solanaConnection.getTransaction(txHash, {
        commitment: 'confirmed',
        maxSupportedTransactionVersion: 0,
      });

      if (!transaction) return false;

      const message = transaction.transaction.message;
      const accountKeys = message.accountKeys;

      // Find our wallet address in the transaction
      const ourWalletIndex = accountKeys.findIndex(
        key => key.toString() === process.env.SOLANA_WALLET_ADDRESS
      );

      if (ourWalletIndex === -1) return false;

      // Check if transaction was successful
      if (transaction.meta?.err) return false;

      // Check pre/post balances to verify payment amount
      const preBalance = transaction.meta?.preBalances[ourWalletIndex] || 0;
      const postBalance = transaction.meta?.postBalances[ourWalletIndex] || 0;
      const receivedAmount = postBalance - preBalance;

      // Convert lamports to SOL (1 SOL = 1,000,000,000 lamports)
      const receivedSOL = receivedAmount / 1_000_000_000;

      // Check memo
      const transactionMemo = transaction.transaction.message.instructions
        .find(ix => ix.programId.toString() === 'MemoSq4gqABAXKb96qnH8TysKcWfC85B2q2')
        ?.data?.toString();

      return receivedSOL >= expectedAmount && transactionMemo?.includes(memo);
    } catch (error) {
      console.error('Error verifying Solana payment:', error);
      return false;
    }
  }

  async verifyEthereumPayment(txHash: string, expectedAmount: number, memo: string): Promise<boolean> {
    try {
      const transaction = await this.ethereumProvider.getTransaction(txHash);
      if (!transaction) return false;

      const receipt = await this.ethereumProvider.getTransactionReceipt(txHash);
      if (!receipt || receipt.status !== 1) return false; // Transaction failed

      // Check if transaction is to our wallet
      if (transaction.to?.toLowerCase() !== process.env.ETHEREUM_WALLET_ADDRESS?.toLowerCase()) {
        return false;
      }

      // Check amount
      const receivedAmount = parseFloat(ethers.formatEther(transaction.value));
      return receivedAmount >= expectedAmount;
    } catch (error) {
      console.error('Error verifying Ethereum payment:', error);
      return false;
    }
  }

  async processPaymentConfirmation(paymentId: string, txHash: string): Promise<boolean> {
    const payment = await this.databaseService.getPayment(paymentId);
    if (!payment || payment.status !== 'pending') return false;

    const plan = this.getPlan(payment.plan);
    if (!plan) return false;

    let isValid = false;
    if (payment.chain === 'solana') {
      isValid = await this.verifySolanaPayment(txHash, plan.price, `QUANTORA_${payment.telegramId}`);
    } else {
      isValid = await this.verifyEthereumPayment(txHash, plan.price, `QUANTORA_${payment.telegramId}`);
    }

    if (isValid) {
      await this.databaseService.updatePaymentStatus(paymentId, 'confirmed', txHash);
      await this.databaseService.activateSubscription(payment.telegramId, payment.plan, plan.duration);
      return true;
    } else {
      await this.databaseService.updatePaymentStatus(paymentId, 'failed');
      return false;
    }
  }

  startPaymentMonitoring(): void {
    // Check for new payments every 30 seconds
    setInterval(async () => {
      try {
        const allUsers = await this.databaseService.getAllUsers();
        
        for (const user of allUsers) {
          if (user.isActive) {
            const isStillActive = await this.databaseService.isSubscriptionActive(user.telegramId);
            if (!isStillActive) {
              await this.databaseService.deactivateSubscription(user.telegramId);
              console.log(`Subscription expired for user ${user.telegramId}`);
            }
          }
        }
      } catch (error) {
        console.error('Error in payment monitoring:', error);
      }
    }, 30000);
  }

  private databaseService!: DatabaseService;

  setDatabaseService(databaseService: DatabaseService): void {
    this.databaseService = databaseService;
  }
}
