const menuButton = document.querySelector('.menu-button');
const nav = document.querySelector('.main-nav');

menuButton?.addEventListener('click', () => {
  const isOpen = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(isOpen));
});

nav?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    nav.classList.remove('open');
    menuButton?.setAttribute('aria-expanded', 'false');
  });
});

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));

const metrics = {
  energy: {
    value: '+18%',
    line: 'M10 185 C75 170 85 145 145 155 S220 120 280 128 S360 92 420 104 S500 54 610 42',
    area: 'M10 185 C75 170 85 145 145 155 S220 120 280 128 S360 92 420 104 S500 54 610 42 L610 225 L10 225 Z',
    point: [610, 42]
  },
  activity: {
    value: '+24%',
    line: 'M10 190 C60 175 100 190 145 140 S230 162 280 112 S370 142 420 80 S530 98 610 55',
    area: 'M10 190 C60 175 100 190 145 140 S230 162 280 112 S370 142 420 80 S530 98 610 55 L610 225 L10 225 Z',
    point: [610, 55]
  },
  regularity: {
    value: '6 из 7',
    line: 'M10 170 C90 165 110 168 160 145 S250 150 310 125 S400 122 470 95 S560 82 610 78',
    area: 'M10 170 C90 165 110 168 160 145 S250 150 310 125 S400 122 470 95 S560 82 610 78 L610 225 L10 225 Z',
    point: [610, 78]
  }
};

document.querySelectorAll('.metric-tabs button').forEach((button) => {
  button.addEventListener('click', () => {
    const metric = metrics[button.dataset.metric];
    document.querySelectorAll('.metric-tabs button').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    document.querySelector('#metric-value').textContent = metric.value;
    document.querySelector('#line-path').setAttribute('d', metric.line);
    document.querySelector('#area-path').setAttribute('d', metric.area);
    const point = document.querySelector('.chart-area circle');
    point.setAttribute('cx', metric.point[0]);
    point.setAttribute('cy', metric.point[1]);
  });
});
