/**
 * 跨环境复制文本：
 * - 安全上下文（HTTPS / localhost）优先使用 Clipboard API；
 * - 局域网 HTTP 预览等非安全上下文自动回退到 textarea + execCommand('copy')，兼容桌面与移动端浏览器。
 */
export async function copyText(text: string): Promise<boolean> {
    if (!text) return false;

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            /* 非安全上下文或权限受限时走下方回退 */
        }
    }

    if (typeof document === 'undefined') return false;

    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.top = '0';
    el.style.left = '-9999px';
    el.style.opacity = '0';
    el.style.fontSize = '16px';
    document.body.appendChild(el);

    const prevSelection = document.getSelection();
    const prevRange =
        prevSelection && prevSelection.rangeCount > 0 ? prevSelection.getRangeAt(0) : null;

    el.focus({ preventScroll: true });
    el.select();
    el.setSelectionRange(0, text.length);

    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch {
        ok = false;
    } finally {
        document.body.removeChild(el);
        if (prevRange && prevSelection) {
            prevSelection.removeAllRanges();
            prevSelection.addRange(prevRange);
        }
    }

    return ok;
}
