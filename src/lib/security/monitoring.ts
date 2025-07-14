import { createLogger } from '@/lib/logger';

// Security monitoring configuration
const MONITORING_CONFIG = {
  // Alert thresholds
  thresholds: {
    rateLimitViolations: 10, // per hour
    failedAuthAttempts: 5, // per 15 minutes
    suspiciousRequests: 20, // per hour
    errorRate: 0.1, // 10% error rate
    responseTime: 5000, // 5 seconds
  },
  
  // Time windows for analysis
  timeWindows: {
    short: 15 * 60 * 1000, // 15 minutes
    medium: 60 * 60 * 1000, // 1 hour
    long: 24 * 60 * 60 * 1000, // 24 hours
  },
  
  // Security event types
  eventTypes: {
    HIGH_SEVERITY: ['authentication_failure', 'authorization_failure', 'suspicious_activity_detected'],
    MEDIUM_SEVERITY: ['rate_limit_exceeded', 'input_security_threat_detected', 'cors_violation'],
    LOW_SEVERITY: ['request_size_exceeded', 'progressive_penalty_applied'],
  },
};

// Security metrics interface
export interface SecurityMetrics {
  timestamp: number;
  eventType: string;
  severity: 'high' | 'medium' | 'low';
  identifier: string;
  metadata: Record<string, unknown>;
  endpoint?: string;
  userAgent?: string;
  ip?: string;
  count?: number;
}

// Alert interface
export interface SecurityAlert {
  id: string;
  title: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  timestamp: number;
  resolved: boolean;
  metadata: Record<string, unknown>;
  actions: string[];
}

// In-memory storage for security metrics (in production, use Redis or database)
const securityMetrics = new Map<string, SecurityMetrics[]>();
const activeAlerts = new Map<string, SecurityAlert>();

// Security monitoring logger
const securityLogger = createLogger({ module: 'security-monitoring' });

/**
 * Record security metric
 */
export function recordSecurityMetric(
  eventType: string,
  identifier: string,
  metadata: Record<string, unknown> = {}
): void {
  const severity = getSeverityForEvent(eventType);
  const timestamp = Date.now();
  
  const metric: SecurityMetrics = {
    timestamp,
    eventType,
    severity,
    identifier,
    metadata,
    endpoint: metadata.endpoint as string,
    userAgent: metadata.userAgent as string,
    ip: metadata.ip as string,
    count: (metadata.count as number) || 1,
  };
  
  // Store metric
  const key = `${eventType}:${identifier}`;
  if (!securityMetrics.has(key)) {
    securityMetrics.set(key, []);
  }
  
  const metrics = securityMetrics.get(key)!;
  metrics.push(metric);
  
  // Clean up old metrics (keep only last 24 hours)
  const cutoff = timestamp - MONITORING_CONFIG.timeWindows.long;
  securityMetrics.set(key, metrics.filter(m => m.timestamp > cutoff));
  
  // Log security event
  securityLogger.info({
    action: 'security_metric_recorded',
    eventType,
    severity,
    identifier,
    metadata,
  }, `Security metric recorded: ${eventType}`);
  
  // Check for threshold violations
  checkThresholds(eventType, identifier, metrics);
}

/**
 * Get severity level for event type
 */
function getSeverityForEvent(eventType: string): 'high' | 'medium' | 'low' {
  if (MONITORING_CONFIG.eventTypes.HIGH_SEVERITY.includes(eventType)) {
    return 'high';
  } else if (MONITORING_CONFIG.eventTypes.MEDIUM_SEVERITY.includes(eventType)) {
    return 'medium';
  } else {
    return 'low';
  }
}

/**
 * Check thresholds and create alerts
 */
function checkThresholds(
  eventType: string,
  identifier: string,
  metrics: SecurityMetrics[]
): void {
  const now = Date.now();
  
  // Check rate limit violations
  if (eventType === 'rate_limit_exceeded') {
    const hourlyMetrics = metrics.filter(m => now - m.timestamp < MONITORING_CONFIG.timeWindows.medium);
    if (hourlyMetrics.length >= MONITORING_CONFIG.thresholds.rateLimitViolations) {
      createAlert({
        id: `rate_limit_${identifier}_${now}`,
        title: 'Excessive Rate Limit Violations',
        description: `${identifier} has exceeded rate limits ${hourlyMetrics.length} times in the last hour`,
        severity: 'high',
        timestamp: now,
        resolved: false,
        metadata: {
          eventType,
          identifier,
          count: hourlyMetrics.length,
          timeWindow: 'hour',
        },
        actions: ['Block IP/User', 'Investigate Activity', 'Review Rate Limits'],
      });
    }
  }
  
  // Check failed authentication attempts
  if (eventType === 'authentication_failure') {
    const shortTermMetrics = metrics.filter(m => now - m.timestamp < MONITORING_CONFIG.timeWindows.short);
    if (shortTermMetrics.length >= MONITORING_CONFIG.thresholds.failedAuthAttempts) {
      createAlert({
        id: `auth_failure_${identifier}_${now}`,
        title: 'Brute Force Attack Detected',
        description: `${identifier} has ${shortTermMetrics.length} failed authentication attempts in 15 minutes`,
        severity: 'critical',
        timestamp: now,
        resolved: false,
        metadata: {
          eventType,
          identifier,
          count: shortTermMetrics.length,
          timeWindow: 'short',
        },
        actions: ['Block IP/User', 'Alert Admin', 'Investigate Source'],
      });
    }
  }
  
  // Check suspicious activity
  if (eventType === 'suspicious_activity_detected') {
    const hourlyMetrics = metrics.filter(m => now - m.timestamp < MONITORING_CONFIG.timeWindows.medium);
    if (hourlyMetrics.length >= MONITORING_CONFIG.thresholds.suspiciousRequests) {
      createAlert({
        id: `suspicious_activity_${identifier}_${now}`,
        title: 'Potential Security Scan',
        description: `${identifier} has triggered ${hourlyMetrics.length} suspicious activity detections in the last hour`,
        severity: 'high',
        timestamp: now,
        resolved: false,
        metadata: {
          eventType,
          identifier,
          count: hourlyMetrics.length,
          timeWindow: 'hour',
        },
        actions: ['Block IP', 'Investigate Pattern', 'Review Security Rules'],
      });
    }
  }
}

/**
 * Create security alert
 */
function createAlert(alert: SecurityAlert): void {
  activeAlerts.set(alert.id, alert);
  
  securityLogger.warn({
    action: 'security_alert_created',
    alertId: alert.id,
    title: alert.title,
    severity: alert.severity,
    metadata: alert.metadata,
  }, `Security alert created: ${alert.title}`);
  
  // In production, send to external alerting system
  if (process.env.NODE_ENV === 'production') {
    sendToAlertingSystem(alert);
  }
}

/**
 * Send alert to external alerting system
 */
function sendToAlertingSystem(alert: SecurityAlert): void {
  // This would integrate with services like:
  // - Slack/Discord webhooks
  // - Email notifications
  // - SMS alerts
  // - PagerDuty
  // - Datadog/New Relic
  
  securityLogger.info({
    action: 'external_alert_sent',
    alertId: alert.id,
    severity: alert.severity,
  }, `Alert sent to external system: ${alert.title}`);
}

/**
 * Get security metrics for analysis
 */
export function getSecurityMetrics(
  eventType?: string,
  identifier?: string,
  timeWindow?: number
): SecurityMetrics[] {
  const cutoff = timeWindow ? Date.now() - timeWindow : 0;
  const allMetrics: SecurityMetrics[] = [];
  
  for (const [, metrics] of securityMetrics.entries()) {
    const filteredMetrics = metrics.filter(m => {
      if (cutoff && m.timestamp < cutoff) return false;
      if (eventType && m.eventType !== eventType) return false;
      if (identifier && m.identifier !== identifier) return false;
      return true;
    });
    
    allMetrics.push(...filteredMetrics);
  }
  
  return allMetrics.sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Get active security alerts
 */
export function getActiveAlerts(): SecurityAlert[] {
  return Array.from(activeAlerts.values())
    .filter(alert => !alert.resolved)
    .sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Resolve security alert
 */
export function resolveAlert(alertId: string, resolvedBy: string): void {
  const alert = activeAlerts.get(alertId);
  if (alert) {
    alert.resolved = true;
    alert.metadata.resolvedBy = resolvedBy;
    alert.metadata.resolvedAt = Date.now();
    
    securityLogger.info({
      action: 'security_alert_resolved',
      alertId,
      resolvedBy,
      title: alert.title,
    }, `Security alert resolved: ${alert.title}`);
  }
}

/**
 * Analyze security trends
 */
export function analyzeSecurityTrends(timeWindow: number = MONITORING_CONFIG.timeWindows.long): {
  totalEvents: number;
  eventsByType: Record<string, number>;
  eventsBySeverity: Record<string, number>;
  topTargets: Array<{ identifier: string; count: number }>;
  alertsSummary: {
    total: number;
    resolved: number;
    active: number;
    bySeverity: Record<string, number>;
  };
} {
  const metrics = getSecurityMetrics(undefined, undefined, timeWindow);
  
  // Count events by type
  const eventsByType: Record<string, number> = {};
  const eventsBySeverity: Record<string, number> = {};
  const targetCounts: Record<string, number> = {};
  
  metrics.forEach(metric => {
    eventsByType[metric.eventType] = (eventsByType[metric.eventType] || 0) + 1;
    eventsBySeverity[metric.severity] = (eventsBySeverity[metric.severity] || 0) + 1;
    targetCounts[metric.identifier] = (targetCounts[metric.identifier] || 0) + 1;
  });
  
  // Get top targets
  const topTargets = Object.entries(targetCounts)
    .map(([identifier, count]) => ({ identifier, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  
  // Analyze alerts
  const allAlerts = Array.from(activeAlerts.values());
  const alertsSummary = {
    total: allAlerts.length,
    resolved: allAlerts.filter(a => a.resolved).length,
    active: allAlerts.filter(a => !a.resolved).length,
    bySeverity: allAlerts.reduce((acc, alert) => {
      acc[alert.severity] = (acc[alert.severity] || 0) + 1;
      return acc;
    }, {} as Record<string, number>),
  };
  
  return {
    totalEvents: metrics.length,
    eventsByType,
    eventsBySeverity,
    topTargets,
    alertsSummary,
  };
}

/**
 * Security dashboard data
 */
export function getSecurityDashboard(): {
  recentEvents: SecurityMetrics[];
  activeAlerts: SecurityAlert[];
  trends: ReturnType<typeof analyzeSecurityTrends>;
  systemHealth: {
    status: 'healthy' | 'warning' | 'critical';
    issues: string[];
    recommendations: string[];
  };
} {
  const recentEvents = getSecurityMetrics(undefined, undefined, MONITORING_CONFIG.timeWindows.medium);
  const activeAlerts = getActiveAlerts();
  const trends = analyzeSecurityTrends(MONITORING_CONFIG.timeWindows.long);
  
  // Determine system health
  let status: 'healthy' | 'warning' | 'critical' = 'healthy';
  const issues: string[] = [];
  const recommendations: string[] = [];
  
  if (activeAlerts.some(a => a.severity === 'critical')) {
    status = 'critical';
    issues.push('Critical security alerts active');
    recommendations.push('Investigate and resolve critical alerts immediately');
  } else if (activeAlerts.some(a => a.severity === 'high')) {
    status = 'warning';
    issues.push('High severity security alerts active');
    recommendations.push('Review and resolve high severity alerts');
  }
  
  if (trends.eventsBySeverity.high > 50) {
    status = status === 'healthy' ? 'warning' : status;
    issues.push('High number of security events detected');
    recommendations.push('Review security patterns and consider tightening controls');
  }
  
  return {
    recentEvents,
    activeAlerts,
    trends,
    systemHealth: {
      status,
      issues,
      recommendations,
    },
  };
}

/**
 * Clean up old data
 */
export function cleanupOldData(): void {
  const cutoff = Date.now() - MONITORING_CONFIG.timeWindows.long;
  
  // Clean up metrics
  for (const [key, metrics] of securityMetrics.entries()) {
    const filteredMetrics = metrics.filter(m => m.timestamp > cutoff);
    if (filteredMetrics.length === 0) {
      securityMetrics.delete(key);
    } else {
      securityMetrics.set(key, filteredMetrics);
    }
  }
  
  // Clean up resolved alerts older than 7 days
  const alertCutoff = Date.now() - (7 * 24 * 60 * 60 * 1000);
  for (const [id, alert] of activeAlerts.entries()) {
    if (alert.resolved && alert.timestamp < alertCutoff) {
      activeAlerts.delete(id);
    }
  }
  
  securityLogger.info({
    action: 'security_data_cleanup',
    metricsCount: securityMetrics.size,
    alertsCount: activeAlerts.size,
  }, 'Security monitoring data cleaned up');
}

// Set up periodic cleanup (every hour)
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupOldData, 60 * 60 * 1000);
}

// Export utility functions
export const securityMonitoring = {
  recordSecurityMetric,
  getSecurityMetrics,
  getActiveAlerts,
  resolveAlert,
  analyzeSecurityTrends,
  getSecurityDashboard,
  cleanupOldData,
};

export default securityMonitoring;