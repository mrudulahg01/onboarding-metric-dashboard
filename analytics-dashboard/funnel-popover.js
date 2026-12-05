(() => {
  const viewportInset = 12;
  const stageGap = 8;
  const exitDelay = 180;
  let active;
  let dismissTimer;
  let positionFrame;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(value, max));
  }

  function positionCard() {
    const { trigger, card } = active;
    const stage = trigger.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = card;
    const { clientWidth, clientHeight } = document.documentElement;
    const freeRight = clientWidth - viewportInset - stage.right;
    const freeLeft = stage.left - viewportInset;
    let left;
    let top;

    if (Math.max(freeRight, freeLeft) >= width + stageGap) {
      left = freeRight >= width + stageGap ? stage.right + stageGap : stage.left - width - stageGap;
      top = stage.top + (stage.height - height) / 2;
    } else {
      left = stage.left + (stage.width - width) / 2;
      const freeBelow = clientHeight - viewportInset - stage.bottom;
      const freeAbove = stage.top - viewportInset;
      top = freeBelow >= height + stageGap || freeBelow >= freeAbove
        ? stage.bottom + stageGap
        : stage.top - height - stageGap;
    }

    card.style.left = `${clamp(left, viewportInset, clientWidth - width - viewportInset)}px`;
    card.style.top = `${clamp(top, viewportInset, clientHeight - height - viewportInset)}px`;
  }

  function dismiss() {
    clearTimeout(dismissTimer);
    if (!active) return;
    active.card.hidden = true;
    active.trigger.setAttribute('aria-expanded', 'false');
    active = undefined;
  }

  function reveal(stage) {
    clearTimeout(dismissTimer);
    if (active === stage) return;
    dismiss();
    active = stage;
    stage.pinned = false;
    stage.card.hidden = false;
    stage.trigger.setAttribute('aria-expanded', 'true');
    positionCard();
  }

  function dismissAfterExit(stage) {
    if (active !== stage || stage.pinned) return;
    clearTimeout(dismissTimer);
    dismissTimer = setTimeout(() => {
      if (active !== stage || stage.pinned) return;
      if (stage.row.matches(':hover') || stage.trigger.matches(':focus-visible')) return;
      dismiss();
    }, exitDelay);
  }

  function syncPosition() {
    if (!active || positionFrame) return;
    positionFrame = requestAnimationFrame(() => {
      positionFrame = undefined;
      if (!active) return;
      const stage = active.trigger.getBoundingClientRect();
      if (stage.bottom <= 0 || stage.top >= document.documentElement.clientHeight) {
        dismiss();
        return;
      }
      positionCard();
    });
  }

  for (const row of document.querySelectorAll('.funnel-item')) {
    const trigger = row.querySelector('.stage-trigger');
    const card = document.getElementById(trigger?.getAttribute('aria-controls'));
    if (!trigger || !card) continue;

    const stage = { row, trigger, card, pinned: false };
    trigger.setAttribute('aria-expanded', 'false');
    const descriptions = new Set((trigger.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
    descriptions.add(card.id);
    trigger.setAttribute('aria-describedby', [...descriptions].join(' '));

    row.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') reveal(stage);
    });
    row.addEventListener('pointerleave', () => dismissAfterExit(stage));
    card.addEventListener('pointerenter', () => clearTimeout(dismissTimer));
    card.addEventListener('pointerleave', () => dismissAfterExit(stage));

    trigger.addEventListener('focus', () => reveal(stage));
    trigger.addEventListener('blur', event => {
      if (active !== stage) return;
      if (event.relatedTarget || !stage.row.matches(':hover')) dismiss();
    });
    trigger.addEventListener('click', () => {
      if (active === stage && stage.pinned) {
        dismiss();
        return;
      }
      reveal(stage);
      stage.pinned = true;
    });
  }

  document.addEventListener('pointerdown', event => {
    if (active && !active.row.contains(event.target)) dismiss();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !active) return;
    event.preventDefault();
    dismiss();
  });
  window.addEventListener('resize', syncPosition);
  window.addEventListener('scroll', syncPosition, { capture: true, passive: true });
})();
