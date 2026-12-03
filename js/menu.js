// Menu mobile
document.addEventListener("click", (event) => {
    const menuButton = event.target.closest(".nav-toggle");

    if (!menuButton) return;

    const mainNav = menuButton.closest(".main-nav");
    const menuLinks = mainNav?.querySelector(".nav-links");

    if (!menuLinks) {
        console.error("Liste .nav-links introuvable");
        return;
    }

    const isOpen = menuLinks.classList.toggle("is-open");

    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute(
        "aria-label",
        isOpen ? "Fermer le menu" : "Ouvrir le menu"
    );
    menuButton.textContent = isOpen ? "⨉" : "☰";
});