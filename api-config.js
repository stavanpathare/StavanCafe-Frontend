  (() => {
  const apiBaseUrl = 'https://stavancafe-backend.onrender.com';
  const backendOrigin = new URL(apiBaseUrl).origin;

  window.BreworaConfig = Object.freeze({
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
