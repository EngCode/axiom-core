/**======> Reference By Comment <======
 * ===> 01 - One-time Feature Reveals
 */

if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('feature-entered')
      observer.unobserve(entry.target)
    }
  }, { threshold: .18 })

  document.querySelectorAll('[data-reveal]').forEach((card) => observer.observe(card))
}
