import js from "@eslint/js";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";
import obsidianmd from "eslint-plugin-obsidianmd";

export default tseslint.config(
  { ignores: ["main.js", "coverage/**", "node_modules/**", "**/*.mjs", "*.config.mts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    files: ["src/**/*.ts", "tests/**/*.ts"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      eqeqeq: ["error", "smart"],
    },
  },
  // What Obsidian's plugin review checks (type-aware).
  ...obsidianmd.configs.recommended,
  {
    files: ["**/*.ts"],
    languageOptions: {
      parserOptions: { project: "./tsconfig.json", tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    rules: {
      // Product names here are not sentences: FineNotes, Viwoods, APK.
      "obsidianmd/ui/sentence-case": "off",
    },
  },
  {
    // Tests run in Node, where there are no popout windows, and pass methods of fakes around.
    files: ["tests/**/*.ts"],
    rules: {
      "obsidianmd/prefer-window-timers": "off",
      "@typescript-eslint/unbound-method": "off",
    },
  },
);
