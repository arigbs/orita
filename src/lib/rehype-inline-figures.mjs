// Turns standalone Markdown images into editorial <figure> elements with:
//  * Optional sizing via #small (50%), #medium (75%), or #wide (breakout)
//    placed in the image URL fragment, alt text, or title.
//  * Optional captions via the image's title attribute OR an italic-only line
//    immediately below the image (same paragraph after <br>, or the next <p>).

const SIZE_RE = /(?:^|\s)#(small|medium|wide)\b/i;
const URL_SIZE_RE = /#(small|medium|wide)$/i;

function isWhitespaceText(node) {
  return node && node.type === 'text' && !node.value.trim();
}

function getSoleImgFromParagraph(node) {
  if (!node || node.type !== 'element' || node.tagName !== 'p') return null;
  const meaningful = (node.children || []).filter((c) => !isWhitespaceText(c));
  if (meaningful.length === 1 && meaningful[0].type === 'element' && meaningful[0].tagName === 'img') {
    return { img: meaningful[0], inlineCaptionNodes: null };
  }
  // Pattern: <p><img ...><br><em>caption</em></p> or <p><img ...><em>caption</em></p>
  if (meaningful.length >= 2 && meaningful[0].type === 'element' && meaningful[0].tagName === 'img') {
    const rest = meaningful.slice(1).filter((c) => !(c.type === 'element' && c.tagName === 'br'));
    if (rest.length === 1 && rest[0].type === 'element' && rest[0].tagName === 'em') {
      return { img: meaningful[0], inlineCaptionNodes: rest[0].children };
    }
  }
  return null;
}

function getSoleEmParagraph(node) {
  if (!node || node.type !== 'element' || node.tagName !== 'p') return null;
  const meaningful = (node.children || []).filter((c) => !isWhitespaceText(c));
  if (meaningful.length === 1 && meaningful[0].type === 'element' && meaningful[0].tagName === 'em') {
    return meaningful[0].children;
  }
  return null;
}

function extractSizeAndCaption(img) {
  const props = img.properties || (img.properties = {});
  let size = null;

  // 1. Check URL fragment: /media/posts/x.jpg#wide
  if (typeof props.src === 'string') {
    const m = props.src.match(URL_SIZE_RE);
    if (m) {
      size = m[1].toLowerCase();
      props.src = props.src.replace(URL_SIZE_RE, '');
    }
  }

  // 2. Check alt text: "Diagram #small"
  if (typeof props.alt === 'string') {
    const m = props.alt.match(SIZE_RE);
    if (m) {
      size = size || m[1].toLowerCase();
      props.alt = props.alt.replace(SIZE_RE, '').trim();
    }
  }

  // 3. Check title attribute: "Caption text #wide"
  let titleCaption = null;
  if (typeof props.title === 'string' && props.title.trim()) {
    let t = props.title.trim();
    const m = t.match(SIZE_RE);
    if (m) {
      size = size || m[1].toLowerCase();
      t = t.replace(SIZE_RE, '').trim();
    }
    if (t) titleCaption = t;
    delete props.title;
  }

  return { size, titleCaption };
}

function transformChildren(children) {
  if (!Array.isArray(children)) return;
  for (let i = 0; i < children.length; i++) {
    const node = children[i];
    if (node.type !== 'element') continue;

    // Skip already-wrapped <figure> elements, just recurse into non-figure containers
    if (node.tagName === 'figure') continue;

    const match = getSoleImgFromParagraph(node);
    if (match) {
      const { img, inlineCaptionNodes } = match;
      const { size, titleCaption } = extractSizeAndCaption(img);

      let captionChildren = null;
      let consumedNextIndex = -1;

      if (titleCaption) {
        captionChildren = [{ type: 'text', value: titleCaption }];
      } else if (inlineCaptionNodes && inlineCaptionNodes.length) {
        captionChildren = inlineCaptionNodes;
      } else {
        // Look ahead past whitespace text nodes for an italic-only paragraph
        let nextIdx = i + 1;
        while (nextIdx < children.length && isWhitespaceText(children[nextIdx])) nextIdx++;
        const nextEm = getSoleEmParagraph(children[nextIdx]);
        if (nextEm && nextEm.length) {
          captionChildren = nextEm;
          consumedNextIndex = nextIdx;
        }
      }

      if (size || captionChildren) {
        const className = [];
        if (size === 'wide') className.push('wide');
        else if (size === 'small') className.push('img-small');
        else if (size === 'medium') className.push('img-medium');

        const figChildren = [img];
        if (captionChildren) {
          figChildren.push({
            type: 'element',
            tagName: 'figcaption',
            properties: {},
            children: captionChildren,
          });
        }

        children[i] = {
          type: 'element',
          tagName: 'figure',
          properties: className.length ? { className } : {},
          children: figChildren,
        };

        if (consumedNextIndex !== -1) {
          children.splice(i + 1, consumedNextIndex - i);
        }
      }
      continue;
    }

    if (node.children) transformChildren(node.children);
  }
}

export default function rehypeInlineFigures() {
  return (tree) => {
    transformChildren(tree.children);
  };
}
