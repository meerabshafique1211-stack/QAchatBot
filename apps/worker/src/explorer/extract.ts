import type { Page } from "playwright";

export interface RawElement {
  text: string;
  ariaLabel: string | null;
  name: string | null;
  href: string | null;
  title: string | null;
  selector: string;
}

export interface RawFormField {
  name: string | null;
  label: string | null;
  type: string;
  required: boolean;
}

export interface RawForm {
  selector: string;
  purposeGuess: string | null;
  fields: RawFormField[];
  submitLabel: string | null;
}

export type RawComponentType =
  | "modal"
  | "accordion"
  | "tab"
  | "dropdown"
  | "card"
  | "pagination"
  | "breadcrumb"
  | "filter"
  | "menu";

export interface RawComponent {
  type: RawComponentType;
  selector: string;
  label: string | null;
}

export interface PageSnapshot {
  title: string;
  links: RawElement[];
  buttons: RawElement[];
  forms: RawForm[];
  tables: { selector: string; headers: string[] }[];
  components: RawComponent[];
}

/**
 * Written as a plain-JS source string (not a TS function reference) so it can
 * be handed to page.evaluate() untouched. tsx/esbuild's dev-mode transform
 * injects a `__name()` helper call into nested function declarations, and
 * Playwright serializes evaluate() callbacks via `.toString()` to run them in
 * an isolated browser context where that helper doesn't exist — causing a
 * `ReferenceError: __name is not defined`. A string literal's contents are
 * never touched by that transform.
 */
const EXTRACTOR_SOURCE = `
(() => {
  function cssPath(el) {
    var path = [];
    var node = el;
    while (node && node.nodeType === Node.ELEMENT_NODE && path.length < 6) {
      var selector = node.nodeName.toLowerCase();
      if (node.id) {
        selector += "#" + node.id;
        path.unshift(selector);
        break;
      }
      var nth = 1;
      var sibling = node.previousElementSibling;
      while (sibling) {
        if (sibling.nodeName.toLowerCase() === node.nodeName.toLowerCase()) nth++;
        sibling = sibling.previousElementSibling;
      }
      selector += ":nth-of-type(" + nth + ")";
      path.unshift(selector);
      node = node.parentElement;
    }
    return path.join(" > ");
  }

  function textOf(el) {
    return (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 200);
  }

  var links = Array.from(document.querySelectorAll("a[href]"))
    .slice(0, 500)
    .map(function (a) {
      return {
        text: textOf(a),
        ariaLabel: a.getAttribute("aria-label"),
        name: a.getAttribute("name"),
        href: a.href,
        title: a.getAttribute("title"),
        selector: cssPath(a),
      };
    });

  var buttons = Array.from(
    document.querySelectorAll('button, [role="button"], input[type="submit"], input[type="button"]')
  )
    .slice(0, 300)
    .map(function (b) {
      return {
        text: textOf(b) || b.value || "",
        ariaLabel: b.getAttribute("aria-label"),
        name: b.getAttribute("name"),
        href: null,
        title: b.getAttribute("title"),
        selector: cssPath(b),
      };
    });

  var forms = Array.from(document.querySelectorAll("form"))
    .slice(0, 50)
    .map(function (form) {
      var fields = Array.from(form.querySelectorAll("input, select, textarea"))
        .filter(function (f) { return f.type !== "hidden"; })
        .slice(0, 40)
        .map(function (input) {
          var label = null;
          if (input.id) {
            var labelEl = document.querySelector('label[for="' + CSS.escape(input.id) + '"]');
            if (labelEl) label = textOf(labelEl);
          }
          if (!label) {
            var closestLabel = input.closest("label");
            if (closestLabel) label = textOf(closestLabel);
          }
          return {
            name: input.name || null,
            label: label || input.getAttribute("placeholder"),
            type: input.type || input.tagName.toLowerCase(),
            required: input.required || false,
          };
        });
      var submitEl = form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
      return {
        selector: cssPath(form),
        purposeGuess: form.getAttribute("aria-label") || form.getAttribute("name"),
        fields: fields,
        submitLabel: submitEl ? (textOf(submitEl) || submitEl.value || null) : null,
      };
    });

  var tables = Array.from(document.querySelectorAll("table"))
    .slice(0, 30)
    .map(function (table) {
      return {
        selector: cssPath(table),
        headers: Array.from(table.querySelectorAll("th")).slice(0, 20).map(textOf),
      };
    });

  var components = [];
  function pushAll(type, els, labelFn) {
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      components.push({
        type: type,
        selector: cssPath(el),
        label: labelFn ? labelFn(el) : textOf(el),
      });
    }
  }

  pushAll("tab", Array.from(document.querySelectorAll('[role="tab"]')).slice(0, 30));
  pushAll("accordion", Array.from(document.querySelectorAll("details, [aria-expanded]")).slice(0, 30));
  pushAll("modal", Array.from(document.querySelectorAll('[aria-haspopup="dialog"], .modal, [data-toggle="modal"]')).slice(0, 20));
  pushAll("dropdown", Array.from(document.querySelectorAll('[aria-haspopup="true"], [aria-haspopup="menu"], [aria-haspopup="listbox"], .dropdown-toggle')).slice(0, 30));
  pushAll("breadcrumb", Array.from(document.querySelectorAll('nav[aria-label="breadcrumb"], .breadcrumb, .breadcrumbs')).slice(0, 5));
  pushAll("pagination", Array.from(document.querySelectorAll('[aria-label="pagination"], .pagination')).slice(0, 5));
  pushAll("menu", Array.from(document.querySelectorAll('nav, [role="navigation"]')).slice(0, 20), function (el) {
    return el.getAttribute("aria-label") || textOf(el).slice(0, 80);
  });
  pushAll("filter", Array.from(document.querySelectorAll('[data-filter], select[name*="filter" i], select[id*="filter" i], input[name*="filter" i]')).slice(0, 20), function (el) {
    return textOf(el) || el.getAttribute("name");
  });
  pushAll("card", Array.from(document.querySelectorAll('.card, [class*="Card"]')).slice(0, 40), function (el) {
    return textOf(el).slice(0, 80);
  });

  return {
    title: document.title,
    links: links,
    buttons: buttons,
    forms: forms,
    tables: tables,
    components: components,
  };
})()
`;

export async function extractPageSnapshot(page: Page): Promise<PageSnapshot> {
  return page.evaluate(EXTRACTOR_SOURCE) as unknown as Promise<PageSnapshot>;
}
