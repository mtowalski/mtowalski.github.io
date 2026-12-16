const root = document.documentElement;
const menu = document.querySelector('#menu');
const dialog = document.querySelector('#search');
const field = dialog.querySelector('input');
const results = dialog.querySelector('#results');

function setMenu(open) {
  menu.setAttribute('aria-expanded', open);
  document.querySelector('#navigation').classList.toggle('open', open);
}

menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!event.target.closest('.masthead')) setMenu(false);
});
document.querySelector('#theme').onclick = () => {
  const mode = root.getAttribute('mode') === 'dark' ? 'light' : 'dark';
  root.setAttribute('mode', mode);
  try { localStorage.setItem('theme', mode); } catch {}
};

let posts;
function showPosts() {
  if (!posts) return;
  const words = field.value.toLowerCase().trim().split(/\s+/);
  const matches = posts.filter(post => words.every(word => post.text.includes(word)));
  results.replaceChildren();
  for (const post of matches) {
    const link = document.createElement('a');
    link.href = post.url;
    link.textContent = post.title;
    results.append(link);
  }
  if (!matches.length) results.textContent = 'No matching posts.';
}

async function openSearch() {
  setMenu(false);
  dialog.showModal();
  field.select();
  if (!posts) {
    results.textContent = 'Loading posts…';
    try {
      const response = await fetch(dialog.dataset.index);
      if (!response.ok) throw new Error();
      const data = await response.json();
      posts = data.map(post => ({
        ...post,
        text: [post.title, post.tags, post.categories, post.snippet].join(' ').toLowerCase()
      }));
    } catch {
      results.textContent = 'Search is unavailable. Close and reopen to retry.';
      return;
    }
  }
  showPosts();
}

field.oninput = showPosts;
document.querySelector('#open-search').onclick = openSearch;
dialog.querySelector('button').onclick = () => dialog.close();
dialog.onclick = event => {
  if (event.target === dialog) dialog.close();
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') setMenu(false);
  if (dialog.open || event.target.matches('input, textarea, [contenteditable]')) return;
  if (event.key === '/' || ((event.metaKey || event.ctrlKey) && event.key === 'k')) {
    event.preventDefault();
    openSearch();
  }
});

function setupReading(story) {
  const article = story.querySelector('.post-content');
  const contents = story.querySelector('.contents nav');
  const headings = contents ? [...article.querySelectorAll(':is(h2,h3)[id]')] : [];
  const desktop = matchMedia('(min-width: 1200px)');
  const links = headings.map(heading => {
    const link = document.createElement('a');
    link.href = '#' + heading.id;
    link.textContent = heading.textContent;
    if (heading.tagName === 'H3') link.className = 'subsection';
    link.onclick = () => {
      if (!desktop.matches) contents.parentElement.open = false;
    };
    contents.append(link);
    return link;
  });
  if (links.length) {
    const details = contents.parentElement;
    details.hidden = false;
    const setOpen = () => { details.open = desktop.matches; };
    setOpen();
    desktop.addEventListener('change', setOpen);
  }

  const tables = [...article.querySelectorAll('table:not(.rouge-table)')].map(table => {
    // Break qualified names at namespace boundaries without changing copied text.
    for (const code of table.querySelectorAll('td code')) {
      if (code.childElementCount || !code.textContent.includes('::')) continue;
      const parts = code.textContent.split('::');
      code.textContent = parts.shift();
      for (const part of parts) code.append('::', document.createElement('wbr'), part);
    }
    const hint = document.createElement('span');
    hint.className = 'table-hint';
    hint.textContent = 'Scroll sideways for more columns →';
    hint.hidden = true;
    table.before(hint);
    return { table, hint };
  });
  const progress = document.querySelector('.reading-progress');
  const topLink = document.querySelector('.to-top');
  let active;
  let pending = false;
  function update() {
    pending = false;
    const distance = article.getBoundingClientRect().bottom + scrollY - innerHeight;
    const fraction = Math.min(1, scrollY / Math.max(distance, 1));
    const current = headings.findLastIndex(h => h.getBoundingClientRect().top <= 90);
    if (progress) progress.style.transform = 'scaleX(' + Math.max(0, fraction) + ')';
    if (topLink) topLink.hidden = scrollY < innerHeight * 0.75;
    if (active === links[current]) return;
    active?.removeAttribute('aria-current');
    active = links[current];
    if (!active) return;
    active.setAttribute('aria-current', 'location');
    if (desktop.matches && contents.parentElement.open) {
      const box = contents.getBoundingClientRect();
      const pos = active.getBoundingClientRect();
      if (pos.top < box.top || pos.bottom > box.bottom) {
        contents.scrollTop += pos.top - box.top - box.height / 2;
      }
    }
  }
  function schedule() {
    if (!pending) requestAnimationFrame(update);
    pending = true;
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  new ResizeObserver(() => {
    for (const { table, hint } of tables) {
      const wide = table.scrollWidth > table.clientWidth;
      hint.hidden = !wide;
      if (wide) table.tabIndex = 0;
      else table.removeAttribute('tabindex');
    }
    schedule();
  }).observe(story);
  schedule();
}

function copyButton(button, value) {
  const label = button.textContent;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(value());
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Copy failed';
    }
    setTimeout(() => { button.textContent = label; }, 1800);
  };
}
const linkButton = document.querySelector('[data-copy-link]');
if (linkButton) copyButton(linkButton, () => location.href);

function addCodePreview(block, code, index) {
  const limit = Number(block.dataset.previewLines);
  if (!Number.isInteger(limit) || limit < 1) return;
  const lines = code.textContent.replace(/\n$/, '').split('\n').length;
  if (lines <= limit) return;

  const highlight = block.querySelector('div.highlight');
  highlight.id ||= 'code-block-' + index;
  highlight.style.setProperty('--preview-lines', limit);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'code-toggle';
  toggle.setAttribute('aria-controls', highlight.id);
  function setExpanded(expanded) {
    highlight.classList.toggle('collapsed', !expanded);
    toggle.setAttribute('aria-expanded', expanded);
    toggle.textContent = expanded ? 'Show less ↑' : 'Show all ' + lines + ' lines ↓';
  }
  toggle.onclick = () => {
    const expand = highlight.classList.contains('collapsed');
    setExpanded(expand);
    if (!expand) toggle.scrollIntoView({ block: 'nearest' });
  };
  setExpanded(false);
  block.append(toggle);
}

for (const [index, block] of document.querySelectorAll('div.highlighter-rouge').entries()) {
  const code = block.querySelector('.rouge-code pre, pre code');
  if (!code) continue;
  const bar = document.createElement('div');
  bar.className = 'code-bar';
  bar.textContent = block.className.match(/language-([\w+-]+)/)?.[1] || 'code';
  const button = document.createElement('button');
  button.textContent = 'Copy';
  copyButton(button, () => code.textContent);
  bar.append(button);
  block.prepend(bar);
  addCodePreview(block, code, index);
}

const story = document.querySelector('.story');
if (story) setupReading(story);
