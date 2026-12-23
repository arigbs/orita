// Progressive enhancements: copy buttons on code, lightbox, share buttons.

// Copy buttons for highlighted code blocks
document.querySelectorAll<HTMLPreElement>('.prose pre').forEach((pre) => {
  if (pre.closest('.code-wrap')) return;
  const wrap = document.createElement('div');
  wrap.className = 'code-wrap';
  pre.parentNode!.insertBefore(wrap, pre);
  wrap.appendChild(pre);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'copy-code';
  btn.textContent = 'Copy';
  btn.addEventListener('click', async () => {
    const code = pre.querySelector('code')?.innerText ?? pre.innerText;
    try {
      await navigator.clipboard.writeText(code);
      btn.textContent = 'Copied';
    } catch {
      btn.textContent = 'Press Ctrl+C';
    }
    setTimeout(() => (btn.textContent = 'Copy'), 1800);
  });
  wrap.appendChild(btn);
});

// Lightweight lightbox for post images
const zoomables = document.querySelectorAll<HTMLImageElement>('.prose img[data-zoomable], .hero img');
if (zoomables.length) {
  const dlg = document.createElement('dialog');
  dlg.className = 'lightbox';
  dlg.innerHTML = '<button type="button" class="lightbox-close" aria-label="Close">×</button><img alt="" /><p class="lightbox-cap"></p>';
  document.body.appendChild(dlg);
  const img = dlg.querySelector('img')!;
  const cap = dlg.querySelector('.lightbox-cap')!;
  const close = () => dlg.close();
  dlg.addEventListener('click', (e) => { if (e.target !== img) close(); });
  zoomables.forEach((el) => {
    if (el.closest('a')) return;
    el.style.cursor = 'zoom-in';
    el.tabIndex = 0;
    const open = () => {
      img.src = el.currentSrc || el.src;
      img.alt = el.alt;
      cap.textContent = el.closest('figure')?.querySelector('figcaption')?.textContent ?? el.alt ?? '';
      dlg.showModal();
    };
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
}

// Copy link
document.querySelectorAll<HTMLButtonElement>('[data-copy-link]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const link = btn.dataset.copyLink!;
    try {
      await navigator.clipboard.writeText(link);
      btn.textContent = 'Link copied';
    } catch {
      window.prompt('Copy this link', link);
    }
    setTimeout(() => (btn.textContent = 'Copy link'), 1800);
  });
});

// Web Share API (only shown where supported)
document.querySelectorAll<HTMLButtonElement>('[data-web-share]').forEach((btn) => {
  if (!('share' in navigator)) return;
  btn.hidden = false;
  btn.addEventListener('click', () => {
    navigator.share({ title: btn.dataset.title, url: btn.dataset.url }).catch(() => {});
  });
});

// Print / Save as PDF
document.querySelectorAll<HTMLButtonElement>('[data-print-post]').forEach((btn) => {
  btn.addEventListener('click', () => window.print());
});
