import Link from 'next/link';
import { ArrowLeft, Heart, Scale } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

export default function TermsOfService() {
  return (
    <div className='min-h-screen bg-gradient-to-b from-amber-50 to-white'>
      <div className='max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8'>
        {/* Header */}
        <div className='text-center mb-12'>
          <div className='mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-amber-500 to-orange-600'>
            <Scale className='h-8 w-8 text-white' />
          </div>
          <h1 className='text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl mb-6'>
            MemoryBook Terms of Service
          </h1>
          <p className='text-sm text-muted-foreground mt-2'>
            Effective Date:{' '}
            {new Date().toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>

        {/* Terms Content */}
        <div className='space-y-8'>
          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <Heart className='h-5 w-5 text-amber-500' />
                1. Acceptance of Terms
              </CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                By accessing or using MemoryBook ("Service"), you agree to be
                bound by these Terms of Service ("Terms"). If you disagree with
                any part of these terms, you may not access the Service.
              </p>
              <p>
                MemoryBook is a digital memorial platform that enables users to
                create, manage, and share multimedia memorials for deceased
                loved ones. By using our Service, you acknowledge the sensitive
                nature of memorial content and agree to use the platform
                respectfully and responsibly.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>2. Description of Service</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>MemoryBook provides:</p>
              <ul>
                <li>Digital memorial page creation and customization</li>
                <li>
                  Multimedia content upload and storage (photos, videos, audio,
                  text)
                </li>
                <li>Collaborative memorial building with family and friends</li>
                <li>Privacy controls for public and private memorials</li>
                <li>
                  Subscription-based plans with varying storage and feature
                  limits
                </li>
                <li>Memorial sharing and access management</li>
              </ul>
              <p>
                Our Service is designed to honor and preserve the memory of
                deceased individuals through respectful digital memorials.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>3. User Accounts and Registration</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                To use MemoryBook, you must create an account by providing
                accurate and complete information. You may register using Google
                OAuth or email/password authentication.
              </p>
              <p>You are responsible for:</p>
              <ul>
                <li>
                  Maintaining the confidentiality of your account credentials
                </li>
                <li>All activities that occur under your account</li>
                <li>
                  Ensuring your account information remains accurate and
                  up-to-date
                </li>
                <li>
                  Notifying us immediately of any unauthorized use of your
                  account
                </li>
              </ul>
              <p>
                You must be at least 13 years old to create an account. If you
                are under 18, you must have parental or guardian consent to use
                the Service.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>4. User Content and Memorial Content</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <h4>4.1 Your Content</h4>
              <p>
                You retain ownership of all content you upload to MemoryBook,
                including photos, videos, audio, text, and other materials
                ("User Content"). By uploading content, you grant us a
                non-exclusive, worldwide, royalty-free license to use, display,
                reproduce, and distribute your content solely for the purpose of
                providing our Service.
              </p>
              <br />
              <h4>4.2 Content Guidelines</h4>
              <p>All User Content must:</p>
              <ul>
                <li>Be respectful and appropriate for memorial purposes</li>
                <li>
                  Not violate any copyright, trademark, or other intellectual
                  property rights
                </li>
                <li>
                  Not contain illegal, harmful, threatening, abusive, or
                  defamatory material
                </li>
                <li>Not contain explicit sexual content or violent imagery</li>
                <li>
                  Be truthful and not misleading about the deceased or memorial
                  subject
                </li>
              </ul>
              <br />
              <h4>4.3 Memorial Ownership and Access</h4>
              <p>
                The user who creates a memorial is considered the "Memorial
                Owner" and has primary control over the memorial's content,
                privacy settings, and contributor access. Memorial Owners may
                invite family members and friends as contributors with specific
                permissions.
              </p>
              <br />
              <h4>4.4 Removal of Content</h4>
              <p>
                We reserve the right to remove any content that violates these
                Terms or is reported as inappropriate. We will make reasonable
                efforts to contact Memorial Owners before removing content,
                except in cases of clear policy violations or legal
                requirements.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>5. Privacy and Data Protection</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                Your privacy is important to us. Please review our{' '}
                <Link
                  href='/privacy'
                  className='text-amber-600 hover:text-amber-700 underline'
                >
                  Privacy Policy
                </Link>{' '}
                to understand how we collect, use, and protect your information.
              </p>
              <br />
              <p>Key privacy principles:</p>
              <ul>
                <li>
                  Memorials are private by default with invitation-based access
                </li>
                <li>
                  You control who can view and contribute to your memorials
                </li>
                <li>
                  We do not sell or rent your personal information to third
                  parties
                </li>
                <li>
                  Your memorial content is stored securely using
                  industry-standard practices
                </li>
                <li>
                  You may request deletion of your account and associated data
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>6. Subscription Plans and Payment</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <h4>6.1 Free and Premium Plans</h4>
              <p>
                MemoryBook offers both free and premium subscription plans with
                different features and storage limits:
              </p>
              <ul>
                <li>
                  <strong>Essential Plan ($99 one-time)</strong>: 1 memorial, up
                  to 100 photos, basic features, 5 years hosting
                </li>
                <li>
                  <strong>Premium Plan ($199 one-time)</strong>: Unlimited
                  uploads, video/audio, advanced features, lifetime hosting
                </li>
                <li>
                  <strong>Family Plan ($349 one-time)</strong>: 3 memorials, all
                  premium features, family tree integration
                </li>
              </ul>
              <br />
              <h4>6.2 Payment Terms</h4>
              <p>
                Subscription fees are processed through Stripe, our secure
                payment processor. All payments are one-time purchases as
                indicated in our pricing. Taxes may apply based on your
                location.
              </p>
              <br />
              <h4>6.3 Refund Policy</h4>
              <p>
                Given the sensitive nature of memorial content and the immediate
                value provided upon purchase, all sales are final. However, we
                may provide refunds on a case-by-case basis for technical issues
                or service unavailability.
              </p>
              <br />
              <h4>6.4 Service Continuity</h4>
              <p>
                We are committed to preserving your memorial content. Premium
                and Family plans include lifetime hosting to ensure your
                memorials remain accessible. Essential plans include 5 years of
                hosting with renewal options available.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>7. Prohibited Uses</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>You may not use MemoryBook to:</p>
              <ul>
                <li>Create memorials for living individuals</li>
                <li>
                  Impersonate others or provide false information about the
                  deceased
                </li>
                <li>Upload copyrighted content without permission</li>
                <li>Distribute spam, malware, or harmful content</li>
                <li>Interfere with or disrupt the Service or servers</li>
                <li>
                  Attempt to gain unauthorized access to any part of the Service
                </li>
                <li>
                  Use the Service for commercial purposes without our consent
                </li>
                <li>
                  Create memorials that are defamatory, discriminatory, or
                  offensive
                </li>
                <li>
                  Share or distribute other users' content without permission
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>8. Intellectual Property</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                The MemoryBook service, including its design, functionality, and
                technology, is owned by us and protected by copyright,
                trademark, and other intellectual property laws.
              </p>
              <p>
                You may not copy, modify, distribute, sell, or lease any part of
                our Service or included software, nor may you reverse engineer
                or attempt to extract the source code of that software.
              </p>
              <p>
                All trademarks, service marks, and logos used in connection with
                MemoryBook are the property of their respective owners.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>9. Data Security and Backup</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                We implement industry-standard security measures to protect your
                data:
              </p>
              <ul>
                <li>Secure data transmission using HTTPS encryption</li>
                <li>
                  Data storage with AWS S3 and DynamoDB with encryption at rest
                </li>
                <li>Regular security audits and monitoring</li>
                <li>Access controls and authentication systems</li>
                <li>Automated backups and disaster recovery procedures</li>
              </ul>
              <p>
                While we take reasonable measures to protect your data, no
                method of transmission over the internet is 100% secure. You
                acknowledge that you provide your information at your own risk.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>10. Service Availability</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                We strive to maintain high service availability, but we cannot
                guarantee uninterrupted access to MemoryBook. The Service may be
                temporarily unavailable due to:
              </p>
              <ul>
                <li>Scheduled maintenance and updates</li>
                <li>Technical difficulties or server issues</li>
                <li>Third-party service provider outages</li>
                <li>Force majeure events beyond our control</li>
              </ul>
              <p>
                We will make reasonable efforts to notify users of planned
                maintenance and minimize service disruptions.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>11. Termination</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <h4>11.1 Termination by You</h4>
              <p>
                You may terminate your account at any time by contacting us.
                Upon termination, your access to the Service will cease, but
                your memorial content may remain accessible to other users you
                have granted access to, unless you request complete deletion.
              </p>

              <h4>11.2 Termination by Us</h4>
              <p>
                We may terminate or suspend your account if you violate these
                Terms or engage in behavior that we determine is harmful to
                other users or the Service. We will provide reasonable notice
                when possible, except in cases of serious violations.
              </p>

              <h4>11.3 Effect of Termination</h4>
              <p>
                Given the memorial nature of our Service, we will preserve
                memorial content even after account termination unless you
                specifically request deletion. Memorial Owners may designate
                successor administrators to ensure continuity.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>12. Disclaimers and Limitation of Liability</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <h4>12.1 Service Disclaimer</h4>
              <p>
                MemoryBook is provided "as is" without warranties of any kind,
                either express or implied. We do not warrant that the Service
                will be uninterrupted, secure, or error-free.
              </p>

              <h4>12.2 Limitation of Liability</h4>
              <p>
                To the maximum extent permitted by law, MemoryBook shall not be
                liable for any indirect, incidental, special, consequential, or
                punitive damages, including but not limited to loss of data,
                profits, or business interruption.
              </p>

              <h4>12.3 Maximum Liability</h4>
              <p>
                Our total liability to you for any claims arising from your use
                of MemoryBook shall not exceed the amount you paid us in the
                twelve months preceding the claim.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>13. Indemnification</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                You agree to indemnify and hold harmless MemoryBook and its
                affiliates from any claims, damages, losses, or expenses arising
                from:
              </p>
              <ul>
                <li>Your use of the Service</li>
                <li>Your violation of these Terms</li>
                <li>Your violation of any rights of another party</li>
                <li>Your User Content uploaded to the Service</li>
              </ul>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>14. Changes to Terms</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                We may update these Terms from time to time. We will notify you
                of significant changes by email or through a notice on our
                Service. Your continued use of MemoryBook after changes take
                effect constitutes acceptance of the new Terms.
              </p>
              <p>
                The most current version of these Terms will always be available
                on our website.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>15. Governing Law and Disputes</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                These Terms shall be governed by and construed in accordance
                with the laws of [Your State/Country], without regard to its
                conflict of law provisions.
              </p>
              <p>
                Any disputes arising from these Terms or your use of MemoryBook
                will be resolved through binding arbitration in accordance with
                the rules of the American Arbitration Association, except that
                either party may seek injunctive relief in court.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>16. Contact Information</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                If you have questions about these Terms of Service, please
                contact us at:
              </p>
              <div className='bg-amber-50 p-4 rounded-lg mt-4'>
                <p className='mb-2'>
                  <strong>Email:</strong> legal@memorybook.com
                </p>
                <p className='mb-2'>
                  <strong>Address:</strong> [Your Business Address]
                </p>
                <p className='mb-0'>
                  <strong>Phone:</strong> [Your Phone Number]
                </p>
              </div>
              <p className='mt-4'>
                We are committed to resolving any concerns you may have about
                our Service in a respectful and timely manner, recognizing the
                sensitive nature of memorial content.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>17. Severability</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                If any provision of these Terms is found to be unenforceable or
                invalid, that provision will be limited or eliminated to the
                minimum extent necessary so that these Terms will otherwise
                remain in full force and effect.
              </p>
            </CardContent>
          </Card>

          <Card className='border-none shadow-lg bg-white'>
            <CardHeader>
              <CardTitle>18. Entire Agreement</CardTitle>
            </CardHeader>
            <CardContent className='prose prose-amber max-w-none'>
              <p>
                These Terms of Service, together with our Privacy Policy,
                constitute the entire agreement between you and MemoryBook
                regarding your use of the Service and supersede all prior
                agreements and understandings.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Footer */}
        <div className='mt-16 text-center'>
          <div className='flex items-center justify-center gap-1 text-sm text-muted-foreground mb-4'>
            <Heart className='h-3 w-3' />
            <span>Respectful</span>
            <span>•</span>
            <span>Secure</span>
            <span>•</span>
            <span>Lasting</span>
          </div>
          <p className='text-sm text-muted-foreground'>
            Thank you for trusting MemoryBook to preserve your precious
            memories.
          </p>
        </div>
      </div>
    </div>
  );
}
