const homeError = document.querySelector('#homeError');
const adminName = document.querySelector('#adminName');
const welcomeName = document.querySelector('#welcomeName');

function displayAdmin() {
  try {
    const admin = JSON.parse(localStorage.getItem(AdminAPI.adminKey) || 'null');
    if (admin && typeof admin.name === 'string') {
      const firstName = admin.name.trim().split(/\s+/)[0];
      adminName.textContent = firstName;
      document.querySelector('#adminAvatar').textContent = firstName.charAt(0).toUpperCase() || 'B';
      welcomeName.textContent = firstName ? `, ${firstName}` : '';
    }
  } catch (error) {
    localStorage.removeItem(AdminAPI.adminKey);
  }
}

async function loadHomeSummary() {
  try {
    const data = await AdminAPI.request('/reports/home');
    document.querySelector('#todayStamps').textContent = data.todayStamps;
    document.querySelector('#todayCustomers').textContent = data.todayNewCustomers;
    document.querySelector('#pendingRewards').textContent = data.pendingRewards;
  } catch (error) {
    document.querySelector('#todayStamps').textContent = '—';
    document.querySelector('#todayCustomers').textContent = '—';
    document.querySelector('#pendingRewards').textContent = '—';
    homeError.textContent = error.message || 'Dashboard information could not be loaded.';
    homeError.hidden = false;
  }
}

displayAdmin();
document.querySelector('#todayLabel').textContent = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Kolkata'
}).format(new Date());
loadHomeSummary();
