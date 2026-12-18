import { endpoint, member, Problem } from "@/lib/api";
import { permit } from "@/lib/db";
import { instagramLink } from "@/lib/instagram";
import { url } from "@/lib/model";
import { preview } from "@/lib/metadata";
import { ingest } from "@/lib/classify";
export const POST = endpoint(async (r) => {
  const { id } = await member(r),
    link = url.parse((await r.json()).url);
  if (!(await permit("submit:" + id, 10)))
    throw new Problem("Daily limit reached. Try again tomorrow.", 429);
  const c = await preview(link).catch(() => {
    if (instagramLink(new URL(link)))
      throw new Problem(
        "Instagram didn’t return a public preview. Try a public post link or the original article.",
      );
    throw new Problem("No accessible public preview. Try another article.");
  });
  const { added, fresh } = await ingest([c], id);
  return added
    ? { success: true }
    : {
        success: false,
        reason: fresh ? "not tech content" : "This link was already processed.",
      };
});
