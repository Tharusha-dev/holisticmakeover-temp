/** YouTube links on vendor profiles: any common link form in, the 11-character video id out. */

const ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * The video id from a YouTube link (watch, youtu.be, Shorts, live, embed, m. and music. hosts), or
 * null when the text is not a link to one YouTube video.
 */
export function youtubeId(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] === "watch") id = url.searchParams.get("v");
    else if (["shorts", "live", "embed", "v"].includes(parts[0] ?? "")) id = parts[1] ?? null;
  }
  return id && ID.test(id) ? id : null;
}

/** The link shown back in the profile form for a saved video. */
export const youtubeLink = (id: string) => `https://youtu.be/${id}`;

/** The privacy-enhanced embed: YouTube sets no cookies until the visitor plays the video. */
export const youtubeEmbed = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
