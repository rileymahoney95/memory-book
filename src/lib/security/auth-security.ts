import { Session } from 'next-auth';
import { logSecurityEvent, logError, createLogger } from '@/lib/logger';
import { recordSecurityMetric } from './monitoring';

// Enhanced authentication security configuration
const AUTH_SECURITY_CONFIG = {
  // Session security settings
  session: {
    rotationInterval: 30 * 60 * 1000, // 30 minutes
    maxConcurrentSessions: 5,
    deviceTrackingEnabled: true,
    ipTrackingEnabled: true,
    geoTrackingEnabled: true,
  },
  
  // Suspicious activity thresholds
  suspiciousActivity: {
    maxFailedAttempts: 5,
    lockoutDuration: 15 * 60 * 1000, // 15 minutes
    maxSessionsPerIP: 10,
    maxSessionsPerDevice: 3,
    unusualLocationThreshold: 100, // km
  },
  
  // Security monitoring
  monitoring: {
    trackLoginAttempts: true,
    trackDeviceChanges: true,
    trackLocationChanges: true,
    trackConcurrentSessions: true,
  },
};

// Enhanced session interface
export interface EnhancedSession extends Session {
  sessionId: string;
  deviceInfo: DeviceInfo;
  locationInfo: LocationInfo;
  securityMetrics: SessionSecurityMetrics;
  lastRotated: number;
  createdAt: number;
}

export interface DeviceInfo {
  fingerprint: string;
  userAgent: string;
  platform: string;
  browser: string;
  os: string;
  isMobile: boolean;
  screenResolution: string;
  timezone: string;
  language: string;
}

export interface LocationInfo {
  ip: string;
  country: string;
  city: string;
  region: string;
  latitude?: number;
  longitude?: number;
  isp?: string;
  organization?: string;
  timezone?: string;
}

export interface SessionSecurityMetrics {
  loginAttempts: number;
  failedAttempts: number;
  lastActivity: number;
  suspiciousActivities: string[];
  riskScore: number;
  deviceChanges: number;
  locationChanges: number;
}

export interface AuthSecurityResult {
  allowed: boolean;
  reason?: string;
  riskScore: number;
  actions: string[];
  requiresVerification: boolean;
}

// In-memory storage for session tracking
const activeSessions = new Map<string, EnhancedSession>();
const deviceFingerprints = new Map<string, Set<string>>(); // userId -> device fingerprints
const suspiciousIPs = new Map<string, { attempts: number; lastAttempt: number }>();
const accountLockouts = new Map<string, { lockedUntil: number; attempts: number }>();

// Authentication security logger
const authSecurityLogger = createLogger({ module: 'auth-security' });

/**
 * Generate device fingerprint from request headers
 */
export function generateDeviceFingerprint(request: Request): DeviceInfo {
  const userAgent = request.headers.get('user-agent') || '';
  const acceptLanguage = request.headers.get('accept-language') || '';
  const acceptEncoding = request.headers.get('accept-encoding') || '';
  
  // Parse user agent for device information
  const deviceInfo = parseUserAgent(userAgent);
  
  // Create fingerprint hash
  const fingerprintData = `${userAgent}|${acceptLanguage}|${acceptEncoding}|${deviceInfo.platform}|${deviceInfo.browser}`;
  const fingerprint = hashString(fingerprintData);
  
  return {
    fingerprint,
    userAgent,
    platform: deviceInfo.platform,
    browser: deviceInfo.browser,
    os: deviceInfo.os,
    isMobile: deviceInfo.isMobile,
    screenResolution: '', // Would need client-side data
    timezone: '', // Would need client-side data
    language: acceptLanguage.split(',')[0] || '',
  };
}

/**
 * Parse user agent string for device information
 */
function parseUserAgent(userAgent: string): {
  platform: string;
  browser: string;
  os: string;
  isMobile: boolean;
} {
  const ua = userAgent.toLowerCase();
  
  // Detect mobile
  const isMobile = /mobile|android|iphone|ipad|phone|tablet/i.test(ua);
  
  // Detect platform
  let platform = 'unknown';
  if (ua.includes('windows')) platform = 'windows';
  else if (ua.includes('macintosh') || ua.includes('mac os')) platform = 'macos';
  else if (ua.includes('linux')) platform = 'linux';
  else if (ua.includes('android')) platform = 'android';
  else if (ua.includes('iphone') || ua.includes('ipad')) platform = 'ios';
  
  // Detect browser
  let browser = 'unknown';
  if (ua.includes('chrome') && !ua.includes('edg')) browser = 'chrome';
  else if (ua.includes('firefox')) browser = 'firefox';
  else if (ua.includes('safari') && !ua.includes('chrome')) browser = 'safari';
  else if (ua.includes('edg')) browser = 'edge';
  else if (ua.includes('opera')) browser = 'opera';
  
  // Detect OS
  let os = platform;
  if (ua.includes('windows nt 10.0')) os = 'windows 10';
  else if (ua.includes('windows nt 6.3')) os = 'windows 8.1';
  else if (ua.includes('windows nt 6.1')) os = 'windows 7';
  else if (ua.includes('mac os x')) {
    const macVersion = ua.match(/mac os x ([\d._]+)/);
    os = macVersion ? `macOS ${macVersion[1].replace(/_/g, '.')}` : 'macOS';
  }
  
  return { platform, browser, os, isMobile };
}

/**
 * Simple hash function for fingerprinting
 */
function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(36);
}

/**
 * Extract location information from request
 */
export function extractLocationInfo(request: Request): LocationInfo {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || 
             request.headers.get('x-real-ip') || 
             'unknown';
  
  // In production, you would use a GeoIP service
  // For now, return basic IP information
  return {
    ip,
    country: 'unknown',
    city: 'unknown',
    region: 'unknown',
    isp: 'unknown',
    organization: 'unknown',
  };
}

/**
 * Validate authentication security before login
 */
export function validateAuthSecurity(
  userId: string,
  request: Request,
  loginAttempt: boolean = false
): AuthSecurityResult {
  const deviceInfo = generateDeviceFingerprint(request);
  const locationInfo = extractLocationInfo(request);
  
  let riskScore = 0;
  const actions: string[] = [];
  const reasons: string[] = [];
  
  // Check account lockout
  const lockout = accountLockouts.get(userId);
  if (lockout && Date.now() < lockout.lockedUntil) {
    return {
      allowed: false,
      reason: 'Account temporarily locked due to suspicious activity',
      riskScore: 100,
      actions: ['Account locked', 'Wait for lockout to expire'],
      requiresVerification: true,
    };
  }
  
  // Check IP-based suspicious activity
  const ipActivity = suspiciousIPs.get(locationInfo.ip);
  if (ipActivity && ipActivity.attempts >= AUTH_SECURITY_CONFIG.suspiciousActivity.maxFailedAttempts) {
    riskScore += 30;
    reasons.push('Suspicious IP activity detected');
    actions.push('Monitor IP activity');
  }
  
  // Check device fingerprint
  const userDevices = deviceFingerprints.get(userId);
  if (userDevices && !userDevices.has(deviceInfo.fingerprint)) {
    riskScore += 20;
    reasons.push('New device detected');
    actions.push('Verify device');
  }
  
  // Check concurrent sessions
  const userSessions = Array.from(activeSessions.values()).filter(s => s.user?.id === userId);
  if (userSessions.length >= AUTH_SECURITY_CONFIG.session.maxConcurrentSessions) {
    riskScore += 15;
    reasons.push('Maximum concurrent sessions reached');
    actions.push('Terminate oldest session');
  }
  
  // Check location changes
  if (userSessions.length > 0) {
    const lastSession = userSessions[userSessions.length - 1];
    if (lastSession.locationInfo.country !== locationInfo.country) {
      riskScore += 25;
      reasons.push('Location change detected');
      actions.push('Verify location');
    }
  }
  
  // Log authentication attempt
  if (loginAttempt) {
    logSecurityEvent('authentication_attempt', {
      userId,
      deviceFingerprint: deviceInfo.fingerprint,
      ip: locationInfo.ip,
      country: locationInfo.country,
      userAgent: deviceInfo.userAgent,
      riskScore,
      reasons,
    });
  }
  
  const requiresVerification = riskScore > 30;
  const allowed = riskScore < 70; // Block if risk score is too high
  
  return {
    allowed,
    reason: reasons.length > 0 ? reasons.join('; ') : undefined,
    riskScore,
    actions,
    requiresVerification,
  };
}

/**
 * Create enhanced session with security tracking
 */
export function createEnhancedSession(
  session: Session,
  request: Request
): EnhancedSession {
  const deviceInfo = generateDeviceFingerprint(request);
  const locationInfo = extractLocationInfo(request);
  const sessionId = crypto.randomUUID();
  const now = Date.now();
  
  const enhancedSession: EnhancedSession = {
    ...session,
    sessionId,
    deviceInfo,
    locationInfo,
    securityMetrics: {
      loginAttempts: 1,
      failedAttempts: 0,
      lastActivity: now,
      suspiciousActivities: [],
      riskScore: 0,
      deviceChanges: 0,
      locationChanges: 0,
    },
    lastRotated: now,
    createdAt: now,
  };
  
  // Store session
  activeSessions.set(sessionId, enhancedSession);
  
  // Track device fingerprint
  if (session.user?.id) {
    if (!deviceFingerprints.has(session.user.id)) {
      deviceFingerprints.set(session.user.id, new Set());
    }
    deviceFingerprints.get(session.user.id)!.add(deviceInfo.fingerprint);
  }
  
  // Log session creation
  logSecurityEvent('session_created', {
    sessionId,
    userId: session.user?.id,
    deviceFingerprint: deviceInfo.fingerprint,
    ip: locationInfo.ip,
    country: locationInfo.country,
    userAgent: deviceInfo.userAgent,
  });
  
  return enhancedSession;
}

/**
 * Rotate session for security
 */
export function rotateSession(sessionId: string): string | null {
  const session = activeSessions.get(sessionId);
  if (!session) return null;
  
  const now = Date.now();
  
  // Check if rotation is needed
  if (now - session.lastRotated < AUTH_SECURITY_CONFIG.session.rotationInterval) {
    return sessionId; // No rotation needed
  }
  
  // Create new session ID
  const newSessionId = crypto.randomUUID();
  
  // Update session
  session.sessionId = newSessionId;
  session.lastRotated = now;
  session.securityMetrics.lastActivity = now;
  
  // Move to new session ID
  activeSessions.delete(sessionId);
  activeSessions.set(newSessionId, session);
  
  // Log session rotation
  logSecurityEvent('session_rotated', {
    oldSessionId: sessionId,
    newSessionId,
    userId: session.user?.id,
    deviceFingerprint: session.deviceInfo.fingerprint,
  });
  
  return newSessionId;
}

/**
 * Record failed authentication attempt
 */
export function recordFailedAuth(
  identifier: string, // userId or IP
  request: Request,
  reason: string
): void {
  const locationInfo = extractLocationInfo(request);
  const deviceInfo = generateDeviceFingerprint(request);
  
  // Update IP-based tracking
  const ipActivity = suspiciousIPs.get(locationInfo.ip) || { attempts: 0, lastAttempt: 0 };
  ipActivity.attempts++;
  ipActivity.lastAttempt = Date.now();
  suspiciousIPs.set(locationInfo.ip, ipActivity);
  
  // Update account-based tracking if user ID is available
  if (identifier && identifier !== locationInfo.ip) {
    const lockout = accountLockouts.get(identifier) || { lockedUntil: 0, attempts: 0 };
    lockout.attempts++;
    
    if (lockout.attempts >= AUTH_SECURITY_CONFIG.suspiciousActivity.maxFailedAttempts) {
      lockout.lockedUntil = Date.now() + AUTH_SECURITY_CONFIG.suspiciousActivity.lockoutDuration;
    }
    
    accountLockouts.set(identifier, lockout);
  }
  
  // Log failed attempt
  logSecurityEvent('authentication_failure', {
    identifier,
    reason,
    ip: locationInfo.ip,
    country: locationInfo.country,
    deviceFingerprint: deviceInfo.fingerprint,
    userAgent: deviceInfo.userAgent,
    attempts: ipActivity.attempts,
  });
  
  // Record security metric
  recordSecurityMetric('authentication_failure', identifier, {
    reason,
    ip: locationInfo.ip,
    attempts: ipActivity.attempts,
    deviceFingerprint: deviceInfo.fingerprint,
  });
}

/**
 * Validate session security during requests
 */
export function validateSessionSecurity(
  sessionId: string,
  request: Request
): AuthSecurityResult {
  const session = activeSessions.get(sessionId);
  if (!session) {
    return {
      allowed: false,
      reason: 'Session not found',
      riskScore: 100,
      actions: ['Redirect to login'],
      requiresVerification: false,
    };
  }
  
  const deviceInfo = generateDeviceFingerprint(request);
  const locationInfo = extractLocationInfo(request);
  let riskScore = 0;
  const actions: string[] = [];
  const reasons: string[] = [];
  
  // Check device fingerprint match
  if (session.deviceInfo.fingerprint !== deviceInfo.fingerprint) {
    riskScore += 40;
    reasons.push('Device fingerprint mismatch');
    actions.push('Verify device', 'Terminate session');
    
    session.securityMetrics.deviceChanges++;
    session.securityMetrics.suspiciousActivities.push('device_change');
  }
  
  // Check IP address changes
  if (session.locationInfo.ip !== locationInfo.ip) {
    riskScore += 20;
    reasons.push('IP address change');
    actions.push('Verify location');
    
    session.securityMetrics.locationChanges++;
    session.securityMetrics.suspiciousActivities.push('location_change');
  }
  
  // Check session age
  const sessionAge = Date.now() - session.createdAt;
  const maxSessionAge = 24 * 60 * 60 * 1000; // 24 hours
  if (sessionAge > maxSessionAge) {
    riskScore += 30;
    reasons.push('Session too old');
    actions.push('Force re-authentication');
  }
  
  // Update session activity
  session.securityMetrics.lastActivity = Date.now();
  session.securityMetrics.riskScore = riskScore;
  
  // Log suspicious activity
  if (riskScore > 30) {
    logSecurityEvent('session_suspicious_activity', {
      sessionId,
      userId: session.user?.id,
      riskScore,
      reasons,
      deviceFingerprint: deviceInfo.fingerprint,
      ip: locationInfo.ip,
    });
  }
  
  const requiresVerification = riskScore > 30;
  const allowed = riskScore < 70;
  
  return {
    allowed,
    reason: reasons.length > 0 ? reasons.join('; ') : undefined,
    riskScore,
    actions,
    requiresVerification,
  };
}

/**
 * Clean up expired sessions and security data
 */
export function cleanupSecurityData(): void {
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000; // 24 hours
  
  // Clean up expired sessions
  for (const [sessionId, session] of activeSessions.entries()) {
    if (now - session.securityMetrics.lastActivity > maxAge) {
      activeSessions.delete(sessionId);
    }
  }
  
  // Clean up expired IP attempts
  for (const [ip, activity] of suspiciousIPs.entries()) {
    if (now - activity.lastAttempt > maxAge) {
      suspiciousIPs.delete(ip);
    }
  }
  
  // Clean up expired lockouts
  for (const [userId, lockout] of accountLockouts.entries()) {
    if (now > lockout.lockedUntil) {
      accountLockouts.delete(userId);
    }
  }
  
  authSecurityLogger.info({
    action: 'security_data_cleanup',
    activeSessions: activeSessions.size,
    suspiciousIPs: suspiciousIPs.size,
    accountLockouts: accountLockouts.size,
  }, 'Security data cleaned up');
}

/**
 * Get security statistics
 */
export function getSecurityStats(): {
  activeSessions: number;
  suspiciousIPs: number;
  accountLockouts: number;
  deviceFingerprints: number;
  recentFailures: number;
} {
  const now = Date.now();
  const hourAgo = now - (60 * 60 * 1000);
  
  const recentFailures = Array.from(suspiciousIPs.values())
    .filter(activity => activity.lastAttempt > hourAgo)
    .reduce((sum, activity) => sum + activity.attempts, 0);
  
  return {
    activeSessions: activeSessions.size,
    suspiciousIPs: suspiciousIPs.size,
    accountLockouts: accountLockouts.size,
    deviceFingerprints: Array.from(deviceFingerprints.values()).reduce((sum, set) => sum + set.size, 0),
    recentFailures,
  };
}

// Set up periodic cleanup
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupSecurityData, 60 * 60 * 1000); // Every hour
}

// Export main functions
export const authSecurity = {
  validateAuthSecurity,
  createEnhancedSession,
  rotateSession,
  recordFailedAuth,
  validateSessionSecurity,
  generateDeviceFingerprint,
  extractLocationInfo,
  cleanupSecurityData,
  getSecurityStats,
};

export default authSecurity;