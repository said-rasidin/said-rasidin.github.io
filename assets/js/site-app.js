(() => {
	'use strict';

	const header = document.getElementById('header');
	const main = document.getElementById('main');
	const toggle = document.querySelector('.mobile-menu-toggle');
	const scrim = document.querySelector('.site-scrim');
	const navLinks = Array.from(document.querySelectorAll('#nav a'));
	const mobile = window.matchMedia('(max-width: 1024px)');
	const navigation = document.getElementById('nav');
	const progress = document.querySelector('.scroll-progress');
	let menuOpen = false;

	function setMenu(open, restoreFocus = false) {
		menuOpen = open;
		header.classList.toggle('is-open', open);
		toggle.setAttribute('aria-expanded', String(open));
		toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
		scrim.hidden = !open;
		// Keep the off-screen menu out of the keyboard focus order.
		header.inert = mobile.matches && !open;
		main.inert = open;
		if (restoreFocus) toggle.focus();
	}

	toggle.addEventListener('click', () => setMenu(!menuOpen));
	scrim.addEventListener('click', () => setMenu(false, true));
	header.querySelectorAll('a').forEach((link) => {
		link.addEventListener('click', () => {
			if (!mobile.matches) return;
			setMenu(false);
			const hash = link.getAttribute('href');
			const target = hash.startsWith('#') ? document.querySelector(hash) : null;
			if (target) {
				target.setAttribute('tabindex', '-1');
				target.focus({ preventScroll: true });
			}
		});
	});
	document.addEventListener('keydown', (event) => {
		if (!menuOpen || !mobile.matches) return;
		if (event.key === 'Escape') {
			setMenu(false, true);
			return;
		}
		if (event.key !== 'Tab') return;
		const items = [toggle, ...header.querySelectorAll('a[href]')];
		const first = items[0];
		const last = items[items.length - 1];
		if (event.shiftKey && document.activeElement === first) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey && document.activeElement === last) {
			event.preventDefault();
			first.focus();
		}
	});
	mobile.addEventListener('change', () => setMenu(false));
	setMenu(false);
	document.documentElement.classList.add('js-enabled');

	const sections = navLinks.map(link => document.querySelector(link.hash));
	let queued = false;
	let selected = null;
	function updateNavigation() {
		queued = false;
		const range = document.documentElement.scrollHeight - window.innerHeight;
		const fraction = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
		progress.style.transform = `scaleX(${fraction})`;
		const atEnd = window.scrollY >= range - 2;
		let current = 0;
		sections.forEach((section, index) => {
			if (atEnd || section.getBoundingClientRect().top <= window.innerHeight * 0.27) current = index;
		});
		// Several short sections can share the last scroll position.
		const requested = navLinks.findIndex(link => link.hash === location.hash);
		if (atEnd && requested >= 0 && sections[requested].getBoundingClientRect().top >= -2) {
			current = requested;
		}
		const link = navLinks[current];
		if (selected === link) return;
		navigation.style.setProperty('--position', link.offsetTop + 'px');
		navigation.style.setProperty('--height', link.offsetHeight + 'px');
		selected?.removeAttribute('aria-current');
		link.setAttribute('aria-current', 'location');
		selected = link;
	}

	function queueUpdate() {
		if (queued) return;
		queued = true;
		requestAnimationFrame(updateNavigation);
	}
	window.addEventListener('scroll', queueUpdate, { passive: true });
	function refreshLayout() {
		selected = null;
		navLinks.forEach(link => link.removeAttribute('aria-current'));
		queueUpdate();
	}
	window.addEventListener('resize', refreshLayout);
	document.fonts.ready.then(refreshLayout);
	window.addEventListener('hashchange', queueUpdate);
	window.addEventListener('load', queueUpdate);
	updateNavigation();

	// Keep all content available without JavaScript and on larger screens.
	const compact = matchMedia('(max-width: 800px)');
	const jobList = document.querySelector('.experience-list');
	const jobRows = Array.from(jobList.children);
	const updateJobs = jobRows.map((job, index) => {
		const heading = job.querySelector('h3');
		const list = job.querySelector('ul');
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'job-toggle';
		button.textContent = heading.textContent;
		button.setAttribute('aria-label', heading.textContent + ' at ' + job.querySelector('.experience-org').textContent.trim());
		list.id = 'role-' + index;
		button.setAttribute('aria-controls', list.id);
		function expand(open) {
			button.setAttribute('aria-expanded', String(open));
			list.hidden = !open;
		}
		button.addEventListener('click', () => expand(list.hidden));
		return () => {
			heading.replaceChildren(compact.matches ? button : button.textContent);
			expand(!compact.matches);
		};
	});

	function limitList(list, count, label) {
		const extra = Array.from(list.children).slice(count);
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'show-more';
		list.after(button);
		function show(open) {
			button.hidden = !compact.matches;
			button.textContent = open ? 'Show fewer ' + label : 'View all ' + label;
			button.setAttribute('aria-expanded', String(open));
			extra.forEach(item => { item.hidden = !open; });
		}
		button.addEventListener('click', () => {
			const opening = extra[0].hidden;
			show(opening);
			if (opening) {
				const first = extra[0];
				(first.matches('a') ? first : first.querySelector('button')).focus({ preventScroll: true });
			}
		});
		return () => show(!compact.matches);
	}
	const updateRoles = limitList(jobList, 3, 'roles');
	const updateWriting = limitList(document.querySelector('.article-list'), 2, 'articles');
	function setLayout() {
		updateJobs.forEach(update => update());
		updateRoles();
		updateWriting();
		main.querySelectorAll('details').forEach(detail => { detail.open = !compact.matches; });
	}
	compact.addEventListener('change', setLayout);
	setLayout();
	if ('ResizeObserver' in window) new ResizeObserver(queueUpdate).observe(main);

	// Native horizontal scrolling also works with touch and trackpads.
	function addGalleryControls(grid, label) {
		const cards = Array.from(grid.children);
		const controls = document.createElement('div');
		controls.className = 'gallery-controls';
		const counter = document.createElement('span');
		counter.setAttribute('aria-live', 'polite');
		let current = 0;
		function arrow(direction, name, symbol) {
			const button = document.createElement('button');
			button.type = 'button';
			button.textContent = symbol;
			button.setAttribute('aria-label', name + ' ' + label);
			button.addEventListener('click', () => {
				const next = (current + direction + cards.length) % cards.length;
				grid.scrollTo({ left: cards[next].offsetLeft - cards[0].offsetLeft });
			});
			return button;
		}
		controls.append(arrow(-1, 'Previous', '←'), counter, arrow(1, 'Next', '→'));
		grid.after(controls);
		function sync() {
			const step = cards[1].offsetLeft - cards[0].offsetLeft;
			current = Math.max(0, Math.min(cards.length - 1, Math.round(grid.scrollLeft / step) || 0));
			const value = (current + 1) + ' / ' + cards.length;
			if (counter.textContent !== value) counter.textContent = value;
		}
		grid.addEventListener('scroll', sync, { passive: true });
		window.addEventListener('resize', sync);
		sync();
	}
	addGalleryControls(document.querySelector('.industry-work'), 'impact story');
	addGalleryControls(document.querySelector('.project-grid'), 'public project');

	// Keep the page readable even when motion or browser APIs are disabled.
	const motion = matchMedia('(prefers-reduced-motion: no-preference)');
	if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
	const reveals = new Set();
	function reveal(element, delay, start = '0 26px', duration = 760) {
		const animation = element.animate([
			{ opacity: 0, translate: start },
			{ opacity: 1, translate: '0 0' }
		], {
			duration, delay, easing: 'cubic-bezier(.22,.7,.25,1)', fill: 'backwards'
		});
		reveals.add(animation);
		animation.onfinish = animation.oncancel = () => reveals.delete(animation);
	}

	// Replay a job only after it has fully left the viewport.
	const visibleJobs = new Set();
	const jobs = new IntersectionObserver(entries => {
		let delay = 0;
		for (const entry of entries) {
			const job = entry.target;
			if (!entry.isIntersecting) {
				visibleJobs.delete(job);
				continue;
			}
			if (visibleJobs.has(job)) continue;
			visibleJobs.add(job);
			if (!motion.matches || job.matches(':focus-within')) continue;
			if (compact.matches) {
				reveal(job.querySelector('header'), delay, '0 16px', 520);
				delay = Math.min(160, delay + 80);
				continue;
			}
			reveal(job.querySelector('.experience-logo'), delay, '-20px 0');
			reveal(job.querySelector('.experience-heading'), delay + 60, '0 32px', 850);
			reveal(job.querySelector('.experience-meta'), delay + 120);
			job.querySelectorAll('li').forEach((item, index) => {
				reveal(item, delay + 180 + index * 105, '0 24px', 720);
			});
			delay = Math.min(240, delay + 150);
		}
	}, { threshold: 0 });
	document.querySelectorAll('.experience-item').forEach(job => jobs.observe(job));

	// Never leave keyboard focus inside a delayed, transparent reveal.
	main.addEventListener('focusin', event => {
		reveals.forEach(animation => {
			if (animation.effect.target.contains(event.target)) animation.cancel();
		});
	});

	const observer = new IntersectionObserver(entries => {
		let delay = 0;
		for (const entry of entries) {
			if (!entry.isIntersecting) continue;
			const element = entry.target;
			observer.unobserve(element);
			if (!motion.matches || element.matches(':focus-within')) continue;
			reveal(element, delay);
			delay = Math.min(delay + 75, 225);
		}
	}, { threshold: 0.06 });
	document.querySelectorAll(
		'.metrics > div, section h2, .industry-work > article, .project-card, .skills > details, ' +
		'.article-card, .info-panel, .certification-card, #contact p, #contact .button'
	).forEach(element => observer.observe(element));
	motion.addEventListener('change', () => {
		if (!motion.matches) reveals.forEach(animation => animation.cancel());
	});
})();
