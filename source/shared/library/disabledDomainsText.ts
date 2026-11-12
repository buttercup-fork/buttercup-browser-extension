export type Translate = (key: string, options?: Record<string, unknown>) => string;

/**
 * Text (HTML) for the "remove disabled domain" dialog. The domain goes in as an i18next
 * interpolation value, so i18next escapes it (escapeValue defaults to true) and does not
 * expand placeholders or $t() nesting inside it; never splice it into the string yourself.
 */
export function deleteDomainDescriptionHTML(translate: Translate, domain: string): string {
    return translate("disabled-domains-page.delete-dialog.description", { domain });
}
