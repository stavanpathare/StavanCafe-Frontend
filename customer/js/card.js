const shopName = document.querySelector('#shopName');
const shopLogo = document.querySelector('#shopLogo');
const loyaltyCard = document.querySelector('#loyaltyCard');
const qrPanel = document.querySelector('#qrPanel');
const cardStatus = document.querySelector('#cardStatus');
const stampGrid = document.querySelector('#stampGrid');
const customerQr = document.querySelector('#customerQr');
const walletButton = document.querySelector('#walletButton');
const walletStatus = document.querySelector('#walletStatus');
const queryPublicId = new URLSearchParams(window.location.search).get('id');
let storedPublicId = null;
try {
  storedPublicId = localStorage.getItem('breworaPublicId');
} catch (error) {
  storedPublicId = null;
}
const publicId = queryPublicId || storedPublicId;
let isRefreshing = false;
let hasLoadedCard = false;
let storageNotice = '';
let qrLoadFailed = false;
const qrLoadError = 'The QR code could not be loaded. Please try again.';

function showStatus(message, isError = false) {
  cardStatus.textContent = message;
  cardStatus.classList.toggle('is-error', isError);
  cardStatus.hidden = !message;
}

function applyShopDesign(shop) {
  if (typeof shop.name === 'string' && shop.name.trim()) {
    shopName.textContent = shop.name;
    document.title = `Your ${shop.name} Loyalty Card`;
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
      shopLogo.src = '../assets/logo/logo.png';
      shopLogo.alt = 'Brewora logo';
    };
  }
}

function renderStamps(stamps, rewardTarget) {
  const earned = Math.max(0, Math.min(Number(stamps) || 0, rewardTarget));
  stampGrid.replaceChildren();

  for (let index = 0; index < rewardTarget; index += 1) {
    const circle = document.createElement('span');
    const isFilled = index < earned;
    circle.className = isFilled ? 'stamp-circle is-filled' : 'stamp-circle';
    circle.setAttribute('role', 'listitem');
    circle.setAttribute('aria-label', `Visit ${index + 1}: ${isFilled ? 'stamped' : 'not stamped'}`);
    circle.textContent = isFilled ? '✓' : String(index + 1);
    stampGrid.append(circle);
  }

  document.querySelector('#visitCount').textContent = `${earned} / ${rewardTarget} visits`;
}

function renderQrCode() {
  if (customerQr.dataset.publicId === publicId && !qrLoadFailed) {
    return;
  }

  qrLoadFailed = false;
  customerQr.dataset.publicId = publicId;
  customerQr.onload = () => {
    if (cardStatus.textContent === qrLoadError) {
      showStatus(storageNotice);
    }
  };
  customerQr.onerror = () => {
    qrLoadFailed = true;
    showStatus(qrLoadError, true);
  };
  const qrUrl = new URL(window.BreworaConfig.apiUrl(
    `/customers/card/${encodeURIComponent(publicId)}/qr`
  ));
  qrUrl.searchParams.set('retry', String(Date.now()));
  customerQr.src = qrUrl.href;
}

async function refreshCard() {
  if (isRefreshing) {
    return;
  }
  isRefreshing = true;
  if (!hasLoadedCard) {
    showStatus('Loading your Brewora card…');
  }

  try {
    const response = await fetch(window.BreworaConfig.apiUrl(
      `/customers/card/${encodeURIComponent(publicId)}`
    ));
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Your card could not be loaded.');
    }

    const rewardTarget = Number(data.shop.rewardTarget);
    if (!Number.isInteger(rewardTarget) || rewardTarget < 1) {
      throw new Error('The cafe reward card is not configured correctly.');
    }

    applyShopDesign(data.shop);
    document.querySelector('#cardGreeting').textContent = `Hello, ${data.customer.name}`;
    const rewardText = data.shop.rewardText || 'Free coffee';
    document.querySelector('#rewardProgressText').textContent = `Reward: ${rewardText}`;
    document.querySelector('#rewardText').textContent = rewardText;
    renderStamps(data.customer.stamps, rewardTarget);
    document.querySelector('#rewardReady').hidden = !data.customer.rewardReady;
    loyaltyCard.hidden = false;
    qrPanel.hidden = false;
    showStatus('');
    renderQrCode();
    hasLoadedCard = true;
    if (storageNotice) {
      showStatus(storageNotice);
    }
  } catch (error) {
    showStatus(error.message || 'Your card could not be refreshed.', true);
  } finally {
    isRefreshing = false;
  }
}

walletButton.addEventListener('click', async () => {
  walletStatus.textContent = '';
  walletButton.disabled = true;

  try {
    const response = await fetch(window.BreworaConfig.apiUrl(
      `/wallet/google/${encodeURIComponent(publicId)}`
    ));
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Google Wallet is unavailable right now.');
    }

    if (data.available && typeof data.url === 'string') {
      window.location.assign(data.url);
      return;
    }
    walletStatus.textContent = data.message || 'Google Wallet is not available yet.';
  } catch (error) {
    walletStatus.textContent = error.message || 'Google Wallet is unavailable right now.';
  } finally {
    walletButton.disabled = false;
  }
});

if (!publicId) {
  window.location.replace('signup.html');
} else {
  try {
    localStorage.setItem('breworaPublicId', publicId);
  } catch (error) {
    storageNotice = 'Your card is open, but this browser could not save it for next time.';
  }
  refreshCard();
  window.setInterval(refreshCard, 15000);
}
