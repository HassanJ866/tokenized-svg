export async function trackFailedRequests(page) {
  const failures = [];
  const replacedPreviews = new Set();
  const downloads = new Set();

  await page.exposeFunction('recordReplacedPreview', url => {
    replacedPreviews.add(url);
  });
  await page.addInitScript(() => {
    const observer = new MutationObserver(records => {
      for (const { target, oldValue } of records) {
        if (target.id === 'image' && oldValue?.startsWith('blob:') && oldValue !== target.getAttribute('src')) {
          window.recordReplacedPreview(oldValue);
        }
      }
    });
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ['src'], attributeOldValue: true });
  });
  page.on('download', download => downloads.add(download.url()));
  page.on('requestfailed', request => failures.push({ url: request.url(), error: request.failure()?.errorText }));

  return () => failures
    // Chromium can abort a replaced image load or a navigation handed off to a download.
    .filter(({ url, error }) => !(error === 'net::ERR_ABORTED' && url.startsWith('blob:') &&
      (replacedPreviews.has(url) || downloads.has(url))))
    .map(({ url, error }) => `${url} ${error}`);
}
