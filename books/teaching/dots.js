(() => {
  const panel = document.querySelector('.display');
  const controls = document.querySelector('.controls');
  const caption = document.querySelector('figcaption');
  const messages = {
    hide: 'How many did you see? How did you see them?',
    dots: caption.textContent,
    rows: 'Three rows of four.  3 × 4 = 12',
    columns: 'Four columns of three.  4 × 3 = 12'
  };
  controls.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const choice = button.dataset.choice;
    panel.dataset.view = choice;
    panel.setAttribute('aria-hidden', String(choice === 'hide'));
    for (const other of controls.querySelectorAll('button')) {
      other.setAttribute('aria-pressed', String(button === other));
    }
    caption.textContent = messages[choice];
  });
  controls.hidden = false;
})();
