const loginForm = document.querySelector('#loginForm');
const loginButton = document.querySelector('#loginButton');
const loginMessage = document.querySelector('#loginMessage');

if (localStorage.getItem(AdminAPI.tokenKey)) {
  window.location.replace('/admin/index.html');
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  loginMessage.textContent = '';
  if (!loginForm.reportValidity()) {
    return;
  }

  const formData = new FormData(loginForm);
  const payload = {
    email: String(formData.get('email')).trim(),
    password: String(formData.get('password'))
  };

  loginButton.disabled = true;
  loginButton.textContent = 'Signing in…';

  try {
    const data = await AdminAPI.request('/auth/login', {
      method: 'POST',
      auth: false,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!data.token || !data.admin) {
      throw new Error('The server returned an invalid login response.');
    }
    localStorage.setItem(AdminAPI.tokenKey, data.token);
    localStorage.setItem(AdminAPI.adminKey, JSON.stringify(data.admin));
    window.location.replace('/admin/index.html');
  } catch (error) {
    loginMessage.textContent = error.message || 'Unable to sign in.';
    loginButton.disabled = false;
    loginButton.textContent = 'Sign in';
  }
});
