import { createClient } from '@vercel/kv';

export interface User {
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

export interface Affiliate {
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

export interface Payment {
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

export class DatabaseService {
  private kv: ReturnType<typeof createClient>;

  constructor(kvClient: ReturnType<typeof createClient>) {
    this.kv = kvClient;
  }

  // User management
  async createUser(user: Omit<User, 'createdAt' | 'updatedAt'>): Promise<User> {
    const now = new Date().toISOString();
    const newUser: User = {
      ...user,
      createdAt: now,
      updatedAt: now,
    };

    await this.kv.set(`user:${user.telegramId}`, JSON.stringify(newUser));
    return newUser;
  }

  async getUser(telegramId: string): Promise<User | null> {
    const userData = await this.kv.get(`user:${telegramId}`);
    return userData ? JSON.parse(userData as string) : null;
  }

  async updateUser(telegramId: string, updates: Partial<User>): Promise<User | null> {
    const user = await this.getUser(telegramId);
    if (!user) return null;

    const updatedUser: User = {
      ...user,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    await this.kv.set(`user:${telegramId}`, JSON.stringify(updatedUser));
    return updatedUser;
  }

  async deleteUser(telegramId: string): Promise<boolean> {
    const result = await this.kv.del(`user:${telegramId}`);
    return result > 0;
  }

  async getAllUsers(): Promise<User[]> {
    const keys = await this.kv.keys('user:*');
    const users: User[] = [];

    for (const key of keys) {
      const userData = await this.kv.get(key);
      if (userData) {
        users.push(JSON.parse(userData as string));
      }
    }

    return users;
  }

  // Subscription management
  async isSubscriptionActive(telegramId: string): Promise<boolean> {
    const user = await this.getUser(telegramId);
    if (!user || !user.isActive) return false;

    const now = new Date();
    const expirationDate = new Date(user.expirationDate);
    
    return expirationDate > now;
  }

  async activateSubscription(telegramId: string, plan: string, duration: number): Promise<boolean> {
    const user = await this.getUser(telegramId);
    if (!user) return false;

    const now = new Date();
    const expirationDate = new Date(now.getTime() + duration);

    await this.updateUser(telegramId, {
      plan: plan as any,
      expirationDate: expirationDate.toISOString(),
      isActive: true,
    });

    return true;
  }

  async deactivateSubscription(telegramId: string): Promise<boolean> {
    return await this.updateUser(telegramId, { isActive: false }) !== null;
  }

  // Affiliate management
  async createAffiliate(telegramId: string, refCode: string): Promise<Affiliate> {
    const affiliate: Affiliate = {
      refCode,
      telegramId,
      earnings: 0,
      totalReferrals: 0,
      payouts: [],
      createdAt: new Date().toISOString(),
    };

    await this.kv.set(`affiliate:${refCode}`, JSON.stringify(affiliate));
    await this.kv.set(`affiliate_user:${telegramId}`, refCode);
    
    return affiliate;
  }

  async getAffiliate(refCode: string): Promise<Affiliate | null> {
    const affiliateData = await this.kv.get(`affiliate:${refCode}`);
    return affiliateData ? JSON.parse(affiliateData as string) : null;
  }

  async getAffiliateByTelegramId(telegramId: string): Promise<Affiliate | null> {
    const refCode = await this.kv.get(`affiliate_user:${telegramId}`);
    if (!refCode) return null;
    
    return await this.getAffiliate(refCode as string);
  }

  async updateAffiliateEarnings(refCode: string, amount: number): Promise<boolean> {
    const affiliate = await this.getAffiliate(refCode);
    if (!affiliate) return false;

    affiliate.earnings += amount;
    affiliate.totalReferrals += 1;

    await this.kv.set(`affiliate:${refCode}`, JSON.stringify(affiliate));
    return true;
  }

  // Payment tracking
  async createPayment(payment: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> {
    const id = `payment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newPayment: Payment = {
      ...payment,
      id,
      createdAt: new Date().toISOString(),
    };

    await this.kv.set(`payment:${id}`, JSON.stringify(newPayment));
    await this.kv.set(`payment_user:${payment.telegramId}:${id}`, '1');
    
    return newPayment;
  }

  async getPayment(id: string): Promise<Payment | null> {
    const paymentData = await this.kv.get(`payment:${id}`);
    return paymentData ? JSON.parse(paymentData as string) : null;
  }

  async updatePaymentStatus(id: string, status: Payment['status'], txHash?: string): Promise<boolean> {
    const payment = await this.getPayment(id);
    if (!payment) return false;

    payment.status = status;
    if (txHash) payment.txHash = txHash;

    await this.kv.set(`payment:${id}`, JSON.stringify(payment));
    return true;
  }

  async getUserPayments(telegramId: string): Promise<Payment[]> {
    const keys = await this.kv.keys(`payment_user:${telegramId}:*`);
    const payments: Payment[] = [];

    for (const key of keys) {
      const paymentId = key.split(':')[2];
      const payment = await this.getPayment(paymentId);
      if (payment) {
        payments.push(payment);
      }
    }

    return payments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
}

