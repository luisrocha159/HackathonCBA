const slides = [...document.querySelectorAll(".slide")];
let current = 0;
const show = (index) => {
  current = Math.max(0, Math.min(slides.length - 1, index));
  slides[current].scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
  document.querySelector("#slide-counter").textContent =
    `${current + 1} / ${slides.length}`;
};
document
  .querySelector("#next-slide")
  .addEventListener("click", () => show(current + 1));
document
  .querySelector("#previous-slide")
  .addEventListener("click", () => show(current - 1));
document.querySelector("#print-deck").addEventListener("click", () => print());
document.addEventListener("keydown", (e) => {
  if (["ArrowRight", "ArrowDown", "PageDown"].includes(e.key)) {
    e.preventDefault();
    show(current + 1);
  } else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) {
    e.preventDefault();
    show(current - 1);
  } else if (e.key.toLowerCase() === "p") print();
});
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries)
      if (entry.isIntersecting) {
        current = slides.indexOf(entry.target);
        document.querySelector("#slide-counter").textContent =
          `${current + 1} / ${slides.length}`;
      }
  },
  { threshold: 0.55 },
);
slides.forEach((s) => observer.observe(s));
