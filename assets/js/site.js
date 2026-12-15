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

const contents = document.querySelector('.contents nav');
if (contents) {
  for (const heading of document.querySelectorAll('.post-content :is(h2,h3)[id]')) {
    const link = document.createElement('a');
    link.href = '#' + heading.id;
    link.textContent = heading.textContent;
    link.onclick = () => { contents.parentElement.open = false; };
    contents.append(link);
  }
  if (!contents.childElementCount) contents.parentElement.hidden = true;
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
