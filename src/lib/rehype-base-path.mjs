// Rewrites root-relative URLs in rendered Markdown (e.g. /media/posts/x.jpg)
// so they resolve under the configured base path (e.g. /orita/media/...).
import { visit } from 'unist-util-visit';

const ATTRS = ['src', 'href', 'poster', 'srcSet', 'data-source'];

export default function rehypeBasePath({ base = '' } = {}) {
  const prefix = base.replace(/\/$/, '');
  return (tree) => {
    if (!prefix) return;
    visit(tree, 'element', (node) => {
      for (const attr of ATTRS) {
        const v = node.properties?.[attr];
        if (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && !v.startsWith(prefix + '/')) {
          node.properties[attr] = prefix + v;
        }
      }
    });
  };
}
