const FRAME_NAME = 'link_peek_frame';
const is_preview_frame = window.name === FRAME_NAME;

const is_space = (event) => event.code === 'Space' && !event.ctrlKey && !event.metaKey && !event.altKey;

const is_typing = (event) => {
    const el = event.composedPath()[0];
    return el instanceof Element && (el.isContentEditable || el.matches('input, textarea, select'));
};

if (is_preview_frame) {
    // Focus is inside the preview: Space/Escape asks the top page to close it.
    window.addEventListener('keydown', (event) => {
        if ((is_space(event) && !is_typing(event)) || event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            window.top.postMessage({ link_peek: 'close' }, '*');
        }
    }, true);
} else if (window === window.top) {
    let hovered_link = null;
    let overlay = null;
    let is_popup = false;

    chrome.runtime.sendMessage({ type: 'whoami' }).then((result) => {
        is_popup = !!result?.is_popup;
    });

    // Only real user input counts: a page must not be able to open previews (and the header rule) itself.
    document.addEventListener('mouseover', (event) => {
        if (!event.isTrusted) return;
        hovered_link = event.target.closest?.('a[href]') ?? null;
    }, true);

    const close_preview = () => {
        if (!overlay) return;
        overlay.remove();
        overlay = null;
        chrome.runtime.sendMessage({ type: 'close' });
    };

    const open_preview = async (url) => {
        overlay = document.createElement('div');
        overlay.className = 'link_peek_overlay';
        overlay.innerHTML = `
            <div class="link_peek_box">
                <div class="link_peek_bar">
                    <span class="link_peek_url"></span>
                    <a class="link_peek_open" target="_blank" rel="noopener">Open ↗</a>
                </div>
                <iframe class="link_peek_frame"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>
            </div>`;
        overlay.querySelector('.link_peek_url').textContent = url;
        overlay.querySelector('.link_peek_open').href = url;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) close_preview();
        });
        const frame = overlay.querySelector('iframe');
        frame.name = FRAME_NAME;
        document.documentElement.appendChild(overlay);

        const result = await chrome.runtime.sendMessage({ type: 'open', host: new URL(url).hostname });
        if (!result?.ok) console.warn('link_peek: header rule not set, some sites may refuse to load', { url });
        if (overlay) frame.src = url;
    };

    window.addEventListener('keydown', (event) => {
        if (is_popup && ((is_space(event) && !is_typing(event)) || event.key === 'Escape')) {
            event.preventDefault();
            event.stopPropagation();
            chrome.runtime.sendMessage({ type: 'close_popup' });
            return;
        }
        if (overlay && (is_space(event) || event.key === 'Escape')) {
            event.preventDefault();
            event.stopPropagation();
            close_preview();
            return;
        }
        if (!event.isTrusted || !is_space(event) || is_typing(event) || !hovered_link?.isConnected) return;
        const url = hovered_link.href;
        if (!/^https?:/.test(url)) return;
        event.preventDefault();
        event.stopPropagation();
        if (new URL(url).hostname === location.hostname) {
            open_preview(url);
        } else {
            chrome.runtime.sendMessage({ type: 'popup', url });
        }
    }, true);

    window.addEventListener('message', (event) => {
        if (overlay && event.data?.link_peek === 'close' && event.source === overlay.querySelector('iframe')?.contentWindow) {
            close_preview();
        }
    });
}
