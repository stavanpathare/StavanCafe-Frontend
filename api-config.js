  (() => {
    const configuredApiBaseUrl = window.STAVAN_API_BASE_URL
      || 'https://stavancafe-backend.onrender.com/api';
    const apiBaseUrl = configuredApiBaseUrl.replace(/\/+$/, '');
    const backendOrigin = new URL(apiBaseUrl, window.location.origin).origin;

    window.StavanConfig = Object.freeze({
    apiUrl(path) {
      if (typeof path !== 'string' || !path.startsWith('/')) {
        throw new TypeError('API paths must start with a slash.');
      }
      return `${apiBaseUrl}${path}`;
    },
    assetUrl(path) {
      if (typeof path !== 'string' || !path) {
        return '';
      }
      return new URL(path, backendOrigin).href;
    }
  });
})();
