// Runs before the page is drawn: the opening scene plays once per visit.
try { if (sessionStorage.getItem('dk_seen')) document.documentElement.classList.add('seen'); sessionStorage.setItem('dk_seen', '1'); } catch { /* private mode */ }
