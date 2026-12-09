const shopName = document.querySelector('#shopName');
const shopLogo = document.querySelector('#shopLogo');
const loyaltyCard = document.querySelector('#loyaltyCard');
const qrPanel = document.querySelector('#qrPanel');
const cardStatus = document.querySelector('#cardStatus');
const rewardReadyBanner = document.querySelector('#rewardReady');
const rewardTextElement = document.querySelector('#rewardText');
const stampGrid = document.querySelector('#stampGrid');
const customerQr = document.querySelector('#customerQr');
const walletButton = document.querySelector('#walletButton');
const walletStatus = document.querySelector('#walletStatus');
const customerSocialLinks = document.querySelector('#customerSocialLinks');
const googleReviewLink = document.querySelector('#googleReviewLink');
const instagramLink = document.querySelector('#instagramLink');
const queryPublicId = new URLSearchParams(window.location.search).get('id');
let storedPublicId = null;
try {
  storedPublicId = localStorage.getItem('stavanPublicId');
} catch (error) {
  storedPublicId = null;
}
const publicId = queryPublicId || storedPublicId;
let isRefreshing = false;
let hasLoadedCard = false;
let storageNotice = '';
let qrLoadFailed = false;
let wasReady = false;
let renderedStampProgress = '';
let rewardClaimedTimer;
let rewardClaimedUntil = 0;
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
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
    shopLogo.src = window.StavanConfig.assetUrl(shop.logoUrl);
    shopLogo.alt = `${shop.name || 'Cafe'} logo`;
    shopLogo.hidden = false;
    shopLogo.onerror = () => {
      shopLogo.onerror = null;
      shopLogo.src = '../assets/logo/logo.png';
      shopLogo.alt = 'Stavan Cafe logo';
    };
  }

  const socialLinks = [
    [googleReviewLink, shop.googleReviewUrl],
    [instagramLink, shop.instagramUrl]
  ];
  let hasSocialLink = false;
  for (const [link, value] of socialLinks) {
    const url = typeof value === 'string' ? value.trim() : '';
    try {
      if (!url || new URL(url).protocol !== 'https:') {
        link.hidden = true;
        link.removeAttribute('href');
        continue;
      }
    } catch {
      link.hidden = true;
      link.removeAttribute('href');
      continue;
    }
    link.href = url;
    link.hidden = false;
    hasSocialLink = true;
  }
  customerSocialLinks.hidden = !hasSocialLink;
}

function renderStamps(stamps, rewardTarget) {
  const earned = Math.max(0, Math.min(Number(stamps) || 0, rewardTarget));
  const progress = `${earned}/${rewardTarget}`;
  if (progress === renderedStampProgress) {
    document.querySelector('#visitCount').textContent = `${earned} / ${rewardTarget} visits`;
    return;
  }
  renderedStampProgress = progress;
  stampGrid.replaceChildren();

  for (let index = 0; index < rewardTarget; index += 1) {
    const circle = document.createElement('span');
    const isFilled = index < earned;
    circle.className = isFilled ? 'stamp-circle is-filled' : 'stamp-circle';
    circle.setAttribute('role', 'listitem');
    circle.setAttribute('aria-label', `Visit ${index + 1}: ${isFilled ? 'stamped' : 'not stamped'}`);
    circle.style.setProperty('--i', index);
    circle.textContent = isFilled ? '★' : String(index + 1);
    stampGrid.append(circle);
  }

  document.querySelector('#visitCount').textContent = `${earned} / ${rewardTarget} visits`;
}

function fireConfetti(isSmallBurst) {
  if (reducedMotionQuery.matches || typeof window.confetti !== 'function') {
    return;
  }

  window.confetti({
    particleCount: isSmallBurst ? 32 : 100,
    spread: isSmallBurst ? 48 : 72,
    startVelocity: isSmallBurst ? 24 : 34,
    ticks: isSmallBurst ? 110 : 180,
    scalar: isSmallBurst ? 0.8 : 1,
    colors: ['#F5F6F8', '#C7CBD1', '#FFFFFF', '#A3A7B0'],
    origin: { y: 0.68 }
  });
}

function showRewardClaimed() {
  rewardClaimedUntil = Date.now() + 4000;
  showStatus('Reward claimed ✅');
  window.clearTimeout(rewardClaimedTimer);
  rewardClaimedTimer = window.setTimeout(() => {
    rewardClaimedUntil = 0;
    if (cardStatus.textContent === 'Reward claimed ✅') {
      showStatus(storageNotice);
    }
  }, 4000);
}

function updateRewardReady(isReady, rewardText) {
  loyaltyCard.classList.toggle('reward-ready', isReady);
  rewardReadyBanner.hidden = !isReady;
  if (isReady) {
    rewardTextElement.textContent = `${rewardText}! Show this to the staff`;
  }

  if (isReady && !wasReady) {
    fireConfetti(false);
  } else if (!isReady && wasReady) {
    showRewardClaimed();
    fireConfetti(true);
  }
  wasReady = isReady;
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
  const qrUrl = new URL(window.StavanConfig.apiUrl(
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
    showStatus('Loading your Stavan Cafe card…');
  }

  try {
    const response = await fetch(window.StavanConfig.apiUrl(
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
    renderStamps(data.customer.stamps, rewardTarget);
    loyaltyCard.hidden = false;
    qrPanel.hidden = false;
    if (Date.now() >= rewardClaimedUntil) {
      showStatus(storageNotice);
    }
    updateRewardReady(Boolean(data.customer.rewardReady), rewardText);
    renderQrCode();
    hasLoadedCard = true;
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
    const response = await fetch(window.StavanConfig.apiUrl(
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
    localStorage.setItem('stavanPublicId', publicId);
  } catch (error) {
    storageNotice = 'Your card is open, but this browser could not save it for next time.';
  }
  refreshCard();
  window.setInterval(refreshCard, 15000);
}
