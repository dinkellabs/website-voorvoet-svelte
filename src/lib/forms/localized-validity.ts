/**
 * Svelte attachment: override the browser's English HTML5 validation tooltips
 * ("Please fill out this field", "Please include an '@' in the email address")
 * with locale-aware messages compiled by Paraglide.
 *
 * The browser-native tooltip uses the user's *UI* locale, not the document's
 * `lang` attribute, so a Dutch visitor running an English Chrome sees the
 * popup in English unless we hand it our own string via `setCustomValidity`.
 *
 * Usage in a Svelte 5 component:
 *
 *   <input
 *     {@attach localizedValidity({
 *       valueMissing: m.validation_required(),
 *       typeMismatch: m.validation_email_invalid(),
 *     })}
 *   />
 *
 * Pass the strings already translated — the attachment stays i18n-library-agnostic.
 */

type ValidatableElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

export interface LocalizedValidityMessages {
  /** Shown when the field is `required` and empty. */
  valueMissing?: string;
  /** Shown when the input value doesn't match its `type` (e.g. type=email). */
  typeMismatch?: string;
  /** Shown when the input value doesn't match its `pattern=` attribute. */
  patternMismatch?: string;
}

export function localizedValidity(messages: LocalizedValidityMessages) {
  return (node: ValidatableElement) => {
    const applyValidity = () => {
      if (node.validity.valueMissing && messages.valueMissing) {
        node.setCustomValidity(messages.valueMissing);
      } else if (node.validity.typeMismatch && messages.typeMismatch) {
        node.setCustomValidity(messages.typeMismatch);
      } else if (node.validity.patternMismatch && messages.patternMismatch) {
        node.setCustomValidity(messages.patternMismatch);
      } else {
        node.setCustomValidity('');
      }
    };

    // Clear on input so the browser re-evaluates against the schema, then
    // re-apply on the next `invalid` event if the field is still bad.
    const onInput = () => node.setCustomValidity('');

    node.addEventListener('invalid', applyValidity);
    node.addEventListener('input', onInput);

    return () => {
      node.removeEventListener('invalid', applyValidity);
      node.removeEventListener('input', onInput);
    };
  };
}
