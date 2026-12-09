const rows = document.querySelector('#customerRows');
const errorBanner = document.querySelector('#customersError');
const searchInput = document.querySelector('#customerSearch');
const countLabel = document.querySelector('#customerCount');
const previousButton = document.querySelector('#previousPage');
const nextButton = document.querySelector('#nextPage');

let page = 1;
let totalPages = 1;
let requestSequence = 0;
let debounceTimer;

function formatLastVisit(value) {
  if (!value) {
    return 'No visits yet';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata'
  }).format(date);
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
    cell.colSpan = 6;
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
    addCell(row, String(customer.stamps));
    addCell(row, String(customer.totalVisits));
    addCell(row, `${customer.rewardsEarned} earned · ${customer.rewardsRedeemed} redeemed`);
    addCell(row, formatLastVisit(customer.lastStampAt));
    rows.append(row);
  });
}

async function loadCustomers() {
  const sequence = ++requestSequence;
  errorBanner.hidden = true;
  rows.innerHTML = '<tr><td class="table-message" colspan="6">Loading customers…</td></tr>';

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
