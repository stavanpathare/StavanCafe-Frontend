const signupForm = document.querySelector('#signupForm');
const signupButton = document.querySelector('#signupButton');
const formStatus = document.querySelector('#formStatus');
const shopNotice = document.querySelector('#shopNotice');
const shopName = document.querySelector('#shopName');
const shopLogo = document.querySelector('#shopLogo');

function applyShopDesign(shop) {
  shopNotice.textContent = '';
  if (typeof shop.name === 'string' && shop.name.trim()) {
    shopName.textContent = shop.name;
    document.title = `Join ${shop.name} Rewards`;
  }

  if (typeof shop.themeColor === 'string' && CSS.supports('color', shop.themeColor)) {
    document.documentElement.style.setProperty('--shop-color', shop.themeColor);
    document.querySelector('meta[name="theme-color"]')
      .setAttribute('content', shop.themeColor);
  }

  if (typeof shop.logoUrl === 'string' && shop.logoUrl.trim()) {
    shopLogo.src = window.BreworaConfig.assetUrl(shop.logoUrl);
    shopLogo.alt = `${shop.name || 'Cafe'} logo`;
    shopLogo.hidden = false;
    shopLogo.onerror = () => {
      shopLogo.onerror = null;
      shopLogo.src = '../assets/logo/logo.jpg';
      shopLogo.alt = 'Brewora logo';
    };
  }
}

async function loadShopDesign() {
  try {
    const response = await fetch(window.BreworaConfig.apiUrl('/shop/public'));
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Could not load cafe details.');
    }
    applyShopDesign(data);
  } catch (error) {
    shopNotice.textContent = error.message || 'Cafe details could not be loaded.';
  }
}

signupForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  formStatus.textContent = '';

  if (!signupForm.reportValidity()) {
    return;
  }

  const formData = new FormData(signupForm);
  const payload = {
    name: String(formData.get('name')).trim(),
    phone: String(formData.get('phone')).trim()
  };

  signupButton.disabled = true;
  signupButton.textContent = 'Creating your card…';

  try {
    const response = await fetch(window.BreworaConfig.apiUrl('/customers/signup'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'We could not create your card.');
    }
    if (typeof data.publicId !== 'string' || !data.publicId) {
      throw new Error('The server did not return a card ID. Please try again.');
    }

    localStorage.setItem('breworaPublicId', data.publicId);
    window.location.assign(`card.html?id=${encodeURIComponent(data.publicId)}`);
  } catch (error) {
    formStatus.textContent = error.message || 'Something went wrong. Please try again.';
    signupButton.disabled = false;
    signupButton.innerHTML = 'Get my loyalty card <span aria-hidden="true">&rarr;</span>';
  }
});

loadShopDesign();
