import type { CollectionEntry } from 'astro:content';

/** 判断文章当前是否应从公开列表/导航中隐藏 */
export function isBlogHidden(
    entry: CollectionEntry<'blogs'>,
    now = new Date(),
): boolean {
    if (entry.data.hidden_until === 'always') return true;
    if (import.meta.env.DEV) return false;
    if (entry.data.draft) return true;
    if (entry.data.hidden_until === 'date') {
        return now.getTime() < entry.data.pubDate.getTime();
    }
    return false;
}

/** 按发布日期降序排列；日期相同时，bloglist.json 中排在后面的视为更新 */
export function compareBlogsDesc(
    a: CollectionEntry<'blogs'>,
    b: CollectionEntry<'blogs'>,
): number {
    return (
        b.data.pubDate.valueOf() - a.data.pubDate.valueOf() ||
        b.data.order - a.data.order
    );
}
