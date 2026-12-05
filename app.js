/* Uluslararası Boks Gala Gecesi: salon planı, bilet seçimi ve PayTR ödeme adımı. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const API = (document.body.dataset.api || '').replace(/\/$/, '');
  const DATA = JSON.parse($('#etkinlik').textContent);
  const CAT = Object.fromEntries(DATA.kategoriler.map((c) => [c.key, c]));
  const tl = (n) => n.toLocaleString('tr-TR') + ' TL';
  const MAXQ = 10;
  const KDV = Number(DATA.kdv) || 0;
  const brut = (n) => Math.round(n * (100 + KDV)) / 100;
  const WA = (document.body.dataset.wa || '').replace(/\D/g, '');

  /* seçim */
  const plan = $('.plan');
  const buy = { title: $('#buy-title'), desc: $('#buy-desc'), price: $('#buy-price'), qty: $('#buy-qty'), input: $('#qty-input'), go: $('#buy-go'), help: $('#buy-help') };
  let sel = null; // {tur:'masa', id, kat} | {tur:'kisi', kat, adet}
  const pickKat = $('#pick-kat'), pickMasa = $('#pick-masa');
  const mbar = { el: $('#mbar'), t: $('#mbar-t'), p: $('#mbar-p') };
  let buyInView = true;

  const fillMasa = (kat, chosen) => {
    pickMasa.textContent = '';
    const c = CAT[kat];
    if (!c || c.birim !== 'masa') { pickMasa.disabled = true; const o = new Option(kat ? 'Masa gerekmez' : 'Önce kategori', ''); pickMasa.add(o); return; }
    pickMasa.disabled = false;
    pickMasa.add(new Option('Masa seçin', ''));
    $$(`.t[data-kat="${kat}"]`, plan).map((b) => b.dataset.id)
      .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
      .forEach((id) => { const off = $(`.t[data-id="${id}"]`, plan).disabled; const o = new Option(off ? id + ' (satıldı)' : id, id); o.disabled = off; pickMasa.add(o); });
    pickMasa.value = chosen || '';
  };
  const syncMbar = () => {
    const show = !!sel && !buyInView;
    mbar.el.hidden = !show;
  };
  const left = { bistro: CAT.bistro.kapasite, tek: CAT.tek.kapasite };

  const render = () => {
    $$('[aria-pressed]', plan).forEach((b) => b.setAttribute('aria-pressed', 'false'));
    buy.help.textContent = '';
    if (!sel) {
      buy.title.textContent = 'Masanızı seçin';
      buy.desc.textContent = 'Salon planında bir masaya, bistroya ya da tek kişilik alana dokunun.';
      buy.price.hidden = true; buy.qty.hidden = true; syncMbar(); return;
    }
    const c = CAT[sel.kat];
    if (sel.tur === 'masa') {
      $(`.t[data-id="${sel.id}"]`, plan).setAttribute('aria-pressed', 'true');
      buy.title.textContent = 'Masa ' + sel.id;
      buy.desc.textContent = `${c.ad}, ${c.kisi} kişilik masa. KDV dahil ${tl(brut(c.fiyat))}.`;
      buy.price.textContent = tl(c.fiyat); buy.qty.hidden = true;
    } else {
      $(`.area[data-kat="${sel.kat}"]`, plan).setAttribute('aria-pressed', 'true');
      buy.title.textContent = c.ad;
      buy.desc.textContent = `Kişi başı ${tl(c.fiyat)} artı KDV. Toplam, KDV dahil ${tl(brut(c.fiyat * sel.adet))}.`;
      buy.qty.hidden = false;
      buy.input.max = Math.min(MAXQ, left[sel.kat]);
      buy.input.value = sel.adet;
      buy.price.textContent = tl(c.fiyat * sel.adet);
    }
    buy.price.hidden = false;
    if (pickKat.value !== sel.kat) { pickKat.value = sel.kat; fillMasa(sel.kat, sel.id); }
    else if (sel.tur === 'masa') pickMasa.value = sel.id;
    mbar.t.textContent = sel.tur === 'masa' ? `Masa ${sel.id}, ${c.ad}` : `${c.ad}, ${sel.adet} kişi`;
    mbar.p.textContent = (sel.tur === 'masa' ? tl(c.fiyat) : tl(c.fiyat * sel.adet)) + ' +KDV';
    syncMbar();
  };

  pickKat.addEventListener('change', () => {
    const k = pickKat.value;
    fillMasa(k);
    if (!k) { sel = null; render(); return; }
    if (CAT[k].birim === 'kisi') { sel = { tur: 'kisi', kat: k, adet: 1 }; render(); }
    else { sel = null; render(); pickKat.value = k; buy.desc.textContent = 'Şimdi masa numarasını seçin; salon planında yerini görebilirsiniz.'; plan.dataset.show = k; }
  });
  pickMasa.addEventListener('change', () => {
    const id = pickMasa.value;
    if (!id) return;
    plan.removeAttribute('data-show');
    sel = { tur: 'masa', id, kat: pickKat.value };
    render();
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { buyInView = e.isIntersecting; syncMbar(); }).observe($('#buy'));
  $('#mbar-go').addEventListener('click', () => $('#buy').requestSubmit());

  plan.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    plan.removeAttribute('data-show');
    if (b.classList.contains('t')) sel = { tur: 'masa', id: b.dataset.id, kat: b.dataset.kat };
    else sel = { tur: 'kisi', kat: b.dataset.kat, adet: 1 };
    render();
  });

  const setQty = (n) => {
    if (!sel || sel.tur !== 'kisi') return;
    sel.adet = Math.max(1, Math.min(Number(buy.input.max) || MAXQ, Math.round(n) || 1));
    render();
  };
  buy.qty.addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b) setQty(sel.adet + Number(b.dataset.step)); });
  buy.input.addEventListener('change', () => setQty(Number(buy.input.value)));

  /* fiyat tablosundaki "Seç": kişi başı alanları hemen seçer, masalı kategorileri planda yakar */
  $$('[data-show]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.show;
    if (CAT[k].birim === 'kisi') { plan.removeAttribute('data-show'); sel = { tur: 'kisi', kat: k, adet: 1 }; render(); }
    else {
      sel = null; render();
      pickKat.value = k; fillMasa(k); plan.dataset.show = k;
      buy.title.textContent = CAT[k].ad;
      buy.desc.textContent = 'Planda öne çıkan masalardan birine dokunun ya da masa numarasını listeden seçin.';
    }
    const fig = $('#plan');
    fig.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    fig.focus({ preventScroll: true });
  }));

  /* doluluk: API bağlıysa satılan masaları çiz */
  const loadAvailability = () => {
    if (!API) return Promise.resolve();
    return fetch(API + '/plan.php', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      const dolu = new Set(d.dolu || []);
      $$('.t', plan).forEach((b) => {
        const off = dolu.has(b.dataset.id);
        b.disabled = off;
        const base = b.getAttribute('aria-label').replace(/, satıldı$/, '');
        b.setAttribute('aria-label', off ? base + ', satıldı' : base);
      });
      ['bistro', 'tek'].forEach((k) => {
        if (d.kalan && k in d.kalan) left[k] = d.kalan[k];
        const a = $(`.area[data-kat="${k}"]`, plan);
        a.disabled = left[k] <= 0;
      });
      if (pickKat.value) fillMasa(pickKat.value, sel && sel.tur === 'masa' ? sel.id : '');
      if (sel && sel.tur === 'masa' && dolu.has(sel.id)) { sel = null; render(); buy.help.textContent = 'Seçtiğiniz masa az önce satıldı; başka bir masa seçin.'; }
    }).catch(() => {});
  };
  loadAvailability();

  /* ödeme penceresi */
  const dlg = $('#checkout'), form = $('#pay-form'), help = $('#pay-help'), frame = $('#pay-frame');
  /* PayTR bağlanana kadar sipariş WhatsApp'tan gider */
  if (!API && WA) { $('#pay-go').textContent = 'WhatsApp ile siparişi gönder'; $('#dlg-title').textContent = 'Sipariş bilgileri'; }
  const siparisMesaji = (fd) => {
    const c = CAT[sel.kat];
    const net = sel.tur === 'masa' ? c.fiyat : c.fiyat * sel.adet;
    const secim = sel.tur === 'masa' ? `Masa ${sel.id}, ${c.ad} (${c.kisi} kişilik masa)` : `${c.ad}, ${sel.adet} kişi`;
    return [
      'Merhaba, Uluslararası Boks Gala Gecesi (6 Ocak 2027, JW Marriott Ankara) için bilet siparişi vermek istiyorum.',
      '',
      `Seçim: ${secim}`,
      `Tutar: ${tl(net)} + %${KDV} KDV = ${tl(brut(net))}`,
      '',
      `Ad soyad: ${fd.get('ad').trim()}`,
      `Telefon: ${fd.get('tel').trim()}`,
      `E-posta: ${fd.get('email').trim()}`,
      `Fatura adresi: ${fd.get('adres').trim()}`,
    ].join('\n');
  };
  $('#buy').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!sel) {
      buy.help.textContent = 'Önce plandan bir masa ya da alan seçin.';
      $('#plan').focus({ preventScroll: false });
      return;
    }
    const c = CAT[sel.kat];
    const net = sel.tur === 'masa' ? c.fiyat : c.fiyat * sel.adet;
    $('#dlg-sum').textContent = (sel.tur === 'masa' ? `Masa ${sel.id}, ${c.ad}, ${c.kisi} kişilik` : `${c.ad}, ${sel.adet} kişi`)
      + `: ${tl(net)} artı %${KDV} KDV, toplam ${tl(brut(net))}`;
    form.hidden = false; frame.hidden = true; frame.textContent = ''; help.textContent = ''; help.removeAttribute('data-tone');
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    $('#f-ad').focus();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let first = null;
    $$('input, textarea', form).forEach((f) => {
      const ok = f.checkValidity();
      f.toggleAttribute('aria-invalid', !ok);
      if (!ok && !first) first = f;
    });
    if (first) {
      help.dataset.tone = 'error';
      help.textContent = first.type === 'checkbox' ? 'Devam etmek için iki onay kutusunu da işaretleyin.' : 'Eksik ya da hatalı bir alan var: ' + (first.labels[0] ? first.labels[0].textContent : '') + '.';
      first.focus(); return;
    }
    help.removeAttribute('data-tone');
    if (!API) {
      if (!WA) { help.textContent = 'Ödeme henüz bağlı değil: hiçbir şey gönderilmedi. PayTR hesabı açılınca bu adım kart ödeme sayfasını açacak.'; return; }
      const url = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(siparisMesaji(new FormData(form)));
      const w = window.open(url, '_blank');
      if (w) w.opener = null; else location.href = url;
      help.textContent = 'WhatsApp açıldı. Hazır mesajı gönderdiğinizde siparişiniz bize ulaşır; ödeme için sizinle iletişime geçeceğiz.';
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true;
    const fd = new FormData(form);
    const body = { secim: sel.tur === 'masa' ? { tur: 'masa', id: sel.id } : { tur: sel.kat, adet: sel.adet },
      ad: fd.get('ad').trim(), email: fd.get('email').trim(), tel: fd.get('tel').trim(), adres: fd.get('adres').trim(), onay: !!fd.get('onay'), kvkk: !!fd.get('kvkk') };
    fetch(API + '/odeme-baslat.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (!ok || !j.token) {
          help.dataset.tone = 'error';
          help.textContent = j.hata || 'Ödeme sayfası açılamadı. Bir dakika sonra yeniden deneyin.';
          loadAvailability(); return;
        }
        form.hidden = true; frame.hidden = false;
        const f = document.createElement('iframe');
        f.src = 'https://www.paytr.com/odeme/guvenli/' + encodeURIComponent(j.token);
        f.id = 'paytriframe'; f.title = 'PayTR güvenli ödeme'; f.setAttribute('scrolling', 'no');
        frame.appendChild(f);
        const s = document.createElement('script');
        s.src = 'https://www.paytr.com/js/iframeResizer.min.js';
        s.onload = () => { if (window.iFrameResize) window.iFrameResize({}, '#paytriframe'); };
        document.body.appendChild(s);
      })
      .catch(() => { help.dataset.tone = 'error'; help.textContent = 'Bağlantı kurulamadı. İnternetinizi kontrol edip yeniden deneyin.'; })
      .finally(() => { btn.removeAttribute('aria-busy'); btn.disabled = false; });
  });
  dlg.addEventListener('close', () => { if (!frame.hidden) loadAvailability(); });
})();
