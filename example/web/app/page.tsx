import Link from "next/link";

import { BrowserChecks } from "./browser-checks";
import { NativeInfo } from "./native-info";

export default function Home() {
  return (
    <main>
      <h1>Home</h1>
      <NativeInfo />
      <BrowserChecks />
      <ul>
        <li>
          <Link href="/items/123">Item 123</Link>
        </li>
        <li>
          <Link href="/docs/getting/started">Docs: getting/started</Link>
        </li>
        <li>
          <Link href="/shop">Shop</Link>
        </li>
        <li>
          <Link href="/legacy/7">Pages Router: legacy 7</Link>
        </li>
        <li>
          <Link href="/camera">Camera</Link>
        </li>
        <li>
          <Link href="/video">Open video</Link>
        </li>
        <li>
          <Link href="/storage">Storage</Link>
        </li>
        <li>
          <a href="/native-only/scanner">Native screen</a>
        </li>
        <li>
          <a href="/items/8" target="_blank">
            Item 8 in a new window
          </a>
        </li>
      </ul>
    </main>
  );
}
