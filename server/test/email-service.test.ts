import { describe, it, expect, afterEach, vi } from 'vitest';

const sg = vi.hoisted(() => ({ setApiKey: vi.fn(), send: vi.fn(async () => {}) }));
vi.mock('@sendgrid/mail', () => ({ default: sg }));

const config = (await import('../config/main-app-config.js')).default;
const { sendEmail, templateIds } = await import('../src/emails/email-service.js');

afterEach(() => {
  config.sendingEmails = false;
  sg.send.mockClear();
  sg.setApiKey.mockClear();
});

describe('sendEmail', () => {
  it('does nothing while emails are disabled', async () => {
    await sendEmail('a@b.com', 's', templateIds.listUpdate, {});
    expect(sg.send).not.toHaveBeenCalled();
  });

  it('sends one personalization per recipient so they cannot see each other', async () => {
    config.sendingEmails = true;
    config.sendgrid.key = 'SG.test';
    await sendEmail(['a@b.com', 'c@d.com'], null, templateIds.listUpdate, { x: 1 });
    expect(sg.setApiKey).toHaveBeenCalledWith('SG.test');
    expect(sg.send).toHaveBeenCalledWith({
      personalizations: [{ to: [{ email: 'a@b.com' }] }, { to: [{ email: 'c@d.com' }] }],
      from: config.sendgrid.from,
      subject: 'nothing',
      template_id: templateIds.listUpdate,
      dynamic_template_data: { x: 1 }
    });
  });

  it('accepts a single address and skips empty recipient lists', async () => {
    config.sendingEmails = true;
    await sendEmail('a@b.com', 'Hi', templateIds.resetPassword, null);
    expect(sg.send.mock.calls[0][0].personalizations).toEqual([{ to: [{ email: 'a@b.com' }] }]);
    expect(sg.send.mock.calls[0][0].subject).toBe('Hi');
    sg.send.mockClear();
    await sendEmail([], null, templateIds.listUpdate, {});
    await sendEmail(undefined, null, templateIds.listUpdate, {});
    expect(sg.send).not.toHaveBeenCalled();
  });

  it('splits more than 1000 recipients across requests', async () => {
    config.sendingEmails = true;
    const many = Array.from({ length: 2300 }, (_, i) => `u${i}@x.com`);
    await sendEmail(many, null, templateIds.listUpdate, {});
    expect(sg.send.mock.calls.map(c => c[0].personalizations.length)).toEqual([1000, 1000, 300]);
  });
});
