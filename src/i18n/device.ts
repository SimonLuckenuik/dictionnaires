/** Languages of the app that suit the device, in the order of its settings. */
export function deviceLanguages(tags: readonly string[] = navigator.languages): string[] {
  const langs = tags.map((tag) => {
    const [lang, ...rest] = tag.toLowerCase().split('-') as [string, ...string[]];
    if (lang === 'fa' && rest.includes('af')) return 'prs';
    return lang === 'cmn' ? 'zh' : lang;
  });
  return [...new Set(langs)];
}
