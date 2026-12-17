// Presentation tweaks for media inside posts:
//  * images Blogger itself no longer serves become an honest placeholder
//  * every remaining image gets lazy loading and becomes zoomable
//  * bare <video>/<audio> get controls
import { visit } from 'unist-util-visit';

export default function rehypeArchiveMedia() {
  return (tree) => {
    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName === 'img') {
        const p = node.properties || {};
        if (p.dataBrokenUpstream !== undefined) {
          const src = String(p.dataSourceUrl || p.src || '');
          parent.children[index] = {
            type: 'element',
            tagName: 'span',
            properties: { className: ['img-unavailable'], title: src },
            children: [{ type: 'text', value: 'Archived image no longer available at its original source' }],
          };
          return;
        }
        p.loading = p.loading || 'lazy';
        p.decoding = 'async';
        p.dataZoomable = '';
      }
      if (node.tagName === 'video' || node.tagName === 'audio') {
        node.properties = { controls: true, preload: 'metadata', ...node.properties };
      }
    });
  };
}
