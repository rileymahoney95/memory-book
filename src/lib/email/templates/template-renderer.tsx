import React from 'react';

export async function renderEmailTemplate(template: React.ReactElement): Promise<string> {
  // Dynamic import for server-side only
  const { renderToStaticMarkup } = await import('react-dom/server');
  return renderToStaticMarkup(template);
}

export async function renderEmailToHtml(template: React.ReactElement): Promise<string> {
  const html = await renderEmailTemplate(template);
  return `<!DOCTYPE html>${html}`;
}