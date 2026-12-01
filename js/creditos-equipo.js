/* CREDITOS_EQUIPO_V1 */
(() => {
  'use strict';
  const typed = document.getElementById('typed');
  const source = document.getElementById('dedication');
  const credits = document.querySelector('.credits');
  const people = document.getElementById('people');
  if (!typed || !source || !credits || !people) return;

  // Fisher–Yates: un nuevo orden al abrir o recargar la página.
  const entries = [...people.children];
  for (let i = entries.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [entries[i], entries[j]] = [entries[j], entries[i]];
  }
  entries.forEach((entry, index) => {
    entry.style.setProperty('--delay', `${index * 70}ms`);
    people.append(entry);
  });

  const fullText = source.textContent.trim();
  const characters = Array.from(fullText);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let position = 0;
  let timer;
  let finished = false;
  const text = document.createTextNode('');
  const heart = document.createElement('span');
  heart.className = 'heart';
  heart.textContent = '♡';

  function reveal() {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    typed.replaceChildren(document.createTextNode(fullText.slice(0, -1)), heart);
    credits.classList.remove('pending');
    credits.classList.add('revealed');
  }

  function typeNext() {
    if (finished) return;
    const character = characters[position++];
    if (character === '♡') typed.append(heart);
    else text.appendData(character);
    if (position >= characters.length) {
      reveal();
      return;
    }
    // Pequeñas pausas en la puntuación, como escritura humana.
    const pause = /[,.]/.test(character) ? 170 : 0;
    timer = setTimeout(typeNext, 18 + Math.random() * 24 + pause);
  }

  if (reducedMotion.matches) { reveal(); return; }
  credits.classList.add('pending');
  typed.replaceChildren(text);
  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener('change', event => { if (event.matches) reveal(); });
  }
  timer = setTimeout(typeNext, 450);
})();
