// ============================================================================
// FLAPPY RIMURU — UNIFIED ZERO-LATENCY INPUT LAYER
// Supports Space / ArrowUp / W, P / Escape (Pause), M (Mute), R (Restart), Mouse & Touch
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});

  FR.createInput = function createInput(canvasWrap, handlers) {
    let attached = false;

    const isJumpKey = code => code === 'Space' || code === 'ArrowUp' || code === 'KeyW';
    const isPauseKey = code => code === 'KeyP' || code === 'Escape';
    const isRestartKey = code => code === 'KeyR';
    const isMuteKey = code => code === 'KeyM';

    function onKeyDown(e) {
      if (e.repeat) return;

      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (isJumpKey(e.code)) {
        e.preventDefault();
        if (handlers.onJump) handlers.onJump();
        return;
      }

      if (isPauseKey(e.code)) {
        e.preventDefault();
        if (handlers.onPauseToggle) handlers.onPauseToggle();
        return;
      }

      if (isMuteKey(e.code)) {
        e.preventDefault();
        if (handlers.onMuteToggle) handlers.onMuteToggle();
        return;
      }

      if (isRestartKey(e.code)) {
        e.preventDefault();
        if (handlers.onRestart) handlers.onRestart();
      }
    }

    function onPointerDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target && e.target.closest('button, a, .fr-modal-card')) return;

      e.preventDefault();
      if (handlers.onJump) handlers.onJump();
    }

    function attach() {
      if (attached) return;
      attached = true;
      window.addEventListener('keydown', onKeyDown, { passive: false });
      canvasWrap.addEventListener('pointerdown', onPointerDown, { passive: false });
    }

    function detach() {
      if (!attached) return;
      attached = false;
      window.removeEventListener('keydown', onKeyDown);
      canvasWrap.removeEventListener('pointerdown', onPointerDown);
    }

    attach();
    return { attach, detach };
  };
})();
