import { DatabaseService, Affiliate } from './DatabaseService';

export class AffiliateService {
  private databaseService: DatabaseService;

  constructor(databaseService: DatabaseService) {
    this.databaseService = databaseService;
  }

  async createAffiliate(telegramId: string, refCode: string): Promise<Affiliate> {
    return await this.databaseService.createAffiliate(telegramId, refCode);
  }

  async getAffiliate(refCode: string): Promise<Affiliate | null> {
    return await this.databaseService.getAffiliate(refCode);
  }

  async getAffiliateByTelegramId(telegramId: string): Promise<Affiliate | null> {
    return await this.databaseService.getAffiliateByTelegramId(telegramId);
  }

  async processReferral(telegramId: string, refCode: string): Promise<boolean> {
    try {
      const affiliate = await this.getAffiliate(refCode);
      if (!affiliate) return false;

      // Store the referral relationship
      await this.databaseService.kv.set(`referral:${telegramId}`, affiliate.telegramId);
      
      return true;
    } catch (error) {
      console.error('Error processing referral:', error);
      return false;
    }
  }

  async processCommission(telegramId: string, plan: string, amount: number): Promise<void> {
    try {
      // Find who referred this user
      const referrerId = await this.databaseService.kv.get(`referral:${telegramId}`);
      if (!referrerId) return;

      const affiliate = await this.getAffiliateByTelegramId(referrerId as string);
      if (!affiliate) return;

      // Calculate commission based on plan
      let commissionRate = 0;
      if (plan === 'yearly') commissionRate = 0.20;
      else if (plan === 'lifetime') commissionRate = 0.35;

      if (commissionRate > 0) {
        const commission = amount * commissionRate;
        await this.databaseService.updateAffiliateEarnings(affiliate.refCode, commission);
        
        console.log(`Commission processed: $${commission} for affiliate ${affiliate.refCode}`);
      }
    } catch (error) {
      console.error('Error processing commission:', error);
    }
  }

  async getAffiliateStats(refCode: string): Promise<{
    totalReferrals: number;
    totalEarnings: number;
    monthlyEarnings: number;
    topPlans: Array<{ plan: string; count: number }>;
  }> {
    const affiliate = await this.getAffiliate(refCode);
    if (!affiliate) {
      return {
        totalReferrals: 0,
        totalEarnings: 0,
        monthlyEarnings: 0,
        topPlans: []
      };
    }

    // Get all users referred by this affiliate
    const allUsers = await this.databaseService.getAllUsers();
    const referredUsers = allUsers.filter(user => {
      // This would need to be tracked in the database
      // For now, we'll use the affiliate's stored data
      return true; // Simplified for now
    });

    const monthlyEarnings = affiliate.payouts
      .filter(payout => {
        const payoutDate = new Date(payout.date);
        const now = new Date();
        return payoutDate.getMonth() === now.getMonth() && 
               payoutDate.getFullYear() === now.getFullYear();
      })
      .reduce((sum, payout) => sum + payout.amount, 0);

    return {
      totalReferrals: affiliate.totalReferrals,
      totalEarnings: affiliate.earnings,
      monthlyEarnings,
      topPlans: [] // Would need additional tracking
    };
  }

  async requestPayout(telegramId: string, amount: number, walletAddress: string, chain: 'solana' | 'ethereum'): Promise<boolean> {
    try {
      const affiliate = await this.getAffiliateByTelegramId(telegramId);
      if (!affiliate) return false;

      if (amount > affiliate.earnings) return false;

      // Create payout request
      const payoutRequest = {
        id: `payout_${Date.now()}`,
        affiliateId: affiliate.refCode,
        telegramId,
        amount,
        walletAddress,
        chain,
        status: 'pending',
        createdAt: new Date().toISOString()
      };

      await this.databaseService.kv.set(`payout_request:${payoutRequest.id}`, JSON.stringify(payoutRequest));
      
      // Deduct from earnings
      affiliate.earnings -= amount;
      affiliate.payouts.push({
        amount,
        date: new Date().toISOString(),
        txHash: undefined
      });

      await this.databaseService.kv.set(`affiliate:${affiliate.refCode}`, JSON.stringify(affiliate));
      
      return true;
    } catch (error) {
      console.error('Error requesting payout:', error);
      return false;
    }
  }

  async getPayoutRequests(): Promise<Array<{
    id: string;
    affiliateId: string;
    telegramId: string;
    amount: number;
    walletAddress: string;
    chain: string;
    status: string;
    createdAt: string;
  }>> {
    try {
      const keys = await this.databaseService.kv.keys('payout_request:*');
      const requests = [];

      for (const key of keys) {
        const requestData = await this.databaseService.kv.get(key);
        if (requestData) {
          requests.push(JSON.parse(requestData as string));
        }
      }

      return requests.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      console.error('Error getting payout requests:', error);
      return [];
    }
  }

  async processPayout(payoutId: string, txHash: string): Promise<boolean> {
    try {
      const payoutData = await this.databaseService.kv.get(`payout_request:${payoutId}`);
      if (!payoutData) return false;

      const payout = JSON.parse(payoutData as string);
      payout.status = 'completed';
      payout.txHash = txHash;
      payout.completedAt = new Date().toISOString();

      await this.databaseService.kv.set(`payout_request:${payoutId}`, JSON.stringify(payout));
      
      return true;
    } catch (error) {
      console.error('Error processing payout:', error);
      return false;
    }
  }
}

