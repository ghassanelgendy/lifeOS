import { useEffect } from 'react';
import { useUIStore } from '../stores/useUIStore';
import { syncDocumentLanguage, translateUiPhrase, type AppLanguage } from '../lib/i18n';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'SVG', 'NOSCRIPT']);
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const;

const originalTextNodes = new WeakMap<Text, string>();
const originalAttrs = new WeakMap<Element, Map<string, string>>();

function shouldSkipElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (cur.hasAttribute('data-no-translate') || cur.classList.contains('font-arabic-quran')) return true;
    cur = cur.parentElement;
  }
  return false;
}

function processTextNode(node: Text, lang: AppLanguage): void {
  if (shouldSkipElement(node.parentElement)) return;
  const current = node.nodeValue ?? '';
  if (!current.trim()) return;

  if (lang === 'en') {
    const orig = originalTextNodes.get(node);
    if (orig !== undefined && current !== orig) {
      node.nodeValue = orig;
    }
    return;
  }

  let source = originalTextNodes.get(node);
  if (source === undefined) {
    // Only record if this looks like an English UI phrase we know how to translate.
    const candidate = translateUiPhrase(current, lang);
    if (!candidate) return;
    originalTextNodes.set(node, current);
    source = current;
  } else {
    // If React replaced the text node value with a brand-new English string, update source.
    const maybeNew = translateUiPhrase(current, lang);
    if (maybeNew && current !== translateUiPhrase(source, 'ar') && current !== translateUiPhrase(source, 'ar-EG')) {
      originalTextNodes.set(node, current);
      source = current;
    }
  }

  const next = translateUiPhrase(source, lang);
  if (next && node.nodeValue !== next) {
    node.nodeValue = next;
  }
}

function processElementAttrs(el: Element, lang: AppLanguage): void {
  if (shouldSkipElement(el)) return;
  for (const attr of TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr);
    if (!val) continue;

    let map = originalAttrs.get(el);
    if (lang === 'en') {
      const orig = map?.get(attr);
      if (orig !== undefined && val !== orig) {
        el.setAttribute(attr, orig);
      }
      continue;
    }

    let source = map?.get(attr);
    if (source === undefined) {
      const candidate = translateUiPhrase(val, lang);
      if (!candidate) continue;
      if (!map) {
        map = new Map();
        originalAttrs.set(el, map);
      }
      map.set(attr, val);
      source = val;
    }

    const next = translateUiPhrase(source, lang);
    if (next && val !== next) {
      el.setAttribute(attr, next);
    }
  }
}

function walkTree(root: Node, lang: AppLanguage): void {
  if (root.nodeType === Node.TEXT_NODE) {
    processTextNode(root as Text, lang);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (shouldSkipElement(el)) return;
  processElementAttrs(el, lang);
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      processTextNode(node as Text, lang);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      processElementAttrs(node as Element, lang);
    }
    node = walker.nextNode();
  }
}

/**
 * Mounts once at app root: synchronises `<html lang dir>` with `useUIStore.language` and applies
 * exact-match UI translations (`ar` MSA / `ar-EG` Egyptian Arabic) across dynamically rendered
 * leaves without touching user data, code blocks, or Quranic text.
 */
export function I18nSync() {
  const language = useUIStore((s) => s.language);

  useEffect(() => {
    syncDocumentLanguage(language);
    if (typeof document === 'undefined' || !document.body) return;

    let scheduled = false;
    let observer: MutationObserver | null = null;

    const runPass = () => {
      scheduled = false;
      observer?.disconnect();
      walkTree(document.body, language);
      if (language !== 'en') {
        observer?.observe(document.body, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ['placeholder', 'title', 'aria-label'],
        });
      }
    };

    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(runPass);
    };

    observer = new MutationObserver(() => {
      schedule();
    });

    runPass();

    return () => {
      observer?.disconnect();
    };
  }, [language]);

  return null;
}
