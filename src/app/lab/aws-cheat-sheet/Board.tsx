"use client";

import { useRef, useState } from "react";
import { compares, patterns, type Pattern } from "./diagrams";
import Sketch from "./Sketch";

export default function Board() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Pattern | null>(null);
  const show = (p: Pattern) => {
    setOpen(p);
    // Wait a frame so the dialog content is rendered before it opens.
    requestAnimationFrame(() => dialog.current?.showModal());
  };

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {patterns.map((p) => (
          <li key={p.id} className="wb-card relative h-full p-3">
            <h2 className="wb-hand text-2xl font-bold leading-none">
              {/* The button wraps only the title; its ::after stretches the click target over the card. */}
              <button type="button" onClick={() => show(p)} aria-haspopup="dialog" className="cursor-pointer text-left after:absolute after:inset-0 after:content-['']">
                {p.title}
              </button>
            </h2>
            <Sketch diagram={p.diagram} title={`${p.title} diagram`} flow={p.flow} id={`c-${p.id}`} />
            <p className="mt-2 text-[13px] leading-5">
              <span className="wb-hand text-lg font-bold" style={{ color: "var(--wb-green)" }}>use it when </span>
              {p.use}
            </p>
            <p className="mt-1 text-[13px] leading-5">
              <span className="wb-hand text-lg font-bold" style={{ color: "var(--wb-red)" }}>gotcha </span>
              {p.gotcha}
            </p>
            <span aria-hidden className="wb-hand mt-2 block text-lg" style={{ color: "var(--wb-blue)" }}>
              tap for more →
            </span>
          </li>
        ))}
      </ul>

      <section aria-labelledby="pick" className="mt-10">
        <h2 id="pick" className="wb-hand mb-3 text-4xl font-bold">
          <span className="wb-under">Which one do I pick?</span>
        </h2>
        <div className="grid gap-6 lg:grid-cols-2">
          {compares.map((c) => (
            <div key={c.title} className="wb-card p-3">
              <h3 className="wb-hand mb-2 text-2xl font-bold" style={{ color: "var(--wb-blue)" }}>
                {c.title}
              </h3>
              <ul className="grid gap-3 sm:grid-cols-2">
                {c.items.map((i) => (
                  <li key={i.name} className="text-[13px] leading-5">
                    <span className="wb-hand text-xl font-bold">{i.name}</span>{" "}
                    <span className="wb-hand wb-circle text-lg" style={{ color: "var(--wb-red)" }}>
                      {i.tag}
                    </span>
                    <br />
                    {i.pick}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        aria-labelledby="wb-dialog-title"
        className="wb m-auto w-[calc(100vw-1.5rem)] max-w-2xl"
      >
        {open && (
          <div className="p-4">
            <div className="flex items-start justify-between gap-3">
              <h2 id="wb-dialog-title" className="wb-hand text-4xl font-bold leading-none">
                {open.title}
              </h2>
              <button type="button" onClick={() => dialog.current?.close()} className="wb-hand wb-card px-3 py-1 text-xl">
                close
              </button>
            </div>
            <Sketch diagram={open.diagram} title={`${open.title} diagram`} flow={open.flow} id="dlg" />
            <p className="mt-3 text-sm leading-6">
              <b>How it flows. </b>
              {open.flow}
            </p>
            <ul className="mt-3 list-disc pl-5 text-sm leading-6">
              {open.notes.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <p className="mt-3 text-sm leading-6">
              <b style={{ color: "var(--wb-red)" }}>Gotcha: </b>
              {open.gotcha}
            </p>
          </div>
        )}
      </dialog>
    </>
  );
}
