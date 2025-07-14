import React from 'react';

interface BaseTemplateProps {
  children: React.ReactNode;
  title?: string;
  previewText?: string;
}

export function BaseTemplate({ children, title, previewText }: BaseTemplateProps) {
  return (
    <html>
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title || 'MemoryBook'}</title>
        <style>{`
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            line-height: 1.6;
            color: #333333;
            background-color: #fafafa;
          }
          
          .container {
            max-width: 600px;
            margin: 0 auto;
            background-color: #ffffff;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
          }
          
          .header {
            background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%);
            padding: 24px;
            text-align: center;
          }
          
          .header h1 {
            color: #ffffff;
            font-size: 24px;
            font-weight: 600;
            margin: 0;
          }
          
          .content {
            padding: 32px 24px;
          }
          
          .footer {
            background-color: #f9fafb;
            padding: 24px;
            text-align: center;
            border-top: 1px solid #e5e7eb;
          }
          
          .footer p {
            color: #6b7280;
            font-size: 14px;
            margin: 0;
          }
          
          .footer a {
            color: #f59e0b;
            text-decoration: none;
          }
          
          .footer a:hover {
            text-decoration: underline;
          }
          
          .button {
            display: inline-block;
            padding: 12px 24px;
            background-color: #f59e0b;
            color: #ffffff;
            text-decoration: none;
            border-radius: 6px;
            font-weight: 600;
            margin: 16px 0;
          }
          
          .button:hover {
            background-color: #d97706;
          }
          
          .text-muted {
            color: #6b7280;
            font-size: 14px;
          }
          
          .divider {
            border: 0;
            height: 1px;
            background-color: #e5e7eb;
            margin: 24px 0;
          }
          
          @media (max-width: 600px) {
            .container {
              margin: 0;
              border-radius: 0;
            }
            
            .header, .content, .footer {
              padding: 20px 16px;
            }
          }
        `}</style>
      </head>
      <body>
        {previewText && (
          <div style={{ 
            display: 'none', 
            maxHeight: '0px', 
            overflow: 'hidden',
            fontSize: '1px',
            color: '#fafafa'
          }}>
            {previewText}
          </div>
        )}
        
        <div className="container">
          <div className="header">
            <h1>MemoryBook</h1>
          </div>
          
          <div className="content">
            {children}
          </div>
          
          <div className="footer">
            <p>
              © 2024 MemoryBook. All rights reserved.
            </p>
            <p style={{ marginTop: '8px' }}>
              <a href="mailto:support@memorybook.com">Contact Support</a>
              {' • '}
              <a href="https://memorybook.com">Visit MemoryBook</a>
            </p>
          </div>
        </div>
      </body>
    </html>
  );
}

export default BaseTemplate;