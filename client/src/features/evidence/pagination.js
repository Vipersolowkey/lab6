export const PAGE_SIZE = 6;

// Called during render, never stored or synchronized through an effect.
export function paginateClips(clips, page, pageSize = PAGE_SIZE) {
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new RangeError('pageSize must be a positive integer');
  const totalPages = Math.ceil(clips.length / pageSize);
  const currentPage = Math.min(Math.max(1, Number.isInteger(page) ? page : 1), Math.max(1, totalPages));
  const startIdx = (currentPage - 1) * pageSize;
  const visibleItems = clips.slice(startIdx, startIdx + pageSize);
  return { totalPages, currentPage, startIdx, visibleItems };
}
