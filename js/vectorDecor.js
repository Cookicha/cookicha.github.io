/* =========================================================
   COLONNE GÉOMÉTRIQUE VERTICALE
   Maillage triangulaire étroit, irrégulier et sinueux.
   ========================================================= */
(function () {

  const stage = document.querySelector(".network-stage");
  if (!stage) return;

  const NS = "http://www.w3.org/2000/svg";

  // =======================================================
  // PARAMÈTRES À AJUSTER
  // =======================================================

  const CONFIG = {

    // POSITION HORIZONTALE DE LA COLONNE
    // 0 = bord gauche ; 0.5 = centre ; 1 = bord droit
    position: 0.76,

    // Décalage aléatoire horizontal de la colonne
    // en fraction de la largeur de la page
    positionVariation: 0,

    // LARGEUR DU MAILLAGE
    // Nombre moyen de colonnes de nœuds
    // (la largeur varie ensuite aléatoirement)
    columnsMin: 1,
    columnsMax: 3,

    // Distance verticale entre les rangées de nœuds
    // Plus la valeur est grande, plus les triangles sont hauts
    spacingY: 120,

    // Distance horizontale entre les nœuds
    // Plus la valeur est grande, plus les triangles sont larges
    spacingX: 120,

    // Irrégularité des positions
    // 0 = grille régulière ; 1 = très irrégulier
    irregularity: 0.5,

    // Variation de la largeur de la colonne
    // 0 = largeur constante
    // 1 = variations importantes
    widthVariation: 1,

    // Densité des connexions
    // 1 = toutes les connexions possibles
    // 0.5 = environ une connexion sur deux
    connectionDensity: 0.9,

    // RAMIFICATIONS
    // Nombre de petites branches latérales
    branches: 0 ,

    // Longueur maximale des branches, en pixels
    branchLength: 200,

    // APPARENCE DES LIGNES
    strokeWidth: 2,
    opacityMin: 0.2,
    opacityMax: 0.4,

    // CERCLES
    nodeProbability: 0.48,
    nodeRadiusMin: 4,
    nodeRadiusMax: 12,

    // Quelques cercles plus grands et vides
    largeNodeProbability: 0.1,
    largeNodeRadiusMin: 1,
    largeNodeRadiusMax: 120,

/*     // Couleurs
    color: "#3e7762",
    darkColor: "#dce6d9",
    accentColor: "#e2981f", */
    // Couleurs
    color: "rgba(62, 119, 98, 0.26)",
    darkColor: "rgba(220, 230, 217, 0.2)",
    accentColor: "rgba(226, 152, 31, 0.6)",

    // Proportion de nœuds en couleur ocre
    accentProbability: 0.07,

    // Si true, la colonne peut sortir légèrement
    // du cadre de la page
    allowOverflow: true
  };


  // =======================================================
  // OUTILS
  // =======================================================

  let seed = Math.floor(Math.random() * 2147483647);

  function random() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }

  function rand(min, max) {
    return min + random() * (max - min);
  }

  function element(tag, attributes = {}) {
    const el = document.createElementNS(NS, tag);

    Object.entries(attributes).forEach(([key, value]) => {
      el.setAttribute(key, value);
    });

    return el;
  }


  // =======================================================
  // GÉNÉRATION
  // =======================================================

  function generate() {

    const width = stage.clientWidth;
    const height = stage.scrollHeight;

    if (!width || !height) return;

    const svg = element("svg", {
      class: "network-background",
      viewBox: `0 0 ${width} ${height}`,
      preserveAspectRatio: "none",
      "aria-hidden": "true"
    });

    const edgesGroup = element("g");
    const nodesGroup = element("g");

    svg.appendChild(edgesGroup);
    svg.appendChild(nodesGroup);

    // Position générale
    const baseX =
      width * CONFIG.position
      + rand(-width * CONFIG.positionVariation,
             width * CONFIG.positionVariation);

    // Nombre de rangées
    const rowCount = Math.ceil(height / CONFIG.spacingY) + 2;

    const rows = [];

    // -----------------------------------------------------
    // 1. CRÉATION DE LA COLONNE
    // -----------------------------------------------------

    let centerX = baseX;

    for (let r = 0; r < rowCount; r++) {

      // La colonne dérive lentement vers la gauche ou la droite
      centerX += rand(
        -CONFIG.spacingX * 0.45,
        CONFIG.spacingX * 0.45
      );

      // Limiter les déplacements trop importants
      centerX += (baseX - centerX) * 0.08;

      // Nombre de nœuds sur cette rangée
      const count = Math.floor(
        rand(CONFIG.columnsMin, CONFIG.columnsMax + 1)
      );

      // Position verticale
      const y = r * CONFIG.spacingY
        + rand(-CONFIG.spacingY * 0.18,
               CONFIG.spacingY * 0.18);

      const row = [];

      for (let c = 0; c < count; c++) {

        // Les points sont répartis autour de l'axe central
        const relativePosition =
          count === 1
            ? 0
            : (c / (count - 1)) - 0.5;

        const x =
          centerX
          + relativePosition * CONFIG.spacingX * count
          + rand(
              -CONFIG.spacingX * CONFIG.irregularity,
               CONFIG.spacingX * CONFIG.irregularity
            );

        row.push({
          x,
          y,
          row: r,
          col: c
        });
      }

      rows.push(row);
    }


    // -----------------------------------------------------
    // 2. CONNEXIONS ENTRE LES RANGÉES
    // -----------------------------------------------------

    const edges = [];
    const edgeKeys = new Set();

    function addEdge(a, b) {

      if (!a || !b) return;

      const key = [
        `${a.row}-${a.col}`,
        `${b.row}-${b.col}`
      ].sort().join("|");

      if (edgeKeys.has(key)) return;

      edgeKeys.add(key);
      edges.push({ a, b });
    }

    for (let r = 0; r < rows.length - 1; r++) {

      const current = rows[r];
      const next = rows[r + 1];

      current.forEach(a => {

        // Connexions vers les nœuds de la rangée suivante
        next.forEach(b => {

          if (random() < CONFIG.connectionDensity) {
            addEdge(a, b);
          }

        });

        // Connexions ponctuelles dans la même rangée
        current.forEach(b => {

          if (b.col > a.col && random() < 0.35) {
            addEdge(a, b);
          }

        });

      });
    }


    // -----------------------------------------------------
    // 3. RAMIFICATIONS LATÉRALES
    // -----------------------------------------------------

    const branches = [];

    for (let i = 0; i < CONFIG.branches; i++) {

      const rowIndex = Math.floor(
        rand(0, rows.length - 1)
      );

      const row = rows[rowIndex];

      if (!row.length) continue;

      const origin = row[
        Math.floor(random() * row.length)
      ];

      const direction = random() > 0.5 ? 1 : -1;

      const length = rand(
        CONFIG.branchLength * 0.35,
        CONFIG.branchLength
      );

      const end = {
        x: origin.x + direction * length,
        y: origin.y + rand(-35, 35),
        row: origin.row,
        col: 100 + i
      };

      branches.push({ origin, end });
      addEdge(origin, end);
    }


    // -----------------------------------------------------
    // 4. DESSIN DES SEGMENTS
    // -----------------------------------------------------

    const contact = document.querySelector("#contact-section");

    const contactTop = contact
      ? contact.offsetTop
      : height;

    edges.forEach(({ a, b }) => {

      const middleY = (a.y + b.y) / 2;
      const isDark = middleY >= contactTop;

      const line = element("line", {
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        stroke: isDark
          ? CONFIG.darkColor
          : CONFIG.color,
        "stroke-width": CONFIG.strokeWidth,
        "stroke-linecap": "round",
        class: "network-edge"
      });

      line.style.opacity = rand(
        CONFIG.opacityMin,
        CONFIG.opacityMax
      ).toFixed(2);

      edgesGroup.appendChild(line);
    });


    // -----------------------------------------------------
    // 5. CERCLES AUX NŒUDS
    // -----------------------------------------------------

    rows.flat().forEach(point => {

      const isDark = point.y >= contactTop;

      if (random() < CONFIG.accentProbability) {

        const circle = element("circle", {
          cx: point.x,
          cy: point.y,
          r: rand(2.5, 4.5),
          fill: CONFIG.accentColor
        });

        nodesGroup.appendChild(circle);
        return;
      }

      if (random() < CONFIG.largeNodeProbability) {

        const circle = element("circle", {
          cx: point.x,
          cy: point.y,
          r: rand(
            CONFIG.largeNodeRadiusMin,
            CONFIG.largeNodeRadiusMax
          ),
          fill: "none",
          stroke: isDark
            ? CONFIG.darkColor
            : CONFIG.color,
          "stroke-width": 1.2
        });

        nodesGroup.appendChild(circle);
        return;
      }

      if (random() < CONFIG.nodeProbability) {

        const circle = element("circle", {
          cx: point.x,
          cy: point.y,
          r: rand(
            CONFIG.nodeRadiusMin,
            CONFIG.nodeRadiusMax
          ),
          fill: isDark
            ? CONFIG.darkColor
            : CONFIG.color
        });

        circle.style.opacity = rand(0.45, 0.85).toFixed(2);

        nodesGroup.appendChild(circle);
      }
    });


    // -----------------------------------------------------
    // 6. INSERTION DU SVG
    // -----------------------------------------------------

    const oldSvg = stage.querySelector(".network-background");

    if (oldSvg) oldSvg.remove();

    stage.prepend(svg);
  }


  // Lancement après chargement du DOM
  generate();

})();