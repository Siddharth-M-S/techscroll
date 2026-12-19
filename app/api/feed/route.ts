import { bridge, relay } from "@/lib/bridge";
import { z } from "zod";
import { endpoint, member, Problem } from "@/lib/api";
import { permit, tx } from "@/lib/db";
import { category } from "@/lib/model";
const filter = z.object({
  cat: category.optional(),
  source: z.enum(["rss", "youtube", "manual"]).optional(),
  search: z.string().max(100).default(""),
  list: z.enum(["saved", "liked"]).optional(),
  trending: z.boolean().default(false),
  id: z.uuid().optional(),
  cursor: z.string().max(100).optional(),
});
export const POST = endpoint(async (r) => {
  if (bridge) return relay("feed", await r.json(), r);
  const u = await member(r),
    body = await r.json();
  if (body.kind) {
    const { id, kind, on } = z
      .object({
        id: z.uuid(),
        kind: z.enum(["likes", "bookmarks"]),
        on: z.boolean(),
      })
      .parse(body);
    await tx(
      (q) =>
        q(
          on
            ? "insert into " +
                kind +
                "(item_id,user_id) values($1,auth.uid()) on conflict do nothing"
            : "delete from " +
                kind +
                " where item_id=$1 and user_id=auth.uid()",
          [id],
        ),
      u.id,
    );
    return { ok: true };
  }
  const f = filter.parse(body);
  if (!(await permit("feed:" + u.id, 100, "hour")))
    throw new Problem(
      "Hourly reading limit reached. Try again next hour.",
      429,
    );
  const [score, date, id] = f.cursor?.split("|") || [];
  if (f.cursor) {
    z.iso.datetime().parse(date);
    z.uuid().parse(id);
    z.coerce.number().int().min(0).parse(score);
  }
  const rows = await tx(
    (q) =>
      q(
        `with cards as (
select id,submitted_by is not null as has_submitter,source_type,source_name,title,description,brief,url,image_url,category,published_at,i.created_at,
count(l.user_id)::int likes,coalesce(bool_or(l.user_id=auth.uid()),false) liked,
exists(select from bookmarks where item_id=i.id and user_id=auth.uid()) saved,
case when $1 then count(l.user_id) filter(where l.created_at>now()-interval '48 hours')::int else 0 end score,
case when source_type='manual' then i.created_at else coalesce(published_at,i.created_at) end sort_at
from items i left join likes l on l.item_id=i.id
where is_tech and ($2::text is null or category=$2) and ($3::text is null or source_type=$3)
and ($4='' or to_tsvector('english',title||' '||description) @@ websearch_to_tsquery('english',$4))
and ($5::uuid is null or id=$5) group by i.id)
select *,to_char(sort_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as sort_cursor
from cards where ($6::text is null or case when $6='liked' then liked else saved end)
and ($7::int is null or (score,sort_at,id)<($7,$8::timestamptz,$9::uuid))
order by score desc,sort_at desc,id desc limit 21`,
        [
          f.trending,
          f.cat ?? null,
          f.source ?? null,
          f.search,
          f.id ?? null,
          f.list ?? null,
          score ?? null,
          date ?? null,
          id ?? null,
        ],
      ),
    u.id,
  );
  const last = rows[19];
  return {
    items: rows.slice(0, 20).map(({ sort_at, sort_cursor, ...card }) => card),
    next:
      rows.length > 20
        ? [last.score, last.sort_cursor, last.id].join("|")
        : undefined,
  };
});
