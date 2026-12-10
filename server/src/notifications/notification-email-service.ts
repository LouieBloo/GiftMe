import * as emailService from '../emails/email-service.js';
import * as listService from '../wish-list/list-service.js';
import mainConfig from '../../config/main-app-config.js';

const MAX_LINK_LENGTH = 50;

const formatDate = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`;
};

const parseKey = (key, object) => {
  const value = object[key];
  if (key === 'finishDate') return formatDate(value);
  if (key === 'link' && value && value.length > MAX_LINK_LENGTH) {
    return value.substring(0, MAX_LINK_LENGTH) + '...';
  }
  return value;
};

/**
 * Emails a list's subscribers a summary of what changed. `summary` is the output of
 * notification-parser's parseNotifications().summary.
 */
export async function sendListChangedEmail(summary) {
  const { list, listNotification, itemNotifications } = summary;

  const listChanges: any[] = [];
  if (listNotification?.action) {
    for (const key in listNotification.before) {
      listChanges.push({ key, before: parseKey(key, listNotification.before), after: parseKey(key, list) });
    }
  }

  const created: any[] = [];
  const updated: any[] = [];
  const deleted: any[] = [];
  for (const n of itemNotifications || []) {
    if (n.action === 'create') {
      const updates = ['description', 'link']
        .filter(key => n.item[key])
        .map(key => ({ key, before: '', after: parseKey(key, n.item) }));
      created.push({ action: 'CREATED', name: n.item.name, updates });
    } else if (n.action === 'delete') {
      deleted.push({ action: 'DELETED', name: n.item.name });
    } else {
      const updates = Object.keys(n.before).map(key => ({ key, before: parseKey(key, n.before), after: parseKey(key, n.item) }));
      updated.push({ action: 'UPDATED', name: n.item.name, updates });
    }
  }

  const emails = await listService.getSubscriberEmails(list._id);
  await emailService.sendEmail(emails, null, emailService.templateIds.listUpdate, {
    listOwnerName: list.owner.name,
    listName: list.name,
    listChanges,
    itemChanges: [...created, ...updated, ...deleted], // creates first
    // private lists have no link to send
    listUrl: list.visibility === 'link' && list.shareToken ? `${mainConfig.clientUrl}/l/${list.shareToken}` : mainConfig.clientUrl
  });
}
