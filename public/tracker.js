(function () {
    const currentScript =
        document.currentScript ||
        document.querySelector('script[src*="tracker.js"][data-web-id]');

    const webId = currentScript ? currentScript.getAttribute('data-web-id') : null;

    if (!webId) {
        console.warn('[VisitTracker] The data-web-id attribute was not found in the <script> tag');
        return;
    }

    const scriptUrl = new URL(currentScript.src);
    const API_ENDPOINT = `${scriptUrl.origin}/api/visit`;

    function renderCounter(totalVisits) {
        const container = document.getElementById('visit-counter');
        if (!container) return;

        const displayStyle = container.getAttribute('data-style') || 'text';
        const formattedNumber = Number(totalVisits || 0).toLocaleString();

        if (displayStyle === 'badge') {
            container.innerHTML = `
        <div style="
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 6px 14px;
          background: #1f2937;
          color: #ffffff;
          border-radius: 20px;
          font-family: system-ui, -apple-system, sans-serif;
          font-size: 13px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        ">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
            <circle cx="12" cy="12" r="3"></circle>
          </svg>
          <span>Visitors: <strong style="color: #38bdf8;">${formattedNumber}</strong></span>
        </div>
      `;
        } else {
            container.innerHTML = `<span>Total Visitors: <strong>${formattedNumber}</strong> ครั้ง</span>`;
        }
    }

    async function trackAndFetchVisits() {
        try {
            const response = await fetch(API_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    webId: webId,
                    domain: window.location.hostname || 'localhost',
                }),
            });

            const result = await response.json();

            if (result.success) {
                renderCounter(result.totalVisits);
            } else {
                console.warn('[VisitTracker] Failed to save data. The request was rejected by the API:', result.message);
            }
        } catch (error) {
            console.error('[VisitTracker] Unable to connect to the server:', error);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', trackAndFetchVisits);
    } else {
        trackAndFetchVisits();
    }
})();