import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PasswordInput, PasswordVisibilityToggle } from "@/components/account/ui";
import { translate } from "@/src/i18n/translate";

const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const AUTH_PAGES = [
  "app/auth/sign-in/sign-in-client.tsx",
  "app/auth/sign-up/sign-up-client.tsx",
  "app/auth/reset-password/reset-password-client.tsx",
];

test("a password field starts hidden and carries its own show button", () => {
  const html = renderToStaticMarkup(
    createElement(PasswordInput, { label: "Password", id: "pw", autoComplete: "current-password", value: "", onChange: () => {} }),
  );
  assert.match(html, /<input[^>]*id="pw"[^>]*type="password"/, "the password is hidden until asked for");
  const button = html.match(/<button[^>]*>/)?.[0] ?? "";
  assert.match(button, /type="button"/, "the toggle must never submit the form");
  assert.match(button, /aria-label="Show password"/);
  assert.match(button, /aria-pressed="false"/);
  assert.match(button, /aria-controls="pw"/, "the toggle names the field it shows");
  assert.match(button, /class="ui-field__toggle"/);
});

test("when the password is shown, the button offers to hide it and reads as pressed", () => {
  const html = renderToStaticMarkup(createElement(PasswordVisibilityToggle, { visible: true, onToggle: () => {}, controls: "pw" }));
  assert.match(html, /aria-label="Hide password"/);
  assert.match(html, /aria-pressed="true"/);
});

test("the show and hide labels exist in every language the console speaks", () => {
  for (const locale of ["ru", "uz-Latn", "uz-Cyrl"] as const) {
    for (const key of ["auth.password.show", "auth.password.hide"] as const) {
      const text = translate(locale, key);
      assert.ok(text.length > 0);
      assert.notEqual(text, translate("en", key), `${locale} ${key} fell back to English`);
    }
  }
  assert.equal(translate("ru", "auth.password.show"), "Показать пароль");
  assert.equal(translate("uz-Latn", "auth.password.hide"), "Parolni yashirish");
});

test("every password field in sign-in, sign-up and reset uses the field with the toggle", async () => {
  for (const file of AUTH_PAGES) {
    const source = await read(file);
    assert.match(source, /<PasswordInput/, `${file} should use PasswordInput`);
    assert.doesNotMatch(source, /type="password"/, `${file} still has a bare password input`);
  }
});

test("the toggle sits in the field's row instead of floating to a far corner of the page", async () => {
  const css = await read("app/ui.css");
  const rule = css.slice(css.indexOf(".ui-field__toggle {"), css.indexOf("}", css.indexOf(".ui-field__toggle {")));
  assert.ok(rule.length > 0, "the toggle has a rule in ui.css");
  assert.doesNotMatch(rule, /position:\s*absolute/);
  assert.match(css, /\.ui-field__toggle:focus-visible\s*{[^}]*outline:\s*2px solid var\(--yd-focus\)/, "keyboard focus is visible");
});
