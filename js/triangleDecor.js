
/* =========================================================
   TRIANGLE COLUMN
   A vertical column of overlapping white triangles
   ========================================================= */

(() => {
  const CONFIG = {

    /* NUMBER OF TRIANGLES */
    count: 36,

    /* TRIANGLE SIZE — in pixels */
    minSize: 40,
    maxSize: 160,

    /* ALLOWED ANGLES — in degrees */
    minAngle: 35,
    maxAngle: 85,

    /* HORIZONTAL POSITION */
    // 0 = left, 0.5 = center, 1 = right
    position: 0.78,

    // Random variation around the main position (fraction of page width)
    positionVariation: 0.035,

    /* COLUMN SHAPE */
    // Overall width of the column, in pixels
    columnWidth: 170,

    // Additional slow horizontal wandering, in pixels
    centerWander: 35,

    // Number of broad horizontal bends along the column
    wanderFrequency: 2,

    /* VERTICAL DISTRIBUTION */
    // 0 = triangles can touch the top and bottom edges
    verticalPadding: 20,

    // Random vertical displacement, in pixels
    verticalJitter: 35,

    /* ROTATION */
    rotate: true,

    /* APPEARANCE */
    fill: "#ffffff",
    stroke: "#d5dcd7",
    strokeWidth: 1.2,

    /* LAYERING */
    // Larger triangles are drawn last and appear in front
    zIndex: 2,

    /* RESPONSIVE */
    // Recalculate the drawing when the container changes size
    redrawOnResize: true
  };


  /* -------------------------------------------------------
     UTILITIES
     ------------------------------------------------------- */

  const random = (min, max) =>
    min + Math.random() * (max - min);

  const clamp = (value, min, max) =>
    Math.max(min, Math.min(max, value));


  /* -------------------------------------------------------
     GENERATE THREE VALID ANGLES
     Their sum is always 180 degrees.
     ------------------------------------------------------- */

  function generateAngles() {
    const min = CONFIG.minAngle;
    const max = CONFIG.maxAngle;

    for (let i = 0; i < 1000; i++) {
      const a = random(min, max);
      const b = random(min, max);
      const c = 180 - a - b;

      if (c >= min && c <= max) {
        return [a, b, c];
      }
    }

    // Fallback if the chosen angle limits are too restrictive
    return [60, 60, 60];
  }


  /* -------------------------------------------------------
     GENERATE A TRIANGLE
     Size corresponds to its largest bounding-box dimension.
     ------------------------------------------------------- */

  function generateTriangle(size) {
    const angles = generateAngles();
    const [a, b, c] = angles.map(v => v * Math.PI / 180);

    // Sides proportional to the sine of their opposite angles
    const sideAB = Math.sin(c);
    const sideAC = Math.sin(b);

    // Initial triangle, with A at the origin and AB horizontal
    let points = [
      { x: 0, y: 0 },
      { x: sideAB, y: 0 },
      {
        x: sideAC * Math.cos(a),
        y: sideAC * Math.sin(a)
      }
    ];

    // Random rotation
    const rotation = CONFIG.rotate
      ? random(0, Math.PI * 2)
      : 0;

    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);

    points = points.map(p => ({
      x: p.x * cos - p.y * sin,
      y: p.x * sin + p.y * cos
    }));

    // Find bounding box
    const minX = Math.min(...points.map(p => p.x));
    const maxX = Math.max(...points.map(p => p.x));
    const minY = Math.min(...points.map(p => p.y));
    const maxY = Math.max(...points.map(p => p.y));

    const boxWidth = maxX - minX;
    const boxHeight = maxY - minY;

    // Scale to the requested size
    const scale = size / Math.max(boxWidth, boxHeight);

    // Center the triangle around its own origin
    return points.map(p => ({
      x: (p.x - (minX + maxX) / 2) * scale,
      y: (p.y - (minY + maxY) / 2) * scale
    }));
  }


  /* -------------------------------------------------------
     DRAW THE COLUMN
     ------------------------------------------------------- */

  function drawTriangleColumn() {
    const stage = document.querySelector(".network-stage");

    if (!stage) {
      console.warn("Triangle column: .network-stage not found.");
      return;
    }

    const width = stage.clientWidth;
    const height = stage.clientHeight;

    if (!width || !height) return;

    // Remove previous version
    stage.querySelector(".triangle-column-svg")?.remove();

    // Create SVG
    const svg = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg"
    );

    svg.classList.add("triangle-column-svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");

    Object.assign(svg.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      zIndex: CONFIG.zIndex,
      pointerEvents: "none",
      overflow: "hidden"
    });


    /* -----------------------------------------------------
       GENERATE TRIANGLE DATA
       ----------------------------------------------------- */

    const triangles = [];

    const baseX = width * CONFIG.position;

    for (let i = 0; i < CONFIG.count; i++) {

      const size = random(
        CONFIG.minSize,
        CONFIG.maxSize
      );

      // Vertical position
      const y = random(
        CONFIG.verticalPadding,
        Math.max(
          CONFIG.verticalPadding,
          height - CONFIG.verticalPadding
        )
      );

      // Slow horizontal wandering along the column
      const wave =
        Math.sin(
          (y / height) *
          Math.PI *
          2 *
          CONFIG.wanderFrequency
        ) * CONFIG.centerWander;

      // Random position within the column
      const columnOffset = random(
        -CONFIG.columnWidth / 2,
        CONFIG.columnWidth / 2
      );

      // Additional variation around the main page position
      const positionOffset = random(
        -CONFIG.positionVariation,
        CONFIG.positionVariation
      ) * width;

      const x =
        baseX +
        wave +
        columnOffset +
        positionOffset;

      triangles.push({
        x,
        y,
        size,
        points: generateTriangle(size)
      });
    }


    /* -----------------------------------------------------
       SORT BY SIZE
       Small triangles first, large triangles last.
       ----------------------------------------------------- */

    triangles.sort((a, b) => a.size - b.size);


    /* -----------------------------------------------------
       DRAW TRIANGLES
       ----------------------------------------------------- */

    triangles.forEach(triangle => {

      const polygon = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "polygon"
      );

      const points = triangle.points
        .map(p => `${p.x + triangle.x},${p.y + triangle.y}`)
        .join(" ");

      polygon.setAttribute("points", points);
      polygon.setAttribute("fill", CONFIG.fill);
      polygon.setAttribute("stroke", CONFIG.stroke);
      polygon.setAttribute("stroke-width", CONFIG.strokeWidth);
      polygon.setAttribute("stroke-linejoin", "round");
      polygon.setAttribute("vector-effect", "non-scaling-stroke");

      svg.appendChild(polygon);
    });


    // Insert the SVG behind the section contents
    stage.prepend(svg);
  }


  /* -------------------------------------------------------
     INITIALIZATION AND RESIZE
     ------------------------------------------------------- */

  function init() {
    const stage = document.querySelector(".network-stage");

    if (!stage) return;

    drawTriangleColumn();

    if (CONFIG.redrawOnResize) {
      let resizeFrame;

      const observer = new ResizeObserver(() => {
        cancelAnimationFrame(resizeFrame);

        resizeFrame = requestAnimationFrame(() => {
          drawTriangleColumn();
        });
      });

      observer.observe(stage);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})();
