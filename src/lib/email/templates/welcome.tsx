import React from 'react';
import { BaseTemplate } from './base';

export interface WelcomeProps {
  name: string;
  loginUrl: string;
}

export function WelcomeTemplate({ name, loginUrl }: WelcomeProps) {
  return (
    <BaseTemplate
      title="Welcome to MemoryBook"
      previewText="Your account has been verified. Start creating meaningful memorials for your loved ones."
    >
      <div style={{ textAlign: 'center', marginBottom: '32px' }}>
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          backgroundColor: '#dcfce7',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '16px'
        }}>
          <span style={{
            fontSize: '24px',
            color: '#16a34a'
          }}>🎉</span>
        </div>
        <h1 style={{
          fontSize: '28px',
          fontWeight: '600',
          color: '#111827',
          margin: '0 0 8px 0'
        }}>
          Welcome to MemoryBook
        </h1>
        <p style={{
          fontSize: '16px',
          color: '#6b7280',
          margin: '0'
        }}>
          Your email has been verified and your account is ready!
        </p>
      </div>

      <div style={{
        backgroundColor: '#f0fdf4',
        border: '1px solid #bbf7d0',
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
          Welcome to MemoryBook! Your email has been successfully verified, and we&apos;re honored to help you create lasting tributes to your loved ones.
        </p>
        <p style={{
          fontSize: '16px',
          color: '#111827',
          margin: '0',
          lineHeight: '1.5'
        }}>
          We understand this may be a difficult time, and we&apos;re here to provide you with a beautiful, secure platform to preserve and share precious memories.
        </p>
      </div>

      <div style={{ textAlign: 'center', margin: '32px 0' }}>
        <a
          href={loginUrl}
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
          Start Creating Memorials
        </a>
      </div>

      <div style={{
        backgroundColor: '#fefbf3',
        border: '1px solid #fed7aa',
        borderRadius: '8px',
        padding: '20px',
        marginBottom: '24px'
      }}>
        <h2 style={{
          fontSize: '18px',
          fontWeight: '600',
          color: '#111827',
          margin: '0 0 16px 0'
        }}>
          Getting Started with MemoryBook
        </h2>
        
        <div style={{ marginBottom: '16px' }}>
          <h3 style={{
            fontSize: '16px',
            fontWeight: '600',
            color: '#374151',
            margin: '0 0 8px 0',
            display: 'flex',
            alignItems: 'center'
          }}>
            <span style={{
              backgroundColor: '#f59e0b',
              color: '#ffffff',
              borderRadius: '50%',
              width: '24px',
              height: '24px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: '700',
              marginRight: '12px'
            }}>1</span>
            Create Your First Memorial
          </h3>
          <p style={{
            fontSize: '14px',
            color: '#6b7280',
            margin: '0 0 0 36px',
            lineHeight: '1.4'
          }}>
            Start by creating a memorial page for your loved one. Add their name, dates, and a beautiful photo to begin their digital tribute.
          </p>
        </div>

        <div style={{ marginBottom: '16px' }}>
          <h3 style={{
            fontSize: '16px',
            fontWeight: '600',
            color: '#374151',
            margin: '0 0 8px 0',
            display: 'flex',
            alignItems: 'center'
          }}>
            <span style={{
              backgroundColor: '#f59e0b',
              color: '#ffffff',
              borderRadius: '50%',
              width: '24px',
              height: '24px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: '700',
              marginRight: '12px'
            }}>2</span>
            Share Precious Memories
          </h3>
          <p style={{
            fontSize: '14px',
            color: '#6b7280',
            margin: '0 0 0 36px',
            lineHeight: '1.4'
          }}>
            Upload photos, videos, and write stories that capture the essence of who they were. Every memory helps paint a fuller picture of their life.
          </p>
        </div>

        <div style={{ marginBottom: '0' }}>
          <h3 style={{
            fontSize: '16px',
            fontWeight: '600',
            color: '#374151',
            margin: '0 0 8px 0',
            display: 'flex',
            alignItems: 'center'
          }}>
            <span style={{
              backgroundColor: '#f59e0b',
              color: '#ffffff',
              borderRadius: '50%',
              width: '24px',
              height: '24px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: '700',
              marginRight: '12px'
            }}>3</span>
            Invite Family & Friends
          </h3>
          <p style={{
            fontSize: '14px',
            color: '#6b7280',
            margin: '0 0 0 36px',
            lineHeight: '1.4'
          }}>
            Share the memorial with others who knew and loved them. Everyone can contribute their own memories and photos to create a collaborative tribute.
          </p>
        </div>
      </div>

      <div style={{
        backgroundColor: '#f8fafc',
        border: '1px solid #e2e8f0',
        borderRadius: '6px',
        padding: '16px',
        marginBottom: '24px'
      }}>
        <h3 style={{
          fontSize: '16px',
          fontWeight: '600',
          color: '#374151',
          margin: '0 0 12px 0'
        }}>
          🔒 Your Privacy & Security
        </h3>
        <div style={{ display: 'grid', gap: '8px' }}>
          <p style={{
            fontSize: '14px',
            color: '#4b5563',
            margin: '0',
            display: 'flex',
            alignItems: 'center'
          }}>
            <span style={{ color: '#10b981', marginRight: '8px' }}>✓</span>
            All memorials are private by default
          </p>
          <p style={{
            fontSize: '14px',
            color: '#4b5563',
            margin: '0',
            display: 'flex',
            alignItems: 'center'
          }}>
            <span style={{ color: '#10b981', marginRight: '8px' }}>✓</span>
            You control who can view and contribute
          </p>
          <p style={{
            fontSize: '14px',
            color: '#4b5563',
            margin: '0',
            display: 'flex',
            alignItems: 'center'
          }}>
            <span style={{ color: '#10b981', marginRight: '8px' }}>✓</span>
            Your data is encrypted and securely stored
          </p>
          <p style={{
            fontSize: '14px',
            color: '#4b5563',
            margin: '0',
            display: 'flex',
            alignItems: 'center'
          }}>
            <span style={{ color: '#10b981', marginRight: '8px' }}>✓</span>
            No advertising or third-party data sharing
          </p>
        </div>
      </div>

      <hr className="divider" />

      <div style={{
        backgroundColor: '#fefdf2',
        border: '1px solid #fde047',
        borderRadius: '6px',
        padding: '16px',
        marginBottom: '24px'
      }}>
        <h3 style={{
          fontSize: '16px',
          fontWeight: '600',
          color: '#713f12',
          margin: '0 0 8px 0'
        }}>
          💡 Helpful Tips for Your Memorial
        </h3>
        <ul style={{
          fontSize: '14px',
          color: '#713f12',
          margin: '0',
          paddingLeft: '16px'
        }}>
          <li style={{ marginBottom: '4px' }}>Start with your favorite photo of them for the memorial cover</li>
          <li style={{ marginBottom: '4px' }}>Write a brief biography highlighting their most important qualities</li>
          <li style={{ marginBottom: '4px' }}>Include photos from different stages of their life</li>
          <li style={{ marginBottom: '0' }}>Ask family members to share their favorite memories</li>
        </ul>
      </div>

      <div style={{ textAlign: 'center' }}>
        <p style={{
          fontSize: '16px',
          color: '#374151',
          margin: '0 0 16px 0',
          fontWeight: '500'
        }}>
          We&apos;re here to support you every step of the way.
        </p>
        <p style={{
          fontSize: '14px',
          color: '#6b7280',
          margin: '0'
        }}>
          If you need any assistance or have questions, please don&apos;t hesitate to reach out to our compassionate support team.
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
          Need help getting started? We&apos;re here to support you.<br />
          Contact our team at{' '}
          <a href="mailto:support@memorybook.com" style={{
            color: '#f59e0b',
            textDecoration: 'none'
          }}>
            support@memorybook.com
          </a>{' '}
          or visit our{' '}
          <a href={`${loginUrl}/support`} style={{
            color: '#f59e0b',
            textDecoration: 'none'
          }}>
            help center
          </a>
        </p>
      </div>
    </BaseTemplate>
  );
}

export default WelcomeTemplate;