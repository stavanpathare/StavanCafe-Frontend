const messageForm = document.querySelector('#messageForm');
const sendOfferButton = document.querySelector('#sendOfferButton');
const messageStatus = document.querySelector('#messageStatus');
const messagesError = document.querySelector('#messagesError');
const messageHistory = document.querySelector('#messageHistory');
const messageText = document.querySelector('#messageText');
const characterCount = document.querySelector('#messageCharacterCount');

function formatMessageDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata'
  }).format(date);
}

function appendHistoryMessage(message) {
  const article = document.createElement('article');
  article.className = 'history-message';

  const header = document.createElement('div');
  header.className = 'history-message-header';
  const title = document.createElement('h3');
  title.textContent = message.title;
  const status = document.createElement('span');
  status.className = `message-status-badge status-${message.status}`;
  status.textContent = message.status;
  const deleteButton = document.createElement('button');
  deleteButton.className = 'history-delete-button';
  deleteButton.type = 'button';
  deleteButton.textContent = 'Delete';
  deleteButton.setAttribute('aria-label', `Delete message: ${message.title}`);
  deleteButton.addEventListener('click', () => deleteMessage(message._id, deleteButton));
  const actions = document.createElement('div');
  actions.className = 'history-message-actions';
  actions.append(status, deleteButton);
  header.append(title, actions);

  const date = document.createElement('time');
  date.className = 'history-message-date';
  date.dateTime = message.createdAt || '';
  date.textContent = formatMessageDate(message.createdAt);

  const body = document.createElement('p');
  body.className = 'history-message-text';
  body.textContent = message.text;

  const delivery = document.createElement('p');
  delivery.className = 'history-message-delivery';
  delivery.textContent = message.status === 'sent'
    ? `Sent to ${message.sentCount} customers`
    : message.status === 'failed'
      ? 'Delivery failed'
      : 'Draft; no eligible Google Wallet passes were available';

  article.append(header, date, body, delivery);
  messageHistory.append(article);
}

async function deleteMessage(messageId, button) {
  if (!messageId || button.disabled) {
    return;
  }
  if (!(await AdminAPI.confirm('Delete this message from the history? This cannot be undone.'))) {
    return;
  }

  messagesError.hidden = true;
  button.disabled = true;
  button.textContent = 'Deleting…';
  try {
    await AdminAPI.request(`/messages/${encodeURIComponent(messageId)}`, {
      method: 'DELETE'
    });
    await loadHistory();
  } catch (error) {
    messagesError.textContent = error.message || 'Message could not be deleted.';
    messagesError.hidden = false;
    button.disabled = false;
    button.textContent = 'Delete';
  }
}

async function loadHistory() {
  messagesError.hidden = true;
  try {
    const data = await AdminAPI.request('/messages?page=1&limit=50');
    messageHistory.replaceChildren();
    if (!data.messages.length) {
      const empty = document.createElement('p');
      empty.className = 'history-empty';
      empty.textContent = 'No offers yet. Your saved messages will appear here.';
      messageHistory.append(empty);
    } else {
      data.messages.forEach(appendHistoryMessage);
    }

    const count = data.pagination.total;
    document.querySelector('#historyCount').textContent =
      `${count} saved offer${count === 1 ? '' : 's'}`;
  } catch (error) {
    messagesError.textContent = error.message || 'Message history could not be loaded.';
    messagesError.hidden = false;
    document.querySelector('#historyCount').textContent = 'History unavailable';
    messageHistory.replaceChildren();
  }
}

messageText.addEventListener('input', () => {
  characterCount.textContent = `${messageText.value.length} / 2000`;
});

messageForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  messageStatus.textContent = '';
  messageStatus.classList.remove('is-error');
  if (!messageForm.reportValidity()) {
    return;
  }

  const formData = new FormData(messageForm);
  const payload = {
    title: String(formData.get('title')).trim(),
    message: String(formData.get('message')).trim()
  };

  sendOfferButton.disabled = true;
  sendOfferButton.textContent = 'Checking audience…';
  try {
    const { recipientCount } = await AdminAPI.request('/messages/recipients');
    if (!Number.isSafeInteger(recipientCount) || recipientCount < 0) {
      throw new Error('The Wallet recipient count could not be loaded.');
    }

    const confirmation =
      `Send "${payload.title}" to ${recipientCount} Google Wallet customers?\n\n${payload.message}`;
    if (!(await AdminAPI.confirm(confirmation))) {
      return;
    }

    sendOfferButton.textContent = 'Sending via Google Wallet…';
    const data = await AdminAPI.request('/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    messageStatus.textContent = data.notice || 'Offer saved.';
    messageForm.reset();
    characterCount.textContent = '0 / 2000';
    await loadHistory();
  } catch (error) {
    messageStatus.textContent = error.message || 'Offer could not be saved.';
    messageStatus.classList.add('is-error');
    await loadHistory();
  } finally {
    sendOfferButton.disabled = false;
    sendOfferButton.innerHTML = 'Send offer <span aria-hidden="true">→</span>';
  }
});

loadHistory();
