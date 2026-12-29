import rss from "@astrojs/rss";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/consts";
import { type Locale } from "@/lib/i18n";
import { getPosts, postPath } from "@/lib/posts";

/** RSS feed of the posts shown in one language. */
export async function buildFeed(locale: Locale, site: URL | undefined) {
  if (!site) {
    throw new Error("No site - check astro config");
  }
  const posts = await getPosts(locale);
  return rss({
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    site,
    items: posts.map(({ slug, entry }) => ({
      title: entry.data.title,
      description: entry.data.description,
      pubDate: entry.data.pubDate,
      link: `${postPath(slug, locale)}/`,
    })),
  });
}
