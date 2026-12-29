import { type CollectionEntry, getCollection } from "astro:content";
import { type Alternates, type Locale, localizePath } from "@/lib/i18n";

/**
 * A post file is `src/content/blog/<language>/<name>.mdx`.
 * The same name in both folders is one post in two languages.
 */
export interface Post {
  /** URL segment, shared by both languages. */
  slug: string;
  /** Language the post is written in. */
  lang: Locale;
  entry: CollectionEntry<"blog">;
}

function toPost(entry: CollectionEntry<"blog">): Post {
  const [folder, slug] = entry.id.split("/");
  if (!slug || folder !== entry.data.lang) {
    throw new Error(
      `${entry.id}: a post must be in the folder named after its "lang"`
    );
  }
  return { slug, lang: entry.data.lang, entry };
}

const byNewest = (a: Post, b: Post) =>
  b.entry.data.pubDate.getTime() - a.entry.data.pubDate.getTime();

async function postsWrittenIn(lang: Locale): Promise<Post[]> {
  const entries = await getCollection("blog");
  return entries.map(toPost).filter((post) => post.lang === lang);
}

/**
 * Posts shown on the pages of one language, newest first.
 * English pages show English posts only. Korean pages also show a post that
 * exists only in English, because Korean readers can read it.
 * A Korean post with no English file is therefore missing from the English pages.
 */
export async function getPosts(locale: Locale): Promise<Post[]> {
  const english = await postsWrittenIn("en");
  if (locale === "en") return english.sort(byNewest);

  const korean = await postsWrittenIn("ko");
  const koreanSlugs = new Set(korean.map((post) => post.slug));
  const englishOnly = english.filter((post) => !koreanSlugs.has(post.slug));
  return [...korean, ...englishOnly].sort(byNewest);
}

export function postPath(slug: string, locale: Locale): string {
  return localizePath(`/blog/${slug}`, locale);
}

export function tagPath(tag: string, locale: Locale): string {
  return localizePath(`/blog/tags/${tag}`, locale);
}

export interface PostPageProps {
  post: Post;
  locale: Locale;
  /** URL of this post in each language it is written in. */
  alternates: Alternates;
}

/** `getStaticPaths` result for the post pages of one language. */
export async function getPostPaths(locale: Locale) {
  const posts = await getPosts(locale);
  const koreanSlugs = new Set(
    (await postsWrittenIn("ko")).map((post) => post.slug)
  );
  const englishSlugs = new Set(
    (await postsWrittenIn("en")).map((post) => post.slug)
  );

  return posts.map((post) => {
    const alternates: Alternates = {};
    if (koreanSlugs.has(post.slug)) alternates.ko = postPath(post.slug, "ko");
    if (englishSlugs.has(post.slug)) alternates.en = postPath(post.slug, "en");
    const props: PostPageProps = { post, locale, alternates };
    return { params: { slug: post.slug }, props };
  });
}

/** Tags of the posts shown in one language, with the number of posts each has. */
export async function getTagCounts(
  locale: Locale
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const post of await getPosts(locale)) {
    const tag = post.entry.data.tag;
    counts[tag] = (counts[tag] || 0) + 1;
  }
  return counts;
}

export interface TagPageProps {
  tag: string;
  locale: Locale;
  /** URL of this tag's page in each language. */
  alternates: Alternates;
}

/** `getStaticPaths` result for the tag pages of one language. */
export async function getTagPaths(locale: Locale) {
  const tagsIn: Record<Locale, Record<string, number>> = {
    ko: await getTagCounts("ko"),
    en: await getTagCounts("en"),
  };

  return Object.keys(tagsIn[locale]).map((tag) => {
    // A tag with no post in the other language sends the reader to that language's tag list.
    const pathIn = (other: Locale) =>
      tag in tagsIn[other]
        ? tagPath(tag, other)
        : localizePath("/blog/tags", other);
    const props: TagPageProps = {
      tag,
      locale,
      alternates: { ko: pathIn("ko"), en: pathIn("en") },
    };
    return { params: { slug: tag }, props };
  });
}
