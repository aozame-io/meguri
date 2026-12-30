/** What makes a page of the web of the screens is loaded with the first one: most who draw never make one. */
import type { Diagram } from '../model';
import type { Site, SiteOptions } from './site';

/** Nothing for a page that has no screens. */
export async function buildSite(
  diagram: Diagram,
  options?: SiteOptions,
): Promise<Site | undefined> {
  const { buildSite: build } = await import('./site');
  return build(diagram, options);
}
