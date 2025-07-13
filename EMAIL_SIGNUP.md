# Email/Password Signup with Verification Plan

## Overview

This document outlines a comprehensive plan to add email/password authentication with email verification to MemoryBook while maintaining a frictionless user experience and security best practices. The implementation leverages existing infrastructure (AWS SES, DynamoDB, NextAuth.js) to ensure consistency and reliability.

## Current State Analysis

### Existing Authentication System
- **Provider**: Google OAuth only
- **Session Management**: JWT-based with 30-day duration
- **User Storage**: DynamoDB Users table with UUID primary keys
- **Security**: Enhanced security with device fingerprinting, IP monitoring, and risk scoring
- **Email Infrastructure**: AWS SES already configured for support system

### Available Infrastructure
- ✅ AWS SES email service with templates
- ✅ DynamoDB Users table with CRUD operations
- ✅ Rate limiting middleware
- ✅ Security monitoring and logging
- ✅ Email template system with BaseTemplate component
- ✅ NextAuth.js configuration and callbacks

## Implementation Plan

### Phase 1: Database Schema Extension

#### UserRecord Type Updates
```typescript
interface UserRecord {
  userId: string;
  name: string;
  email: string;
  createdAt: string;
  profilePhoto?: string;
  role: 'admin' | 'user';
  provider?: string;
  providerId?: string;
  
  // New email verification fields
  emailVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationExpires?: string;
  emailVerificationSentAt?: string;
  passwordHash?: string; // For email/password users
  lastPasswordChange?: string;
  loginAttempts?: number;
  lockoutUntil?: string;
}
```

#### Database Migration Strategy
- **Backward Compatibility**: Existing users default to `emailVerified: true`
- **Google OAuth Users**: Automatically verified since Google validates emails
- **New Email Users**: Default to `emailVerified: false`

#### New DynamoDB Operations
```typescript
// Add to users-client.ts
updateUserVerification(userId: string, verified: boolean): Promise<void>
getUserByVerificationToken(token: string): Promise<UserRecord | null>
incrementLoginAttempts(userId: string): Promise<void>
clearLoginAttempts(userId: string): Promise<void>
```

### Phase 2: Email Templates

#### Verification Email Template
```typescript
// src/lib/email/templates/email-verification.tsx
interface EmailVerificationProps {
  name: string;
  verificationUrl: string;
  expiresIn: string;
}

export function EmailVerificationTemplate({
  name,
  verificationUrl,
  expiresIn,
}: EmailVerificationProps) {
  return (
    <BaseTemplate
      title="Verify Your Email - MemoryBook"
      previewText="Please verify your email address to complete your MemoryBook account setup."
    >
      {/* Branded verification email with warm memorial theme */}
    </BaseTemplate>
  );
}
```

#### Welcome Email Template
```typescript
// src/lib/email/templates/welcome.tsx
interface WelcomeProps {
  name: string;
  loginUrl: string;
}

export function WelcomeTemplate({ name, loginUrl }: WelcomeProps) {
  return (
    <BaseTemplate
      title="Welcome to MemoryBook"
      previewText="Your account has been verified. Start creating meaningful memorials."
    >
      {/* Welcome message with getting started guidance */}
    </BaseTemplate>
  );
}
```

### Phase 3: Authentication API Endpoints

#### Email/Password Registration
```typescript
// POST /api/auth/register
{
  email: string;
  password: string;
  name: string;
  confirmPassword: string;
}

// Response: { success: boolean, message: string, verificationSent: boolean }
```

**Implementation Details:**
- Password validation (min 8 chars, complexity requirements)
- Email format validation and domain checking
- Duplicate email prevention
- Rate limiting (5 attempts per IP per hour)
- Secure password hashing with bcrypt (12 rounds)
- Automatic verification email sending

#### Email Verification
```typescript
// GET /api/auth/verify-email?token=xxx&email=xxx
// Response: Redirect to success/error page with verification status
```

**Security Features:**
- Token expiration (24 hours)
- Single-use tokens (deleted after verification)
- Email parameter validation to prevent token reuse
- Rate limiting on verification attempts

#### Resend Verification
```typescript
// POST /api/auth/resend-verification
{ email: string }

// Response: { success: boolean, message: string, cooldownRemaining?: number }
```

**Rate Limiting:**
- 3 resends per email per hour
- 10-minute cooldown between requests
- Exponential backoff for repeated requests

### Phase 4: NextAuth.js Integration

#### New Credentials Provider
```typescript
// Add to authOptions in src/lib/auth.ts
providers: [
  GoogleProvider({...}),
  CredentialsProvider({
    id: "credentials",
    name: "Email and Password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" }
    },
    async authorize(credentials) {
      // Email/password validation
      // Account lockout protection
      // Email verification requirement
      // Return user object or null
    }
  })
]
```

#### Enhanced Callbacks
```typescript
// Updated signIn callback
async signIn({ user, account, profile, email, credentials }) {
  if (account?.provider === "credentials") {
    // Check email verification status
    // Prevent login for unverified emails
    // Log authentication attempts
  }
  // Existing Google OAuth logic remains unchanged
}

// Updated jwt callback
async jwt({ token, user, account }) {
  if (user) {
    token.emailVerified = user.emailVerified;
    token.provider = account?.provider;
  }
  return token;
}
```

### Phase 5: Frontend Components

#### Registration Form
```typescript
// src/components/auth/register-form.tsx
interface RegisterFormProps {
  onSuccess?: () => void;
  redirectTo?: string;
}

// Features:
// - Real-time password strength validation
// - Email format validation
// - Confirm password matching
// - Loading states and error handling
// - Accessibility compliance
```

#### Email Verification Flow
```typescript
// src/app/(pages)/auth/verify-email/page.tsx
// - Automatic token verification on page load
// - Success/error states with clear messaging
// - Resend verification option
// - Login redirect after successful verification

// src/components/auth/verification-notice.tsx
// - Banner for unverified users
// - Resend verification functionality
// - Countdown timer for rate limiting
```

#### Updated Login Experience
```typescript
// Modify src/app/(pages)/auth/login/sign-in-buttons.tsx
// - Add email/password form alongside OAuth
// - Toggle between registration and login
// - Forgot password functionality
// - Consistent styling with memorial theme
```

### Phase 6: Security Implementation

#### Password Security
```typescript
// src/lib/auth/password-utils.ts
export const PASSWORD_REQUIREMENTS = {
  minLength: 8,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSpecialChars: false, // Keep user-friendly for grief context
};

// Functions:
// - hashPassword(password: string): Promise<string>
// - verifyPassword(password: string, hash: string): Promise<boolean>
// - validatePasswordStrength(password: string): ValidationResult
// - generateSecureToken(): string
```

#### Account Protection
```typescript
// src/lib/auth/account-security.ts
export const SECURITY_LIMITS = {
  maxLoginAttempts: 5,
  lockoutDuration: 15 * 60 * 1000, // 15 minutes
  verificationResendLimit: 3,
  verificationResendCooldown: 10 * 60 * 1000, // 10 minutes
  tokenExpiration: 24 * 60 * 60 * 1000, // 24 hours
};

// Functions:
// - checkAccountLockout(userId: string): Promise<boolean>
// - handleFailedLogin(userId: string): Promise<void>
// - resetLoginAttempts(userId: string): Promise<void>
```

#### Rate Limiting Integration
```typescript
// Apply existing rate limiting to new endpoints
// - Registration: 5 attempts per IP per hour
// - Login: 10 attempts per IP per 15 minutes
// - Verification: 10 attempts per IP per hour
// - Resend: 3 attempts per email per hour
```

### Phase 7: User Experience Enhancements

#### Onboarding Flow
1. **Registration Form** → Email/password with clear requirements
2. **Verification Notice** → Immediate feedback with verification email sent
3. **Email Verification** → One-click verification with welcome message
4. **Memorial Creation** → Seamless transition to creating first memorial

#### Error Handling
```typescript
// User-friendly error messages appropriate for memorial context
const ERROR_MESSAGES = {
  emailExists: "An account with this email already exists. Would you like to sign in instead?",
  invalidCredentials: "The email or password you entered is incorrect.",
  accountLocked: "Your account has been temporarily locked for security. Please try again in 15 minutes.",
  emailNotVerified: "Please check your email and click the verification link before signing in.",
  verificationExpired: "Your verification link has expired. We'll send you a new one.",
  networkError: "We're having trouble connecting. Please check your internet and try again."
};
```

#### Progressive Disclosure
- **Minimal Required Fields**: Email, password, name only
- **Optional Profile Setup**: Can be completed after verification
- **Graceful Degradation**: Works without JavaScript for core functionality

### Phase 8: Testing Strategy

#### Unit Tests
- Password validation and hashing
- Email verification token generation
- Rate limiting enforcement
- Database operations

#### Integration Tests
- Complete registration flow
- Email verification process
- Login with verified/unverified accounts
- Account lockout scenarios

#### Security Tests
- SQL injection prevention (though using DynamoDB)
- Rate limiting bypass attempts
- Token manipulation and reuse
- Password brute force protection

#### User Experience Tests
- Mobile responsiveness
- Screen reader accessibility
- Form validation UX
- Error message clarity

## Migration Strategy

### Phase A: Infrastructure (Week 1)
- Database schema updates
- Email templates creation
- API endpoint development
- Security middleware integration

### Phase B: Authentication (Week 2)
- NextAuth.js provider integration
- Frontend component development
- Registration and verification flows
- Testing and bug fixes

### Phase C: Polish & Launch (Week 3)
- UI/UX refinements
- Error handling improvements
- Performance optimization
- Documentation and training

### Phase D: Monitoring (Ongoing)
- Security monitoring setup
- User adoption tracking
- Error rate monitoring
- Performance metrics

## Security Considerations

### Data Protection
- **Password Storage**: bcrypt with 12 rounds
- **Token Security**: Cryptographically secure random tokens
- **Email Protection**: No passwords or tokens in email content
- **Session Security**: Existing JWT security maintained

### Attack Prevention
- **Brute Force**: Account lockouts and rate limiting
- **Email Bombing**: Verification resend limits
- **Token Abuse**: Single-use tokens with expiration
- **CSRF Protection**: Built into NextAuth.js

### Privacy Compliance
- **Data Minimization**: Only collect necessary fields
- **Right to Delete**: Extend existing user deletion
- **Audit Logging**: Track all authentication events
- **Consent Management**: Clear privacy policy updates

## Monitoring & Analytics

### Security Metrics
- Failed login attempt rates
- Account lockout frequency
- Email verification completion rates
- Password reset usage patterns

### User Experience Metrics
- Registration completion rates
- Email verification time-to-complete
- Login success rates by provider
- User preference between OAuth and email/password

### Performance Metrics
- Email delivery success rates
- API endpoint response times
- Database query performance
- Overall authentication flow duration

## Rollout Strategy

### Feature Flags
```typescript
// Environment-based feature enabling
const FEATURES = {
  emailPasswordAuth: process.env.ENABLE_EMAIL_AUTH === 'true',
  enforceEmailVerification: process.env.ENFORCE_EMAIL_VERIFICATION === 'true',
  allowPasswordReset: process.env.ALLOW_PASSWORD_RESET === 'true',
};
```

### Gradual Deployment
1. **Internal Testing** (1 week): Team and beta users
2. **Limited Release** (1 week): 10% of new registrations
3. **Full Release** (1 week): All users with monitoring
4. **Optimization** (Ongoing): Based on usage data and feedback

### Fallback Strategy
- **OAuth Priority**: Google OAuth remains primary option
- **Graceful Degradation**: Email auth can be disabled without affecting existing users
- **Data Safety**: No existing user data affected by new features

## Success Metrics

### Primary Goals
- **Security**: Zero security incidents related to email/password auth
- **Adoption**: 30% of new users choose email/password over OAuth
- **Completion**: 85% email verification completion rate within 24 hours
- **Performance**: <2 second average authentication flow duration

### Secondary Goals
- **User Satisfaction**: Positive feedback on simplified signup process
- **Support Reduction**: Fewer authentication-related support requests
- **Conversion**: Improved registration-to-first-memorial conversion rate
- **Accessibility**: Full compliance with WCAG 2.1 AA standards

## Risk Mitigation

### Technical Risks
- **Email Delivery**: AWS SES monitoring and fallback strategies
- **Database Performance**: Optimize queries and add indexes as needed
- **Session Management**: Maintain existing JWT reliability
- **Third-party Dependencies**: Pin versions and monitor for vulnerabilities

### Business Risks
- **User Confusion**: Clear documentation and UI guidance
- **Support Load**: Comprehensive FAQ and self-service options
- **Competitive Pressure**: Maintain feature parity with modern auth expectations
- **Compliance Issues**: Regular security audits and legal review

### Operational Risks
- **Deployment Issues**: Staged rollout with rollback capability
- **Monitoring Gaps**: Comprehensive logging and alerting
- **Team Knowledge**: Documentation and cross-training
- **Incident Response**: Clear escalation procedures and communication plans

## Future Enhancements

### Phase 2 Features (3-6 months)
- **Password Reset Flow**: Secure password reset via email
- **Two-Factor Authentication**: Optional 2FA for enhanced security
- **Social Sign-In**: Additional OAuth providers (Facebook, Apple, GitHub)
- **Account Merging**: Combine OAuth and email accounts

### Phase 3 Features (6-12 months)
- **Magic Links**: Passwordless login option
- **Single Sign-On**: Enterprise SSO integration
- **Account Recovery**: Multiple recovery methods
- **Advanced Security**: Behavioral analytics and risk scoring

### Long-term Vision (12+ months)
- **Biometric Authentication**: Face ID, Touch ID integration
- **Passkey Support**: WebAuthn implementation
- **Zero-Knowledge Architecture**: Enhanced privacy protection
- **Federated Identity**: Cross-platform memorial access

## Conclusion

This comprehensive plan leverages MemoryBook's existing robust infrastructure to add email/password authentication with verification while maintaining the platform's core values of simplicity, security, and respect for users during difficult times. The phased approach allows for careful testing and refinement while the progressive enhancement strategy ensures no disruption to existing users.

The implementation prioritizes user experience and security in equal measure, recognizing that families using MemoryBook need both ease of use and confidence in the platform's protection of their precious memories. By building on proven patterns and maintaining consistency with existing code, this plan minimizes risk while delivering significant value to users who prefer email/password authentication over OAuth providers.