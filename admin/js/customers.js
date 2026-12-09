const rows = document.querySelector('#customerRows');
const errorBanner = document.querySelector('#customersError');
const toast = document.querySelector('#customersToast');
const searchInput = document.querySelector('#customerSearch');
const countLabel = document.querySelector('#customerCount');
const previousButton = document.querySelector('#previousPage');
const nextButton = document.querySelector('#nextPage');

let page = 1;
let totalPages = 1;
let requestSequence = 0;
let debounceTimer;
let toastTimer;
let rewardTarget = 10;
let rewardText = 'Free coffee';

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.classList.toggle('is-error', isError);
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, 4000);
}

function addCell(row, value, className = '') {
  const cell = document.createElement('td');
  cell.textContent = value;
  if (className) {
    cell.className = className;
  }
  row.append(cell);
}

function renderCustomers(customers) {
  rows.replaceChildren();
  if (!customers.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 7;
    cell.className = 'table-message';
    cell.textContent = 'No customers found.';
    row.append(cell);
    rows.append(row);
    return;
  }

  customers.forEach((customer) => {
    const row = document.createElement('tr');
    addCell(row, customer.name, 'customer-name');
    addCell(row, customer.phone);
    addCell(row, String(customer.totalVisits));
    addCell(row, `${customer.stamps} / ${rewardTarget}`);
    addCell(row, String(customer.rewardsRedeemed));

    const statusCell = document.createElement('td');
    if (customer.rewardReady) {
      const badge = document.createElement('span');
      badge.className = 'reward-ready-badge';
      badge.textContent = 'Reward ready';
      statusCell.append(badge);
    } else {
      statusCell.textContent = '—';
    }
    row.append(statusCell);

    const actionCell = document.createElement('td');
    if (customer.rewardReady) {
      const claimButton = document.createElement('button');
      claimButton.className = 'button button-secondary table-action';
      claimButton.type = 'button';
      claimButton.textContent = 'Claim';
      claimButton.setAttribute('aria-label', `Claim reward for ${customer.name}`);
      claimButton.addEventListener('click', () => claimReward(customer, claimButton));
      actionCell.append(claimButton);
    } else {
      actionCell.textContent = '—';
    }
    row.append(actionCell);
    rows.append(row);
  });
}

async function claimReward(customer, button) {
  if (button.disabled || !(await AdminAPI.confirm(`Give ${rewardText} to ${customer.name}?`))) {
    return;
  }

  button.disabled = true;
  try {
    const data = await AdminAPI.request('/scan/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publicId: customer.publicId })
    });
    showToast(data.message || 'Reward claimed. Card reset to 0.');
    await loadCustomers();
  } catch (error) {
    showToast(error.message || 'The reward could not be claimed.', true);
    button.disabled = false;
  }
}

async function loadCustomers() {
  const sequence = ++requestSequence;
  errorBanner.hidden = true;
  rows.innerHTML = '<tr><td class="table-message" colspan="7">Loading customers…</td></tr>';

  const params = new URLSearchParams({
    search: searchInput.value.trim(),
    page: String(page),
    limit: '20'
  });

  try {
    const data = await AdminAPI.request(`/customers?${params}`);
    if (sequence !== requestSequence) {
      return;
    }

    rewardTarget = data.shop.rewardTarget;
    rewardText = data.shop.rewardText || 'Free coffee';
    renderCustomers(data.customers);
    totalPages = Math.max(1, data.pagination.totalPages);
    countLabel.textContent = `${data.pagination.total} customer${data.pagination.total === 1 ? '' : 's'} · Page ${data.pagination.page} of ${totalPages}`;
    previousButton.disabled = page <= 1;
    nextButton.disabled = page >= totalPages;
  } catch (error) {
    if (sequence !== requestSequence) {
      return;
    }
    errorBanner.textContent = error.message || 'Customers could not be loaded.';
    errorBanner.hidden = false;
    rows.replaceChildren();
    countLabel.textContent = 'Could not load customers';
  }
}

document.querySelector('#customerSearchForm').addEventListener('submit', (event) => {
  event.preventDefault();
  page = 1;
  loadCustomers();
});

searchInput.addEventListener('input', () => {
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    page = 1;
    loadCustomers();
  }, 300);
});

previousButton.addEventListener('click', () => {
  if (page > 1) {
    page -= 1;
    loadCustomers();
  }
});

nextButton.addEventListener('click', () => {
  if (page < totalPages) {
    page += 1;
    loadCustomers();
  }
});

loadCustomers();
