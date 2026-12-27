"use client";
import { useEffect, useState } from "react";

const KEY = "inlayer-token";

/** One IndexedDB store with one value, enough to show that IndexedDB survives a restart. */
function store<T>(mode: IDBTransactionMode, use: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open("inlayer-example", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("values");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const request = use(open.result.transaction("values", mode).objectStore("values"));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    };
  });
}

/** Writes a fresh token to localStorage and IndexedDB and shows what both hold, so a flow can check them after a restart. */
export default function StoragePage() {
  const [local, setLocal] = useState("none");
  const [indexed, setIndexed] = useState("none");
  const [written, setWritten] = useState("");

  const read = async () => {
    setLocal(localStorage.getItem(KEY) ?? "none");
    setIndexed((await store<string | undefined>("readonly", (s) => s.get(KEY))) ?? "none");
  };

  useEffect(() => {
    read();
  }, []);

  const write = async () => {
    const token = `token-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(KEY, token);
    await store("readwrite", (s) => s.put(token, KEY));
    setWritten(token);
    await read();
  };

  return (
    <main>
      <h1>Storage</h1>
      <button onClick={write}>Write token</button>
      {written && <p>{written}</p>}
      <p>{`Local storage: ${local}`}</p>
      <p>{`IndexedDB: ${indexed}`}</p>
    </main>
  );
}
