import { useEffect } from 'react';
import { useUIStore } from '../stores/useUIStore';
import { syncDocumentLanguage, translateUiPhrase, type AppLanguage } from '../lib/i18n';
import { loadExtraPhrases } from '../lib/i18n/phrases';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'SVG', 'NOSCRIPT']);
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label', 'alt'] as const;

/** True when `current` is `source` as written, or one of its translations. */
function isRenderingOf(current: string, source: string, freeCaptures = false): boolean {
  return (
    current === source ||
    current === translateUiPhrase(source, 'ar', freeCaptures) ||
    current === translateUiPhrase(source, 'ar-EG', freeCaptures)
  );
}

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

  let source = originalTextNodes.get(node);
  // React wrote something new into this node: the remembered original no longer applies.
  if (source !== undefined && !isRenderingOf(current, source)) {
    originalTextNodes.delete(node);
    source = undefined;
  }

  if (lang === 'en') {
    if (source !== undefined && current !== source) node.nodeValue = source;
    return;
  }

  if (source === undefined) {
    // Only record if this looks like an English UI phrase we know how to translate.
    if (!translateUiPhrase(current, lang)) return;
    originalTextNodes.set(node, current);
    source = current;
  }

  const next = translateUiPhrase(source, lang);
  if (next && node.nodeValue !== next) {
    node.nodeValue = next;
  }
}

function processElementAttrs(el: Element, lang: AppLanguage): void {
  // A textarea's content is the user's, but its placeholder is ours.
  const guarded = el.tagName === 'TEXTAREA' && !el.hasAttribute('data-no-translate') ? el.parentElement : el;
  if (shouldSkipElement(guarded)) return;
  for (const attr of TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr);
    if (!val) continue;

    let map = originalAttrs.get(el);
    let source = map?.get(attr);
    if (source !== undefined && !isRenderingOf(val, source, true)) {
      map?.delete(attr);
      source = undefined;
    }
    if (lang === 'en') {
      if (source !== undefined && val !== source) el.setAttribute(attr, source);
      continue;
    }

    if (source === undefined) {
      // Labels are app wording around a name, so a template may carry the name through.
      if (!translateUiPhrase(val, lang, true)) continue;
      if (!map) {
        map = new Map();
        originalAttrs.set(el, map);
      }
      map.set(attr, val);
      source = val;
    }

    const next = translateUiPhrase(source, lang, true);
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
  processElementAttrs(el, lang);
  if (shouldSkipElement(el)) return;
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
          attributeFilter: [...TRANSLATABLE_ATTRS],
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
    let live = true;
    if (language !== 'en') {
      void loadExtraPhrases().then(() => {
        if (live) schedule();
      });
    }

    return () => {
      live = false;
      observer?.disconnect();
    };
  }, [language]);

  return null;
}
