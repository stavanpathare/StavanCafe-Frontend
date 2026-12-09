(() => {
  const TOKEN_KEY = 'breworaAdminToken';
  const ADMIN_KEY = 'breworaAdmin';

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
      response = await fetch(window.BreworaConfig.apiUrl(path), { ...fetchOptions, headers });
    } catch (error) {
      throw new Error('Could not connect to Brewora. Check your connection and try again.');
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
    tokenKey: TOKEN_KEY,
    adminKey: ADMIN_KEY,
    initializeShell
  };

  document.addEventListener('DOMContentLoaded', initializeShell);
})();
