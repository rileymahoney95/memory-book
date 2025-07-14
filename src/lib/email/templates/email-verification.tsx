import React from 'react';
import { BaseTemplate } from './base';

export interface EmailVerificationProps {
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
      <div style={{ textAlign: 'center', marginBottom: '32px' }}>
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          backgroundColor: '#fef3c7',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '16px'
        }}>
          <span style={{
            fontSize: '24px',
            color: '#f59e0b'
          }}>✉️</span>
        </div>
        <h1 style={{
          fontSize: '28px',
          fontWeight: '600',
          color: '#111827',
          margin: '0 0 8px 0'
        }}>
          Verify Your Email Address
        </h1>
        <p style={{
          fontSize: '16px',
          color: '#6b7280',
          margin: '0'
        }}>
          Almost there! Let&apos;s verify your email to secure your memorial account.
        </p>
      </div>

      <div style={{
        backgroundColor: '#fefbf3',
        border: '1px solid #fed7aa',
        borderRadius: '8px',
        padding: '20px',
        marginBottom: '24px'
      }}>
        <p style={{
          fontSize: '16px',
          color: '#111827',
          margin: '0 0 16px 0',
          lineHeight: '1.5'
        }}>
          Hello {name},
        </p>
        <p style={{
          fontSize: '16px',
          color: '#111827',
          margin: '0 0 16px 0',
          lineHeight: '1.5'
        }}>
          Thank you for creating your MemoryBook account. We&apos;re honored to help you preserve and share precious memories of your loved ones.
        </p>
        <p style={{
          fontSize: '16px',
          color: '#111827',
          margin: '0',
          lineHeight: '1.5'
        }}>
          To complete your account setup and ensure the security of your memorials, please verify your email address by clicking the button below:
        </p>
      </div>

      <div style={{ textAlign: 'center', margin: '32px 0' }}>
        <a
          href={verificationUrl}
          className="button"
          style={{
            display: 'inline-block',
            padding: '16px 32px',
            backgroundColor: '#f59e0b',
            color: '#ffffff',
            textDecoration: 'none',
            borderRadius: '8px',
            fontWeight: '600',
            fontSize: '16px',
            boxShadow: '0 2px 4px rgba(245, 158, 11, 0.2)'
          }}
        >
          Verify My Email Address
        </a>
      </div>

      <div style={{
        backgroundColor: '#f9fafb',
        border: '1px solid #e5e7eb',
        borderRadius: '6px',
        padding: '16px',
        marginBottom: '24px'
      }}>
        <p style={{
          fontSize: '14px',
          color: '#6b7280',
          margin: '0 0 8px 0',
          fontWeight: '600'
        }}>
          Alternative Option:
        </p>
        <p style={{
          fontSize: '14px',
          color: '#6b7280',
          margin: '0 0 8px 0',
          lineHeight: '1.4'
        }}>
          If the button doesn&apos;t work, copy and paste this link into your browser:
        </p>
        <p style={{
          fontSize: '12px',
          color: '#4b5563',
          margin: '0',
          wordBreak: 'break-all',
          padding: '8px',
          backgroundColor: '#ffffff',
          border: '1px solid #d1d5db',
          borderRadius: '4px'
        }}>
          {verificationUrl}
        </p>
      </div>

      <hr className="divider" />

      <div style={{
        backgroundColor: '#fefdf2',
        border: '1px solid #fde047',
        borderRadius: '6px',
        padding: '16px',
        marginBottom: '24px'
      }}>
        <p style={{
          fontSize: '14px',
          color: '#713f12',
          margin: '0 0 8px 0',
          fontWeight: '600'
        }}>
          ⏰ Important Security Notice:
        </p>
        <p style={{
          fontSize: '14px',
          color: '#713f12',
          margin: '0',
          lineHeight: '1.4'
        }}>
          This verification link will expire in {expiresIn}. After that, you&apos;ll need to request a new verification email.
        </p>
      </div>

      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <p style={{
          fontSize: '14px',
          color: '#6b7280',
          margin: '0 0 16px 0'
        }}>
          Once verified, you&apos;ll be able to:
        </p>
        <div style={{
          display: 'inline-block',
          textAlign: 'left'
        }}>
          <p style={{
            fontSize: '14px',
            color: '#4b5563',
            margin: '4px 0',
            display: 'flex',
            alignItems: 'center'
          }}>
            <span style={{ color: '#10b981', marginRight: '8px' }}>✓</span>
            Create beautiful memorials for your loved ones
          </p>
          <p style={{
            fontSize: '14px',
            color: '#4b5563',
            margin: '4px 0',
            display: 'flex',
            alignItems: 'center'
          }}>
            <span style={{ color: '#10b981', marginRight: '8px' }}>✓</span>
            Upload photos, videos, and share cherished memories
          </p>
          <p style={{
            fontSize: '14px',
            color: '#4b5563',
            margin: '4px 0',
            display: 'flex',
            alignItems: 'center'
          }}>
            <span style={{ color: '#10b981', marginRight: '8px' }}>✓</span>
            Invite family and friends to contribute their memories
          </p>
          <p style={{
            fontSize: '14px',
            color: '#4b5563',
            margin: '4px 0',
            display: 'flex',
            alignItems: 'center'
          }}>
            <span style={{ color: '#10b981', marginRight: '8px' }}>✓</span>
            Preserve their legacy for future generations
          </p>
        </div>
      </div>

      <hr className="divider" />

      <div style={{ textAlign: 'center' }}>
        <p style={{
          fontSize: '14px',
          color: '#6b7280',
          margin: '0 0 8px 0'
        }}>
          Didn&apos;t create this account?
        </p>
        <p style={{
          fontSize: '14px',
          color: '#6b7280',
          margin: '0'
        }}>
          You can safely ignore this email. No account will be created without verification.
        </p>
      </div>

      <div style={{
        marginTop: '24px',
        padding: '16px',
        backgroundColor: '#f8fafc',
        borderRadius: '6px',
        textAlign: 'center'
      }}>
        <p style={{
          fontSize: '13px',
          color: '#64748b',
          margin: '0',
          lineHeight: '1.4'
        }}>
          Need help? We&apos;re here for you during this difficult time.<br />
          Contact our support team at{' '}
          <a href="mailto:support@memorybook.com" style={{
            color: '#f59e0b',
            textDecoration: 'none'
          }}>
            support@memorybook.com
          </a>
        </p>
      </div>
    </BaseTemplate>
  );
}

export default EmailVerificationTemplate;