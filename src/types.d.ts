declare module 'talisman/phonetics/french/phonetic.js' {
  // CommonJS module: Node and the bundler expose it differently.
  const phonetic: ((word: string) => string) & { default: (word: string) => string };
  export default phonetic;
}

/** App version from package.json. */
declare const __VERSION__: string;
