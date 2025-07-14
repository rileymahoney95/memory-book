import Link from 'next/link';
import { ArrowLeft, Heart, Shield } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function PrivacyPolicy() {
  return (
    <div className='min-h-screen bg-gradient-to-b from-amber-50 to-white'>
      <div className='max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8'>
        {/* Back to Home Link */}
        <Link
          href='/'
          className='inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-amber-600 transition-colors mb-8'
        >
          <ArrowLeft className='h-4 w-4' />
          Back to home
        </Link>

        {/* Header */}
        <div className='text-center mb-12'>
          <div className='mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-amber-500 to-orange-600'>
            <Shield className='h-8 w-8 text-white' />
          </div>
          <h1 className='text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl mb-6'>
            Privacy Policy
          </h1>
          <p className='text-lg text-muted-foreground max-w-2xl mx-auto'>
            How we collect, use, and protect your information on MemoryBook
          </p>
          <p className='text-sm text-muted-foreground mt-2'>
            Last updated:{' '}
            {new Date().toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>

        {/* Privacy Content */}
        <div className='space-y-8'>
          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <Heart className='h-5 w-5 text-amber-500' />
                1. Introduction
              </CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                At MemoryBook, we understand the deeply personal and sensitive
                nature of memorial content. This Privacy Policy explains how we
                collect, use, protect, and share your information when you use
                our digital memorial platform.
              </p>
              <p>
                We are committed to protecting your privacy and the memories you
                entrust to us. This policy describes our practices regarding
                personal information, memorial content, and your rights as a
                user.
              </p>
              <p>
                By using MemoryBook, you consent to the collection and use of
                information in accordance with this policy.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>2. Information We Collect</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <h4>2.1 Account Information</h4>
              <p>When you create an account, we collect:</p>
              <ul>
                <li>
                  <strong>Personal Details:</strong> Name, email address,
                  profile photo (if provided)
                </li>
                <li>
                  <strong>Authentication Data:</strong> Google OAuth credentials
                  or email/password login information
                </li>
                <li>
                  <strong>Account Preferences:</strong> Communication
                  preferences, subscription tier, payment information
                </li>
              </ul>

              <h4>2.2 Memorial Content</h4>
              <p>When you create or contribute to memorials, we collect:</p>
              <ul>
                <li>
                  <strong>Memorial Information:</strong> Name, dates,
                  biographical information, obituary text
                </li>
                <li>
                  <strong>Media Files:</strong> Photos, videos, audio recordings
                  you upload
                </li>
                <li>
                  <strong>Stories and Messages:</strong> Written memories,
                  tributes, and comments
                </li>
                <li>
                  <strong>Service Details:</strong> Memorial service
                  information, locations, dates
                </li>
              </ul>

              <h4>2.3 Technical Information</h4>
              <p>We automatically collect certain technical data:</p>
              <ul>
                <li>
                  <strong>Usage Data:</strong> How you interact with our
                  service, pages visited, features used
                </li>
                <li>
                  <strong>Device Information:</strong> Browser type, operating
                  system, device characteristics
                </li>
                <li>
                  <strong>Log Data:</strong> IP addresses, access times, error
                  logs (with sensitive data redacted)
                </li>
                <li>
                  <strong>Performance Data:</strong> Page load times, upload
                  success rates, service availability metrics
                </li>
              </ul>

              <h4>2.4 Payment Information</h4>
              <p>For subscription services, we collect:</p>
              <ul>
                <li>
                  <strong>Billing Information:</strong> Name, billing address,
                  payment method details
                </li>
                <li>
                  <strong>Transaction Data:</strong> Purchase history,
                  subscription status, invoices
                </li>
                <li>
                  <strong>Note:</strong> Payment card details are processed
                  securely by Stripe and not stored on our servers
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>3. How We Use Your Information</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <h4>3.1 Service Provision</h4>
              <p>We use your information to:</p>
              <ul>
                <li>Create and maintain your user account</li>
                <li>Enable memorial creation, editing, and management</li>
                <li>Store and display your memorial content securely</li>
                <li>Process subscription payments and manage billing</li>
                <li>Provide customer support and technical assistance</li>
              </ul>

              <h4>3.2 Communication</h4>
              <p>We may use your contact information to:</p>
              <ul>
                <li>Send important service notifications and updates</li>
                <li>Notify you of memorial contributions or activities</li>
                <li>Provide customer support responses</li>
                <li>Share relevant product updates (with your consent)</li>
                <li>Send security alerts and account notifications</li>
              </ul>

              <h4>3.3 Service Improvement</h4>
              <p>We analyze aggregated, anonymized data to:</p>
              <ul>
                <li>Improve our service features and user experience</li>
                <li>Monitor service performance and reliability</li>
                <li>Identify and fix technical issues</li>
                <li>Understand usage patterns and preferences</li>
                <li>Develop new features and services</li>
              </ul>

              <h4>3.4 Security and Compliance</h4>
              <p>We process information as necessary to:</p>
              <ul>
                <li>Protect against fraud, abuse, and security threats</li>
                <li>Enforce our Terms of Service and policies</li>
                <li>Comply with legal obligations and requests</li>
                <li>Maintain data integrity and service security</li>
              </ul>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>4. Data Storage and Security</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <h4>4.1 Storage Infrastructure</h4>
              <p>Your data is stored securely using:</p>
              <ul>
                <li>
                  <strong>AWS S3:</strong> Media files (photos, videos, audio)
                  with encryption at rest
                </li>
                <li>
                  <strong>AWS DynamoDB:</strong> Account information, memorial
                  metadata, and user preferences
                </li>
                <li>
                  <strong>Geographic Location:</strong> Data is stored in secure
                  AWS data centers in the United States
                </li>
                <li>
                  <strong>Backup Systems:</strong> Regular automated backups
                  ensure data preservation
                </li>
              </ul>

              <h4>4.2 Security Measures</h4>
              <p>We implement comprehensive security protections:</p>
              <ul>
                <li>
                  <strong>Encryption:</strong> All data transmitted using
                  HTTPS/TLS encryption
                </li>
                <li>
                  <strong>Access Controls:</strong> Strict authentication and
                  authorization systems
                </li>
                <li>
                  <strong>Monitoring:</strong> Continuous security monitoring
                  and threat detection
                </li>
                <li>
                  <strong>Logging:</strong> Secure, structured logging with
                  sensitive data redaction
                </li>
                <li>
                  <strong>Regular Audits:</strong> Periodic security assessments
                  and vulnerability testing
                </li>
              </ul>

              <h4>4.3 Data Retention</h4>
              <p>We retain your information as follows:</p>
              <ul>
                <li>
                  <strong>Memorial Content:</strong> Preserved indefinitely as
                  part of our memorial service commitment
                </li>
                <li>
                  <strong>Account Data:</strong> Retained while your account is
                  active or as needed for service provision
                </li>
                <li>
                  <strong>Log Data:</strong> Technical logs retained for 90 days
                  for security and performance purposes
                </li>
                <li>
                  <strong>Billing Information:</strong> Retained as required for
                  tax and accounting purposes
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>5. Information Sharing and Privacy Controls</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <h4>5.1 Memorial Privacy Settings</h4>
              <p>
                You have complete control over who can access your memorial
                content:
              </p>
              <ul>
                <li>
                  <strong>Private Memorials:</strong> Default setting - only
                  invited users can view and contribute
                </li>
                <li>
                  <strong>Public Memorials:</strong> Viewable by anyone with the
                  memorial link
                </li>
                <li>
                  <strong>Contributor Controls:</strong> Set specific
                  permissions for each invited family member
                </li>
                <li>
                  <strong>Content Visibility:</strong> Control which photos,
                  videos, and stories are visible to whom
                </li>
              </ul>

              <h4>5.2 When We Share Information</h4>
              <p>We may share your information in limited circumstances:</p>
              <ul>
                <li>
                  <strong>Service Providers:</strong> AWS (hosting), Stripe
                  (payments), Google (authentication) - under strict data
                  protection agreements
                </li>
                <li>
                  <strong>Legal Requirements:</strong> When required by law,
                  court order, or government request
                </li>
                <li>
                  <strong>Safety and Security:</strong> To protect users&apos; safety
                  or investigate potential violations
                </li>
                <li>
                  <strong>Business Transfers:</strong> In the event of a merger
                  or acquisition (with advance notice)
                </li>
              </ul>

              <h4>5.3 What We Don&apos;t Share</h4>
              <p>We never:</p>
              <ul>
                <li>Sell your personal information to third parties</li>
                <li>Share memorial content without your explicit permission</li>
                <li>
                  Use your memorial photos or videos for marketing without
                  consent
                </li>
                <li>
                  Share personal information for advertising or marketing
                  purposes
                </li>
                <li>Allow unauthorized access to private memorial content</li>
              </ul>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>6. Your Privacy Rights</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <h4>6.1 Access and Control</h4>
              <p>You have the right to:</p>
              <ul>
                <li>
                  <strong>Access:</strong> Request a copy of all personal
                  information we have about you
                </li>
                <li>
                  <strong>Correction:</strong> Update or correct inaccurate
                  personal information
                </li>
                <li>
                  <strong>Deletion:</strong> Request deletion of your account
                  and associated data
                </li>
                <li>
                  <strong>Portability:</strong> Export your memorial content in
                  a standard format
                </li>
                <li>
                  <strong>Restriction:</strong> Limit how we process your
                  personal information
                </li>
              </ul>

              <h4>6.2 Memorial Content Rights</h4>
              <p>As a memorial owner, you can:</p>
              <ul>
                <li>Control all privacy settings and access permissions</li>
                <li>Add or remove contributors at any time</li>
                <li>Download all memorial content you&apos;ve uploaded</li>
                <li>
                  Designate a successor administrator for memorial continuity
                </li>
                <li>Request memorial archival or deletion</li>
              </ul>

              <h4>6.3 Communication Preferences</h4>
              <p>You can control:</p>
              <ul>
                <li>Email notification settings for memorial activities</li>
                <li>Marketing communication preferences</li>
                <li>Service update notifications</li>
                <li>Security alert preferences</li>
              </ul>

              <h4>6.4 Exercising Your Rights</h4>
              <p>
                To exercise any of these rights, please contact us at
                privacy@memorybook.com. We will respond to your request within
                30 days and may need to verify your identity for security
                purposes.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>7. Cookies and Tracking</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <h4>7.1 Essential Cookies</h4>
              <p>
                We use cookies that are necessary for our service to function:
              </p>
              <ul>
                <li>
                  <strong>Authentication:</strong> Keep you logged in and
                  maintain session security
                </li>
                <li>
                  <strong>Preferences:</strong> Remember your settings and
                  privacy choices
                </li>
                <li>
                  <strong>Security:</strong> Protect against unauthorized access
                  and fraud
                </li>
              </ul>

              <h4>7.2 Optional Cookies</h4>
              <p>With your consent, we may use:</p>
              <ul>
                <li>
                  <strong>Analytics:</strong> Understand how our service is used
                  to improve functionality
                </li>
                <li>
                  <strong>Performance:</strong> Monitor service speed and
                  reliability
                </li>
                <li>
                  <strong>Feature Testing:</strong> Test new features with
                  subset of users
                </li>
              </ul>

              <h4>7.3 Your Cookie Choices</h4>
              <p>
                You can control cookies through your browser settings. Note that
                disabling essential cookies may affect service functionality. We
                do not use third-party advertising cookies or trackers.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>8. Children&apos;s Privacy</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                MemoryBook is not intended for children under 13 years of age.
                We do not knowingly collect personal information from children
                under 13.
              </p>
              <p>
                If you are between 13 and 18 years old, you may use MemoryBook
                only with the involvement and consent of a parent or guardian.
              </p>
              <p>
                If we become aware that we have collected personal information
                from a child under 13 without parental consent, we will take
                steps to remove that information from our servers.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>9. International Data Transfers</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                MemoryBook is operated from the United States, and your
                information is stored on servers located in the United States.
                If you are accessing our service from outside the United States,
                please be aware that your information may be transferred to,
                stored, and processed in the United States.
              </p>
              <p>
                We ensure that international data transfers comply with
                applicable privacy laws and implement appropriate safeguards to
                protect your information.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>10. Data Breach Notification</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                In the unlikely event of a data breach that could affect your
                personal information, we will:
              </p>
              <ul>
                <li>Investigate and contain the breach immediately</li>
                <li>Notify affected users within 72 hours of discovery</li>
                <li>Provide clear information about what data was involved</li>
                <li>Explain the steps we&apos;re taking to address the breach</li>
                <li>Offer guidance on protective measures you can take</li>
                <li>Notify relevant authorities as required by law</li>
              </ul>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>11. Memorial Legacy and Succession</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <h4>11.1 Memorial Continuity</h4>
              <p>
                We understand that memorials are meant to be lasting tributes.
                To ensure continuity:
              </p>
              <ul>
                <li>
                  Memorial content is preserved even if the creator&apos;s account
                  becomes inactive
                </li>
                <li>Memorial owners can designate successor administrators</li>
                <li>
                  Family members can request access to manage memorials of
                  deceased account holders
                </li>
                <li>
                  We work with families to ensure memorial preservation
                  according to their wishes
                </li>
              </ul>

              <h4>11.2 Inactive Account Policy</h4>
              <p>
                For accounts inactive for over 2 years, we may contact
                designated emergency contacts or family members to determine
                memorial management preferences.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>12. Third-Party Services</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>MemoryBook integrates with trusted third-party services:</p>
              <ul>
                <li>
                  <strong>Google OAuth:</strong> For secure account
                  authentication (governed by Google&apos;s privacy policy)
                </li>
                <li>
                  <strong>Stripe:</strong> For secure payment processing
                  (governed by Stripe&apos;s privacy policy)
                </li>
                <li>
                  <strong>AWS:</strong> For reliable data storage and hosting
                  (governed by AWS&apos;s privacy policy)
                </li>
              </ul>
              <p>
                These services have their own privacy policies, and we encourage
                you to review them. We only share the minimum information
                necessary for these services to function.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>13. California Privacy Rights (CCPA)</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                If you are a California resident, you have additional rights
                under the California Consumer Privacy Act (CCPA):
              </p>
              <ul>
                <li>
                  <strong>Right to Know:</strong> What personal information we
                  collect and how it&apos;s used
                </li>
                <li>
                  <strong>Right to Delete:</strong> Request deletion of your
                  personal information
                </li>
                <li>
                  <strong>Right to Opt-Out:</strong> Opt out of sale of personal
                  information (we don&apos;t sell data)
                </li>
                <li>
                  <strong>Right to Non-Discrimination:</strong> Equal service
                  regardless of privacy choices
                </li>
              </ul>
              <p>
                To exercise these rights, contact us at privacy@memorybook.com
                with &quot;CCPA Request&quot; in the subject line.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>14. European Privacy Rights (GDPR)</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                If you are in the European Economic Area (EEA), you have rights
                under the General Data Protection Regulation (GDPR):
              </p>
              <ul>
                <li>
                  <strong>Lawful Basis:</strong> We process your data based on
                  consent, contract performance, and legitimate interests
                </li>
                <li>
                  <strong>Data Portability:</strong> Export your data in a
                  machine-readable format
                </li>
                <li>
                  <strong>Right to Object:</strong> Object to processing based
                  on legitimate interests
                </li>
                <li>
                  <strong>Supervisory Authority:</strong> Right to lodge
                  complaints with your local data protection authority
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>15. Changes to This Privacy Policy</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                We may update this Privacy Policy from time to time to reflect
                changes in our practices, technology, legal requirements, or
                other factors.
              </p>
              <p>When we make material changes, we will:</p>
              <ul>
                <li>
                  Notify you by email at least 30 days before changes take
                  effect
                </li>
                <li>Post a notice on our website highlighting the changes</li>
                <li>
                  Update the &quot;Last updated&quot; date at the top of this policy
                </li>
                <li>
                  For significant changes, request your consent where required
                  by law
                </li>
              </ul>
              <p>
                Your continued use of MemoryBook after changes take effect
                constitutes acceptance of the updated Privacy Policy.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>16. Contact Us</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                If you have questions, concerns, or requests regarding this
                Privacy Policy or your personal information, please contact us:
              </p>
              <div className='bg-amber-50 p-4 rounded-lg mt-4'>
                <p className='mb-2'>
                  <strong>Privacy Contact:</strong> privacy@memorybook.com
                </p>
                <p className='mb-2'>
                  <strong>General Contact:</strong> support@memorybook.com
                </p>
                <p className='mb-2'>
                  <strong>Address:</strong> [Your Business Address]
                </p>
                <p className='mb-0'>
                  <strong>Response Time:</strong> We respond to privacy
                  inquiries within 30 days
                </p>
              </div>
              <p className='mt-4'>
                We are committed to addressing your privacy concerns promptly
                and respectfully, understanding the sensitive nature of memorial
                content and personal information.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Footer */}
        <div className='mt-16 text-center'>
          <div className='flex items-center justify-center gap-1 text-sm text-muted-foreground mb-4'>
            <Shield className='h-3 w-3' />
            <span>Protected</span>
            <span>•</span>
            <span>Private</span>
            <span>•</span>
            <span>Respectful</span>
          </div>
          <p className='text-sm text-muted-foreground'>
            Your privacy and the sanctity of your memories are our highest
            priorities.
          </p>
          <p className='text-xs text-muted-foreground mt-2'>
            For our full terms of service, please visit our{' '}
            <Link
              href='/terms-of-service'
              className='text-amber-600 hover:text-amber-700 underline'
            >
              Terms of Service
            </Link>{' '}
            page.
          </p>
        </div>
      </div>
    </div>
  );
}
