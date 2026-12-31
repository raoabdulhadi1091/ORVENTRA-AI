import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

let registered = false;

export function ensureGsapRegistered() {
  if (typeof window === 'undefined') return false;
  if (!registered) {
    gsap.registerPlugin(ScrollTrigger);
    registered = true;
  }
  return true;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Shared agency-grade easing curves for ORVENTRA motion choreography.
 */
export const OV_GSAP_EASE = 'power3.out';
export const OV_GSAP_EXPO = 'expo.out';

/**
 * Scoped GSAP ScrollTrigger choreographer for editorial sections,
 * staggered card groups, image clip-path curtains, SVG architectural line draws,
 * and subtle scrubbed parallax layers.
 * Automatically cleans up on unmount and honors prefers-reduced-motion.
 */
export function useOrventraScrollChoreography(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !ensureGsapRegistered()) return;
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      // 1. Editorial baseline reveals on headings & copy blocks
      gsap.utils.toArray<HTMLElement>('[data-gsap-reveal]').forEach((el) => {
        const delay = Number(el.dataset.gsapDelay || 0);
        gsap.fromTo(
          el,
          { y: 28, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.82,
            delay,
            ease: OV_GSAP_EXPO,
            clearProps: 'transform',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          }
        );
      });

      // 2. Staggered grid / card entrances
      gsap.utils.toArray<HTMLElement>('[data-gsap-stagger]').forEach((group) => {
        const items = group.querySelectorAll<HTMLElement>('[data-gsap-item]');
        if (!items.length) return;
        gsap.fromTo(
          items,
          { y: 24, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            stagger: { amount: 0.34, from: 'start' },
            ease: OV_GSAP_EASE,
            clearProps: 'transform',
            scrollTrigger: {
              trigger: group,
              start: 'top 86%',
              once: true,
            },
          }
        );
      });

      // 3. Sophisticated clip-path curtain reveal + inner image scale settle
      gsap.utils.toArray<HTMLElement>('[data-gsap-curtain]').forEach((frame) => {
        const media = frame.querySelector<HTMLElement>('img, [data-gsap-media]');
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: frame,
            start: 'top 86%',
            once: true,
          },
        });
        tl.fromTo(
          frame,
          { clipPath: 'inset(3% 0% 0% 0% round 20px)', opacity: 0.9, y: 12 },
          {
            clipPath: 'inset(0% 0% 0% 0% round 20px)',
            opacity: 1,
            y: 0,
            duration: 0.72,
            ease: OV_GSAP_EXPO,
            clearProps: 'clipPath,transform',
          }
        );
        if (media) {
          tl.fromTo(
            media,
            { scale: 1.04 },
            { scale: 1, duration: 0.95, ease: OV_GSAP_EXPO, clearProps: 'transform' },
            0
          );
        }
      });

      // 4. Subtle architectural hairline horizontal sweeps
      gsap.utils.toArray<HTMLElement>('[data-gsap-line]').forEach((line) => {
        gsap.fromTo(
          line,
          { scaleX: 0, opacity: 0.2 },
          {
            scaleX: 1,
            opacity: 1,
            transformOrigin: 'left center',
            duration: 1.05,
            ease: OV_GSAP_EXPO,
            scrollTrigger: {
              trigger: line,
              start: 'top 90%',
              once: true,
            },
          }
        );
      });

      // 5. Gentle scrubbed depth parallax on background visuals
      gsap.utils.toArray<HTMLElement>('[data-gsap-parallax]').forEach((el) => {
        const distance = Number(el.dataset.gsapParallax || 36);
        gsap.fromTo(
          el,
          { y: -distance * 0.45 },
          {
            y: distance * 0.55,
            ease: 'none',
            scrollTrigger: {
              trigger: el.parentElement || el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.65,
            },
          }
        );
      });

      // 6. Architectural SVG path drawing (stroke-dashoffset scrub)
      gsap.utils.toArray<SVGGeometryElement>('[data-gsap-draw]').forEach((shape) => {
        if (typeof shape.getTotalLength !== 'function') return;
        const len = shape.getTotalLength();
        gsap.set(shape, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(shape, {
          strokeDashoffset: 0,
          duration: 1.25,
          ease: OV_GSAP_EXPO,
          scrollTrigger: {
            trigger: shape.closest('section') || shape,
            start: 'top 76%',
            once: true,
          },
        });
      });

      // 7. Pinned horizontal progress indicator rail (if present)
      const storyTrack = root.querySelector<HTMLElement>('[data-gsap-story-track]');
      const storyFill = root.querySelector<HTMLElement>('[data-gsap-story-fill]');
      if (storyTrack && storyFill) {
        gsap.fromTo(
          storyFill,
          { scaleX: 0.05 },
          {
            scaleX: 1,
            transformOrigin: 'left center',
            ease: 'none',
            scrollTrigger: {
              trigger: storyTrack,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.25,
            },
          }
        );
      }
    }, root);

    // Refresh after layout settles (fonts/images)
    const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 240);

    return () => {
      window.clearTimeout(refreshTimer);
      ctx.revert();
    };
  }, [rootRef]);
}
