(() => {
  const TOKEN_KEY = 'stavanAdminToken';
  const ADMIN_KEY = 'stavanAdmin';

  async function request(path, options = {}) {
    const { auth = true, ...fetchOptions } = options;
    const headers = new Headers(fetchOptions.headers || {});
    if (auth) {
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    let response;
    try {
      response = await fetch(window.StavanConfig.apiUrl(path), { ...fetchOptions, headers });
    } catch (error) {
      throw new Error('Could not connect to Stavan Cafe. Check your connection and try again.');
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json()
      : { error: await response.text() };

    if (response.status === 401 && auth) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(ADMIN_KEY);
      if (!window.location.pathname.endsWith('/login.html')) {
        window.location.replace('/admin/login.html');
      }
    }

    if (!response.ok) {
      const error = new Error(data.error || 'The request could not be completed.');
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function confirmAction(message) {
    const dialog = document.createElement('dialog');
    dialog.className = 'confirm-dialog';
    dialog.setAttribute('aria-label', 'Confirmation');

    const heading = document.createElement('h2');
    heading.textContent = 'Confirm action';
    const copy = document.createElement('p');
    copy.className = 'confirm-message';
    copy.textContent = message;
    const actions = document.createElement('div');
    actions.className = 'confirm-actions';
    const cancelButton = document.createElement('button');
    cancelButton.className = 'button button-secondary';
    cancelButton.type = 'button';
    cancelButton.textContent = 'Cancel';
    cancelButton.autofocus = true;
    const confirmButton = document.createElement('button');
    confirmButton.className = 'button button-primary';
    confirmButton.type = 'button';
    confirmButton.textContent = 'Continue';
    actions.append(cancelButton, confirmButton);
    dialog.append(heading, copy, actions);

    if (typeof dialog.showModal !== 'function') {
      return Promise.resolve(window.confirm(message));
    }

    document.body.append(dialog);
    return new Promise((resolve) => {
      let settled = false;
      const finish = (confirmed) => {
        if (settled) return;
        settled = true;
        dialog.close();
        dialog.remove();
        resolve(confirmed);
      };

      cancelButton.addEventListener('click', () => finish(false));
      confirmButton.addEventListener('click', () => finish(true));
      dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        finish(false);
      });
      dialog.showModal();
    });
  }

  function initializeShell() {
    const page = document.body.dataset.page;
    const activeLink = document.querySelector(`[data-nav="${page}"]`);
    if (activeLink) {
      activeLink.classList.add('is-active');
      activeLink.setAttribute('aria-current', 'page');
    }

    const sidebar = document.querySelector('#sidebar');
    const backdrop = document.querySelector('#sidebarBackdrop');
    const toggle = document.querySelector('[data-sidebar-toggle]');
    const closeSidebar = () => {
      sidebar?.classList.remove('is-open');
      if (backdrop) backdrop.hidden = true;
    };

    toggle?.addEventListener('click', () => {
      sidebar.classList.toggle('is-open');
      backdrop.hidden = !sidebar.classList.contains('is-open');
    });
    backdrop?.addEventListener('click', closeSidebar);
    document.querySelectorAll('[data-logout]').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(ADMIN_KEY);
        window.location.replace('/admin/login.html');
      });
    });
  }

  window.AdminAPI = {
    request,
    confirm: confirmAction,
    tokenKey: TOKEN_KEY,
    adminKey: ADMIN_KEY,
    initializeShell
  };

  document.addEventListener('DOMContentLoaded', initializeShell);
})();
