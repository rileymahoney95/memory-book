import React from 'react';
import BaseTemplate from './base';

interface SupportForwardProps {
  name: string;
  email: string;
  subject: string;
  category: string;
  priority: string;
  description: string;
  ticketId: string;
  attachments?: Array<{
    filename: string;
    contentType: string;
  }>;
}

export function SupportForwardTemplate({ 
  name, 
  email, 
  subject, 
  category, 
  priority, 
  description,
  ticketId,
  attachments
}: SupportForwardProps) {
  const priorityColor = priority === 'High' ? '#dc2626' : 
                       priority === 'Medium' ? '#d97706' : '#16a34a';
  
  return (
    <BaseTemplate 
      title="New Support Request - MemoryBook"
      previewText={`New ${priority.toLowerCase()} priority support request from ${name}`}
    >
      <div>
        <h2 style={{ 
          color: '#111827', 
          fontSize: '20px', 
          fontWeight: '600', 
          marginBottom: '16px' 
        }}>
          New Support Request
        </h2>
        
        <div style={{ 
          backgroundColor: '#f3f4f6', 
          border: '1px solid #d1d5db', 
          borderRadius: '6px', 
          padding: '16px', 
          marginBottom: '24px' 
        }}>
          <h3 style={{ 
            color: '#111827', 
            fontSize: '16px', 
            fontWeight: '600', 
            marginBottom: '12px' 
          }}>
            Request Information
          </h3>
          
          <div style={{ display: 'grid', gap: '8px' }}>
            <p style={{ margin: '0' }}>
              <strong>Ticket ID:</strong> {ticketId}
            </p>
            <p style={{ margin: '0' }}>
              <strong>From:</strong> {name} ({email})
            </p>
            <p style={{ margin: '0' }}>
              <strong>Subject:</strong> {subject}
            </p>
            <p style={{ margin: '0' }}>
              <strong>Category:</strong> {category}
            </p>
            <p style={{ margin: '0' }}>
              <strong>Priority:</strong> 
              <span style={{ 
                color: priorityColor, 
                fontWeight: '600',
                marginLeft: '8px'
              }}>
                {priority}
              </span>
            </p>
            {attachments && attachments.length > 0 && (
              <p style={{ margin: '0' }}>
                <strong>Attachments:</strong> {attachments.length} file(s)
              </p>
            )}
          </div>
        </div>
        
        <div style={{ 
          backgroundColor: '#ffffff', 
          border: '1px solid #e5e7eb', 
          borderRadius: '6px', 
          padding: '16px', 
          marginBottom: '24px' 
        }}>
          <h3 style={{ 
            color: '#111827', 
            fontSize: '16px', 
            fontWeight: '600', 
            marginBottom: '12px' 
          }}>
            Message
          </h3>
          <div style={{ 
            color: '#4b5563', 
            lineHeight: '1.6',
            whiteSpace: 'pre-wrap'
          }}>
            {description}
          </div>
        </div>
        
        {attachments && attachments.length > 0 && (
          <div style={{ 
            backgroundColor: '#fef3c7', 
            border: '1px solid #f59e0b', 
            borderRadius: '6px', 
            padding: '16px', 
            marginBottom: '24px' 
          }}>
            <h3 style={{ 
              color: '#92400e', 
              fontSize: '16px', 
              fontWeight: '600', 
              marginBottom: '12px' 
            }}>
              Attachments ({attachments.length})
            </h3>
            <ul style={{ 
              paddingLeft: '20px', 
              margin: '0',
              color: '#92400e'
            }}>
              {attachments.map((attachment, index) => (
                <li key={index} style={{ marginBottom: '4px' }}>
                  {attachment.filename} ({attachment.contentType})
                </li>
              ))}
            </ul>
          </div>
        )}
        
        <hr className="divider" />
        
        <div style={{ 
          backgroundColor: '#f0f9ff', 
          border: '1px solid #0ea5e9', 
          borderRadius: '6px', 
          padding: '16px' 
        }}>
          <h3 style={{ 
            color: '#0c4a6e', 
            fontSize: '16px', 
            fontWeight: '600', 
            marginBottom: '8px' 
          }}>
            Action Required
          </h3>
          <p style={{ margin: '0', color: '#0c4a6e' }}>
            Please respond to this support request within 24 hours. 
            Reply directly to this email to respond to the customer.
          </p>
        </div>
      </div>
    </BaseTemplate>
  );
}

export default SupportForwardTemplate;