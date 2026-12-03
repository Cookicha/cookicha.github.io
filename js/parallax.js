
/* =========================================================
   PARALLAX TEST — version sans redimensionnement des SVG
   ========================================================= */

(() => {

  const CONFIG = {
    networkSpeed: 0.2,
    trianglesSpeed: 0.4
  };

  const stage = document.querySelector(".network-stage");

  if (!stage) {
    console.warn("Parallax: .network-stage not found.");
    return;
  }

  let ticking = false;

  function updateParallax() {

    // On recherche les SVG à chaque mise à jour :
    // cela fonctionne même s'ils sont créés après ce script.
    const network = stage.querySelector(".network-background");
    const triangles = stage.querySelector(".triangle-column-svg");

    const progress = Math.max(
      0,
      Math.min(
        stage.offsetHeight,
        -stage.getBoundingClientRect().top
      )
    );

    if (network) {
      network.style.transform =
        `translate3d(0, ${progress * CONFIG.networkSpeed}px, 0)`;
    }

    if (triangles) {
      triangles.style.transform =
        `translate3d(0, ${progress * CONFIG.trianglesSpeed}px, 0)`;
    }

    ticking = false;
  }

  function requestUpdate() {
    if (!ticking) {
      requestAnimationFrame(updateParallax);
      ticking = true;
    }
  }

  window.addEventListener("scroll", requestUpdate, {
    passive: true
  });

  window.addEventListener("resize", requestUpdate);

  updateParallax();

})();
