(function () {
  'use strict';

  const raiz = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // A classe "anim" é ligada no <head> e só existe se o visitante aceita movimento.
  const bibliotecas = window.gsap && window.ScrollTrigger && window.SplitText && window.Lenis;
  const animar = raiz.classList.contains('anim') && !!bibliotecas;
  if (!animar) raiz.classList.remove('anim');
  window.alvoPronto = true;

  let lenis = null;
  if (animar) {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    lenis = new Lenis({ lerp: 0.08 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Depois de um scroll suave, o Lenis pode ignorar o próximo salto nativo (Tab, barra
  // de rolagem) e seguir da posição antiga. stop/start realinha com a posição real.
  function sincronizar() {
    if (!lenis || lenis.isStopped || lenis.isScrolling === 'smooth') return;
    if (Math.abs(lenis.animatedScroll - scrollY) > 1) { lenis.stop(); lenis.start(); }
  }

  /* ---------- Header e botão flutuante ---------- */
  const header = $('.header');
  const hero = $('.hero');
  const contato = $('.contato');
  const whats = $('.whats');
  let anterior = scrollY;

  function aoRolar() {
    const y = Math.max(0, scrollY);
    const fimHero = hero.offsetHeight - header.offsetHeight;
    header.classList.toggle('solido', y > fimHero || menuAberto());
    if (Math.abs(y - anterior) > 4) {
      header.classList.toggle('oculto', y > anterior && y > 120 && !menuAberto());
      anterior = y;
    }
    // Some no contato para não cobrir o formulário.
    const noContato = contato.getBoundingClientRect().top < innerHeight * 0.75;
    whats.classList.toggle('visivel', y > fimHero && !noContato);
  }
  addEventListener('scroll', () => { sincronizar(); aoRolar(); }, { passive: true });
  addEventListener('resize', aoRolar);
  header.addEventListener('focusin', () => header.classList.remove('oculto'));

  /* ---------- Menu mobile ---------- */
  const menu = $('.menu');
  const botao = $('.menu-btn');
  function menuAberto() { return menu.classList.contains('aberto'); }

  function alternarMenu(abrir) {
    menu.classList.toggle('aberto', abrir);
    menu.inert = !abrir;
    $('main').inert = $('.footer').inert = abrir;
    botao.setAttribute('aria-expanded', abrir);
    botao.textContent = abrir ? 'Fechar' : 'Menu';
    raiz.classList.toggle('sem-scroll', abrir);
    if (lenis) abrir ? lenis.stop() : lenis.start();
    aoRolar();
  }
  botao.addEventListener('click', () => alternarMenu(!menuAberto()));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuAberto()) { alternarMenu(false); botao.focus(); }
  });
  matchMedia('(min-width: 768px)').addEventListener('change', (e) => {
    if (e.matches && menuAberto()) alternarMenu(false);
  });

  /* ---------- Posição das seções ---------- */
  const secoes = $$('main > section');
  // Posição no fluxo da página: uma seção grudada informa a posição da tela, não a real.
  const inicioDe = (sec) => secoes.slice(0, secoes.indexOf(sec)).reduce((y, s) => y + s.offsetHeight, 0);

  /* ---------- Links internos ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const alvo = $(a.getAttribute('href'));
    if (!alvo) return;
    e.preventDefault();
    if (menuAberto()) alternarMenu(false);
    if (a.dataset.tratamento) {
      const campo = $('#tratamento');
      campo.value = a.dataset.tratamento;
      mostrarErro(campo, '');
    }
    history.pushState(null, '', a.getAttribute('href'));
    alvo.tabIndex = -1;
    alvo.focus({ preventScroll: true });
    sincronizar();
    if (lenis) lenis.scrollTo(secoes.includes(alvo) ? inicioDe(alvo) : 0, { duration: 1.2 });
    else alvo.scrollIntoView();
  });

  /* ---------- Formulário ---------- */
  const form = $('.form');
  const fone = form.elements.whatsapp;
  form.noValidate = true;

  const digitos = (v) => {
    const d = v.replace(/\D/g, '');
    return d.length > 11 && d.startsWith('55') ? d.slice(2) : d;
  };
  const formatar = (d) => d.length === 11
    ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
    : `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  const foneValido = (d) => /^[1-9]{2}(9\d{8}|[2-5]\d{7})$/.test(d);

  fone.addEventListener('blur', () => {
    const d = digitos(fone.value);
    if (foneValido(d)) fone.value = formatar(d);
  });

  function mostrarErro(campo, texto) {
    $('#e-' + campo.name).textContent = texto;
    const alvos = campo.type === 'radio' ? $$('[name="periodo"]', form) : [campo];
    alvos.forEach((c) => texto ? c.setAttribute('aria-invalid', 'true') : c.removeAttribute('aria-invalid'));
  }

  const regras = [
    ['nome', 'Informe seu nome.', () => form.elements.nome.value.trim().length > 1],
    ['whatsapp', 'Informe um WhatsApp com DDD.', () => foneValido(digitos(fone.value))],
    ['tratamento', 'Escolha um tratamento.', () => !!form.elements.tratamento.value],
    ['periodo', 'Escolha um período.', () => !!form.elements.periodo.value],
  ];
  const campoDe = (nome) => $(`[name="${nome}"]`, form);

  ['input', 'change'].forEach((tipo) => form.addEventListener(tipo, (e) => {
    const regra = regras.find((r) => r[0] === e.target.name);
    if (regra && regra[2]()) mostrarErro(campoDe(regra[0]), '');
  }));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let primeiro = null;
    regras.forEach(([nome, texto, ok]) => {
      const valido = ok();
      mostrarErro(campoDe(nome), valido ? '' : texto);
      if (!valido && !primeiro) primeiro = campoDe(nome);
    });
    if (primeiro) return primeiro.focus();

    const c = form.elements;
    const msg = `Olá! Sou ${c.nome.value.trim()} e gostaria de agendar uma avaliação. ` +
      `Tratamento: ${c.tratamento.value}. Melhor período: ${c.periodo.value}. ` +
      `Meu WhatsApp: ${formatar(digitos(fone.value))}.`;
    const url = `https://wa.me/${form.dataset.whatsapp}?text=${encodeURIComponent(msg)}`;

    const link = Object.assign(document.createElement('a'), {
      href: url, target: '_blank', rel: 'noopener', textContent: 'Abrir a conversa',
    });
    $('.aviso').replaceChildren('Sua mensagem está pronta no WhatsApp. Se ele não abriu: ', link, '.');

    const janela = window.open(url, '_blank');
    if (janela) janela.opener = null;
  });

  aoRolar();
  if (!animar) return;

  /* ---------- Seções em slide ---------- */
  const medir = () => secoes.forEach((s) => s.style.setProperty('--altura', s.offsetHeight + 'px'));
  medir();
  const observador = new ResizeObserver(medir);
  secoes.forEach((s) => observador.observe(s));

  // No computador ela também recua um pouco, para o efeito aparecer na tela larga.
  const telaGrande = matchMedia('(min-width: 900px)');
  // A seção coberta sobe devagar e escurece enquanto a próxima passa por cima.
  secoes.slice(0, -1).forEach((sec, i) => {
    const proxima = secoes[i + 1];
    gsap.fromTo(sec, { y: 0, scale: 1, '--sombra': 0 }, {
      y: () => -innerHeight * (telaGrande.matches ? 0.18 : 0.12),
      scale: () => (telaGrande.matches ? 0.94 : 1),
      '--sombra': 0.5, ease: 'none',
      scrollTrigger: {
        start: () => inicioDe(proxima) - innerHeight,
        end: () => inicioDe(proxima),
        scrub: true, invalidateOnRefresh: true,
      },
    });
  });

  // Teclado: ao voltar com Tab para uma seção coberta, rola até o item focado.
  $('main').addEventListener('focusin', (e) => requestAnimationFrame(() => {
    const sec = e.target.closest('main > section');
    if (!sec || sec === e.target || !e.target.matches(':focus-visible')) return;
    const proxima = secoes[secoes.indexOf(sec) + 1];
    const item = e.target.getBoundingClientRect();
    if (!proxima || item.bottom < proxima.getBoundingClientRect().top) return;
    const y = inicioDe(sec) + item.top - sec.getBoundingClientRect().top;
    sincronizar();
    lenis.scrollTo(Math.max(0, Math.min(y - innerHeight / 2, inicioDe(proxima) - innerHeight)), { duration: 0.6 });
  }));

  /* ---------- Animações ---------- */
  const fontes = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]);

  // Cada linha sobe de dentro da própria máscara; no fim o título volta ao HTML original.
  function revelarLinhas(el, opcoes) {
    const split = SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'linha' });
    return gsap.from(split.lines, {
      yPercent: 110, duration: 1.1, stagger: 0.12, ease: 'power4.out',
      onComplete: () => split.revert(),
      ...opcoes,
    });
  }

  const imgHero = $('.hero-img');
  const restoHero = $$('.hero-text p, .hero-text .btn');
  gsap.set('.hero-text', { autoAlpha: 0 });
  gsap.set(imgHero, { scale: 1.1 });

  fontes.then(() => {
    gsap.set('.hero-text', { autoAlpha: 1 });
    gsap.timeline()
      .to('.loader', { yPercent: -100, duration: 0.65, ease: 'power3.inOut', delay: 0.35 })
      .set('.loader', { display: 'none' })
      .to(imgHero, { scale: 1, duration: 2.4, ease: 'power2.out' }, 0.6)
      .add(revelarLinhas($('h1')), 0.75)
      .from(restoHero, { y: 20, autoAlpha: 0, duration: 0.8, stagger: 0.25, ease: 'power3.out' }, 1.25);

    $$('[data-linhas]').forEach((el) => revelarLinhas(el, {
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    }));
    ScrollTrigger.refresh();
  });

  gsap.to(imgHero, {
    yPercent: 10, ease: 'none',
    scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
  });

  $$('[data-sobe]').forEach((el) => gsap.from(el, {
    y: 24, autoAlpha: 0, duration: 0.8, delay: 0.15, ease: 'power3.out',
    scrollTrigger: { trigger: el, start: 'top 85%', once: true },
  }));

  $$('[data-foto]').forEach((fig) => {
    const img = $('img', fig);
    // O recorte esconde a foto do lazy loading nativo; antecipa o download.
    ScrollTrigger.create({ trigger: fig, start: 'top 200%', once: true, onEnter: () => { img.loading = 'eager'; } });
    gsap.fromTo(fig, { clipPath: 'inset(100% 0% 0% 0%)' }, {
      clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'power3.inOut',
      scrollTrigger: { trigger: fig, start: 'top 75%', once: true },
    });
    gsap.fromTo(img, { yPercent: -9 }, {
      yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });

  const itens = $$('.lista li');
  gsap.timeline({ scrollTrigger: { trigger: '.lista', start: 'top 80%', once: true } })
    .fromTo(itens, { '--traco': 0 }, { '--traco': 1, duration: 1.2, stagger: 0.12, ease: 'power3.inOut' })
    .from($$('.lista a'), { y: 24, autoAlpha: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out', clearProps: 'all' }, 0.25);
})();
