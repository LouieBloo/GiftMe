import sgMail, { type MailDataRequired } from '@sendgrid/mail';
import config from '../../config/main-app-config.js';

export const templateIds = {
  resetPassword: 'd-11cadf6cc74143608a0d7803b05ea2e7',
  listUpdate: 'd-82a008552606427bbc85fc8bfefdd982'
};

// SendGrid accepts at most 1000 personalizations per request
const MAX_PERSONALIZATIONS = 1000;

let keyApplied = false;

/**
 * Sends a SendGrid dynamic template email. `to` is an address or an array of addresses; each
 * recipient gets their own personalization so they cannot see each other.
 * A no-op while SENDING_EMAILS is off.
 */
export async function sendEmail(to: string | string[] | undefined | null, subject: string | null, templateId: string, dynamicTemplateData: Record<string, unknown> | null = null) {
  if (!config.sendingEmails) return;
  const recipients = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (recipients.length === 0) return;

  if (!keyApplied) {
    sgMail.setApiKey(config.sendgrid.key as string);
    keyApplied = true;
  }

  for (let i = 0; i < recipients.length; i += MAX_PERSONALIZATIONS) {
    await sgMail.send({
      personalizations: recipients.slice(i, i + MAX_PERSONALIZATIONS).map(email => ({ to: [{ email }] })),
      from: config.sendgrid.from,
      subject: subject || 'nothing',
      template_id: templateId,
      dynamic_template_data: dynamicTemplateData
    } as unknown as MailDataRequired);
  }
}
