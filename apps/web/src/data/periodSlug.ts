/** "Week 9" <-> "week-9": URL segments are slugs of the league's own period labels. */
export const periodSlug = (label: string) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
