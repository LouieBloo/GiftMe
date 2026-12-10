/** Copies text to the clipboard, falling back to a hidden textarea where the async API is unavailable. */
export async function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Permission denied or insecure context: fall through to the legacy path.
    }
  }
  const textarea = document.createElement('textarea');
  textarea.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
  textarea.value = text;
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}
