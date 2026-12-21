export interface FlickrEmbed {
  /** Direct image URL extracted from Markdown, an HTML embed or a legacy URL. */
  imgSrc: string;
  /** Link back to the Flickr photo page (required by Flickr Terms of Use), if present */
  linkHref: string | null;
  /** Alt text from the embed's <img alt> / title, if present */
  alt: string | null;
}

const safeHttpsUrl = (value: string): string | null => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
};

const safeFlickrLink = (value: string): string | null => {
  const href = safeHttpsUrl(value);
  if (!href) return null;
  const host = new URL(href).hostname;
  return ["flickr.com", "www.flickr.com", "flic.kr"].includes(host) ? href : null;
};

// Flickr's copyable linked-image Markdown may include a quoted link title
// and attribution after the image. Only extract the image and its outer link.
const markdownPhoto = /^\[!\[((?:\\.|[^\]\\])*)\]\(\s*(https:\/\/[^\s]+?)\s*(?:"[^"]*"|'[^']*')?\s*\)\]\(\s*(https:\/\/[^\s)]+)\s*(?:"[^"]*"|'[^']*')?\s*\)/i;

/** Read supported photo formats without executing pasted HTML or scripts. */
export const parseFlickrEmbed = (value: string | null | undefined): FlickrEmbed | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const markdown = trimmed.match(markdownPhoto);
  if (markdown) {
    const imgSrc = safeHttpsUrl(markdown[2]);
    const linkHref = safeFlickrLink(markdown[3]);
    if (!imgSrc || !linkHref) return null;
    return { imgSrc, linkHref, alt: markdown[1].replace(/\\([\\\[\]])/g, "$1") || null };
  }

  if (trimmed.startsWith("<")) {
    const imgMatch = trimmed.match(/<img[^>]*\ssrc=["']([^"']+)["'][^>]*>/i);
    const hrefMatch = trimmed.match(/<a[^>]*\shref=["']([^"']+)["'][^>]*>/i);
    const altMatch = trimmed.match(/<img[^>]*\salt=["']([^"']*)["'][^>]*>/i);
    if (!imgMatch) return null;
    const imgSrc = safeHttpsUrl(imgMatch[1]);
    const linkHref = hrefMatch ? safeFlickrLink(hrefMatch[1]) : null;
    if (!imgSrc || (hrefMatch && !linkHref)) return null;
    return {
      imgSrc,
      linkHref,
      alt: altMatch ? altMatch[1] : null,
    };
  }

  // Plain URL (legacy data)
  const imgSrc = safeHttpsUrl(trimmed);
  return imgSrc && !/\s/.test(trimmed) ? { imgSrc, linkHref: null, alt: null } : null;
};

/** New entries require linked-image Markdown; unchanged legacy values remain editable. */
export const isValidFlickrPhotoUpdate = (value: string, previous: string | null | undefined): boolean =>
  !value.trim() || value === (previous || "") ||
  (markdownPhoto.test(value.trim()) && Boolean(parseFlickrEmbed(value)?.linkHref));
