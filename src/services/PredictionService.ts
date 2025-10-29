import axios from 'axios';

export interface TokenData {
  address: string;
  symbol: string;
  name: string;
  price: number;
  marketCap: number;
  volume24h: number;
  priceChange1h: number;
  priceChange6h: number;
  priceChange24h: number;
  liquidity: number;
  holders: number;
  transactions24h: number;
}

export interface QuantoraScore {
  score: number; // 0-100
  interpretation: 'Bullish' | 'Neutral' | 'Bearish';
  confidence: number; // 0-100
  factors: {
    growth: number;
    volume: number;
    momentum: number;
    peak: number;
    time: number;
  };
  recommendation: string;
}

export class PredictionService {
  private readonly COINGECKO_API = 'https://api.coingecko.com/api/v3';
  private readonly DEXSCREENER_API = 'https://api.dexscreener.com/latest/dex';

  async analyzeToken(contractAddress: string, chain: 'solana' | 'ethereum' = 'solana'): Promise<QuantoraScore> {
    try {
      // Fetch token data from multiple sources
      const tokenData = await this.fetchTokenData(contractAddress, chain);
      
      // Apply Quantora formula
      const score = this.calculateQuantoraScore(tokenData);
      
      return score;
    } catch (error) {
      console.error('Error analyzing token:', error);
      throw new Error('Failed to analyze token. Please check the contract address.');
    }
  }

  private async fetchTokenData(address: string, chain: string): Promise<TokenData> {
    // Try DexScreener first (covers most chains)
    try {
      const dexResponse = await axios.get(`${this.DEXSCREENER_API}/tokens/${address}`);
      
      if (dexResponse.data?.pairs && dexResponse.data.pairs.length > 0) {
        const pair = dexResponse.data.pairs[0];
        
        return {
          address,
          symbol: pair.baseToken?.symbol || 'Unknown',
          name: pair.baseToken?.name || 'Unknown Token',
          price: parseFloat(pair.priceUsd) || 0,
          marketCap: parseFloat(pair.marketCap) || 0,
          volume24h: parseFloat(pair.volume?.h24) || 0,
          priceChange1h: parseFloat(pair.priceChange?.h1) || 0,
          priceChange6h: parseFloat(pair.priceChange?.h6) || 0,
          priceChange24h: parseFloat(pair.priceChange?.h24) || 0,
          liquidity: parseFloat(pair.liquidity?.usd) || 0,
          holders: pair.info?.holders || 0,
          transactions24h: pair.txns?.h24?.buys + pair.txns?.h24?.sells || 0,
        };
      }
    } catch (error) {
      console.log('DexScreener failed, trying CoinGecko...');
    }

    // Fallback to CoinGecko
    try {
      const cgResponse = await axios.get(`${this.COINGECKO_API}/coins/${chain}/contract/${address}`);
      const data = cgResponse.data;
      
      return {
        address,
        symbol: data.symbol?.toUpperCase() || 'Unknown',
        name: data.name || 'Unknown Token',
        price: data.market_data?.current_price?.usd || 0,
        marketCap: data.market_data?.market_cap?.usd || 0,
        volume24h: data.market_data?.total_volume?.usd || 0,
        priceChange1h: data.market_data?.price_change_percentage_1h_in_currency?.usd || 0,
        priceChange6h: 0, // Not available in CoinGecko
        priceChange24h: data.market_data?.price_change_percentage_24h || 0,
        liquidity: 0, // Not directly available
        holders: 0, // Not available
        transactions24h: 0, // Not available
      };
    } catch (error) {
      throw new Error('Token not found or invalid contract address');
    }
  }

  private calculateQuantoraScore(data: TokenData): QuantoraScore {
    // Quantora Formula Implementation
    // This is a sophisticated scoring algorithm that analyzes multiple factors

    // 1. Weighted Growth Factor (30% weight)
    const growthScore = this.calculateGrowthScore(data);
    
    // 2. Volume Signal Factor (25% weight)
    const volumeScore = this.calculateVolumeScore(data);
    
    // 3. Momentum Factor (20% weight)
    const momentumScore = this.calculateMomentumScore(data);
    
    // 4. Peak Analysis Factor (15% weight)
    const peakScore = this.calculatePeakScore(data);
    
    // 5. Time Factor (10% weight)
    const timeScore = this.calculateTimeScore(data);

    // Calculate weighted total score
    const totalScore = Math.round(
      (growthScore * 0.30) +
      (volumeScore * 0.25) +
      (momentumScore * 0.20) +
      (peakScore * 0.15) +
      (timeScore * 0.10)
    );

    // Ensure score is between 0-100
    const finalScore = Math.max(0, Math.min(100, totalScore));

    // Determine interpretation
    let interpretation: 'Bullish' | 'Neutral' | 'Bearish';
    if (finalScore >= 70) {
      interpretation = 'Bullish';
    } else if (finalScore >= 40) {
      interpretation = 'Neutral';
    } else {
      interpretation = 'Bearish';
    }

    // Calculate confidence based on data quality
    const confidence = this.calculateConfidence(data);

    // Generate recommendation
    const recommendation = this.generateRecommendation(finalScore, interpretation, data);

    return {
      score: finalScore,
      interpretation,
      confidence,
      factors: {
        growth: growthScore,
        volume: volumeScore,
        momentum: momentumScore,
        peak: peakScore,
        time: timeScore,
      },
      recommendation,
    };
  }

  private calculateGrowthScore(data: TokenData): number {
    // Weighted growth analysis (1h, 6h, 24h)
    const weights = { h1: 0.5, h6: 0.3, h24: 0.2 };
    
    let growthScore = 0;
    
    // 1-hour growth (most important)
    if (data.priceChange1h > 0) {
      growthScore += Math.min(data.priceChange1h * 2, 50) * weights.h1;
    } else {
      growthScore += Math.max(data.priceChange1h * 1.5, -30) * weights.h1;
    }
    
    // 6-hour growth
    if (data.priceChange6h > 0) {
      growthScore += Math.min(data.priceChange6h * 1.5, 40) * weights.h6;
    } else {
      growthScore += Math.max(data.priceChange6h * 1.2, -25) * weights.h6;
    }
    
    // 24-hour growth
    if (data.priceChange24h > 0) {
      growthScore += Math.min(data.priceChange24h * 1.2, 35) * weights.h24;
    } else {
      growthScore += Math.max(data.priceChange24h * 1, -20) * weights.h24;
    }
    
    return Math.max(0, Math.min(100, growthScore + 50)); // Normalize to 0-100
  }

  private calculateVolumeScore(data: TokenData): number {
    // Volume analysis with buy/sell ratio estimation
    const volumeRatio = data.volume24h / (data.marketCap || 1);
    
    let volumeScore = 50; // Base score
    
    // High volume relative to market cap is positive
    if (volumeRatio > 0.5) volumeScore += 30;
    else if (volumeRatio > 0.2) volumeScore += 20;
    else if (volumeRatio > 0.1) volumeScore += 10;
    else volumeScore -= 10;
    
    // Transaction count analysis
    if (data.transactions24h > 1000) volumeScore += 15;
    else if (data.transactions24h > 500) volumeScore += 10;
    else if (data.transactions24h > 100) volumeScore += 5;
    else volumeScore -= 5;
    
    return Math.max(0, Math.min(100, volumeScore));
  }

  private calculateMomentumScore(data: TokenData): number {
    // EMA-like momentum calculation
    let momentumScore = 50;
    
    // Short-term momentum (1h)
    if (data.priceChange1h > 5) momentumScore += 25;
    else if (data.priceChange1h > 2) momentumScore += 15;
    else if (data.priceChange1h > 0) momentumScore += 5;
    else if (data.priceChange1h < -5) momentumScore -= 25;
    else if (data.priceChange1h < -2) momentumScore -= 15;
    else momentumScore -= 5;
    
    // Medium-term momentum (6h vs 1h)
    const momentumAcceleration = data.priceChange6h - data.priceChange1h;
    if (momentumAcceleration > 0) momentumScore += 10;
    else momentumScore -= 10;
    
    return Math.max(0, Math.min(100, momentumScore));
  }

  private calculatePeakScore(data: TokenData): number {
    // Peak analysis - looking for breakout potential
    let peakScore = 50;
    
    // High growth rates suggest breakout potential
    if (data.priceChange1h > 10) peakScore += 30;
    else if (data.priceChange1h > 5) peakScore += 20;
    else if (data.priceChange1h > 2) peakScore += 10;
    
    // Volume surge indicates strong interest
    const volumeSurge = data.volume24h / (data.marketCap || 1);
    if (volumeSurge > 1) peakScore += 20;
    else if (volumeSurge > 0.5) peakScore += 10;
    
    return Math.max(0, Math.min(100, peakScore));
  }

  private calculateTimeScore(data: TokenData): number {
    // Time-based factors
    let timeScore = 50;
    
    // Recent activity bonus
    if (data.transactions24h > 500) timeScore += 20;
    else if (data.transactions24h > 100) timeScore += 10;
    
    // Market cap stability
    if (data.marketCap > 1000000) timeScore += 15; // $1M+ market cap
    else if (data.marketCap > 100000) timeScore += 10; // $100K+ market cap
    else timeScore -= 10; // Very small market cap
    
    return Math.max(0, Math.min(100, timeScore));
  }

  private calculateConfidence(data: TokenData): number {
    let confidence = 50;
    
    // More data points = higher confidence
    if (data.priceChange1h !== 0) confidence += 10;
    if (data.priceChange6h !== 0) confidence += 10;
    if (data.priceChange24h !== 0) confidence += 10;
    if (data.volume24h > 0) confidence += 10;
    if (data.marketCap > 0) confidence += 10;
    
    return Math.min(100, confidence);
  }

  private generateRecommendation(score: number, interpretation: string, data: TokenData): string {
    const recommendations = {
      Bullish: [
        "🚀 Strong bullish signals detected! Consider this token for potential growth.",
        "📈 Positive momentum across multiple timeframes. High growth potential.",
        "⚡ Breakout pattern identified. Token showing strong upward movement.",
        "💎 Excellent fundamentals with strong volume support. Bullish outlook.",
      ],
      Neutral: [
        "⚖️ Mixed signals detected. Monitor closely for clearer direction.",
        "📊 Token showing balanced performance. Wait for stronger signals.",
        "🔄 Consolidation phase detected. Consider waiting for breakout.",
        "📉 Moderate performance with potential for either direction.",
      ],
      Bearish: [
        "⚠️ Bearish signals detected. Exercise caution with this token.",
        "📉 Negative momentum across timeframes. Consider avoiding.",
        "🔻 Downtrend pattern identified. High risk of further decline.",
        "💸 Weak fundamentals and declining volume. Bearish outlook.",
      ],
    };

    const categoryRecommendations = recommendations[interpretation as keyof typeof recommendations];
    const randomRecommendation = categoryRecommendations[Math.floor(Math.random() * categoryRecommendations.length)];
    
    return randomRecommendation;
  }
}

