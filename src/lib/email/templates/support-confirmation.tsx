import React from 'react';
import BaseTemplate from './base';

interface SupportConfirmationProps {
  name: string;
  subject: string;
  category: string;
  priority: string;
  ticketId: string;
}

export function SupportConfirmationTemplate({
  name,
  subject,
  category,
  priority,
  ticketId,
}: SupportConfirmationProps) {
  return (
    <BaseTemplate
      title='Support Request Received - MemoryBook'
      previewText="We've received your support request and will respond as soon as possible."
    >
      <div>
        <h2
          style={{
            color: '#111827',
            fontSize: '20px',
            fontWeight: '600',
            marginBottom: '16px',
          }}
        >
          Thank you for contacting us, {name}
        </h2>

        <p style={{ marginBottom: '16px' }}>
          We&apos;ve received your support request and wanted to confirm that we got
          your message. Our team will review your request and respond as soon as
          possible.
        </p>

        <div
          style={{
            backgroundColor: '#fef3c7',
            border: '1px solid #f59e0b',
            borderRadius: '6px',
            padding: '16px',
            marginBottom: '24px',
          }}
        >
          <h3
            style={{
              color: '#92400e',
              fontSize: '16px',
              fontWeight: '600',
              marginBottom: '8px',
            }}
          >
            Request Details
          </h3>
          <p style={{ margin: '4px 0', color: '#92400e' }}>
            <strong>Ticket ID:</strong> {ticketId}
          </p>
          <p style={{ margin: '4px 0', color: '#92400e' }}>
            <strong>Subject:</strong> {subject}
          </p>
          <p style={{ margin: '4px 0', color: '#92400e' }}>
            <strong>Category:</strong> {category}
          </p>
          <p style={{ margin: '4px 0', color: '#92400e' }}>
            <strong>Priority:</strong> {priority}
          </p>
        </div>

        <hr className='divider' />

        <h3
          style={{
            color: '#111827',
            fontSize: '16px',
            fontWeight: '600',
            marginBottom: '12px',
          }}
        >
          What happens next?
        </h3>

        <ul
          style={{
            paddingLeft: '20px',
            marginBottom: '24px',
            color: '#4b5563',
          }}
        >
          <li style={{ marginBottom: '8px' }}>
            Our support team will review your request
          </li>
          <li style={{ marginBottom: '8px' }}>
            You&apos;ll receive a response as soon as possible.  
          </li>
          <li style={{ marginBottom: '8px' }}>
            All communication will reference your ticket ID:{' '}
            <strong>{ticketId}</strong>
          </li>
        </ul>

        <div
          style={{
            backgroundColor: '#f3f4f6',
            borderRadius: '6px',
            padding: '16px',
            marginBottom: '24px',
          }}
        >
          <p
            style={{
              color: '#4b5563',
              fontSize: '14px',
              margin: '0',
            }}
          >
            <strong>Need urgent assistance?</strong> If this is a critical issue
            affecting your memorial, please reply to this email with &quot;URGENT&quot; in
            the subject line.
          </p>
        </div>

        <p style={{ color: '#6b7280', fontSize: '14px' }}>
          Thank you for using MemoryBook to honor your loved ones. We&apos;re here to
          help make your memorial experience as meaningful as possible.
        </p>
      </div>
    </BaseTemplate>
  );
}

export default SupportConfirmationTemplate;
