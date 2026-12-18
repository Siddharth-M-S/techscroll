// Only accept public profile and post paths. Never forward tracking parameters.
export function instagramLink(u: URL) {
  if (
    !["instagram.com", "www.instagram.com", "m.instagram.com"].includes(
      u.hostname,
    ) ||
    u.port ||
    u.username ||
    u.password
  )
    return;
  const match = u.pathname.match(
    /^\/(?:([a-zA-Z0-9_.]{1,30})|((?:p|reel|tv)\/[\w-]+))\/?$/,
  );
  if (!match) return;
  const path = match[1]?.toLowerCase() || match[2];
  return new URL("https://www.instagram.com/" + path + "/");
}
