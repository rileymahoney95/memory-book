# Email Module Implementation Plan

## Overview

This plan outlines the implementation of a comprehensive email system for MemoryBook using AWS SES. The system will handle support requests, user notifications, and marketing communications with proper compliance features.

## Project Context

- **Current State**: Support form UI exists but only simulates submission
- **Email Service**: AWS SES (leveraging existing AWS infrastructure)  
- **Volume**: Low initially, scalable architecture
- **Priority**: Support → Notifications → Marketing

## Phase 1: Core Email Infrastructure & Support System
**Priority: Immediate**

### 1.1 Email Service Setup

#### Dependencies to Install
```bash
npm install @aws-sdk/client-ses nodemailer @types/nodemailer
```

#### Environment Variables
```env
AWS_SES_REGION=us-east-1
AWS_SES_FROM_EMAIL=support@memorybook.com
AWS_SES_FROM_NAME=MemoryBook Support
SUPPORT_EMAIL=support@memorybook.com
```

#### Core Email Service
- **File**: `/src/lib/email/email-service.ts`
- **Purpose**: AWS SES wrapper with error handling and retry logic
- **Features**:
  - Send HTML and text emails
  - Template rendering
  - Delivery tracking
  - Error handling and logging

### 1.2 Support Email System

#### API Endpoint
- **File**: `/src/app/api/support/send-email/route.ts`
- **Purpose**: Handle support form submissions
- **Workflow**:
  1. Receive support form data
  2. Send confirmation email to user
  3. Forward support request to `support@memorybook.com`
  4. Return success/error response

#### Form Integration
- **File**: `/src/app/(pages)/support/page.tsx` (existing)
- **Changes**: Replace simulation with real API call
- **Features**:
  - File attachment handling
  - Form validation
  - Loading states
  - Success/error feedback

### 1.3 Email Templates

#### Template System
- **Base Directory**: `/src/lib/email/templates/`
- **Template Engine**: React-based HTML email templates
- **Branding**: Match existing MemoryBook design (amber/orange theme)

#### Templates to Create
1. **Base Template** (`base.tsx`)
   - Header with MemoryBook logo
   - Branded footer
   - Consistent styling
   - Responsive design

2. **Support Confirmation** (`support-confirmation.tsx`)
   - Thank user for contacting support
   - Provide ticket/reference number
   - Expected response time
   - Additional resources

3. **Support Forward** (`support-forward.tsx`)
   - Internal format for support team
   - User information
   - Request details
   - File attachments

## Phase 2: User Notification System
**Priority: High**

### 2.1 Memorial Creation Notifications

#### Trigger Implementation
- **File**: `/src/app/api/memorial/route.ts` (existing)
- **Integration**: Add email notification after memorial creation
- **Template**: `memorial-created.tsx`

#### Email Content
- Congratulations on memorial creation
- Memorial details (name, privacy settings)
- Next steps guidance
- How to invite family members
- Platform tips and resources

### 2.2 Email Preferences Infrastructure

#### Database Schema
```typescript
interface EmailPreferences {
  userId: string;
  marketingEmails: boolean;
  notificationFrequency: 'immediate' | 'daily' | 'weekly' | 'off';
  memorialNotifications: boolean;
  systemNotifications: boolean;
  newsletterSubscribed: boolean;
  unsubscribeToken: string;
  createdAt: string;
  updatedAt: string;
}
```

#### API Endpoints
- **GET/PUT** `/api/user/email-preferences`
- **POST** `/api/email/unsubscribe`

#### UI Components
- **File**: `/src/app/(pages)/settings/email-preferences/page.tsx`
- **Features**:
  - Toggle switches for each notification type
  - Frequency selection
  - Unsubscribe from all option
  - Save confirmation

## Phase 3: Marketing Email System
**Priority: Medium**

### 3.1 Newsletter Infrastructure

#### Newsletter Management
- **File**: `/src/lib/email/newsletter.ts`
- **Features**:
  - Subscriber management
  - Newsletter template system
  - Scheduled sending
  - Analytics tracking

#### Newsletter Template
- **Template**: `newsletter.tsx`
- **Content Sections**:
  - Platform updates
  - Feature announcements
  - User stories/testimonials
  - Tips and best practices

### 3.2 Compliance Features

#### Unsubscribe System
- **One-Click Unsubscribe**: Email header support
- **Unsubscribe Page**: `/src/app/(pages)/unsubscribe/page.tsx`
- **Preference Center**: Allow granular control

#### Legal Compliance
- **CAN-SPAM Act**: Proper sender identification, subject lines
- **GDPR**: Consent tracking, data deletion
- **Email Authentication**: SPF, DKIM, DMARC setup

## Technical Implementation Details

### File Structure
```
src/lib/email/
├── email-service.ts          # AWS SES service wrapper
├── newsletter.ts             # Newsletter management
├── templates/
│   ├── base.tsx             # Base email template
│   ├── support-confirmation.tsx
│   ├── support-forward.tsx
│   ├── memorial-created.tsx
│   └── newsletter.tsx
├── types.ts                 # Email interfaces
└── utils.ts                 # Email utilities

src/app/api/
├── support/send-email/      # Support form API
├── user/email-preferences/  # User preferences API
├── email/
│   ├── unsubscribe/        # Unsubscribe handling
│   └── newsletter/         # Newsletter management
└── admin/
    └── newsletter/          # Admin newsletter tools

src/app/(pages)/
├── settings/email-preferences/  # User email settings
├── unsubscribe/                # Unsubscribe page
└── admin/newsletter/           # Admin newsletter interface
```

### AWS SES Configuration

#### Domain Verification
1. Verify `memorybook.com` domain in AWS SES
2. Configure DNS records (SPF, DKIM, DMARC)
3. Request production access (remove sandbox mode)

#### Email Authentication
```txt
# SPF Record
v=spf1 include:amazonses.com ~all

# DMARC Record  
v=DMARC1; p=none; rua=mailto:dmarc@memorybook.com
```

### Database Schema Updates

#### DynamoDB Tables
1. **EmailPreferences** (new table)
   - PK: `userId`
   - Attributes: notification settings, unsubscribe tokens

2. **EmailDelivery** (new table)  
   - PK: `emailId`
   - Attributes: delivery status, timestamps, recipient

3. **NewsletterSubscribers** (new table)
   - PK: `email`
   - Attributes: subscription status, preferences

## Security & Privacy Considerations

### Data Protection
- Encrypt sensitive email data at rest
- Use secure unsubscribe tokens
- Implement rate limiting on email endpoints
- Log email activities for compliance

### Privacy Controls
- Honor user preferences immediately
- Provide clear opt-out mechanisms
- Maintain unsubscribe history
- Support data deletion requests

## Testing Strategy

### Email Testing
- **Development**: Use AWS SES sandbox mode
- **Staging**: Test with verified email addresses
- **Production**: Gradual rollout with monitoring

### Test Cases
- Support form submission and confirmation
- Memorial creation notifications
- Email preference changes
- Unsubscribe functionality
- Template rendering across email clients

## Monitoring & Analytics

### Key Metrics
- Email delivery rates
- Open rates (optional)
- Support response times
- Unsubscribe rates
- Error rates

### Logging
- Email send attempts and results
- User preference changes
- Unsubscribe events
- Delivery failures

## Rollout Plan

### Phase 1 Rollout (Week 1-2)
1. Set up AWS SES and verify domain
2. Implement core email service
3. Create support email functionality
4. Test with internal team
5. Deploy to production

### Phase 2 Rollout (Week 3-4)
1. Add memorial creation notifications
2. Build email preferences system
3. Test notification delivery
4. User acceptance testing

### Phase 3 Rollout (Week 5-6)
1. Implement newsletter system
2. Add compliance features
3. Create admin interfaces
4. Full system testing

## Success Metrics

### Phase 1 Success
- ✅ Support emails sent and received
- ✅ Auto-responder confirmations working
- ✅ No delivery failures
- ✅ User feedback positive

### Phase 2 Success
- ✅ Memorial creators receive notifications
- ✅ Users can manage email preferences
- ✅ Notification frequency controls work
- ✅ Unsubscribe functionality operational

### Phase 3 Success
- ✅ Newsletter system operational
- ✅ Compliance features implemented
- ✅ Analytics and monitoring in place
- ✅ Admin tools functional

## Future Enhancements

### Advanced Notifications
- Activity digests (weekly/monthly)
- Memory engagement notifications
- Anniversary reminders
- Family member invitations

### Marketing Automation
- Onboarding email sequences
- Re-engagement campaigns
- Behavioral triggers
- A/B testing framework

### Analytics & Optimization
- Email performance dashboards
- User engagement analysis
- Template optimization
- Delivery optimization

## Conclusion

This implementation plan provides a comprehensive email system that starts with essential support functionality and grows into a full-featured communication platform. The phased approach ensures immediate value while building toward advanced capabilities.

The system leverages existing AWS infrastructure, follows email best practices, and includes proper compliance features for a professional, scalable solution.