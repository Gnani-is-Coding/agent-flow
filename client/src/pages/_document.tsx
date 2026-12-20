import { Html, Head, Main, NextScript } from "next/document";

// runs before first paint so the saved theme never flashes; mirrors lib/theme.ts
const THEME_SCRIPT = `(function(){var t=localStorage.getItem("theme");var dark=t==="dark"||((t!=="light")&&matchMedia("(prefers-color-scheme: dark)").matches);if(dark)document.documentElement.classList.add("dark");})();`;

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </Head>
      <body className="antialiased">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
