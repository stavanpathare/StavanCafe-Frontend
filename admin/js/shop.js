const shopForm = document.querySelector('#shopForm');
const saveButton = document.querySelector('#saveShopButton');
const shopMessage = document.querySelector('#shopMessage');
const shopError = document.querySelector('#shopError');
const logoInput = document.querySelector('#logoInput');
const logoPreview = document.querySelector('#logoPreview');
const previewLogo = document.querySelector('#previewLogo');

let existingLogoUrl = '';
let temporaryLogoUrl = '';

function setFormDisabled(disabled) {
  Array.from(shopForm.elements).forEach((element) => {
    element.disabled = disabled;
  });
}

function setLogoImage(image, fallback, url, alt) {
  if (!url) {
    image.hidden = true;
    image.removeAttribute('src');
    fallback.hidden = false;
    return;
  }

  image.src = window.StavanConfig.assetUrl(url);
  image.alt = alt;
  image.hidden = false;
  fallback.hidden = true;
  image.onerror = () => {
    image.hidden = true;
    fallback.hidden = false;
  };
}

function drawPreview() {
  const name = document.querySelector('#shopNameInput').value.trim() || 'Stavan Cafe';
  const color = document.querySelector('#themeColorInput').value || '#0B0B0D';
  const target = Number(document.querySelector('#rewardTargetInput').value);
  const rewardText = document.querySelector('#rewardTextInput').value.trim() || 'Free coffee';
  const stampCount = Number.isInteger(target) && target > 0 ? Math.min(target, 100) : 10;

  document.querySelector('#previewShopName').textContent = name;
  document.querySelector('#designPreviewCard').style.setProperty('--preview-color', color);
  document.querySelector('#themeColorValue').textContent = color.toUpperCase();
  document.querySelector('#previewRewardText').textContent = rewardText;
  document.querySelector('#previewVisitCount').textContent = `${Math.min(3, stampCount)} / ${stampCount} visits`;

  const grid = document.querySelector('#previewStampGrid');
  grid.replaceChildren();
  for (let index = 0; index < stampCount; index += 1) {
    const stamp = document.createElement('span');
    stamp.className = index < 3 ? 'preview-stamp is-filled' : 'preview-stamp';
    stamp.textContent = index < 3 ? '✓' : '';
    grid.append(stamp);
  }
}

function populateShop(shop) {
  document.querySelector('#shopNameInput').value = shop.name || 'Stavan Cafe';
  document.querySelector('#themeColorInput').value = shop.themeColor || '#0B0B0D';
  document.querySelector('#rewardTargetInput').value = shop.rewardTarget || 10;
  document.querySelector('#cooldownInput').value = shop.cooldownHours ?? 6;
  document.querySelector('#rewardTextInput').value = shop.rewardText || 'Free coffee';
  document.querySelector('#googleReviewUrlInput').value = shop.googleReviewUrl || '';
  document.querySelector('#instagramUrlInput').value = shop.instagramUrl || '';
  document.querySelector('#latitudeInput').value = shop.location?.lat ?? '';
  document.querySelector('#longitudeInput').value = shop.location?.lng ?? '';
  document.querySelector('#addressInput').value = shop.location?.address || '';
  existingLogoUrl = shop.logoUrl || '';
  setLogoImage(logoPreview, document.querySelector('#logoFallback'), existingLogoUrl, 'Current cafe logo');
  setLogoImage(previewLogo, document.querySelector('#previewLogoFallback'), existingLogoUrl, `${shop.name || 'Cafe'} logo`);
  drawPreview();
}

async function loadShop() {
  shopError.hidden = true;
  setFormDisabled(true);
  saveButton.textContent = 'Loading settings…';
  try {
    const shop = await AdminAPI.request('/shop');
    populateShop(shop);
    setFormDisabled(false);
    saveButton.textContent = 'Save shop settings';
  } catch (error) {
    shopError.textContent = error.message || 'Shop settings could not be loaded.';
    shopError.hidden = false;
    saveButton.textContent = 'Settings unavailable';
  }
}

shopForm.addEventListener('input', drawPreview);
shopForm.addEventListener('change', drawPreview);

logoInput.addEventListener('change', () => {
  const file = logoInput.files && logoInput.files[0];
  if (!file) {
    if (temporaryLogoUrl) {
      URL.revokeObjectURL(temporaryLogoUrl);
      temporaryLogoUrl = '';
    }
    setLogoImage(logoPreview, document.querySelector('#logoFallback'), existingLogoUrl, 'Current cafe logo');
    setLogoImage(previewLogo, document.querySelector('#previewLogoFallback'), existingLogoUrl, 'Cafe logo');
    return;
  }

  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type) || file.size > 3 * 1024 * 1024) {
    logoInput.value = '';
    if (temporaryLogoUrl) {
      URL.revokeObjectURL(temporaryLogoUrl);
      temporaryLogoUrl = '';
    }
    setLogoImage(logoPreview, document.querySelector('#logoFallback'), existingLogoUrl, 'Current cafe logo');
    setLogoImage(previewLogo, document.querySelector('#previewLogoFallback'), existingLogoUrl, 'Cafe logo');
    shopMessage.textContent = 'Choose a PNG, JPEG, or WebP image up to 3 MB.';
    shopMessage.classList.add('is-error');
    return;
  }

  shopMessage.textContent = '';
  shopMessage.classList.remove('is-error');
  if (temporaryLogoUrl) {
    URL.revokeObjectURL(temporaryLogoUrl);
  }
  temporaryLogoUrl = URL.createObjectURL(file);
  setLogoImage(logoPreview, document.querySelector('#logoFallback'), temporaryLogoUrl, 'Selected cafe logo');
  setLogoImage(previewLogo, document.querySelector('#previewLogoFallback'), temporaryLogoUrl, 'Selected cafe logo');
});

shopForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  shopMessage.textContent = '';
  shopMessage.classList.remove('is-error');
  shopError.hidden = true;
  if (!shopForm.reportValidity()) {
    return;
  }

  const file = logoInput.files && logoInput.files[0];
  if (file && file.size > 3 * 1024 * 1024) {
    shopMessage.textContent = 'Logo must be 3 MB or smaller.';
    shopMessage.classList.add('is-error');
    return;
  }

  const formData = new FormData(shopForm);
  setFormDisabled(true);
  saveButton.textContent = 'Saving settings…';
  try {
    const shop = await AdminAPI.request('/shop', {
      method: 'PUT',
      body: formData
    });
    populateShop(shop);
    logoInput.value = '';
    if (temporaryLogoUrl) {
      URL.revokeObjectURL(temporaryLogoUrl);
    }
    temporaryLogoUrl = '';
    const locationSync = shop.walletLocationSync;
    if (locationSync && locationSync.error) {
      shopMessage.textContent = `Shop settings saved, but Google Wallet location sync failed: ${locationSync.error}`;
      shopMessage.classList.add('is-error');
    } else if (locationSync && locationSync.failedCount > 0) {
      shopMessage.textContent = `Shop settings saved; Wallet location updated on ${locationSync.updatedCount} passes, with ${locationSync.failedCount} failures.`;
      shopMessage.classList.add('is-error');
    } else if (locationSync && locationSync.skippedCount > 0) {
      shopMessage.textContent = `Shop settings saved; Wallet location updated on ${locationSync.updatedCount} passes. ${locationSync.skippedCount} saved pass${locationSync.skippedCount === 1 ? ' was' : 'es were'} not found.`;
    } else if (locationSync && locationSync.updatedCount > 0) {
      shopMessage.textContent = locationSync.locationConfigured
        ? `Shop settings saved and location synced to ${locationSync.updatedCount} Google Wallet passes.`
        : `Shop settings saved and location cleared from ${locationSync.updatedCount} Google Wallet passes.`;
    } else {
      shopMessage.textContent = locationSync && locationSync.locationConfigured
        ? 'Shop settings saved. New Google Wallet passes will include the cafe location.'
        : 'Shop settings saved.';
    }
  } catch (error) {
    shopMessage.textContent = error.message || 'Shop settings could not be saved.';
    shopMessage.classList.add('is-error');
  } finally {
    setFormDisabled(false);
    saveButton.textContent = 'Save shop settings';
  }
});

window.addEventListener('beforeunload', () => {
  if (temporaryLogoUrl) {
    URL.revokeObjectURL(temporaryLogoUrl);
  }
});

loadShop();
