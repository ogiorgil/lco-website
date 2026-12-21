// Opens and closes the menu on phones. Used by every page.

const menuButton = document.querySelector('.menu-button');

menuButton.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  menuButton.setAttribute('aria-expanded', open);
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});


// Photo slideshow (About page). The arrows move one photo to the left or right,
// and going past the last photo starts again at the first.
for (const slideshow of document.querySelectorAll('.slideshow')) {
  const row = slideshow.querySelector('.slides');

  const move = (direction) => {
    const lastPlace = row.scrollWidth - row.clientWidth;
    let place = row.scrollLeft + direction * row.clientWidth;
    if (place > lastPlace + 5) place = 0;
    if (place < -5) place = lastPlace;
    row.scrollTo({ left: place });
  };

  slideshow.querySelector('.previous').addEventListener('click', () => move(-1));
  slideshow.querySelector('.next').addEventListener('click', () => move(1));
}
