// While a preview is open, strip frame-blocking headers in that tab only, for the previewed host only,
// so the page cannot use the open preview to frame other sites without their protection.
const set_frame_rule = async (tab_id, enabled, host) => {
    const rule = {
        id: tab_id,
        priority: 1,
        action: {
            type: 'modifyHeaders',
            responseHeaders: [
                { header: 'x-frame-options', operation: 'remove' },
                { header: 'content-security-policy', operation: 'remove' },
            ],
        },
        condition: { tabIds: [tab_id], resourceTypes: ['sub_frame'], requestDomains: [host] },
    };
    await chrome.declarativeNetRequest.updateSessionRules({
        removeRuleIds: [tab_id],
        addRules: enabled ? [rule] : [],
    });
};

// Cross-site previews use a popup window so the site's own (first-party) cookies apply.
// The id lives in storage.session because the service worker is stopped when idle.
const get_popup_id = async () => (await chrome.storage.session.get('popup_window_id')).popup_window_id;

const close_popup = async () => {
    const popup_id = await get_popup_id();
    if (popup_id === undefined) return;
    await chrome.storage.session.remove('popup_window_id');
    await chrome.windows.remove(popup_id).catch(() => {});
};

const open_popup = async (url, parent_window_id) => {
    await close_popup();
    const parent = await chrome.windows.get(parent_window_id);
    const width = Math.round(parent.width * 0.85);
    const height = Math.round(parent.height * 0.85);
    const popup = await chrome.windows.create({
        url,
        type: 'popup',
        width,
        height,
        left: parent.left + Math.round((parent.width - width) / 2),
        top: parent.top + Math.round((parent.height - height) / 2),
    });
    await chrome.storage.session.set({ popup_window_id: popup.id });
};

const handle_popup_message = async (msg, sender) => {
    if (msg.type === 'popup') return open_popup(msg.url, sender.tab.windowId);
    if (msg.type === 'close_popup') return close_popup();
    return { is_popup: sender.tab.windowId === await get_popup_id() };
};

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    const tab_id = sender.tab?.id;
    if (tab_id !== undefined && ['popup', 'close_popup', 'whoami'].includes(msg?.type)) {
        handle_popup_message(msg, sender)
            .then((result) => reply(result ?? { ok: true }))
            .catch((error) => {
                console.error('link_peek: popup action failed', { type: msg.type, url: msg.url, error });
                reply({ ok: false });
            });
        return true;
    }
    if (tab_id === undefined || !['open', 'close'].includes(msg?.type)) return;
    const enabled = msg.type === 'open' && typeof msg.host === 'string' && msg.host !== '';
    set_frame_rule(tab_id, enabled, msg.host)
        .then(() => reply({ ok: true }))
        .catch((error) => {
            console.error('link_peek: rule update failed', { tab_id, type: msg.type, error });
            reply({ ok: false });
        });
    return true;
});

chrome.tabs.onRemoved.addListener((tab_id) => {
    set_frame_rule(tab_id, false).catch(() => {});
});

// Like Quick Look: the popup closes when another Chrome window takes focus.
chrome.windows.onFocusChanged.addListener(async (window_id) => {
    const popup_id = await get_popup_id();
    if (popup_id !== undefined && window_id !== popup_id && window_id !== chrome.windows.WINDOW_ID_NONE) {
        close_popup();
    }
});

chrome.windows.onRemoved.addListener(async (window_id) => {
    if (window_id === await get_popup_id()) chrome.storage.session.remove('popup_window_id');
});
