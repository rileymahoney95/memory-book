import { logSecurityEvent, logError, createLogger } from '@/lib/logger';
import { recordSecurityMetric } from './monitoring';

// IP tracking and geolocation configuration
const IP_TRACKING_CONFIG = {
  // IP classification settings
  classification: {
    trustedNetworks: [
      '127.0.0.0/8',    // localhost
      '10.0.0.0/8',     // private network
      '172.16.0.0/12',  // private network
      '192.168.0.0/16', // private network
    ],
    
    blockedNetworks: [
      // Known malicious networks would go here
      // Example: '1.2.3.0/24'
    ],
    
    // Countries with higher risk profiles
    highRiskCountries: [
      'CN', 'RU', 'KP', 'IR', 'SY', 'CU', 'SD', 'MM', 'BY', 'VE'
    ],
    
    // VPN/Proxy detection
    vpnDetection: {
      enabled: true,
      blockVPNs: false, // Set to true to block VPN traffic
      logVPNs: true,
    },
  },
  
  // Rate limiting by IP
  rateLimiting: {
    requestsPerMinute: 60,
    requestsPerHour: 1000,
    requestsPerDay: 10000,
    burstLimit: 10,
  },
  
  // Geolocation validation
  geolocation: {
    enabled: true,
    maxDistance: 500, // km - maximum distance for location changes
    timeThreshold: 60 * 60 * 1000, // 1 hour - minimum time for location changes
    trackingDuration: 30 * 24 * 60 * 60 * 1000, // 30 days
  },
};

// IP tracking interfaces
export interface IPInfo {
  ip: string;
  country: string;
  countryCode: string;
  region: string;
  city: string;
  latitude: number;
  longitude: number;
  timezone: string;
  isp: string;
  organization: string;
  asn: number;
  asnOrg: string;
  isVPN: boolean;
  isProxy: boolean;
  isTor: boolean;
  isHosting: boolean;
  isMobile: boolean;
  threat: {
    isKnownAttacker: boolean;
    isKnownAbuser: boolean;
    isMalware: boolean;
    isBot: boolean;
    riskScore: number;
  };
  accuracy: number;
  lastUpdated: number;
}

export interface IPActivity {
  ip: string;
  requestCount: number;
  firstSeen: number;
  lastSeen: number;
  userIds: Set<string>;
  endpoints: Record<string, number>;
  userAgents: Set<string>;
  statusCodes: Record<number, number>;
  suspicious: boolean;
  blocked: boolean;
  riskScore: number;
  notes: string[];
}

export interface GeolocationValidationResult {
  isValid: boolean;
  riskScore: number;
  reasons: string[];
  actions: string[];
  distance?: number;
  timeElapsed?: number;
  previousLocation?: {
    country: string;
    city: string;
    timestamp: number;
  };
}

// In-memory storage for IP tracking
const ipInfoCache = new Map<string, IPInfo>();
const ipActivityMap = new Map<string, IPActivity>();
const userLocationHistory = new Map<string, {
  ip: string;
  country: string;
  city: string;
  latitude: number;
  longitude: number;
  timestamp: number;
}[]>();

// IP tracking logger
const ipTrackingLogger = createLogger({ module: 'ip-tracking' });

/**
 * Get IP information with caching
 */
export async function getIPInfo(ip: string): Promise<IPInfo> {
  // Check cache first
  const cached = ipInfoCache.get(ip);
  if (cached && Date.now() - cached.lastUpdated < 60 * 60 * 1000) { // 1 hour cache
    return cached;
  }
  
  try {
    // In production, use a real GeoIP service like MaxMind, IPinfo, or ip-api
    const ipInfo = await fetchIPInfoFromService(ip);
    
    // Cache the result
    ipInfoCache.set(ip, ipInfo);
    
    return ipInfo;
  } catch (error) {
    logError(error as Error, {
      action: 'get_ip_info',
      ip,
    });
    
    // Return default IP info on error
    return createDefaultIPInfo(ip);
  }
}

/**
 * Mock IP info service (replace with real service in production)
 */
async function fetchIPInfoFromService(ip: string): Promise<IPInfo> {
  // This is a mock implementation
  // In production, integrate with services like:
  // - MaxMind GeoIP2
  // - IPinfo.io
  // - ip-api.com
  // - Abstract IP Geolocation API
  
  const now = Date.now();
  
  // Mock data based on IP patterns
  const mockData: IPInfo = {
    ip,
    country: 'United States',
    countryCode: 'US',
    region: 'California',
    city: 'San Francisco',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
    isp: 'Mock ISP',
    organization: 'Mock Organization',
    asn: 12345,
    asnOrg: 'Mock ASN Organization',
    isVPN: ip.startsWith('1.'),
    isProxy: ip.startsWith('2.'),
    isTor: ip.startsWith('3.'),
    isHosting: ip.startsWith('4.'),
    isMobile: ip.startsWith('5.'),
    threat: {
      isKnownAttacker: ip.startsWith('6.'),
      isKnownAbuser: ip.startsWith('7.'),
      isMalware: ip.startsWith('8.'),
      isBot: ip.startsWith('9.'),
      riskScore: parseInt(ip.split('.')[0]) * 10,
    },
    accuracy: 95,
    lastUpdated: now,
  };
  
  return mockData;
}

/**
 * Create default IP info for errors
 */
function createDefaultIPInfo(ip: string): IPInfo {
  return {
    ip,
    country: 'Unknown',
    countryCode: 'XX',
    region: 'Unknown',
    city: 'Unknown',
    latitude: 0,
    longitude: 0,
    timezone: 'UTC',
    isp: 'Unknown',
    organization: 'Unknown',
    asn: 0,
    asnOrg: 'Unknown',
    isVPN: false,
    isProxy: false,
    isTor: false,
    isHosting: false,
    isMobile: false,
    threat: {
      isKnownAttacker: false,
      isKnownAbuser: false,
      isMalware: false,
      isBot: false,
      riskScore: 0,
    },
    accuracy: 0,
    lastUpdated: Date.now(),
  };
}

/**
 * Track IP activity
 */
export function trackIPActivity(
  ip: string,
  userId: string | null,
  endpoint: string,
  userAgent: string,
  statusCode: number
): void {
  const now = Date.now();
  
  let activity = ipActivityMap.get(ip);
  if (!activity) {
    activity = {
      ip,
      requestCount: 0,
      firstSeen: now,
      lastSeen: now,
      userIds: new Set(),
      endpoints: {},
      userAgents: new Set(),
      statusCodes: {},
      suspicious: false,
      blocked: false,
      riskScore: 0,
      notes: [],
    };
    ipActivityMap.set(ip, activity);
  }
  
  // Update activity
  activity.requestCount++;
  activity.lastSeen = now;
  
  if (userId) {
    activity.userIds.add(userId);
  }
  
  activity.endpoints[endpoint] = (activity.endpoints[endpoint] || 0) + 1;
  activity.userAgents.add(userAgent);
  activity.statusCodes[statusCode] = (activity.statusCodes[statusCode] || 0) + 1;
  
  // Check for suspicious patterns
  checkSuspiciousIPActivity(activity);
}

/**
 * Check for suspicious IP activity patterns
 */
function checkSuspiciousIPActivity(activity: IPActivity): void {
  const now = Date.now();
  const timeWindow = 60 * 60 * 1000; // 1 hour
  const recentActivity = now - activity.lastSeen < timeWindow;
  
  let riskScore = 0;
  const reasons: string[] = [];
  
  // Check request frequency
  if (recentActivity) {
    const requestsPerMinute = activity.requestCount / ((now - activity.firstSeen) / 60000);
    if (requestsPerMinute > IP_TRACKING_CONFIG.rateLimiting.requestsPerMinute) {
      riskScore += 30;
      reasons.push(`High request frequency: ${requestsPerMinute.toFixed(1)} req/min`);
    }
  }
  
  // Check error rate
  const errorRequests = (activity.statusCodes[400] || 0) + (activity.statusCodes[401] || 0) + 
                       (activity.statusCodes[403] || 0) + (activity.statusCodes[404] || 0);
  const errorRate = errorRequests / Math.max(activity.requestCount, 1);
  
  if (errorRate > 0.5) {
    riskScore += 40;
    reasons.push(`High error rate: ${(errorRate * 100).toFixed(1)}%`);
  }
  
  // Check user agent diversity
  if (activity.userAgents.size > 20) {
    riskScore += 25;
    reasons.push(`High user agent diversity: ${activity.userAgents.size} different agents`);
  }
  
  // Check multiple user accounts
  if (activity.userIds.size > 10) {
    riskScore += 35;
    reasons.push(`Multiple user accounts: ${activity.userIds.size} users`);
  }
  
  // Check endpoint scanning
  if (Object.keys(activity.endpoints).length > 50) {
    riskScore += 30;
    reasons.push(`Endpoint scanning: ${Object.keys(activity.endpoints).length} endpoints`);
  }
  
  // Update risk score
  activity.riskScore = riskScore;
  
  // Mark as suspicious if risk score is high
  if (riskScore > 50 && !activity.suspicious) {
    activity.suspicious = true;
    activity.notes.push(`Marked suspicious: ${reasons.join(', ')}`);
    
    logSecurityEvent('suspicious_ip_activity', {
      ip: activity.ip,
      riskScore,
      reasons,
      requestCount: activity.requestCount,
      userCount: activity.userIds.size,
      endpointCount: Object.keys(activity.endpoints).length,
    });
    
    recordSecurityMetric('suspicious_ip_activity', activity.ip, {
      riskScore,
      reasons,
      requestCount: activity.requestCount,
    });
  }
}

/**
 * Validate IP geolocation
 */
export async function validateIPGeolocation(
  ip: string,
  userId: string | null
): Promise<GeolocationValidationResult> {
  if (!IP_TRACKING_CONFIG.geolocation.enabled) {
    return {
      isValid: true,
      riskScore: 0,
      reasons: [],
      actions: [],
    };
  }
  
  try {
    const ipInfo = await getIPInfo(ip);
    const now = Date.now();
    
    // Check if IP is from high-risk country
    let riskScore = 0;
    const reasons: string[] = [];
    const actions: string[] = [];
    
    if (IP_TRACKING_CONFIG.classification.highRiskCountries.includes(ipInfo.countryCode)) {
      riskScore += 20;
      reasons.push(`High-risk country: ${ipInfo.country}`);
      actions.push('Additional verification required');
    }
    
    // Check for VPN/Proxy
    if (ipInfo.isVPN || ipInfo.isProxy) {
      riskScore += 15;
      reasons.push('VPN/Proxy detected');
      actions.push('Monitor VPN usage');
      
      if (IP_TRACKING_CONFIG.classification.vpnDetection.blockVPNs) {
        riskScore += 50;
        actions.push('Block VPN traffic');
      }
    }
    
    // Check for Tor
    if (ipInfo.isTor) {
      riskScore += 40;
      reasons.push('Tor network detected');
      actions.push('Block Tor traffic');
    }
    
    // Check threat intelligence
    if (ipInfo.threat.isKnownAttacker || ipInfo.threat.isKnownAbuser) {
      riskScore += 60;
      reasons.push('Known threat actor');
      actions.push('Block immediately');
    }
    
    // Check location history for user
    if (userId) {
      const locationHistory = userLocationHistory.get(userId) || [];
      
      if (locationHistory.length > 0) {
        const lastLocation = locationHistory[locationHistory.length - 1];
        const distance = calculateDistance(
          lastLocation.latitude,
          lastLocation.longitude,
          ipInfo.latitude,
          ipInfo.longitude
        );
        
        const timeElapsed = now - lastLocation.timestamp;
        
        // Check for impossible travel
        if (distance > IP_TRACKING_CONFIG.geolocation.maxDistance && 
            timeElapsed < IP_TRACKING_CONFIG.geolocation.timeThreshold) {
          riskScore += 50;
          reasons.push(`Impossible travel: ${distance.toFixed(0)}km in ${Math.round(timeElapsed / 60000)} minutes`);
          actions.push('Verify location change');
        }
      }
      
      // Update location history
      locationHistory.push({
        ip,
        country: ipInfo.country,
        city: ipInfo.city,
        latitude: ipInfo.latitude,
        longitude: ipInfo.longitude,
        timestamp: now,
      });
      
      // Keep only recent history
      const cutoff = now - IP_TRACKING_CONFIG.geolocation.trackingDuration;
      const recentHistory = locationHistory.filter(loc => loc.timestamp > cutoff);
      userLocationHistory.set(userId, recentHistory);
    }
    
    // Log geolocation validation
    if (riskScore > 0) {
      logSecurityEvent('geolocation_validation', {
        ip,
        userId,
        country: ipInfo.country,
        riskScore,
        reasons,
        isVPN: ipInfo.isVPN,
        isProxy: ipInfo.isProxy,
        isTor: ipInfo.isTor,
        threatScore: ipInfo.threat.riskScore,
      });
    }
    
    return {
      isValid: riskScore < 70,
      riskScore,
      reasons,
      actions,
    };
    
  } catch (error) {
    logError(error as Error, {
      action: 'validate_ip_geolocation',
      ip,
      userId,
    });
    
    return {
      isValid: true, // Allow on error
      riskScore: 0,
      reasons: ['Geolocation validation failed'],
      actions: ['Manual review required'],
    };
  }
}

/**
 * Calculate distance between two coordinates
 */
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

/**
 * Check if IP is in blocked networks
 */
export function isIPBlocked(ip: string): boolean {
  // Check against blocked networks
  for (const network of IP_TRACKING_CONFIG.classification.blockedNetworks) {
    if (isIPInNetwork(ip, network)) {
      return true;
    }
  }
  
  // Check activity-based blocking
  const activity = ipActivityMap.get(ip);
  if (activity && activity.blocked) {
    return true;
  }
  
  return false;
}

/**
 * Check if IP is in trusted networks
 */
export function isIPTrusted(ip: string): boolean {
  for (const network of IP_TRACKING_CONFIG.classification.trustedNetworks) {
    if (isIPInNetwork(ip, network)) {
      return true;
    }
  }
  return false;
}

/**
 * Check if IP is in a specific network
 */
function isIPInNetwork(ip: string, network: string): boolean {
  const [networkIP, prefix] = network.split('/');
  const prefixLength = parseInt(prefix);
  
  const ipInt = ipToInt(ip);
  const networkInt = ipToInt(networkIP);
  const mask = (0xFFFFFFFF << (32 - prefixLength)) >>> 0;
  
  return (ipInt & mask) === (networkInt & mask);
}

/**
 * Convert IP address to integer
 */
function ipToInt(ip: string): number {
  return ip.split('.').reduce((int, oct) => (int << 8) + parseInt(oct, 10), 0) >>> 0;
}

/**
 * Block IP address
 */
export function blockIP(ip: string, reason: string, duration?: number): void {
  const activity = ipActivityMap.get(ip) || {
    ip,
    requestCount: 0,
    firstSeen: Date.now(),
    lastSeen: Date.now(),
    userIds: new Set(),
    endpoints: {},
    userAgents: new Set(),
    statusCodes: {},
    suspicious: true,
    blocked: true,
    riskScore: 100,
    notes: [],
  };
  
  activity.blocked = true;
  activity.notes.push(`Blocked: ${reason}`);
  
  if (duration) {
    // Set unblock timer
    setTimeout(() => {
      activity.blocked = false;
      activity.notes.push(`Unblocked after ${duration}ms`);
    }, duration);
  }
  
  ipActivityMap.set(ip, activity);
  
  logSecurityEvent('ip_blocked', {
    ip,
    reason,
    duration,
    riskScore: activity.riskScore,
  });
}

/**
 * Get IP tracking statistics
 */
export function getIPTrackingStats(): {
  totalTrackedIPs: number;
  suspiciousIPs: number;
  blockedIPs: number;
  trustedIPs: number;
  highRiskCountries: number;
  vpnDetections: number;
  recentActivity: number;
} {
  const now = Date.now();
  const hourAgo = now - (60 * 60 * 1000);
  
  let suspiciousIPs = 0;
  let blockedIPs = 0;
  let vpnDetections = 0;
  let recentActivity = 0;
  
  for (const activity of ipActivityMap.values()) {
    if (activity.suspicious) suspiciousIPs++;
    if (activity.blocked) blockedIPs++;
    if (activity.lastSeen > hourAgo) recentActivity++;
  }
  
  for (const ipInfo of ipInfoCache.values()) {
    if (ipInfo.isVPN || ipInfo.isProxy) vpnDetections++;
  }
  
  const highRiskCountries = Array.from(ipInfoCache.values())
    .filter(info => IP_TRACKING_CONFIG.classification.highRiskCountries.includes(info.countryCode))
    .length;
  
  const trustedIPs = Array.from(ipActivityMap.keys())
    .filter(ip => isIPTrusted(ip))
    .length;
  
  return {
    totalTrackedIPs: ipActivityMap.size,
    suspiciousIPs,
    blockedIPs,
    trustedIPs,
    highRiskCountries,
    vpnDetections,
    recentActivity,
  };
}

/**
 * Clean up old IP tracking data
 */
export function cleanupIPTrackingData(): void {
  const now = Date.now();
  const maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
  
  // Clean up old IP activity
  for (const [ip, activity] of ipActivityMap.entries()) {
    if (now - activity.lastSeen > maxAge) {
      ipActivityMap.delete(ip);
    }
  }
  
  // Clean up old IP info cache
  for (const [ip, info] of ipInfoCache.entries()) {
    if (now - info.lastUpdated > maxAge) {
      ipInfoCache.delete(ip);
    }
  }
  
  // Clean up old location history
  for (const [userId, history] of userLocationHistory.entries()) {
    const recentHistory = history.filter(loc => now - loc.timestamp < maxAge);
    if (recentHistory.length === 0) {
      userLocationHistory.delete(userId);
    } else {
      userLocationHistory.set(userId, recentHistory);
    }
  }
  
  ipTrackingLogger.info({
    action: 'ip_tracking_cleanup',
    trackedIPs: ipActivityMap.size,
    cachedIPs: ipInfoCache.size,
    locationHistories: userLocationHistory.size,
  }, 'IP tracking data cleaned up');
}

// Set up periodic cleanup
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupIPTrackingData, 60 * 60 * 1000); // Every hour
}

// Export main functions
export const ipTracking = {
  getIPInfo,
  trackIPActivity,
  validateIPGeolocation,
  isIPBlocked,
  isIPTrusted,
  blockIP,
  getIPTrackingStats,
  cleanupIPTrackingData,
};

export default ipTracking;