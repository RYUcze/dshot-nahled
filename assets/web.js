(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const klid = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // mobilní menu
  const m = $('[data-menu]'), nav = $('#nav');
  m.addEventListener('click', () => { const o = nav.classList.toggle('je'); m.setAttribute('aria-expanded', o); m.textContent = o ? 'Zavřít' : 'Menu'; });

  // zmenšení lišty po odscrollování
  const lista = () => document.documentElement.classList.toggle('dole', scrollY > 40);
  addEventListener('scroll', lista, { passive: true }); lista();

  const hero = $('[data-hero]');
  if (hero && klid) { hero.removeAttribute('autoplay'); hero.pause(); }

  // porovnání fotka / termokamera
  $$('[data-cmp]').forEach(c => {
    const vstup = $('input', c), nastav = p => c.style.setProperty('--p', p + '%');
    vstup.addEventListener('input', () => nastav(vstup.value));
    // Tažení řešíme sami: posuvník v iOS jde chytit jen za úchyt, takhle funguje celá plocha.
    // Samotný <input> zůstává pro klávesnici a čtečky.
    let od = null, tahne = false;
    const naBod = e => {
      const r = c.getBoundingClientRect(), sikmo = (.5 - (e.clientY - r.top) / r.height) * r.height * .25;
      const p = Math.max(0, Math.min(100, (e.clientX - r.left - sikmo) / r.width * 100));
      nastav(p.toFixed(2)); vstup.value = p;
    };
    c.addEventListener('pointerdown', e => {
      if (e.button) return;
      od = { id: e.pointerId, x: e.clientX }; tahne = e.pointerType === 'mouse';
      if (tahne) { c.setPointerCapture(e.pointerId); naBod(e); }
    });
    c.addEventListener('pointermove', e => {
      if (!od || e.pointerId !== od.id) return;
      if (!tahne && Math.abs(e.clientX - od.x) > 4) { tahne = true; c.setPointerCapture(e.pointerId); }
      if (tahne) naBod(e);
    });
    c.addEventListener('pointerup', e => { if (od && e.pointerId === od.id) naBod(e); od = null; });
    c.addEventListener('pointercancel', () => { od = null; }); // prst posouvá stránku svisle
    if (!('auto' in c.dataset)) return;
    // Pomalé kývání, dokud si návštěvník posuvník sám nevezme.
    // Kdo má v systému vypnuté animace, uvidí jen dvě menší kývnutí jako nápovědu.
    const stred = +vstup.value; let bezi = false, konec = false, cas = 0, minule = 0;
    const krokuj = t => {
      if (!bezi || konec) return;
      cas += Math.min(t - minule, 50); minule = t;
      if (klid && cas > 1300 * 4 * Math.PI) { konec = true; nastav(stred); return; }
      const p = stred + (klid ? 6 : 9) * Math.sin(cas / 1300); nastav(p.toFixed(2)); vstup.value = p;
      requestAnimationFrame(krokuj);
    };
    const stop = () => { konec = true; };
    ['pointerdown', 'keydown', 'input'].forEach(u => c.addEventListener(u, stop, { once: true }));
    new IntersectionObserver(([z]) => {
      const vidi = z.isIntersecting;
      if (vidi && !bezi) { bezi = true; minule = performance.now(); requestAnimationFrame(krokuj); }
      if (!vidi) bezi = false;
    }, { threshold: .25 }).observe(c);
  });

  // prohlížeč videí a fotek
  const lb = $('[data-lb]'), box = $('[data-lb-obsah]'); let fotky = [], i = 0;
  const lbSdil = $('.lb-s'), sdilMenu = ukaz => $$('[data-sdil]').forEach(s => { $('.sdil-m', s).hidden = s !== ukaz; $('.sdil-b', s).setAttribute('aria-expanded', s === ukaz); });
  const adresa = u => { try { history.replaceState(null, '', u); } catch { /* náhled otevřený ze souboru */ } };
  const foto = () => { const im = new Image(); im.src = fotky[i].dataset.velka; im.draggable = false; im.alt = $('img', fotky[i])?.alt || '';
    const p = fotky[i].dataset.popisek, t = document.createElement('p'); t.className = 'lb-p'; t.textContent = p || '';
    box.replaceChildren(im, ...(p ? [t] : [])); if (fotky[i].href) adresa(fotky[i].href); sdilMenu(false); };
  const krok = d => { if (fotky.length) { i = (i + d + fotky.length) % fotky.length; foto(); } };
  const otevri = () => { lb.classList.toggle('jedno', !fotky.length); if (lbSdil) lbSdil.hidden = !fotky[i]?.href; lb.showModal(); };
  $$('[data-krok]').forEach(b => b.addEventListener('click', () => krok(+b.dataset.krok)));
  $('[data-zavrit]').addEventListener('click', () => lb.close());
  lb.addEventListener('close', () => { box.replaceChildren(); if (fotky[i]?.href) adresa(location.pathname); fotky = []; });
  lb.addEventListener('click', e => { if (e.target === box) lb.close(); });
  lb.addEventListener('keydown', e => { if (e.key === 'ArrowRight') krok(1); if (e.key === 'ArrowLeft') krok(-1); });
  $$('[data-fotky] a').forEach((a, n, vse) => a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); fotky = vse; i = n; foto(); otevri(); }));
  // sdílený odkaz ?foto=… otevře rovnou danou fotku
  const chtena = new URLSearchParams(location.search).get('foto');
  if (chtena) $$('[data-fotky] a').find(a => new URL(a.href).searchParams.get('foto') === chtena)?.click();

  // sdílení galerie a jednotlivých fotek
  $$('[data-sdil]').forEach(s => {
    const co = () => s === lbSdil
      ? { url: fotky[i].href, title: $('[data-fotky]').dataset.fotky }
      : { url: location.origin + location.pathname, title: s.dataset.sdil };
    $('.sdil-b', s).addEventListener('click', async () => {
      const d = co();
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share(d); } catch { /* zrušeno */ } return; }
      const u = encodeURIComponent(d.url);
      $('[data-sit=facebook]', s).href = 'https://www.facebook.com/sharer/sharer.php?u=' + u;
      $('[data-sit=whatsapp]', s).href = 'https://wa.me/?text=' + encodeURIComponent(d.title + ' ' + d.url);
      $('[data-sit=x]', s).href = 'https://x.com/intent/tweet?url=' + u + '&text=' + encodeURIComponent(d.title);
      sdilMenu($('.sdil-m', s).hidden ? s : false);
    });
    $$('a', s).forEach(a => a.addEventListener('click', () => sdilMenu(false)));
    $('[data-sit=kopie]', s).addEventListener('click', async e => {
      const b = e.currentTarget, d = co();
      try { await navigator.clipboard.writeText(d.url); b.textContent = 'Zkopírováno'; } catch { prompt('Odkaz:', d.url); }
      setTimeout(() => { b.textContent = 'Kopírovat odkaz'; sdilMenu(false); }, 1200);
    });
  });
  document.addEventListener('click', e => { if (!e.target.closest('[data-sdil]')) sdilMenu(false); });

  // fotky: bez nabídky pravého tlačítka a přetažení na plochu
  ['contextmenu', 'dragstart'].forEach(u => document.addEventListener(u, e => {
    if (e.target.closest?.('.fotky, .gal, [data-foto]') || (e.target.tagName === 'IMG' && e.target.closest('[data-lb]'))) e.preventDefault();
  }));

  // fotky v mřížce tvorby: listuje se jen mezi právě zobrazenými
  $$('[data-foto]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); fotky = $$('[data-foto]').filter(x => !x.hidden); i = fotky.indexOf(a); foto(); otevri(); }));
  $$('[data-video]').forEach(b => {
    const nahled = $('video', b);
    b.addEventListener('click', () => { const v = document.createElement('video'); v.src = b.dataset.video; v.controls = v.autoplay = v.playsInline = v.muted = true; box.replaceChildren(v); otevri(); });
    if (!nahled) return;
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') nahled.play().then(() => b.classList.add('hraje')).catch(() => {}); });
    b.addEventListener('pointerleave', () => { nahled.pause(); b.classList.remove('hraje'); });
  });

  // filtr tvorby
  $$('[data-filtr] button').forEach(b => b.addEventListener('click', () => {
    $$('[data-filtr] button').forEach(x => x.setAttribute('aria-pressed', x === b));
    const vypis = $('[data-vypis]'); vypis.className = b.dataset.f === 'vse' ? vypis.dataset.trida : 'vypis';
    $$('.video', vypis).forEach(v => v.hidden = b.dataset.f !== 'vse' && v.dataset.typ !== b.dataset.f);
  }));

  // kalendář volných dnů z dShot APP; statický náhled (bez adresy v data-kalendar) ukazuje smyšlené termíny
  let zrusDen = () => {};
  const kal = $('[data-kalendar]');
  if (kal) {
    const dnes = new Date(); dnes.setHours(0, 0, 0, 0);
    const zdroj = kal.dataset.kalendar, volno = {}, chyba = $('[data-kal-chyba]'), datum = $('[data-datum]');
    const klicDne = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const stav = d => { if (zdroj) { const m = volno[klicDne(d).slice(0, 7)]; return !m ? 'nic' : m[klicDne(d)] ? 'volno' : 'obsazeno'; }
      const h = (d.getDate() * 7 + d.getMonth() * 13) % 11, v = d.getDay() % 6 === 0; return h < (v ? 6 : 3) ? 'obsazeno' : 'volno'; };
    const termin = $('[data-termin]'), mesice = $('[data-mesice]'), [zpet, dal] = $$('[data-posun]', kal);
    let posun = 0, vybrano = '';
    const mesic = m => {
      const p = new Date(dnes.getFullYear(), dnes.getMonth() + m, 1), r = p.getFullYear(), me = p.getMonth();
      const nazev = p.toLocaleDateString('cs-CZ', { month: 'long', year: 'numeric' }), dnu = new Date(r, me + 1, 0).getDate(), od = (p.getDay() + 6) % 7;
      let h = `<table><caption>${nazev[0].toUpperCase() + nazev.slice(1)}</caption><thead><tr>${['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'].map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody><tr>${'<td></td>'.repeat(od)}`;
      for (let n = 1; n <= dnu; n++) {
        const d = new Date(r, me, n), s = stav(d), t = d.toLocaleDateString('cs-CZ');
        h += '<td>' + (d < dnes || s === 'nic' || (+d === +dnes && s !== 'volno') ? `<span class="minule">${n}</span>` : s === 'obsazeno' ? `<span class="d-obsazeno" title="Obsazeno">${n}<span class="vh"> obsazeno</span></span>` : `<button type="button" class="d-${s}" data-den="${t}" data-iso="${klicDne(d)}" aria-pressed="${t === vybrano}" aria-label="${t}, volno">${n}</button>`) + '</td>';
        if ((n + od) % 7 === 0 && n < dnu) h += '</tr><tr>';
      }
      return h + '</tr></tbody></table>';
    };
    const kresli = () => { mesice.innerHTML = mesic(posun) + mesic(posun + 1); zpet.disabled = posun === 0; dal.disabled = posun === 11; };
    const nacti = async () => {
      kresli();
      if (!zdroj) return;
      const mes = [posun, posun + 1].map(m => klicDne(new Date(dnes.getFullYear(), dnes.getMonth() + m, 1)).slice(0, 7));
      const ok = await Promise.all(mes.map(async m => {
        if (volno[m]) return true;
        try { const o = await fetch(`${zdroj}?mesic=${m}`); volno[m] = o.ok && (await o.json()).dny || undefined; } catch { /* bez termínů, ukáže se zpráva */ }
        return !!volno[m];
      }));
      chyba.hidden = ok.every(Boolean);
      kresli();
    };
    // ručně přepsaný termín už neodpovídá dni vybranému v kalendáři
    termin.addEventListener('input', () => { datum.value = vybrano = ''; $$('[data-den]', kal).forEach(x => x.setAttribute('aria-pressed', false)); });
    kal.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.posun) { posun += +b.dataset.posun; nacti(); }
      if (b.dataset.den) { vybrano = b.dataset.den; termin.value = vybrano; datum.value = b.dataset.iso; $$('[data-den]', kal).forEach(x => x.setAttribute('aria-pressed', x === b)); }
    });
    zrusDen = () => { vybrano = datum.value = ''; };
    nacti();
  }

  // poptávka: odešle se na pozadí; ve statickém náhledu (bez data-kontrola) se nikam neposílá
  const form = $('[data-form]');
  form?.addEventListener('submit', async e => {
    e.preventDefault();
    const s = $('[data-stav]'), b = $('[type=submit]', form);
    const oznac = je => { const x = $$('[required]', form).filter(p => { const v = je(p); p.setAttribute('aria-invalid', v); return v; }); x[0]?.focus(); return x.length; };
    if (oznac(p => !p.checkValidity() || (p.type !== 'checkbox' && !p.value.trim()))) { s.textContent = 'Doplňte prosím zvýrazněná pole.'; return; }
    if (!form.dataset.kontrola) { s.textContent = form.dataset.odeslano; return; }
    const data = new FormData(form);
    data.set('kontrola', [...form.dataset.kontrola].reverse().join(''));
    b.disabled = true; s.textContent = 'Odesílám…';
    try {
      const o = await (await fetch(form.action, { method: 'POST', body: data, headers: { 'X-Requested-With': 'XMLHttpRequest' } })).json();
      s.textContent = o.zprava;
      if (o.ok) { form.reset(); zrusDen(); $$('[data-den]').forEach(x => x.setAttribute('aria-pressed', false)); }
      else if (o.pole?.length) oznac(p => o.pole.includes(p.name));
    } catch { s.textContent = 'Odeslání se nepovedlo. Zkuste to prosím znovu, nebo nám napište e-mail.'; }
    b.disabled = false;
  });

  // Návštěvnost: jedno pípnutí za zobrazení stránky, server ukládá jen denní součty bez cookies.
  const { hit, ga, gaSouhlas } = document.body.dataset;
  if (hit && navigator.sendBeacon && !navigator.webdriver) {
    const posli = () => {
      const d = new URLSearchParams({ p: location.pathname, r: document.referrer }), k = new URLSearchParams(location.search).get('utm_source');
      if (k) d.set('c', k);
      navigator.sendBeacon(hit, d);
    };
    // stránky přednačtené na pozadí počítat, až je člověk opravdu uvidí
    if (document.visibilityState === 'visible') posli();
    else document.addEventListener('visibilitychange', posli, { once: true });
  }

  // Google Analytics a lišta cookies; se zapnutou lištou se měření spustí až po souhlasu
  const klic = 'dshot-cookies', volba = (() => { try { return localStorage.getItem(klic); } catch { return null; } })();
  const mereni = () => {
    if (!ga || window.gtag) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag('js', new Date()); gtag('config', ga);
    const x = document.createElement('script'); x.async = true; x.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga); document.head.append(x);
  };
  if (gaSouhlas === undefined || volba === 'yes') mereni();
  const cookies = $('[data-cookies]');
  if (cookies && !volba) {
    cookies.hidden = false;
    $$('[data-volba]', cookies).forEach(b => b.addEventListener('click', () => {
      try { localStorage.setItem(klic, b.dataset.volba); } catch { /* soukromý režim: zeptáme se příště */ }
      cookies.hidden = true;
      if (b.dataset.volba === 'yes') mereni();
    }));
  }
})();
