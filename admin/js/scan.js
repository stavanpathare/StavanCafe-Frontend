const preview = document.querySelector('#customerPreview');
const toast = document.querySelector('#scanToast');
const searchResults = document.querySelector('#searchResults');
const searchButton = document.querySelector('#searchButton');
const addStampButton = document.querySelector('#addStampButton');
const redeemButton = document.querySelector('#redeemButton');

let currentPublicId = null;
let currentPreview = null;
let isSubmitting = false;
let toastTimer;
const scannedAt = new Map();
const actionAt = new Map();

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.classList.toggle('is-error', isError);
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, 4000);
}

function formatRemainingTime(milliseconds) {
  const totalMinutes = Math.max(1, Math.ceil(milliseconds / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours ? `${hours}h ${minutes}m` : `${minutes} minute${minutes === 1 ? '' : 's'}`;
}

function updatePreview(data) {
  currentPreview = data;
  const rewardTarget = data.shop.rewardTarget;
  document.querySelector('#previewTitle').textContent = data.customer.name;
  document.querySelector('#previewStamps').textContent =
    `${data.customer.stamps} / ${rewardTarget}`;
  document.querySelector('#previewVisits').textContent = data.customer.totalVisits;
  const rewardText = data.shop.rewardText || 'your reward';
  document.querySelector('#previewReward').textContent =
    `Reward ready — ${rewardText}. Claim it before adding another stamp.`;
  document.querySelector('#previewReward').hidden = !data.customer.rewardReady;

  const cooldownNotice = document.querySelector('#cooldownNotice');
  const hasCooldown = !data.customer.rewardReady && data.remainingMs > 0;
  cooldownNotice.hidden = !hasCooldown;
  cooldownNotice.textContent = hasCooldown
    ? `This customer was stamped recently. Try again in ${formatRemainingTime(data.remainingMs)}.`
    : '';

  addStampButton.hidden = data.customer.rewardReady;
  addStampButton.disabled = !data.canStamp || isSubmitting;
  redeemButton.hidden = !data.customer.rewardReady;
  redeemButton.disabled = !data.customer.rewardReady || isSubmitting;
  preview.hidden = false;
}

async function loadCustomer(publicId, showLoading = true) {
  currentPublicId = null;
  currentPreview = null;
  preview.hidden = true;
  if (showLoading) {
    showToast('Looking up customer card…');
  }
  try {
    const data = await AdminAPI.request(`/scan/lookup/${encodeURIComponent(publicId)}`);
    currentPublicId = publicId;
    updatePreview(data);
    if (showLoading) {
      window.clearTimeout(toastTimer);
      toast.hidden = true;
    }
  } catch (error) {
    currentPreview = null;
    currentPublicId = null;
    preview.hidden = true;
    showToast(error.message || 'Customer could not be found.', true);
  }
}

async function handleQrScan(decodedText) {
  const publicId = decodedText.trim();
  if (!publicId) {
    return;
  }

  const now = Date.now();
  const lastScanned = scannedAt.get(publicId) || 0;
  if (now - lastScanned < 3000) {
    return;
  }
  scannedAt.set(publicId, now);
  for (const [id, timestamp] of scannedAt) {
    if (now - timestamp > 60000) {
      scannedAt.delete(id);
    }
  }

  await loadCustomer(publicId);
}

async function submitCustomerAction(action) {
  if (!currentPublicId || !currentPreview || isSubmitting) {
    return;
  }

  if (action === 'redeem') {
    const rewardText = currentPreview.shop.rewardText || 'your reward';
    if (!(await AdminAPI.confirm(`Give ${rewardText} to ${currentPreview.customer.name}?`))) {
      return;
    }
  }

  const now = Date.now();
  const previousAction = actionAt.get(currentPublicId) || 0;
  if (now - previousAction < 3000) {
    showToast('Please wait a moment before submitting this card again.', true);
    return;
  }
  actionAt.set(currentPublicId, now);
  isSubmitting = true;
  updatePreview(currentPreview);

  try {
    const data = await AdminAPI.request(`/scan/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publicId: currentPublicId })
    });
    showToast(data.message || (action === 'stamp' ? 'Stamp added.' : 'Reward claimed. Card reset to 0.'));
    await loadCustomer(currentPublicId, false);
  } catch (error) {
    showToast(error.message || 'The customer action could not be completed.', true);
    await loadCustomer(currentPublicId, false);
  } finally {
    isSubmitting = false;
    if (currentPreview) {
      updatePreview(currentPreview);
    }
  }
}

function renderSearchResults(customers, rewardTarget) {
  searchResults.replaceChildren();
  if (!customers.length) {
    const empty = document.createElement('p');
    empty.className = 'search-empty';
    empty.textContent = 'No matching customers found.';
    searchResults.append(empty);
    return;
  }

  customers.forEach((customer) => {
    const button = document.createElement('button');
    button.className = 'search-result';
    button.type = 'button';
    const details = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = customer.name;
    const phone = document.createElement('small');
    phone.textContent = customer.phone;
    details.append(name, phone);
    const progress = document.createElement('span');
    progress.textContent =
      `${customer.totalVisits} visits · Card ${customer.stamps} / ${rewardTarget}`;
    button.append(details, progress);
    button.addEventListener('click', () => {
      searchResults.replaceChildren();
      loadCustomer(customer.publicId);
    });
    searchResults.append(button);
  });
}

document.querySelector('#manualSearchForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const search = document.querySelector('#phoneSearch').value.trim();
  if (!search) {
    return;
  }

  searchButton.disabled = true;
  searchButton.textContent = 'Searching…';
  searchResults.replaceChildren();
  try {
    const params = new URLSearchParams({ search, page: '1', limit: '5' });
    const data = await AdminAPI.request(`/customers?${params}`);
    renderSearchResults(data.customers, data.shop.rewardTarget);
  } catch (error) {
    showToast(error.message || 'Customer search failed.', true);
  } finally {
    searchButton.disabled = false;
    searchButton.textContent = 'Search';
  }
});

addStampButton.addEventListener('click', () => submitCustomerAction('stamp'));
redeemButton.addEventListener('click', () => submitCustomerAction('redeem'));

if (window.Html5QrcodeScanner) {
  const scanner = new Html5QrcodeScanner('reader', {
    fps: 10,
    qrbox: { width: 230, height: 230 },
    rememberLastUsedCamera: true
  });
  scanner.render(handleQrScan, () => {});
} else {
  showToast('The QR scanner could not be loaded. Use mobile number search instead.', true);
}
