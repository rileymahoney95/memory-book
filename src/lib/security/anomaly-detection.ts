import { recordSecurityMetric, getSecurityMetrics, type SecurityMetrics } from './monitoring';
import { logSecurityEvent, logError, createLogger } from '@/lib/logger';

// Anomaly detection configuration
const ANOMALY_CONFIG = {
  // Thresholds for anomaly detection
  thresholds: {
    requestFrequency: {
      normal: 10, // requests per minute
      suspicious: 50, // requests per minute
      critical: 100, // requests per minute
    },
    
    errorRate: {
      normal: 0.02, // 2% error rate
      suspicious: 0.1, // 10% error rate
      critical: 0.3, // 30% error rate
    },
    
    geographicDispersion: {
      normal: 3, // countries per day
      suspicious: 10, // countries per day
      critical: 20, // countries per day
    },
    
    userAgentDiversity: {
      normal: 5, // different user agents per hour
      suspicious: 20, // different user agents per hour
      critical: 50, // different user agents per hour
    },
    
    responseTime: {
      normal: 1000, // 1 second
      suspicious: 5000, // 5 seconds
      critical: 10000, // 10 seconds
    },
  },
  
  // Time windows for analysis
  analysisWindows: {
    realTime: 5 * 60 * 1000, // 5 minutes
    shortTerm: 60 * 60 * 1000, // 1 hour
    mediumTerm: 6 * 60 * 60 * 1000, // 6 hours
    longTerm: 24 * 60 * 60 * 1000, // 24 hours
  },
  
  // Machine learning parameters
  ml: {
    minSampleSize: 100,
    outlierThreshold: 2, // standard deviations
    patternMatchThreshold: 0.8,
    learningRate: 0.1,
  },
};

// Anomaly detection interfaces
export interface AnomalyDetectionResult {
  isAnomaly: boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
  reasons: string[];
  metrics: {
    currentValue: number;
    expectedValue: number;
    deviation: number;
  };
  actions: string[];
}

export interface UserBehaviorProfile {
  identifier: string;
  baselineMetrics: {
    requestFrequency: number;
    errorRate: number;
    responseTime: number;
    endpointPatterns: Record<string, number>;
    timingPatterns: Record<string, number>;
  };
  lastUpdated: number;
  sampleSize: number;
}

export interface SecurityPattern {
  id: string;
  type: 'attack' | 'reconnaissance' | 'abuse' | 'anomaly';
  pattern: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  indicators: string[];
  confidence: number;
  lastSeen: number;
  frequency: number;
}

// In-memory storage for user behavior profiles
const userProfiles = new Map<string, UserBehaviorProfile>();
const knownPatterns = new Map<string, SecurityPattern>();

// Anomaly detection logger
const anomalyLogger = createLogger({ module: 'anomaly-detection' });

/**
 * Initialize known attack patterns
 */
function initializeKnownPatterns(): void {
  const patterns: SecurityPattern[] = [
    {
      id: 'sql_injection_scan',
      type: 'attack',
      pattern: 'multiple SQL injection attempts',
      description: 'Detected SQL injection scanning patterns',
      severity: 'high',
      indicators: ['union', 'select', 'drop', 'exec', 'script'],
      confidence: 0.9,
      lastSeen: 0,
      frequency: 0,
    },
    {
      id: 'xss_probe',
      type: 'attack',
      pattern: 'XSS probing attempts',
      description: 'Detected XSS vulnerability probing',
      severity: 'high',
      indicators: ['<script', 'javascript:', 'onload', 'onerror'],
      confidence: 0.85,
      lastSeen: 0,
      frequency: 0,
    },
    {
      id: 'directory_traversal',
      type: 'attack',
      pattern: 'Directory traversal attempts',
      description: 'Detected path traversal scanning',
      severity: 'medium',
      indicators: ['../', '..\\', '%2e%2e', '%2f', '%5c'],
      confidence: 0.8,
      lastSeen: 0,
      frequency: 0,
    },
    {
      id: 'brute_force_auth',
      type: 'attack',
      pattern: 'Brute force authentication',
      description: 'Rapid authentication attempts detected',
      severity: 'critical',
      indicators: ['multiple failed logins', 'rapid requests'],
      confidence: 0.95,
      lastSeen: 0,
      frequency: 0,
    },
    {
      id: 'bot_reconnaissance',
      type: 'reconnaissance',
      pattern: 'Automated reconnaissance',
      description: 'Automated scanning or enumeration detected',
      severity: 'medium',
      indicators: ['sequential requests', 'common paths', 'bot user agent'],
      confidence: 0.7,
      lastSeen: 0,
      frequency: 0,
    },
  ];
  
  patterns.forEach(pattern => {
    knownPatterns.set(pattern.id, pattern);
  });
}

// Initialize patterns on module load
initializeKnownPatterns();

/**
 * Track security event for anomaly detection
 */
export function trackSecurityEvent(
  eventType: string,
  identifier: string,
  metadata: Record<string, any> = {}
): void {
  // Record in monitoring system
  recordSecurityMetric(eventType, identifier, metadata);
  
  // Perform real-time anomaly detection
  const anomalyResult = detectRealTimeAnomaly(eventType, identifier, metadata);
  
  if (anomalyResult.isAnomaly) {
    // Log anomaly
    anomalyLogger.warn({
      action: 'anomaly_detected',
      eventType,
      identifier,
      severity: anomalyResult.severity,
      confidence: anomalyResult.confidence,
      reasons: anomalyResult.reasons,
      metadata,
    }, `Anomaly detected: ${eventType} from ${identifier}`);
    
    // Take automated action based on severity
    if (anomalyResult.severity === 'critical') {
      // Immediately block or throttle
      recordSecurityMetric('anomaly_critical_action', identifier, {
        originalEvent: eventType,
        actions: anomalyResult.actions,
        confidence: anomalyResult.confidence,
      });
    }
  }
  
  // Update user behavior profile
  updateUserBehaviorProfile(identifier, eventType, metadata);
  
  // Check for known attack patterns
  checkForKnownPatterns(eventType, identifier, metadata);
}

/**
 * Detect real-time anomalies
 */
function detectRealTimeAnomaly(
  eventType: string,
  identifier: string,
  metadata: Record<string, any>
): AnomalyDetectionResult {
  const now = Date.now();
  const recentMetrics = getSecurityMetrics(
    undefined,
    identifier,
    ANOMALY_CONFIG.analysisWindows.realTime
  );
  
  const reasons: string[] = [];
  let maxSeverity: 'low' | 'medium' | 'high' | 'critical' = 'low';
  let totalConfidence = 0;
  let anomalyCount = 0;
  
  // Check request frequency
  const requestFrequency = recentMetrics.length / (ANOMALY_CONFIG.analysisWindows.realTime / 60000);
  if (requestFrequency > ANOMALY_CONFIG.thresholds.requestFrequency.critical) {
    reasons.push(`Extremely high request frequency: ${requestFrequency.toFixed(1)} req/min`);
    maxSeverity = 'critical';
    totalConfidence += 0.95;
    anomalyCount++;
  } else if (requestFrequency > ANOMALY_CONFIG.thresholds.requestFrequency.suspicious) {
    reasons.push(`High request frequency: ${requestFrequency.toFixed(1)} req/min`);
    maxSeverity = maxSeverity === 'low' ? 'medium' : maxSeverity;
    totalConfidence += 0.8;
    anomalyCount++;
  }
  
  // Check error rate
  const errorEvents = recentMetrics.filter(m => m.severity === 'high').length;
  const errorRate = errorEvents / Math.max(recentMetrics.length, 1);
  if (errorRate > ANOMALY_CONFIG.thresholds.errorRate.critical) {
    reasons.push(`Critical error rate: ${(errorRate * 100).toFixed(1)}%`);
    maxSeverity = 'critical';
    totalConfidence += 0.9;
    anomalyCount++;
  } else if (errorRate > ANOMALY_CONFIG.thresholds.errorRate.suspicious) {
    reasons.push(`High error rate: ${(errorRate * 100).toFixed(1)}%`);
    maxSeverity = maxSeverity === 'low' ? 'medium' : maxSeverity;
    totalConfidence += 0.7;
    anomalyCount++;
  }
  
  // Check for rapid successive events
  const eventTimes = recentMetrics.map(m => m.timestamp).sort((a, b) => b - a);
  const rapidEvents = eventTimes.filter((time, index) => {
    if (index === 0) return false;
    return eventTimes[index - 1] - time < 1000; // Less than 1 second apart
  });
  
  if (rapidEvents.length > 5) {
    reasons.push(`Rapid successive events: ${rapidEvents.length} events within seconds`);
    maxSeverity = maxSeverity === 'low' ? 'high' : maxSeverity;
    totalConfidence += 0.85;
    anomalyCount++;
  }
  
  // Check user agent patterns
  const userAgents = new Set(recentMetrics.map(m => m.metadata.userAgent).filter(Boolean));
  if (userAgents.size > ANOMALY_CONFIG.thresholds.userAgentDiversity.suspicious) {
    reasons.push(`High user agent diversity: ${userAgents.size} different user agents`);
    maxSeverity = maxSeverity === 'low' ? 'medium' : maxSeverity;
    totalConfidence += 0.6;
    anomalyCount++;
  }
  
  // Calculate final confidence
  const finalConfidence = anomalyCount > 0 ? totalConfidence / anomalyCount : 0;
  const isAnomaly = reasons.length > 0;
  
  // Determine actions
  const actions: string[] = [];
  if (isAnomaly) {
    actions.push('Monitor closely');
    if (maxSeverity === 'high' || maxSeverity === 'critical') {
      actions.push('Apply rate limiting');
    }
    if (maxSeverity === 'critical') {
      actions.push('Consider IP blocking');
      actions.push('Alert security team');
    }
  }
  
  return {
    isAnomaly,
    severity: maxSeverity,
    confidence: finalConfidence,
    reasons,
    metrics: {
      currentValue: requestFrequency,
      expectedValue: ANOMALY_CONFIG.thresholds.requestFrequency.normal,
      deviation: requestFrequency - ANOMALY_CONFIG.thresholds.requestFrequency.normal,
    },
    actions,
  };
}

/**
 * Update user behavior profile
 */
function updateUserBehaviorProfile(
  identifier: string,
  eventType: string,
  metadata: Record<string, any>
): void {
  const now = Date.now();
  
  let profile = userProfiles.get(identifier);
  if (!profile) {
    profile = {
      identifier,
      baselineMetrics: {
        requestFrequency: 0,
        errorRate: 0,
        responseTime: 0,
        endpointPatterns: {},
        timingPatterns: {},
      },
      lastUpdated: now,
      sampleSize: 0,
    };
    userProfiles.set(identifier, profile);
  }
  
  // Update frequency metrics
  const recentMetrics = getSecurityMetrics(
    undefined,
    identifier,
    ANOMALY_CONFIG.analysisWindows.shortTerm
  );
  
  profile.baselineMetrics.requestFrequency = recentMetrics.length / (ANOMALY_CONFIG.analysisWindows.shortTerm / 60000);
  
  // Update error rate
  const errorEvents = recentMetrics.filter(m => m.severity === 'high').length;
  profile.baselineMetrics.errorRate = errorEvents / Math.max(recentMetrics.length, 1);
  
  // Update endpoint patterns
  if (metadata.endpoint) {
    profile.baselineMetrics.endpointPatterns[metadata.endpoint] = 
      (profile.baselineMetrics.endpointPatterns[metadata.endpoint] || 0) + 1;
  }
  
  // Update timing patterns (hour of day)
  const hour = new Date().getHours();
  profile.baselineMetrics.timingPatterns[hour] = 
    (profile.baselineMetrics.timingPatterns[hour] || 0) + 1;
  
  profile.lastUpdated = now;
  profile.sampleSize++;
  
  // Clean up old profiles
  if (profile.sampleSize > 10000) {
    // Reset profile to prevent memory issues
    profile.sampleSize = 1000;
    profile.baselineMetrics.endpointPatterns = {};
    profile.baselineMetrics.timingPatterns = {};
  }
}

/**
 * Check for known attack patterns
 */
function checkForKnownPatterns(
  eventType: string,
  identifier: string,
  metadata: Record<string, any>
): void {
  const searchText = JSON.stringify(metadata).toLowerCase();
  
  for (const [patternId, pattern] of knownPatterns.entries()) {
    const matches = pattern.indicators.filter(indicator => 
      searchText.includes(indicator.toLowerCase())
    );
    
    if (matches.length > 0) {
      const confidence = matches.length / pattern.indicators.length;
      
      if (confidence >= ANOMALY_CONFIG.ml.patternMatchThreshold) {
        // Pattern matched
        pattern.frequency++;
        pattern.lastSeen = Date.now();
        
        logSecurityEvent('attack_pattern_detected', {
          patternId,
          patternType: pattern.type,
          description: pattern.description,
          confidence,
          matches,
          identifier,
          eventType,
          metadata,
        });
        
        // Record as security metric
        recordSecurityMetric('attack_pattern_detected', identifier, {
          patternId,
          patternType: pattern.type,
          confidence,
          matches,
          severity: pattern.severity,
        });
      }
    }
  }
}

/**
 * Detect behavioral anomalies using baseline comparison
 */
export function detectBehavioralAnomaly(
  identifier: string,
  currentMetrics: Record<string, number>
): AnomalyDetectionResult {
  const profile = userProfiles.get(identifier);
  
  if (!profile || profile.sampleSize < ANOMALY_CONFIG.ml.minSampleSize) {
    return {
      isAnomaly: false,
      severity: 'low',
      confidence: 0,
      reasons: ['Insufficient baseline data'],
      metrics: {
        currentValue: 0,
        expectedValue: 0,
        deviation: 0,
      },
      actions: ['Continue monitoring'],
    };
  }
  
  const reasons: string[] = [];
  let maxSeverity: 'low' | 'medium' | 'high' | 'critical' = 'low';
  let totalConfidence = 0;
  let anomalyCount = 0;
  
  // Check request frequency deviation
  const expectedFreq = profile.baselineMetrics.requestFrequency;
  const currentFreq = currentMetrics.requestFrequency || 0;
  const freqDeviation = Math.abs(currentFreq - expectedFreq) / Math.max(expectedFreq, 1);
  
  if (freqDeviation > ANOMALY_CONFIG.ml.outlierThreshold) {
    reasons.push(`Request frequency deviation: ${(freqDeviation * 100).toFixed(1)}%`);
    maxSeverity = freqDeviation > 5 ? 'high' : 'medium';
    totalConfidence += 0.8;
    anomalyCount++;
  }
  
  // Check error rate deviation
  const expectedError = profile.baselineMetrics.errorRate;
  const currentError = currentMetrics.errorRate || 0;
  const errorDeviation = Math.abs(currentError - expectedError) / Math.max(expectedError, 0.01);
  
  if (errorDeviation > ANOMALY_CONFIG.ml.outlierThreshold && currentError > 0.1) {
    reasons.push(`Error rate deviation: ${(errorDeviation * 100).toFixed(1)}%`);
    maxSeverity = errorDeviation > 10 ? 'high' : 'medium';
    totalConfidence += 0.9;
    anomalyCount++;
  }
  
  const finalConfidence = anomalyCount > 0 ? totalConfidence / anomalyCount : 0;
  const isAnomaly = reasons.length > 0;
  
  return {
    isAnomaly,
    severity: maxSeverity,
    confidence: finalConfidence,
    reasons,
    metrics: {
      currentValue: currentFreq,
      expectedValue: expectedFreq,
      deviation: freqDeviation,
    },
    actions: isAnomaly ? ['Investigate behavior change', 'Monitor closely'] : [],
  };
}

/**
 * Get anomaly detection statistics
 */
export function getAnomalyStats(): {
  totalProfiles: number;
  totalPatterns: number;
  recentAnomalies: number;
  patternMatches: Array<{
    patternId: string;
    frequency: number;
    lastSeen: number;
    severity: string;
  }>;
} {
  const recentAnomalies = getSecurityMetrics(
    'anomaly_detected',
    undefined,
    ANOMALY_CONFIG.analysisWindows.shortTerm
  ).length;
  
  const patternMatches = Array.from(knownPatterns.values()).map(pattern => ({
    patternId: pattern.id,
    frequency: pattern.frequency,
    lastSeen: pattern.lastSeen,
    severity: pattern.severity,
  }));
  
  return {
    totalProfiles: userProfiles.size,
    totalPatterns: knownPatterns.size,
    recentAnomalies,
    patternMatches,
  };
}

/**
 * Clean up old behavior profiles
 */
export function cleanupBehaviorProfiles(): void {
  const cutoff = Date.now() - ANOMALY_CONFIG.analysisWindows.longTerm;
  
  for (const [identifier, profile] of userProfiles.entries()) {
    if (profile.lastUpdated < cutoff) {
      userProfiles.delete(identifier);
    }
  }
  
  anomalyLogger.info({
    action: 'behavior_profiles_cleanup',
    remainingProfiles: userProfiles.size,
  }, 'Behavior profiles cleaned up');
}

// Set up periodic cleanup
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupBehaviorProfiles, 60 * 60 * 1000); // Every hour
}

// Export the main functions
export const anomalyDetection = {
  trackSecurityEvent,
  detectBehavioralAnomaly,
  getAnomalyStats,
  cleanupBehaviorProfiles,
};

export default anomalyDetection;