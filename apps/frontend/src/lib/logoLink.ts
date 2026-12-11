const MAX = 512;

function googleImageFile(link: URL): string | null {
  const host = link.hostname.replace(/^www\./, '');
  if (host !== 'google.com' && !host.endsWith('.google.com')) return null;
  const direct = link.searchParams.get('imgurl') || link.searchParams.get('mediaurl');
  return direct?.trim() || null;
}

/** Turns a pasted logo link into a file URL, or an error if it is a search page. */
export function normalizeLogoLink(raw: string): { url: string } | { error: string } {
  const trimmed = raw.replace(/\u0000/g, '').trim();
  if (!trimmed) return { url: '' };
  try {
    const link = new URL(trimmed);
    const fromGoogle = googleImageFile(link);
    if (fromGoogle) {
      if (fromGoogle.length > MAX) return { error: 'That image link is too long.' };
      return { url: fromGoogle };
    }
    if (link.hostname.replace(/^www\./, '').endsWith('google.com') && /\/(imgres|search|images)/i.test(link.pathname + link.search)) {
      return { error: 'That is a Google Images page. Right-click the picture and copy image address.' };
    }
  } catch {
    // Keep whatever the user typed; the image tag will fall back if it is not a URL.
  }
  if (trimmed.length > MAX) return { error: 'Logo link is too long.' };
  return { url: trimmed };
}
