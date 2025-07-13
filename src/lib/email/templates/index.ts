// Email template exports for easy importing
export { BaseTemplate } from './base';
export { EmailVerificationTemplate } from './email-verification';
export { WelcomeTemplate } from './welcome';
export { renderEmailTemplate, renderEmailToHtml } from './template-renderer';

// Re-export existing templates
export { default as SupportConfirmationTemplate } from './support-confirmation';
export { default as SupportForwardTemplate } from './support-forward';

// Template prop types
export type { EmailVerificationProps } from './email-verification';
export type { WelcomeProps } from './welcome';