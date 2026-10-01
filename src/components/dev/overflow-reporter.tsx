"use client";

import { useEffect } from "react";

/**
 * DEVELOPMENT ONLY - mounted by the root layout when NODE_ENV === "development".
 *
 * Finds elements that stick out past the right (or left) edge of the screen - 
 * the cause of sideways scrolling on phones - logs them to the console with
 * their classes, and outlines them in red. Re-checks on resize and when the
 * page changes. Only the outermost offender of each branch is reported.
 */
export function OverflowReporter() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let marked: HTMLElement[] = [];

    const scrollsSideways = (el: Element | null): boolean => {
      for (let a = el?.parentElement; a && a !== document.body; a = a.parentElement) {
        const x = getComputedStyle(a).overflowX;
        if (x === "auto" || x === "scroll") return true;
      }
      return false;
    };

    const check = () => {
      for (const el of marked) el.style.outline = "";
      marked = [];
      const vw = document.documentElement.clientWidth;
      const found: HTMLElement[] = [];
      for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.right <= vw + 1 && r.left >= -1) continue;
        if (found.some((f) => f.contains(el))) continue; // report the outermost only
        found.push(el);
      }
      if (!found.length) return;
      console.groupCollapsed(`%c[overflow] ${found.length} element(s) wider than the screen (${vw}px)`, "color:#dc2626;font-weight:bold");
      for (const el of found.slice(0, 15)) {
        const r = el.getBoundingClientRect();
        const where = scrollsSideways(el) ? " (inside a sideways-scrolling area)" : "";
        console.log(`${el.tagName.toLowerCase()} right=${Math.round(r.right)} left=${Math.round(r.left)}${where}\n  class="${el.className.toString().slice(0, 200)}"`, el);
        el.style.outline = "2px dashed #dc2626";
        marked.push(el);
      }
      console.groupEnd();
    };

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(check, 600);
    };
    schedule();
    window.addEventListener("resize", schedule);
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", schedule);
      mo.disconnect();
      for (const el of marked) el.style.outline = "";
    };
  }, []);
  return null;
}
