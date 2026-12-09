/**
 * ==========================================================================
 * Memexicanisimos.com — Plataforma Web y Ecosistema de Estudio (v3.1)
 * Implementación de Autómata Finito de Estados (FSM) y Contrato Canónico ApiResponse<T>
 * Compatible tanto con despliegue web HTTPS como con apertura local file:///
 * ==========================================================================
 */

const ErrorCode = Object.freeze({
  CLIPBOARD_WRITE_FAILED: 'CLIPBOARD_WRITE_FAILED',
  CLIPBOARD_PERMISSION_DENIED: 'CLIPBOARD_PERMISSION_DENIED',
  STORAGE_READ_FAILED: 'STORAGE_READ_FAILED',
  STORAGE_WRITE_FAILED: 'STORAGE_WRITE_FAILED',
  INVALID_STORAGE_VERSION: 'INVALID_STORAGE_VERSION',
  FILTER_NO_MATCH: 'FILTER_NO_MATCH',
  COMPONENT_STATE_INVALID: 'COMPONENT_STATE_INVALID',
  EXTERNAL_FEED_BLOCKED: 'EXTERNAL_FEED_BLOCKED',
  CONSENT_REQUIRED: 'CONSENT_REQUIRED',
  NETWORK_UNAVAILABLE: 'NETWORK_UNAVAILABLE'
});

const ErrorCatalog = Object.freeze({
  [ErrorCode.CLIPBOARD_WRITE_FAILED]: {
    code: ErrorCode.CLIPBOARD_WRITE_FAILED,
    userMessage: 'No fue posible copiar el texto al portapapeles. Intenta seleccionarlo manualmente.',
    severity: 'Menor'
  },
  [ErrorCode.CLIPBOARD_PERMISSION_DENIED]: {
    code: ErrorCode.CLIPBOARD_PERMISSION_DENIED,
    userMessage: 'El navegador bloqueó el permiso para acceder al portapapeles.',
    severity: 'Mayor'
  },
  [ErrorCode.STORAGE_WRITE_FAILED]: {
    code: ErrorCode.STORAGE_WRITE_FAILED,
    userMessage: 'No se pudieron guardar tus preferencias en el almacenamiento local.',
    severity: 'Menor'
  },
  [ErrorCode.FILTER_NO_MATCH]: {
    code: ErrorCode.FILTER_NO_MATCH,
    userMessage: 'No se encontraron elementos que coincidan con tu búsqueda.',
    severity: 'Menor'
  },
  [ErrorCode.EXTERNAL_FEED_BLOCKED]: {
    code: ErrorCode.EXTERNAL_FEED_BLOCKED,
    userMessage: 'El feed social fue bloqueado por tu navegador o extensión de privacidad.',
    severity: 'Menor'
  },
  [ErrorCode.CONSENT_REQUIRED]: {
    code: ErrorCode.CONSENT_REQUIRED,
    userMessage: 'Se requiere consentimiento de cookies para cargar el contenido de terceros.',
    severity: 'Menor'
  }
});

function createApiResponse(success, data = null, errorCode = null, message = '') {
  return {
    success: Boolean(success),
    data: data,
    error_code: errorCode,
    message: message || (errorCode && ErrorCatalog[errorCode] ? ErrorCatalog[errorCode].userMessage : (success ? 'Operación exitosa' : 'Error desconocido'))
  };
}

// ==========================================================================
// ── INICIALIZADORES MODULARES ───────────────────────────────────────────────
// ==========================================================================

function initTabsNavigation() {
  const tabButtons = Array.from(document.querySelectorAll('.tab-button'));
  const productSections = document.querySelectorAll('.product-section');
  const tabsContainer = document.querySelector('.tabs-container');

  function activateTab(selectedBtn) {
    if (!selectedBtn) return;
    const target = selectedBtn.getAttribute('data-target');

    const updateDOM = () => {
      tabButtons.forEach(btn => {
        const isSelected = (btn === selectedBtn);
        btn.classList.toggle('active', isSelected);
        btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        btn.setAttribute('tabindex', isSelected ? '0' : '-1');
      });

      productSections.forEach(section => {
        const isTarget = (section.id === target);
        section.classList.toggle('active', isTarget);
      });
    };

    if (document.startViewTransition) {
      document.startViewTransition(() => updateDOM());
    } else {
      updateDOM();
    }

    const targetSection = document.getElementById(target);
    if (targetSection && tabsContainer) {
      const headerEl = document.querySelector('.main-header');
      const headerHeight = headerEl ? headerEl.getBoundingClientRect().height + 16 : 88;
      const tabsRect = tabsContainer.getBoundingClientRect();
      // Solo desplazar si la barra de pestañas está fuera de la zona cómoda superior
      if (tabsRect.top < 50 || tabsRect.top > window.innerHeight * 0.45) {
        const targetOffset = tabsRect.top + window.scrollY - headerHeight;
        window.scrollTo({
          top: Math.max(0, targetOffset),
          behavior: 'smooth'
        });
      }
    }
  }

  tabButtons.forEach(button => {
    button.addEventListener('click', () => activateTab(button));
  });

  if (tabsContainer) {
    tabsContainer.addEventListener('keydown', (e) => {
      const currentIndex = tabButtons.indexOf(document.activeElement);
      if (currentIndex === -1) return;

      let newIndex = currentIndex;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        newIndex = (currentIndex + 1) % tabButtons.length;
        e.preventDefault();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        newIndex = (currentIndex - 1 + tabButtons.length) % tabButtons.length;
        e.preventDefault();
      } else if (e.key === 'Home') {
        newIndex = 0;
        e.preventDefault();
      } else if (e.key === 'End') {
        newIndex = tabButtons.length - 1;
        e.preventDefault();
      }

      if (newIndex !== currentIndex) {
        tabButtons[newIndex].focus();
        activateTab(tabButtons[newIndex]);
      }
    });
  }

  function navigateToHash(hashValue) {
    if (!hashValue || hashValue.length <= 1) return;
    const cleanHash = hashValue.replace('#', '');
    
    let targetTab = cleanHash;
    if (['rotulos-anchor', 'aetheria-anchor', 'masv-anchor', 'files-anchor', 'sonidero-anchor'].includes(cleanHash)) {
      targetTab = 'perfiles';
    }
    
    const matchingBtn = tabButtons.find(btn => btn.getAttribute('data-target') === targetTab);
    if (matchingBtn) {
      activateTab(matchingBtn);
      if (cleanHash !== targetTab) {
        setTimeout(() => {
          const el = document.getElementById(cleanHash);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 350);
      }
    }
  }

  function handleHashNavigation() {
    navigateToHash(window.location.hash);
  }

  window.addEventListener('hashchange', handleHashNavigation);

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (link) {
      const href = link.getAttribute('href');
      navigateToHash(href);
    }
  });

  handleHashNavigation();
}

function initClipboardFSM() {
  const copyEmailBtn = document.getElementById('copy-email-btn');
  const emailText = document.querySelector('.email-text');

  async function copyToClipboardSafe(text) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      return createApiResponse(false, null, ErrorCode.CLIPBOARD_PERMISSION_DENIED);
    }
    try {
      await navigator.clipboard.writeText(text);
      return createApiResponse(true, { copiedText: text });
    } catch (err) {
      return createApiResponse(false, null, ErrorCode.CLIPBOARD_WRITE_FAILED, err.message);
    }
  }

  if (copyEmailBtn && emailText) {
    const originalContent = copyEmailBtn.innerHTML;

    copyEmailBtn.addEventListener('click', async () => {
      copyEmailBtn.disabled = true;
      copyEmailBtn.setAttribute('data-fsm-state', 'PENDING');
      copyEmailBtn.innerHTML = '<span class="spinner-patrio"></span> Copiando...';

      const response = await copyToClipboardSafe(emailText.textContent.trim());

      if (response.success) {
        copyEmailBtn.setAttribute('data-fsm-state', 'SUCCESS');
        copyEmailBtn.innerHTML = '<i class="fas fa-check"></i> ¡Copiado con Éxito!';
        copyEmailBtn.classList.add('btn-state-success');

        setTimeout(() => {
          copyEmailBtn.disabled = false;
          copyEmailBtn.setAttribute('data-fsm-state', 'IDLE');
          copyEmailBtn.innerHTML = originalContent;
          copyEmailBtn.classList.remove('btn-state-success');
        }, 2200);
      } else {
        copyEmailBtn.setAttribute('data-fsm-state', 'FAULT');
        copyEmailBtn.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Error al Copiar';
        copyEmailBtn.classList.add('btn-state-fault');

        const toast = document.createElement('div');
        toast.className = 'toast-patrio-error';
        toast.setAttribute('role', 'alert');
        toast.textContent = `[${response.error_code}]: ${response.message}`;
        copyEmailBtn.parentNode.appendChild(toast);

        setTimeout(() => {
          copyEmailBtn.disabled = false;
          copyEmailBtn.setAttribute('data-fsm-state', 'IDLE');
          copyEmailBtn.innerHTML = originalContent;
          copyEmailBtn.classList.remove('btn-state-fault');
          toast.remove();
        }, 3500);
      }
    });
  }
}

function initShortcutSearchFSM() {
  const shortcutSearch = document.getElementById('shortcut-search');
  const shortcutsGrid = document.getElementById('shortcuts-grid');
  const shortcutCards = document.querySelectorAll('.short-card');

  if (shortcutSearch && shortcutsGrid) {
    let emptyStateBanner = document.getElementById('shortcuts-empty-state');
    if (!emptyStateBanner) {
      emptyStateBanner = document.createElement('div');
      emptyStateBanner.id = 'shortcuts-empty-state';
      emptyStateBanner.className = 'fsm-empty-state hidden';

      const iconDiv = document.createElement('div');
      iconDiv.className = 'empty-icon';
      iconDiv.textContent = '🔍';

      const title = document.createElement('h4');
      title.textContent = 'Sin coincidencias';

      const desc = document.createElement('p');
      desc.textContent = 'No se encontraron atajos para el término ingresado. Intenta con "volumen", "inicio" o "atrás".';

      emptyStateBanner.appendChild(iconDiv);
      emptyStateBanner.appendChild(title);
      emptyStateBanner.appendChild(desc);

      shortcutsGrid.parentNode.appendChild(emptyStateBanner);
    }

    const cachedShortcutData = Array.from(shortcutCards).map(card => {
      return {
        card: card,
        text: card.textContent.toLowerCase(),
        tags: card.getAttribute('data-shortcut') || ''
      };
    });

    shortcutSearch.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase().trim();
      let matchCount = 0;

      cachedShortcutData.forEach(data => {
        const isMatch = (query === '') || data.text.includes(query) || data.tags.includes(query);
        data.card.style.display = isMatch ? 'flex' : 'none';
        if (isMatch) matchCount++;
      });

      if (matchCount === 0) {
        shortcutsGrid.style.display = 'none';
        emptyStateBanner.classList.remove('hidden');
      } else {
        shortcutsGrid.style.display = 'grid';
        emptyStateBanner.classList.add('hidden');
      }
    });
  }
}

function initFileExplorerFSM() {
  const filterTags = document.querySelectorAll('.filter-tag');
  const sidebarItems = document.querySelectorAll('.sidebar-item');
  const fileRows = document.querySelectorAll('.file-row');
  const filesListContainer = document.getElementById('explorer-files-list');

  let emptyFilesState = document.getElementById('files-empty-state');
  if (!emptyFilesState && filesListContainer) {
    emptyFilesState = document.createElement('div');
    emptyFilesState.id = 'files-empty-state';
    emptyFilesState.className = 'fsm-empty-state hidden';

    const iconDiv = document.createElement('div');
    iconDiv.className = 'empty-icon';
    iconDiv.textContent = '📁';

    const title = document.createElement('h4');
    title.textContent = 'Directorio vacío';

    const desc = document.createElement('p');
    desc.textContent = 'No se encontraron archivos en esta categoría.';

    emptyFilesState.appendChild(iconDiv);
    emptyFilesState.appendChild(title);
    emptyFilesState.appendChild(desc);

    filesListContainer.parentNode.appendChild(emptyFilesState);
  }

  function filterFiles(category) {
    let visibleCount = 0;
    fileRows.forEach(row => {
      const rowType = row.getAttribute('data-type');
      const isVisible = (category === 'all' || rowType === category);
      row.style.display = isVisible ? 'flex' : 'none';
      if (isVisible) visibleCount++;
    });

    if (visibleCount === 0 && emptyFilesState) {
      filesListContainer.style.display = 'none';
      emptyFilesState.classList.remove('hidden');
    } else if (emptyFilesState) {
      filesListContainer.style.display = 'flex';
      emptyFilesState.classList.add('hidden');
    }
  }

  let activeTag = Array.from(filterTags).find(t => t.classList.contains('active')) || null;
  let activeSidebarItem = Array.from(sidebarItems).find(s => s.classList.contains('active')) || null;

  filterTags.forEach(tag => {
    tag.addEventListener('click', () => {
      if (activeTag) {
        activeTag.classList.remove('active');
      }
      tag.classList.add('active');
      activeTag = tag;
      const filter = tag.getAttribute('data-filter');
      filterFiles(filter);
    });
  });

  sidebarItems.forEach(item => {
    item.addEventListener('click', () => {
      if (activeSidebarItem) {
        activeSidebarItem.classList.remove('active');
      }
      item.classList.add('active');
      activeSidebarItem = item;
      const category = item.getAttribute('data-category');
      if (category) {
        if (activeTag) {
          activeTag.classList.remove('active');
        }
        activeTag = Array.from(filterTags).find(t => t.getAttribute('data-filter') === category) || null;
        if (activeTag) {
          activeTag.classList.add('active');
        }
        filterFiles(category);
      }
    });
  });
}

function initPrivacyConsent() {
  const welcomeModal = document.getElementById('welcome-modal-overlay');
  const btnWelcomeAccept = document.getElementById('welcome-btn-accept');
  const btnWelcomeReject = document.getElementById('welcome-btn-reject');
  const btnWelcomeClose = document.getElementById('welcome-modal-close');
  const fbContainer = document.getElementById('fb-embed-container');

  const STORAGE_KEY = 'memex_cookie_consent_v1';

  function closeWelcomeModal() {
    if (welcomeModal) {
      welcomeModal.style.opacity = '0';
      welcomeModal.style.transition = 'opacity 0.25s ease-out';
      setTimeout(() => {
        welcomeModal.classList.add('hidden');
        welcomeModal.style.opacity = '';
        welcomeModal.style.transition = '';
      }, 250);
    }
  }

  function openWelcomeModal() {
    if (welcomeModal) {
      welcomeModal.classList.remove('hidden');
    }
  }

  function renderFacebookWidgetSecure() {
    if (!fbContainer) return;
    fbContainer.innerHTML = `
      <div class="fb-community-showcase">
        <div class="fb-community-header">
          <div class="fb-community-badge"><span class="pulse-muertos"></span> COMUNIDAD ACTIVA · +28,000 SEGUIDORES</div>
          <h4>Memexicanísimos en Facebook</h4>
          <p>Barra diaria desde Cancún (GMT-5): Farándula 12:30 · Tecnología 13:30 · Gaming 17:30 · Noticiero Estelar 20:00 hrs.</p>
        </div>
        <div class="fb-iframe-frame" id="fb-iframe-slot"></div>
        <div class="fb-community-schedule">
          <div class="fb-sched-pill"><span>🎭 12:30</span> Farándula</div>
          <div class="fb-sched-pill"><span>💻 13:30</span> Tecnología</div>
          <div class="fb-sched-pill"><span>🎮 17:30</span> Gaming</div>
          <div class="fb-sched-pill"><span>🇲🇽 20:00</span> Noticiero</div>
        </div>
        <div class="fb-community-actions">
          <a href="https://facebook.com/Memexicanisimos" target="_blank" rel="noopener noreferrer" class="btn btn-patrio-gold">
            <i class="fab fa-facebook-f"></i> Abrir Página en Facebook
          </a>
          <a href="https://facebook.com/Memexicanisimos/reels" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
            <i class="fas fa-film"></i> Ver Reels y Videos
          </a>
        </div>
      </div>
    `;

    const slot = fbContainer.querySelector('#fb-iframe-slot');
    if (!slot) return;

    const iframe = document.createElement('iframe');
    iframe.src = 'https://www.facebook.com/plugins/page.php?href=https%3A%2F%2Fwww.facebook.com%2FMemexicanisimos&tabs=timeline&width=500&height=340&small_header=false&adapt_container_width=true&hide_cover=false&show_facepile=true';
    iframe.width = '500';
    iframe.height = '340';
    iframe.title = 'Feed Oficial de Facebook de Memexicanisimos';
    iframe.style.border = 'none';
    iframe.style.overflow = 'hidden';
    iframe.style.borderRadius = '8px';
    iframe.style.maxWidth = '100%';
    iframe.setAttribute('scrolling', 'no');
    iframe.setAttribute('frameborder', '0');
    iframe.setAttribute('allowfullscreen', 'true');
    iframe.setAttribute('allow', 'autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share');
    iframe.setAttribute('loading', 'lazy');

    slot.appendChild(iframe);
  }

  function checkCookieConsent() {
    try {
      const consent = localStorage.getItem(STORAGE_KEY);
      if (consent === 'accepted') {
        renderFacebookWidgetSecure();
        if (welcomeModal) welcomeModal.classList.add('hidden');
      } else if (consent === 'rejected') {
        if (welcomeModal) welcomeModal.classList.add('hidden');
      } else {
        if (welcomeModal) {
          setTimeout(() => openWelcomeModal(), 500);
        }
      }
    } catch (e) {
      console.warn('[STORAGE] LocalStorage no disponible:', e);
    }
  }

  if (btnWelcomeAccept) {
    btnWelcomeAccept.addEventListener('click', () => {
      try {
        localStorage.setItem(STORAGE_KEY, 'accepted');
      } catch (e) {
        console.warn('[STORAGE] Error guardando preferencia:', e);
      }
      closeWelcomeModal();
      renderFacebookWidgetSecure();
    });
  }

  if (btnWelcomeReject) {
    btnWelcomeReject.addEventListener('click', () => {
      try {
        localStorage.setItem(STORAGE_KEY, 'rejected');
      } catch (e) {
        console.warn('[STORAGE] Error guardando preferencia:', e);
      }
      closeWelcomeModal();
    });
  }

  if (btnWelcomeClose) {
    btnWelcomeClose.addEventListener('click', () => {
      closeWelcomeModal();
    });
  }

  if (welcomeModal) {
    welcomeModal.addEventListener('click', (e) => {
      if (e.target === welcomeModal) {
        closeWelcomeModal();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && welcomeModal && !welcomeModal.classList.contains('hidden')) {
      closeWelcomeModal();
    }
  });

  checkCookieConsent();
}

/**
 * Automatización de las 4 tarjetas canónicas de noticias en el Frontpage.
 * Carga dinámicamente las notas más recientes desde publicaciones.json
 * enlazando directamente hacia /blog para no sobrecargar la portada.
 */
function initFrontpageNewsAutomation() {
  const cardFarandula = document.getElementById('frontpage-card-farandula');
  const cardTecnologia = document.getElementById('frontpage-card-tecnologia');
  const cardGaming = document.getElementById('frontpage-card-gaming');
  const cardNoticias = document.getElementById('frontpage-card-noticias');

  if (!cardFarandula && !cardTecnologia && !cardGaming && !cardNoticias) return;

  const dialog = document.getElementById('frontpage-narration-dialog');
  const dialogTag = document.getElementById('narration-dialog-tag');
  const dialogDate = document.getElementById('narration-dialog-date');
  const dialogTitle = document.getElementById('narration-dialog-title');
  const dialogBody = document.getElementById('narration-dialog-body');
  const dialogBlogLink = document.getElementById('narration-dialog-blog-link');

  // Fallback progresivo de light-dismiss para navegadores sin closedBy nativo
  if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && isOutside(e)) dialog.close(); });
  }

  const openNarrationModal = (cardEl) => {
    if (!dialog || !cardEl) return;
    const tagEl = cardEl.querySelector('.news-card-tag');
    const titleEl = cardEl.querySelector('.news-card-title');
    const descEl = cardEl.querySelector('.news-card-desc');
    const dateEl = cardEl.querySelector('.frontpage-card-date');
    const blogLinkEl = cardEl.querySelector('.news-card-blog-link');

    const fullText = (cardEl.dataset.fullNarration || (descEl ? descEl.textContent : '') || '').replace(/\s+/g, ' ').trim();
    if (dialogTag) dialogTag.textContent = tagEl ? tagEl.textContent.trim() : 'NARRACIÓN DEL VIDEO';
    if (dialogDate) dialogDate.textContent = dateEl ? dateEl.textContent.trim() : '';
    if (dialogTitle) dialogTitle.textContent = titleEl ? titleEl.textContent.trim() : '';
    if (dialogBody) {
      dialogBody.textContent = '';
      const p = document.createElement('p');
      p.textContent = fullText;
      dialogBody.appendChild(p);
    }
    if (dialogBlogLink && blogLinkEl) {
      dialogBlogLink.href = blogLinkEl.getAttribute('href') || 'blog/index.html';
    }
    dialog.showModal();
    dialog.scrollTop = 0;
    if (dialogBody) dialogBody.scrollTop = 0;
  };

  // Inicializar texto completo desde el HTML estático (respaldo si notas.json aún no trae narracion_video)
  [cardFarandula, cardTecnologia, cardGaming, cardNoticias].forEach((cardEl) => {
    if (!cardEl) return;
    const descEl = cardEl.querySelector('.news-card-desc');
    if (descEl && !cardEl.dataset.fullNarration) {
      const staticText = descEl.textContent.replace(/\s+/g, ' ').trim();
      cardEl.dataset.fullNarration = staticText;
      if (staticText.length > 300) {
        descEl.textContent = staticText.slice(0, 297) + '...';
      }
    }
    const openBtn = cardEl.querySelector('.news-card-btn-narracion');
    if (openBtn) {
      openBtn.addEventListener('click', () => openNarrationModal(cardEl));
    }
    const titleEl = cardEl.querySelector('.news-card-title');
    if (titleEl) {
      titleEl.style.cursor = 'pointer';
      titleEl.addEventListener('click', () => openNarrationModal(cardEl));
    }
  });

  const updateDOMWithPosts = (posts) => {
    if (!Array.isArray(posts) || posts.length === 0) return;

    const norm = str => (str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const findLatest = filterFn => posts.find(p => p.titulo && filterFn(norm(p.categoria)));

    const latestFarandula = findLatest(cat => cat.includes('farandula'));
    const latestTecnologia = findLatest(cat => cat.includes('tecnolog'));
    const latestGaming = findLatest(cat => cat.includes('gaming'));
    const latestNoticias = findLatest(cat => cat.includes('noticia') || cat.includes('resumen'));

    const updateCard = (cardEl, post, catSlug) => {
      if (!cardEl || !post) return;
      const blogLinkEl = cardEl.querySelector('.news-card-blog-link') || cardEl.querySelector('.news-card-inner-link');
      const imgEl = cardEl.querySelector('.frontpage-card-img');
      const titleEl = cardEl.querySelector('.news-card-title');
      const descEl = cardEl.querySelector('.news-card-desc');
      const dateEl = cardEl.querySelector('.frontpage-card-date');

      if (blogLinkEl) {
        blogLinkEl.href = `blog/index.html?id=${post.id}&cat=${catSlug}`;
      }
      if (imgEl && post.imagen_plantilla) {
        imgEl.src = post.imagen_plantilla;
      }
      if (titleEl && post.titulo) {
        titleEl.textContent = post.titulo;
      }
      if (descEl) {
        // Prioridad: narración real del video -> narración corta -> respaldo estático "Te lo resumo" -> descripción
        const existingStatic = (cardEl.dataset.fullNarration || '').trim();
        const rawNarration = post.narracion_video
          || post.narracion_corta
          || (existingStatic.startsWith('Te lo resumo') ? existingStatic : '')
          || post.descripcion
          || post.narracion
          || '';
        const cleanNarration = rawNarration.replace(/\s+/g, ' ').trim();
        cardEl.dataset.fullNarration = cleanNarration;
        descEl.textContent = cleanNarration.length > 300 ? cleanNarration.slice(0, 297) + '...' : cleanNarration;
      }
      if (dateEl && post.fecha) {
        const parts = post.fecha.split('-');
        if (parts.length === 3) {
          const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
          const mesIdx = parseInt(parts[1], 10) - 1;
          dateEl.innerHTML = `<i class="far fa-calendar-alt"></i> ${parts[2]} ${meses[mesIdx] || 'Oct'} ${parts[0]}`;
        }
      }
    };

    updateCard(cardFarandula, latestFarandula, 'farandula');
    updateCard(cardTecnologia, latestTecnologia, 'tecnologia');
    updateCard(cardGaming, latestGaming, 'gaming');
    updateCard(cardNoticias, latestNoticias, 'noticias');
  };

  const candidatePosts = (window.MEMEX_NOTAS && Array.isArray(window.MEMEX_NOTAS) && window.MEMEX_NOTAS.length > 0)
    ? window.MEMEX_NOTAS
    : ((window.MEMEX_PUBLICACIONES && Array.isArray(window.MEMEX_PUBLICACIONES)) ? window.MEMEX_PUBLICACIONES : null);

  if (candidatePosts) {
    updateDOMWithPosts(candidatePosts);
  } else {
    fetch('blog/data/notas.json')
      .then(res => {
        if (!res.ok) return fetch('assets/data/publicaciones.json').then(r => r.json());
        return res.json();
      })
      .then(posts => updateDOMWithPosts(posts))
      .catch(err => {
        console.info('[FRONTPAGE] Usando plantilla canónica de respaldo:', err.message);
      });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initTabsNavigation();
  initClipboardFSM();
  initShortcutSearchFSM();
  initFileExplorerFSM();
  initPrivacyConsent();
  initFrontpageNewsAutomation();
});
